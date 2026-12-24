"""埃菲尔铁塔。用三层平台的外沿控制点估计视角，另验天线、塔身轮廓与内部开口。"""

import argparse
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
from eiffel_profile import FIRST, HEIGHT, SECOND, THIRD
from landmark_photo import evaluate, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/eiffel-tower-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [209, 312]
TEST = [146, 151, 300, 302, 316]


def placement():
    data = json.loads((DIR / "map.json").read_text(encoding="utf8"))
    old = np.array([2.294487925, 48.858263768])
    factor = np.array([73379, 111209])
    feet = []
    for f in data["polys"]:
        if f["id"] == 690341270 and not f["hide"]:
            poly = (np.array(f["geometry"]["coordinates"][0]) - old) * factor
            feet.append((poly.min(0) + poly.max(0)) / 2)
    if len(feet) != 4:
        raise ValueError("需要四个独立的塔脚轮廓")
    delta = np.mean(feet, axis=0)
    # 每个角相隔 90°，四倍角平均后从塔心对角线还原底边方向。
    z = (feet - delta) @ [1, 1j]
    yaw = 45 + np.angle(np.mean((z / abs(z)) ** 4), deg=True) / 4
    longitude, latitude = (old + delta / factor).round(9)
    return {
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
        "latitude": latitude,
        "longitude": longitude,
    }


def project(i, p, x, y, z):
    d, eye, f, pan, tilt, roll, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = PHOTOS[i]["size"]
    return np.array([screen.real + w / 2, screen.imag + h / 2])


def fit(i):
    photo = PHOTOS[i]
    prior = np.array(photo["initial"])
    # 各层按可见的左端、近角（如可辨）、右端排列。第三层只标正面上沿或近角。
    controls = []
    for (z, r), marks in zip((FIRST, SECOND), photo["marks"][:2], strict=True):
        if len(marks) == 2:
            corners = [(-1, -1), (1, -1)]
        elif prior[6] > 0:
            corners = [(-1, -1), (1, -1), (1, 1)]
        else:
            corners = [(-1, 1), (-1, -1), (1, -1)]
        controls.extend((x * r, y * r, z) for x, y in corners)
    controls.append((photo["topCorner"] * THIRD[1], -THIRD[1], THIRD[0]))
    xyz = np.array(controls).T
    obs = np.array([xy for group in photo["marks"] for xy in group])

    def difference(p):
        return project(i, p, *xyz).T - obs

    def residual(p):
        d, _, f = prior[:3]
        sigma = [d * 0.18, 14, f * 0.16, 8, 7, 2.4, 6]
        if i in (146, 209):
            sigma[0], sigma[1], sigma[6] = 25, 4, 2
        return np.r_[(difference(p) / max(0.95, 0.54 * f / d)).ravel(), (p - prior) / sigma]

    res = least_squares(
        residual,
        prior,
        loss="soft_l1",
        bounds=([100, -60, 300, -40, -20, -20, -215], [12000, 400, 90000, 40, 70, 20, 215]),
    )
    if not res.success:
        raise RuntimeError(i)
    return res.x, round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def openings(mesh, poses, projection, reg, report):
    # 只对能分辨两侧内缘的行测量。视线穿过前后两排塔腿，取标注中点所在的连通空隙。
    nv, ni = map(int, np.frombuffer(mesh, dtype="<u4", offset=8, count=2))
    v = np.frombuffer(mesh, dtype="<f4", offset=32, count=nv * 6).reshape(-1, 6)
    faces = np.frombuffer(mesh, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    a, b = faces.ravel(), np.roll(faces, -1, axis=1).ravel()
    u = (v[:, 0].astype(float) + 1j * v[:, 1]) * np.exp(-1j * np.radians(reg["yaw"]))
    widths = []
    for i, p in poses.items():
        if "openings" not in PHOTOS[i]:
            continue
        x, y = projection(i, p, u.real, u.imag, v[:, 2].astype(float))
        errors = []
        for row, left, right in PHOTOS[i]["openings"]:
            hit = (y[a] < row) != (y[b] < row)
            start, end = a[hit], b[hit]
            cut = (x[start] + (x[end] - x[start]) * (row - y[start]) / (y[end] - y[start])).reshape(-1, 2)
            mid = (left + right) / 2
            lo, hi = cut.min(1), cut.max(1)
            if np.any((lo <= mid) & (hi >= mid)):
                width = 0.0
            else:
                width = lo[lo > mid].min() - hi[hi < mid].max()
            errors.append(round(float(width - (right - left)), 2))
        report["images"][i]["openingWidthOffsets"] = errors
        if i in TEST:
            widths.extend(errors)
    report["openingWidthPixels"] = stats(widths)


def measure(data, poses, projection, reg):
    report = evaluate(data, poses, PHOTOS, TEST, projection, yaw=reg["yaw"])
    # 左右误差相减，检查每条测线的可见宽度，消去整体水平平移的影响。
    offsets = np.vstack([report["images"][i]["edgeOffsets"] for i in TEST])
    report["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
    report["tipPixels"] = stats([report["images"][i]["tipError"] for i in TEST])
    # 从交付资源直接读出最高点到各自推算目标的水平偏移。
    mesh = gzip.decompress(data)
    openings(mesh, poses, projection, reg, report)
    count = int(np.frombuffer(mesh, dtype="<u4", offset=8, count=1)[0])
    vertices = np.frombuffer(mesh, dtype="<f4", offset=32, count=count * 6).reshape(-1, 6)
    rim = vertices[vertices[:, 2] > HEIGHT - 0.001, :2].astype(float)
    report["tipOffsetENU"] = ((rim.min(0) + rim.max(0)) / 2).round(5).tolist()
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/eiffel-tower-v2.ttlm.gz")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    reg = placement()
    fits = {k: fit(k) for k in PHOTOS}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=TRAIN,
        validation=TEST,
        poses={k: p.round(7).tolist() for k, p in poses.items()},
        controlRms={k: r for k, (_, r) in fits.items()},
    )
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "002315ca0ec725f7b672270c68bd9c6a5891b14b:public/landmarks/eiffel-tower-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    # 对 v1 仅换回同一原点。保留两版的放置差异，地面基准均为零。
    delta = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def before(i, p, x, y, z):
        return project(i, p, x - delta.real, y - delta.imag, z)

    report["v1"] = measure(old, poses, before, reg)
    report["v2"] = measure(args.asset.read_bytes(), poses, project, reg)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
