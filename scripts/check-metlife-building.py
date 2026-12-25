"""大都会人寿大厦定位和屋顶实拍复核。两版共用同一次相机拟合。"""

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
    origin = np.array([-73.976608495, 40.753578582])
    factor = np.array([84451, 111049])
    (ring,) = [
        (np.array(t["geometry"]["coordinates"][0][:-1]) - origin) * factor
        for t in polys
        if t["id"] == 1375646412 and not t["hide"]
    ]
    # 两条长边定方向，消除侧翼斜边对方位角的影响。
    sides = (ring - np.roll(ring, 1, 0)) @ [1, 1j]
    yaw = np.angle(sum(sides[abs(sides) > 35] ** 2), deg=True) / 2
    rot = np.exp(1j * np.radians(yaw))
    uv = (ring @ [1, 1j]) / rot
    mid = complex(uv.real.max() + uv.real.min(), uv.imag.max() + uv.imag.min()) * rot / 2
    delta = np.array([mid.real, mid.imag])
    lon, lat = (origin + delta / factor).round(8)
    return {"latitude": lat, "longitude": lon, "yaw": round(float(yaw), 2), "delta": delta.round(5).tolist()}


def controls(photo):
    a, b, c, e, z1, z2, z3, z4 = 98.2, 43.7, 38.3, 27, 230.61, 189.56, 185.12, 89.04
    angle = np.radians(photo["faceDegrees"])
    short = abs(photo["faceDegrees"]) == 90
    width, depth = (e, a) if short else (c, b)
    corners = []
    for z in (z1, z2, z3, z4):
        for side in (-1, 1):
            x, y = width / 2, depth / 2
            if photo.get("wing") and z != z1:
                # 公园大道北向来照中央被遮挡，改用左右侧翼自外向内第一根柱。
                x += (a - c) * 5 / 12 - 0.53
                y -= (b - e) * 5 / 12 + 0.48
            p = complex(side * x, -y) * np.exp(1j * angle)
            corners.append((p.real, p.imag, z))
    return np.array([corners[i] for i in photo["points"]]).T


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
    if not solution.success or solution.x[0] < 56 or solution.x[2] <= 0:
        raise ValueError("无法拟合相机")
    return solution.x, round(float(np.mean(error(solution.x) ** 2) ** 0.5), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "metlife-building"
    old_version, version = 1, 2
    train = [75, 90, 91]
    test = [2, 8, 35, 51, 54, 85, 115]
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

        result = evaluate(
            data, poses, photos, test, projection, yaw=reg["yaw"], roof_column=True, min_height=40
        )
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
