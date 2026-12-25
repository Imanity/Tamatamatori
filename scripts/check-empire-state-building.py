"""帝国大厦定位和天线实拍复核。两版共用同一次相机拟合。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, project, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "100b229dad6c884c370c3603c82b66f997015333"


def placement(polys):
    origin = np.array([-73.985776336, 40.74848264])
    factor = np.array([84451, 111049])
    # 台基比楼身偏北，广播天线很细。取地图片段中间各层塔身定轴。
    rings = [
        (np.array(t["geometry"]["coordinates"][0][:-1]) - origin) * factor
        for t in polys
        if 75 <= t["height"] <= 330 and not t["hide"]
    ]
    delta = np.median([(r.min(0) + r.max(0)) / 2 for r in rings], axis=0)
    sides = np.vstack([r - np.roll(r, 1, 0) for r in rings]) @ [1, 1j]
    yaw = np.angle(sum(sides**4), deg=True) / 4
    lon, lat = (origin + delta / factor).round(8)
    return {"latitude": lat, "longitude": lon, "yaw": round(float(yaw), 2), "delta": delta.round(5).tolist()}


def controls(photo):
    # 三道环形平台取中线，81 层和 72 层退台取同一立面的左右上角。
    angle = np.radians(photo["faceDegrees"])
    xyz = [(0, 0, z) for z in (417.5, 390, 381)]
    short = abs(photo["faceDegrees"]) == 90
    for a, b, z in [(25.9, 18.65, 296.5), (27.9, 20.6, 263)]:
        width, depth = (b, a) if short else (a, b)
        for side in (-1, 1):
            p = complex(side * width, -depth) * np.exp(1j * angle)
            xyz.append((p.real, p.imag, z))
    return np.array(xyz).T


def fit(photo):
    prior = np.array(photo["initial"], dtype=float)
    d, _, f = prior[:3]
    sigma = [d * 0.18, 6, f * 0.19, 7, 9, 2, 4]
    noise = max(1.2, 0.55 * f / d)
    xyz = controls(photo)

    def error(p):
        measured = project(photo["size"], p, *xyz).T - photo["marks"]
        return measured.ravel()

    solution = least_squares(lambda p: np.r_[error(p) / noise, (p - prior) / sigma], prior)
    if not solution.success or solution.x[0] < 100 or solution.x[2] <= 0:
        raise ValueError("无法拟合相机")
    return solution.x, round(float(np.mean(error(solution.x) ** 2) ** 0.5), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "empire-state-building"
    old_version, version = 1, 3
    train = [6, 400, 695]
    test = [25, 41, 182, 195, 222, 750, 752, 753]
    folder = ROOT / "docs/plan" / (tower + "-evidence")
    photos = {
        int(k): v for k, v in json.loads((folder / "observations.json").read_text(encoding="utf8")).items()
    }
    reg = placement(json.loads((folder / "map.json").read_text(encoding="utf8"))["polys"])
    fits = {k: fit(photos[k]) for k in train + test}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=train,
        validation=test,
        poses={k: p.round(7).tolist() for k, p in poses.items()},
        controlRms={k: r for k, (_, r) in fits.items()},
    )
    old = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            ["git", "show", f"{BASELINE}:public/landmarks/{tower}-v{old_version}.ttlm.gz"], cwd=ROOT
        )
    )
    current = (args.asset or ROOT / f"public/landmarks/{tower}-v{version}.ttlm.gz").read_bytes()
    offset = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def measure(data, delta):
        def projection(i, p, x, y, z):
            return project(photos[i]["size"], p, x - delta.real, y - delta.imag, z)

        result = evaluate(data, poses, photos, test, projection, yaw=reg["yaw"])
        offsets = np.vstack([result["images"][i]["edgeOffsets"] for i in test])
        result["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
        result["tipPixels"] = stats([result["images"][i]["tipError"] for i in test])
        return result

    report[f"v{old_version}"] = measure(old, offset)
    report[f"v{version}"] = measure(current, 0j)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
