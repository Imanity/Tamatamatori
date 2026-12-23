"""东方明珠：以地图分部定向，使用三球心估计相机，并复算两版投影。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/oriental-pearl-evidence"
ORIGIN = np.array([121.495260006, 31.241893518])
SCALE = np.array([95267, 110871])
IMAGES = {int(i): v for i, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [131]
# 115 按普通针孔模型拟合，所得距离比照片标注多约 240 m。保留结果供诊断。
DIAGNOSTIC = [115]
TEST = [121, 16, 124]
HEIGHTS = np.array([93, 272.5, 342])


def enu(point):
    return (point - ORIGIN) * SCALE @ [1, 1j]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    slopes = []
    for p in features:
        if p["geometry"]["type"] != "MultiPolygon":
            continue
        points = []
        for poly in p["geometry"]["coordinates"]:
            v = np.array(poly[0])
            points.append(enu((v.max(axis=0) + v.min(axis=0)) / 2))
        if p["base"] == 0 and p["height"] == 275:
            columns = np.array(points)
        elif p["height"] <= 92:
            slopes.append([(p["height"] + p["base"]) / 2, *points])
    # 三根主柱呈 120° 对称。斜撑夹在主柱之间，相差 60°。
    z, *groups = np.array(slopes).T
    feet = np.array(groups)
    arm = np.polyfit(z.real, np.mean(abs(feet), axis=0), 1)
    yaw = (
        np.angle(np.mean(np.exp(3j * np.angle(columns))) - np.mean(np.exp(3j * np.angle(feet))), deg=True) / 3
    )

    def errors(v, phase):
        return np.angle(np.exp(3j * (np.angle(v) - np.radians(phase))), deg=True) / 3

    return {
        "yaw": round(float(yaw), 2),
        "columnRadius": round(float(np.mean(abs(columns))), 2),
        "footRadius": round(float(arm[1]), 2),
        "footSlope": round(float(-arm[0]), 4),
        "columnResiduals": errors(columns, yaw).round(3).tolist(),
        "braceResidualRms": round(float(np.mean(errors(feet, yaw + 60) ** 2) ** 0.5), 3),
    }


def observer(i):
    lat, lon, _ = IMAGES[i]["camera"]
    return enu([lon, lat])


def optical(p, offset, z):
    d, h, _, az, tilt, roll = p
    a, b, c = np.radians([az, tilt, roll])
    x, y = offset.real, d + offset.imag
    right = x * np.cos(a) - y * np.sin(a)
    forward = y * np.cos(a) + x * np.sin(a)
    up = (z - h) * np.cos(b) - forward * np.sin(b)
    depth = forward * np.cos(b) + (z - h) * np.sin(b)
    return right * np.cos(c) - up * np.sin(c), -up * np.cos(c) - right * np.sin(c), depth


def project(i, p, e, n, z):
    a = -1j * np.conj(observer(i)) / abs(observer(i))
    x, y, d = optical(p, a * (e + 1j * n), z)
    w, h = IMAGES[i]["size"]
    return np.array([w / 2 + x * p[2] / d, h / 2 + y * p[2] / d])


def pose(i):
    im = IMAGES[i]
    distance = abs(observer(i))
    height = im["camera"][2]
    xy = np.array(im["centers"]) - np.array(im["size"]) / 2
    # 透视下球的椭圆中心和球心投影有小幅偏移。仅使用中心，保留宽度与针尖。
    radii = np.array([25, 22.5, 8])

    def err(p):
        x, y, d = optical(p, 0j, HEIGHTS)
        centers = np.array([x, y]).T * (p[2] * d / (d * d - radii * radii))[:, None]
        return np.r_[(centers - xy).ravel() / 3, (p[0] - distance) / 20, (p[1] - height) / 6, p[5] / 2]

    tilt = np.degrees(np.arctan2(220 - height, distance))
    focal = im["size"][1] * distance / 500
    return least_squares(
        err,
        [distance, height, focal, 0, tilt, 0],
        bounds=([100, -30, 100, -45, -65, -15], [3000, 420, 50000, 45, 78, 15]),
    ).x


def capsule_test(p):
    # 用校准照太空舱中部各测线的宽度检验直径。水平射线与球面相切时求左右端点。
    h = IMAGES[131]["size"][1]
    x, y, d = optical(p, 0j, 342)
    f = p[2]
    rows = np.array(IMAGES[131]["edges"])
    row, left, right = rows[abs(rows[:, 0] - (h / 2 + y * f / d)) < 0.67 * 8 * f / d].T
    results = {}
    for diameter in (14, 16, 19):
        q = x * x + y * y + d * d - (diameter / 2) ** 2
        b = (row - h / 2) * y + f * d
        a = q - x * x
        width = 2 * np.sqrt((x * b) ** 2 - a * (q * ((row - h / 2) ** 2 + f * f) - b * b)) / a
        results[diameter] = round(float(np.median(abs(width - (right - left)))), 2)
    return {"rows": row.tolist(), "widthErrorPixels": results}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/oriental-pearl-v3.ttlm.gz")
    parser.add_argument("--placement", action="store_true")
    args = parser.parse_args()
    poses = {i: pose(i) for i in TRAIN + TEST + DIAGNOSTIC}
    result = {
        **placement(),
        "poses": {k: v.round(7).tolist() for k, v in poses.items()},
        "training": TRAIN,
        "validation": TEST,
        "diagnostic": DIAGNOSTIC,
        "capsule": capsule_test(poses[131]),
        "observerENU": {i: round(float(np.angle(observer(i), deg=True)), 6) for i in poses},
    }
    if args.placement:
        print(json.dumps(result))
        return
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc:public/landmarks/oriental-pearl-v2.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    result["v2"] = evaluate(old, poses, IMAGES, TEST, project)
    result["v3"] = evaluate(args.asset.read_bytes(), poses, IMAGES, TEST, project)
    report = json.dumps(result, indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf8", newline="\n")
    else:
        print(report)


if __name__ == "__main__":
    main()
