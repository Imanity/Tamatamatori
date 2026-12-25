"""克莱斯勒大厦定位和塔冠实拍复核。两版共用同一次相机拟合。"""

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
    origin = np.array([-73.975332345, 40.751599222])
    factor = np.array([84451, 111049])

    def ring(p):
        return (np.array(p["geometry"]["coordinates"][0][:-1]) - origin) * factor

    def center(r):
        return (r.min(0) + r.max(0)) / 2

    # 不对称的底座不参加定轴。塔身与拱顶各层中心取中位数，
    # 朝向用矩形分部边的四次复数矩，较长边自然获得较高权重。
    rings = [ring(t) for t in polys if t["height"] == 199 or 227 <= t["height"] <= 319]
    delta = np.median([center(r) for r in rings], axis=0)
    sides = np.vstack(
        [r - np.roll(r, 1, 0) for r in rings if len(r) == 4 and np.ptp(r, axis=0).max() > 2]
    ) @ [1, 1j]
    yaw = np.angle(sum(sides**4), deg=True) / 4
    lon, lat = (origin + delta / factor).round(8)
    return {"latitude": lat, "longitude": lon, "yaw": round(float(yaw), 2), "delta": delta.round(5).tolist()}


def controls(prior):
    # 正对的主拱顶、鹰饰所在檐口和下一道退台均取立面中线，方尖柱的根部取轴心。
    angle = prior[-1]
    xyz = [(0, 0, 287.9), (0, -14.8, 228.45), (0, -17.5, 200), (0, -17.5, 189)]
    if angle > 50:
        xyz = [(0, 0, 287.9), (14.5, 0, 228.45), (14.5, 0, 200), (14.5, 0, 189)]
    if angle < 0:
        xyz.extend([(-14.5, 0, 228.45), (-14.5, 0, 200)])
    elif angle > 50:
        xyz.extend([(14.35, y, 200) for y in (-9.5, 9.5)])
    else:
        xyz.extend([(x, -17.55, 200) for x in (-9.5, 9.5)])
    return np.array(xyz).T


def fit(photo):
    prior = np.array(photo["initial"], dtype=float)
    d, _, f = prior[:3]
    sigma = [d * 0.25, 9, f * 0.18, 8, 9, 2, 3.5]
    noise = max(1.3, 0.58 * f / d)
    xyz = controls(prior)

    def error(p):
        return project(photo["size"], p, *xyz).T - photo["marks"]

    solution = least_squares(lambda p: np.r_[error(p).ravel() / noise, (p - prior) / sigma], prior)
    if not solution.success or solution.x[0] < 100 or solution.x[2] <= 0:
        raise ValueError("无法拟合相机")
    return solution.x, round(float(np.mean(error(solution.x) ** 2) ** 0.5), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "chrysler-building"
    version = 1
    train = [115, 248, 405]
    test = [130, 390, 397, 414, 420, 442]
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
            ["git", "show", f"{BASELINE}:public/landmarks/{tower}-v{version}.ttlm.gz"], cwd=ROOT
        )
    )
    current = (args.asset or ROOT / f"public/landmarks/{tower}-v{version + 1}.ttlm.gz").read_bytes()
    offset = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def measure(data, delta):
        def projection(i, p, x, y, z):
            return project(photos[i]["size"], p, x - delta.real, y - delta.imag, z)

        result = evaluate(data, poses, photos, test, projection, yaw=reg["yaw"])
        offsets = np.vstack([result["images"][i]["edgeOffsets"] for i in test])
        result["widthPixels"] = stats(offsets[:, 1] - offsets[:, 0])
        result["tipPixels"] = stats([result["images"][i]["tipError"] for i in test])
        return result

    report[f"v{version}"] = measure(old, offset)
    report[f"v{version + 1}"] = measure(current, 0j)
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
