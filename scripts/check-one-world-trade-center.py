"""世贸中心一号楼定位和尖塔实拍复核。两版共用同一次相机拟合。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, project, stats
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "446188cda13a5a85e8033a6b34535e24123ca864"


def placement(polys):
    origin = np.array([-74.013192447, 40.712997281])
    factor = np.array([84500, 111048])

    def ring(t):
        return (np.array(t["geometry"]["coordinates"][0][:-1]) - origin) * factor

    # 取方形基座外轮廓的边向。四次方消除方形的直角旋转歧义。
    (base,) = [ring(t) for t in polys if t["id"] == 7135657762 and t["hide"]]
    sides = (base - np.roll(base, 1, 0)) @ [1, 1j]
    yaw = np.angle(sum(sides**4), deg=True) / 4
    # 屋顶平台分部有重复，按不同的圆周分别拟合，合并其圆心。
    centers = []
    for t in polys:
        if t["height"] not in (420, 423, 541) or t["hide"]:
            continue
        r = ring(t)
        xy = np.linalg.lstsq(np.c_[2 * r, np.ones(len(r))], (r * r).sum(1), rcond=None)[0][:2]
        centers.append(xy)
    delta = np.median(centers, axis=0)
    lon, lat = (origin + delta / factor).round(8)
    return {"latitude": lat, "longitude": lon, "yaw": round(float(yaw), 2), "delta": delta.round(5).tolist()}


def controls(photo):
    # 五层天线平台的中心、近侧女儿墙折角和设备带下边缘的两条棱线。
    xyz = [(0, 0, z) for z in (533.42, 521.36, 508.72, 496.1, 483.3)]
    half_base = 205 * 0.3048 / 2
    side_length = 145 * 0.3048
    angle = np.radians(photo["faceDegrees"])
    for side, z in [(0, 417), (-1, 346), (1, 346)]:
        s = (z - 56.7) / (417 - 56.7)
        x = side * half_base * (1 - s)
        y = -half_base * (1 - s) - side_length / np.sqrt(2) * s
        p = complex(x, y) * np.exp(1j * angle)
        xyz.append((p.real, p.imag, z))
    # 相邻的可见屋顶折角约束纵深，避免仅用近乎共线的桅杆点估计镜头。
    q = photo["adjacent"] * side_length / np.sqrt(2) * np.exp(1j * angle)
    xyz.append((q.real, q.imag, 417))
    if len(photo["marks"]) == 10:
        # 看得见基座时，加交汇于同一角的两条长棱作为长距离控制点。
        q = complex(photo["adjacent"] * half_base, -half_base) * np.exp(1j * angle)
        xyz.append((q.real, q.imag, 56.7))
    return np.array(xyz).T


def fit(photo):
    prior = np.array(photo["initial"], dtype=float)
    d, h, f = prior[:3]
    sigma = [d * 0.20, max(5, h * 0.13), f * 0.23, 6, 8, 3, 9]
    noise = max(1.25, 0.6 * f / d)
    xyz = controls(photo)

    def error(p):
        measured = project(photo["size"], p, *xyz).T - photo["marks"]
        return measured.ravel()

    solution = least_squares(lambda p: np.r_[error(p) / noise, (p - prior) / sigma], prior)
    if not solution.success or solution.x[0] < 90 or solution.x[2] <= 0:
        raise ValueError("无法拟合相机")
    return solution.x, round(float(np.mean(error(solution.x) ** 2) ** 0.5), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "one-world-trade-center"
    old_version, version = 2, 4
    train = [0, 46, 102, 64]
    test = [58, 75, 98, 100, 139, 146, 157, 163]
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
