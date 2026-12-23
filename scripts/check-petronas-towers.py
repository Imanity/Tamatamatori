"""双子塔。按塔冠球饰、轴线与桥心定相机，复核实际 TTLM 的双针、四条外缘和桥下透空。"""

import argparse
import gzip
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import stats
from petronas_profile import BALL, BRIDGE, DECK_HEIGHT, DECK_WIDTH, DECK_Y, HALF
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/petronas-towers-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [35, 229]
TEST = [51, 66, 181, 223]


def placement():
    # 东侧瓦片缓冲区含两塔完整上部轮廓。按几何中心分塔，避开合并编号和重复瓦片。
    polys = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    origin = np.array([101.711750007, 3.157971564])
    factor = np.array([111152, 110578])
    centers = []
    for f in polys:
        if f["tile"]["x"] != 12821 or f["height"] < 370 or f["hide"]:
            continue
        p = (np.array(f["geometry"]["coordinates"][0]) - origin) * factor
        centers.append((p.max(0) + p.min(0)) / 2)
    centers = np.array(centers)
    sw, ne = [np.median(centers[centers[:, 0] * s > 0], axis=0) for s in (-1, 1)]
    mid = (sw + ne) / 2
    lon, lat = (origin + mid / factor).round(9)
    return {
        "latitude": lat,
        "longitude": lon,
        "delta": mid.round(6).tolist(),
        "yaw": round(float(np.angle((ne - sw) @ [1, 1j], deg=True)), 2),
        "separation": round(float(np.linalg.norm(ne - sw)), 4),
        "tips": [{"longitude": x, "latitude": y} for x, y in (origin + np.array([sw, ne]) / factor).round(9)],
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
    im = PHOTOS[i]
    start = np.array(im["initial"], float)
    side = 1 if abs(start[-1]) < 90 else -1
    xs = side * np.array([-HALF, HALF])
    bx, top, base = im["bridge"]

    # 球饰中心、近侧桥框中心为主要约束。另以较低权重约束两条竖轴和桥框厚度。
    def diff(p):
        balls = project(i, p, xs, 0, BALL)
        high, low = project(
            i, p, 0, DECK_Y - side * DECK_WIDTH / 2, np.array([BRIDGE + DECK_HEIGHT, BRIDGE])
        ).T
        line = project(i, p, xs, 0, 100) - balls
        errs = []
        for x0, y0, x1, y1 in im["axes"]:
            x = balls[0] + ([y0, y1] - balls[1]) * line[0] / line[1]
            errs.extend(x - [x0, x1])
        return np.r_[
            (balls.T - im["balls"]).ravel(),
            (high + low) / 2 - [bx, (top + base) / 2],
            np.array(errs) * 0.14,
            (low[1] - high[1] - (base - top)) * 0.2,
        ]

    def residual(p):
        return np.r_[
            diff(p) / 2,
            (p - start) / [start[0] * 0.18, 2 if i in (51, 181, 229) else 12, start[2] * 0.18, 9, 12, 3, 6],
        ]

    result = least_squares(residual, start)
    if not result.success:
        raise RuntimeError(f"无法估计照片 {i} 的相机")
    return result.x, diff(result.x)


def evaluate(data, poses, reg, old=False):
    mesh = gzip.decompress(data)
    nv, ni = map(int, np.frombuffer(mesh, dtype="<u4", offset=8, count=2))
    xyz = np.frombuffer(mesh, dtype="<f4", offset=32, count=nv * 6).reshape(-1, 6)[:, :3].astype(float)
    tri = np.frombuffer(mesh, dtype="<u4", offset=32 + nv * 24, count=ni).reshape(-1, 3)
    # 旧版沿用原地理位置。只切换到新的公共坐标系，绝不逐塔吸附。
    uv = xyz @ [1, 1j, 0]
    if old:
        uv -= complex(*reg["delta"])
    uv *= np.exp(-1j * np.radians(reg["yaw"]))
    z = xyz[:, 2]
    a, b = tri.ravel(), np.roll(tri, -1, axis=1).ravel()

    def scan(i, x, y, rows, outer):
        errors = []
        for row, *marks in rows:
            use = (y[a] < row) != (y[b] < row)
            s, t = a[use], b[use]
            hits = x[s] + (x[t] - x[s]) * (row - y[s]) / (y[t] - y[s])
            split = np.mean(marks[1:3] if outer else marks)
            left, right = hits[hits < split], hits[hits >= split]
            if not len(left) or not len(right):
                raise ValueError(f"{i} 行 {row} 缺少轮廓")
            pred = [left.min(), left.max(), right.min(), right.max()] if outer else [left.max(), right.min()]
            errors.append(np.array(pred) - marks)
        return np.round(errors, 2).tolist()

    images = {}
    for i, p in poses.items():
        im = PHOTOS[i]
        x, y = project(i, p, uv.real, uv.imag, z)

        peaks = []
        tip_errors = []
        for sign, obs in zip(((-1, 1) if abs(p[-1]) < 90 else (1, -1)), im["tips"]):
            mask = uv.real * sign > 0
            high = mask & (z >= z[mask].max() - 0.10)
            top = np.array([(x[high].min() + x[high].max()) / 2, y[high].min()])
            peaks.append(top.round(2).tolist())
            if obs is not None:
                tip_errors.append(round(float(np.linalg.norm(top - obs)), 2))
        edges = scan(i, x, y, im["edges"], True)
        rec = {"tips": peaks, "tipErrors": tip_errors, "edgeOffsets": edges, "edgePixels": stats(edges)}
        if "opening" in im:
            gap = scan(i, x, y, im["opening"], False)
            rec.update(openingOffsets=gap, openingPixels=stats(gap))
        # 另按同张照片两球饰之间的像素距离归一化，避免大图主导误差解读。
        separation = np.linalg.norm(np.subtract(*im["balls"]))
        rec["edgePercent"] = stats(100 * np.array(edges) / separation)
        images[i] = rec

    def combine(ids, k):
        return stats([q for i in ids for q in np.ravel(images[i].get(k, []))])

    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "triangles": ni // 3,
        "bytes": len(data),
        "trainingPixels": combine(TRAIN, "edgeOffsets"),
        "validationPixels": combine(TEST, "edgeOffsets"),
        "tipPixels": combine(TEST, "tipErrors"),
        "openingPixels": combine(TEST, "openingOffsets"),
        "images": images,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/petronas-towers-v3.ttlm.gz")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    reg = placement()
    fits = {i: fit(i) for i in PHOTOS}
    poses = {i: p for i, (p, _) in fits.items()}
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "75e2262478a4bf4dd9fa76831d0757d6fcadb6e0:public/landmarks/petronas-towers-v2.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    report = dict(
        **reg,
        training=TRAIN,
        validation=TEST,
        poses={i: p.round(7).tolist() for i, p in poses.items()},
        weightedRms={i: round(float(np.mean(res**2) ** 0.5), 2) for i, (_, res) in fits.items()},
        v2=evaluate(old, poses, reg, True),
        v3=evaluate(args.asset.read_bytes(), poses, reg),
    )
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
