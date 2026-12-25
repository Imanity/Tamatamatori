"""世贸中心三号楼退台定位和屋顶实拍复核。两版共用同一次相机拟合。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, mesh_edges, project, stats, tip_errors
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
BASELINE = "e958cd7cc6af1c9bf9b5d57a580e5d9f4cbc2aa6"


def placement(polys):
    origin = np.array([-74.011118793, 40.711026363])
    factor = np.array([84500, 111053])

    def ring(id):
        (t,) = [t for t in polys if t["id"] == id]
        return (np.array(t["geometry"]["coordinates"][0][:-1]) - origin) * factor

    # 去掉 Greenwich Street 一侧斜边，对整栋轮廓中其余长边取方位中值。
    base = ring(1668393812)
    sides = (base - np.roll(base, 1, 0)) @ [1, 1j]
    angles = np.angle(sides**4, deg=True) / 4
    yaw = np.median(angles[(abs(sides) > 12) & (angles < -20)])
    # 最高分部在北侧多一段凸起。取东西两条端边的中点，不按裙房包围框居中。
    top = ring(9601465112)
    delta = top[[0, 5, 6, 7]].mean(0)
    lon, lat = (origin + delta / factor).round(8)
    return {
        "latitude": lat,
        "longitude": lon,
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
    }


def controls(photo):
    # 以西立面两翼的斜撑节点作控制点，避开外轮廓和顶缘。
    return np.array(
        [
            (-28.4, sign * (17.45 if j % 2 == 0 else 25.8), 282.44 - j * 16.42)
            for sign, j in photo["nodes"]
        ]
        + [p[:3] for p in photo["podium"]]
    ).T


def fit(photo):
    prior = np.array(photo["initial"], dtype=float)
    d, h, f = prior[:3]
    sigma = [d * 0.19, max(1.5, h * 0.04), f * 0.21, 8, 9, 4, 12]
    # Lightroom 处理过的 36 号照片竖线近乎平行，允许主点沿竖直方向移动。
    # 全部照片只从控制点拟合相机，独立测线和顶缘不参与优化。
    if len(prior) > 7:
        sigma.append(photo["size"][1] * 0.15)
    noise = max(2.0, 0.57 * f / d)
    xyz = controls(photo)

    observations = photo["marks"] + [a[3:] for a in photo["podium"]]
    # 裙房折角与玻璃护栏宽度不确定，赋予小于斜撑交点的权重。
    weights = np.repeat([1] * len(photo["marks"]) + [0.46] * len(photo["podium"]), 2)

    def error(p):
        measured = (
            project(photo["size"], p[:7], *xyz).T
            + [0, p[7] if len(p) > 7 else 0]
            - observations
        )
        return measured.ravel()

    solution = least_squares(
        lambda p: np.r_[weights * error(p) / noise, (p - prior) / sigma],
        prior,
        bounds=(
            [75, 0, 1, -80, -85, -40, -180]
            + ([-photo["size"][1]] if len(prior) > 7 else []),
            np.inf,
        ),
    )
    if not solution.success or solution.x[0] < 76 or solution.x[2] <= 0:
        raise ValueError("无法拟合相机")
    return solution.x, round(float(np.mean(error(solution.x) ** 2) ** 0.5), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "three-world-trade-center"
    old_version, version = 1, 2
    train = [17, 369, 372]
    test = [36, 352, 360, 368, 373, 190, 398]
    folder = ROOT / "docs/plan" / (tower + "-evidence")
    photos = {
        int(k): v
        for k, v in json.loads(
            (folder / "observations.json").read_text(encoding="utf8")
        ).items()
    }
    reg = placement(
        json.loads((folder / "map.json").read_text(encoding="utf8"))["polys"]
    )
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
            [
                "git",
                "show",
                f"{BASELINE}:public/landmarks/{tower}-v{old_version}.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    current = (
        args.asset or ROOT / f"public/landmarks/{tower}-v{version}.ttlm.gz"
    ).read_bytes()
    offset = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def measure(data, delta):
        def projection(i, p, x, y, z):
            xy = project(photos[i]["size"], p[:7], x - delta.real, y - delta.imag, z)
            if len(p) > 7:
                xy[1] += p[7]
            return xy

        result = evaluate(
            data, poses, photos, test, projection, yaw=reg["yaw"], roof_column=True
        )
        for k, p in poses.items():
            if len(p) > 7:
                sample = result["images"][k]
                sample.update(
                    tip_errors(np.array(sample["tip"]), photos[k], p[2], cy=p[7])
                )
        vertices, _, _ = mesh_edges(data)
        roof = vertices[vertices[:, 2] >= 328.899, :2]
        result["roofCenterENU"] = ((roof.min(0) + roof.max(0)) / 2).round(5).tolist()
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
