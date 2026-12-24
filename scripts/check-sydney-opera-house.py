"""复核悉尼歌剧院的最高帆尖与屋面天际线。原照片不随项目分发。"""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import mesh_edges, project, stats, tip_errors
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "docs/plan/sydney-opera-house-evidence"
BASELINE = "6047ae0248d86ea4c94c4c35d4a3c97ddbafaece"
TRAIN = [187, 328, 423, 475]
TEST = [258, 277, 288, 353, 454, 502]
# 台基附近的旧基准。单独量取两厅和餐厅各个帆尖、侧面支座，
# A（主帆尖）始终扣出，不能参与估计相机。
POINTS = {
    "B": (54.4, 30.1, 50.8),
    "C": (77, 38.6, 41),
    "D": (-37.9, -5.3, 38),
    "E": (48.2, -30.9, 58.4),
    "H": (62.2, -31.3, 45.5),
    "I": (81, -31.8, 36.4),
    "L": (-17, -29.1, 32),
    "J": (-77.9, 10.3, 25.2),
    "K": (-34.8, 17.7, 25.2),
    "F": (11.4, 39.7, 10.5),
    "G": (-27.5, 16.8, 10.5),
    "M": (30.1, 50.7, 13.3),
    "N": (49.9, 54, 18),
    "P": (33.3, -50.4, 10.5),
    "Q": (50, -53.5, 13.3),
    "R": (64.4, -50.9, 16.5),
}


def placement():
    data = json.loads((FOLDER / "map.json").read_text(encoding="utf8"))
    # 固定快照中，18 与 39 是主厅后帆、最高帆的窄脊多边形，取各自外端边的中点。
    features = [p for p in data["polys"] if p["tile"]["x"] == 15073]
    origin = np.array([151.21506513, -33.857110084])
    scale = np.array([92538, 110919])

    def end(index, pair):
        ring = np.array(features[index]["geometry"]["coordinates"][0][:-1])
        return (ring[pair].mean(0) - origin) * scale

    start, peak = end(18, [1, 2]), end(39, [-2, -1])
    yaw = np.degrees(np.angle((peak - start) @ [1, 1j]) - np.arctan(0.383))
    lon, lat = (origin + peak / scale).round(8)
    return {"latitude": lat, "longitude": lon, "delta": peak.round(5).tolist(), "yaw": round(float(yaw), 2)}


def fit(photo):
    ref = np.array(photo["prior"])
    d, _, f = ref[:3]
    sigma = [0.25 * d, 6, 0.24 * f, 14, 12, 2, 10]
    controls = photo["controls"]
    pts = np.array([POINTS[k] for k in controls])

    def error(p):
        return project(photo["size"], p, *pts.T).T - list(controls.values())

    result = least_squares(lambda p: np.r_[error(p).ravel() / max(1.5, f / d * 0.8), (p - ref) / sigma], ref)
    if not result.success or result.x[0] < 150 or result.x[2] <= 0:
        raise ValueError("相机姿态拟合失败")
    return result.x, round(float(np.mean(np.sum(error(result.x) ** 2, axis=1)) ** 0.5), 2)


def measure(data, photos, poses, yaw, shift):
    v, a, b = mesh_edges(data)
    u = (v[:, 0] + 1j * v[:, 1] + shift) * np.exp(-1j * np.radians(yaw))
    z = v[:, 2]
    top = z > z.max() - 0.001
    images = {}
    for i, p in poses.items():
        photo = photos[i]
        x, y = project(photo["size"], p, u.real, u.imag, z)
        offsets = []
        for col, row in photo["edges"]:
            hit = (x[a] < col) != (x[b] < col)
            start, end = a[hit], b[hit]
            if not len(start):
                offsets.append(None)
                continue
            yy = y[start] + (y[end] - y[start]) * (col - x[start]) / (x[end] - x[start])
            offsets.append(round(float(yy.min() - row), 2))
        pred = np.array([x[top].mean(), y[top].mean()])
        images[i] = {**tip_errors(pred, photo, p[2]), "edgeOffsets": offsets}
    return {
        "sha256": hashlib.sha256(data).hexdigest(),
        "triangles": len(a) // 3,
        "bytes": len(data),
        "images": images,
    }


def compare(report):
    # 错位时旧模型可能完全未覆盖某列。只统计两版都有交点的列，另报漏列数。
    versions = report["v1"], report["v2"]
    for version in versions:
        errors = []
        missing = 0
        for i, im in version["images"].items():
            paired = [
                j
                for j, pair in enumerate(zip(*(v["images"][i]["edgeOffsets"] for v in versions)))
                if None not in pair
            ]
            e = [im["edgeOffsets"][j] for j in paired]
            im["edgePixels"] = stats(e)
            if i in TEST:
                errors.extend(e)
                missing += im["edgeOffsets"].count(None)
        version.update(
            validationPixels=stats(errors),
            pairedColumns=len(errors),
            missingColumns=missing,
            tipPixels=stats([version["images"][i]["tipError"] for i in TEST]),
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    photos = {
        int(k): v for k, v in json.loads((FOLDER / "observations.json").read_text(encoding="utf8")).items()
    }
    reg = placement()
    fits = {i: fit(photos[i]) for i in TRAIN + TEST}
    poses = {i: p for i, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=TRAIN,
        validation=TEST,
        poses={i: p.round(7).tolist() for i, p in poses.items()},
        controlRms={i: r for i, (_, r) in fits.items()},
    )
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            ["git", "show", f"{BASELINE}:public/landmarks/sydney-opera-house-v1.ttlm.gz"], cwd=ROOT
        )
    )
    current = (ROOT / "public/landmarks/sydney-opera-house-v2.ttlm.gz").read_bytes()
    report["v1"] = measure(old, photos, poses, reg["yaw"], 0j)
    report["v2"] = measure(current, photos, poses, reg["yaw"], complex(*reg["delta"]))
    compare(report)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
