"""乐天世界塔。用立面横带近似定相机，比较两版 TTLM 的外缘和双瓣开口。"""

import argparse
import gzip
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, stats, tip_errors
from lotte_profile import BELTS
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/lotte-world-tower-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [27, 43]
TEST = [22, 42, 49, 61]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    origin = np.array([127.102657939, 37.512540601])
    factor = np.array([88412, 110988])
    centers, edges, tips = [], [], []
    for f in features:
        if f["height"] < 146 or f["id"] in (8797986960, 8797987040):
            continue
        path = (np.array(f["geometry"]["coordinates"][0]) - origin) * factor
        center = (path.min(axis=0) + path.max(axis=0)) / 2
        if f["height"] == 555:
            tips.append(center)
        else:
            centers.append(center)
        if f["height"] in (154, 183, 200, 290, 312):
            edges.extend(np.diff(path @ [1, 1j]))
    # 周长加权四倍角求近方形主边方向。两条对角线中，指向双瓣中心的为局部 Y。
    e = np.array(edges)
    side = np.angle(np.sum(abs(e) * (e / abs(e)) ** 4), deg=True) / 4
    tip_axis = (tips[1] - tips[0]) @ [1, 1j]
    candidates = [side - 45, side + 45]
    yaw = min(candidates, key=lambda a: abs((tip_axis * np.exp(-1j * np.radians(a))).real))
    return {
        "yaw": round(float(yaw), 2),
        "latitude": origin[1],
        "longitude": origin[0],
        "centerSpread": round(float(np.max(np.linalg.norm(centers, axis=1))), 4),
        "topAxis": round(float(np.angle(tip_axis, deg=True) % 180), 2),
    }


def project(i, p, x, y, z):
    d, eye, f, pan, tilt, roll, cy, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = PHOTOS[i]["size"]
    return np.array([screen.real + w / 2, screen.imag + h / 2 + cy])


def fit(i):
    # 以横带中心近似塔轴，折算到近侧立面。近景 27 疑有竖线校正，允许主点上下偏移。
    im = PHOTOS[i]
    prior = np.array(im["initial"])
    z, u, v = np.array(im["bands"]).T
    if not set(z).issubset({h for h, _, _ in BELTS}):
        raise ValueError(f"横带与建模高度不一致 {i}")
    depth = np.interp(z, [h for h, _, _ in BELTS], [36, 35, 31, 28, 26, 20, 18])
    g = np.radians(prior[-1])

    def difference(p):
        return project(i, p, depth * np.sin(g), -depth * np.cos(g), z) - [u, v]

    def residual(p):
        return np.r_[
            difference(p).ravel() / 3,
            (p - prior)
            / [
                prior[0] * 0.15,
                15,
                prior[2] * 0.15,
                4,
                0.4 if i == 27 else 6,
                2,
                300 if i == 27 else 3,
                0.01,
            ],
        ]

    res = least_squares(residual, prior)
    if not res.success:
        raise RuntimeError(i)
    return res.x, round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def openings(data, poses, yaw):
    # 取每个三角形与测线的交段。若实拍缝中心被任何面覆盖，透空宽记为零。
    mesh = gzip.decompress(data)
    nv, ni = map(int, np.frombuffer(mesh, dtype="<u4", offset=8, count=2))
    xyz = np.frombuffer(mesh, dtype="<f4", offset=32, count=nv * 6).reshape(-1, 6)[:, :3].astype(float)
    tri = np.frombuffer(mesh, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    xy = (xyz @ [1, 1j, 0]) * np.exp(-1j * np.radians(yaw))
    result = {}
    for i, p in poses.items():
        if "gap" not in PHOTOS[i]:
            continue
        x, y = project(i, p, xy.real, xy.imag, xyz[:, 2])
        widths = []
        for row, left, right in PHOTOS[i]["gap"]:
            mid = (left + right) / 2
            a, b = tri, np.roll(tri, -1, axis=1)
            hit = (y[a] < row) != (y[b] < row)
            s, t = a[hit], b[hit]
            crossings = x[s] + (x[t] - x[s]) * (row - y[s]) / (y[t] - y[s])
            lo, hi = np.sort(crossings.reshape(-1, 2), axis=1).T
            width = 0
            if not np.any((lo <= mid) & (mid <= hi)) and np.any(lo > mid) and np.any(hi < mid):
                width = np.min(lo[lo > mid]) - np.max(hi[hi < mid])
            widths.append(round(float(width), 2))
        result[i] = widths
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/lotte-world-tower-v2.ttlm.gz")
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
                "11443939f24e675f7e5bf7ae6536d1d90e9f1585:public/landmarks/lotte-world-tower-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    for key, data in (("v1", old), ("v2", args.asset.read_bytes())):
        metrics = evaluate(data, poses, PHOTOS, TEST, project, yaw=reg["yaw"], rim=True)
        # 竖线校正图的角偏差也要相对拟合主点计算。
        for i, p in poses.items():
            sample = metrics["images"][i]
            adjusted = tip_errors(np.array(sample["tip"]), PHOTOS[i], p[2], cy=p[6])
            sample["tipDegrees"] = adjusted["tipDegrees"]
        metrics["gapWidths"] = openings(data, poses, reg["yaw"])
        metrics["trainingPixels"] = stats(
            [v for i in TRAIN for pair in metrics["images"][i]["edgeOffsets"] for v in pair]
        )
        report[key] = metrics
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
