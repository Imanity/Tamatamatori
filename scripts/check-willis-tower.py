"""威利斯大厦退台定位和屋顶实拍复核。两版共用同一次相机拟合。"""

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
    origin = np.array([-87.635868344, 41.878887])
    factor = np.array([83000, 111080])

    def rings(id):
        for part in polys:
            if part["id"] == id:
                yield (
                    np.array(part["geometry"]["coordinates"][0][:-1]) - origin
                ) * factor

    # 同号基座还包括两条碎片。长边按四倍角平均，消除矩形四边的方向差。
    base = min(rings(173713230), key=lambda a: abs(a.mean(0) @ [1, 1j]))
    sides = (base - np.roll(base, 1, 0)) @ [1, 1j]
    yaw = np.angle(sum(sides**4), deg=True) / 4
    west, east = sorted(rings(2339181410), key=lambda a: a[:, 0].mean())
    delta = west.mean(0)
    lon, lat = (origin + delta / factor).round(8)
    return {
        "latitude": lat,
        "longitude": lon,
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
        "mastSpacing": round(float(np.linalg.norm(east.mean(0) - delta)), 2),
    }


def fit(photo):
    prior = np.array(photo["initial"], dtype=float)
    d, h, f = prior[:3]
    sigma = [d * 0.19, max(1.5, h * 0.04), f * 0.21, 8, 9, 4, 12]
    # 建筑摄影常有移轴或裁剪，部分机位允许主点沿竖直方向移动。
    # 全部照片只从控制点拟合相机，独立测线和顶缘不参与优化。
    if len(prior) > 7:
        sigma.append(photo["size"][1] * 0.15)
    noise = max(2.0, 0.57 * f / d)
    xyz = np.array(photo["nodes"]).T
    observations = photo["marks"]

    def error(p):
        measured = (
            project(photo["size"], p[:7], *xyz).T
            + [0, p[7] if len(p) > 7 else 0]
            - observations
        )
        return measured.ravel()

    solution = least_squares(
        lambda p: np.r_[error(p) / noise, (p - prior) / sigma],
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


def panorama_check(photo, reg, tips):
    # 全景图只比较两尖端的相对位置。用主屋面东南角和 66 层西南角
    # 标定这一小段的水平、垂直角比例，不假定整幅拼接照是针孔投影。
    camera = (photo["longitude"] - reg["longitude"]) * 83000 + 1j * (
        photo["latitude"] - reg["latitude"]
    ) * 111080

    def angles(x, y, z):
        ray = complex(x, y) - camera
        return np.array([-np.angle(ray), -np.arctan2(z - photo["eye"], abs(ray))])

    def mark(x, y, z, u, v):
        enu = complex(x, y) * np.exp(1j * np.radians(reg["yaw"]))
        return angles(enu.real, enu.imag, z), np.array([u, v])

    (a, p), (b, q) = (mark(*row) for row in photo["controls"])
    scale = (p - q) / (a - b)
    west, east = [angles(*point) for point in tips]
    predicted = (east - west) * scale
    observed = np.subtract(photo["east"], photo["west"])
    return {
        "observed": observed.round(2).tolist(),
        "predicted": predicted.round(2).tolist(),
        "residual": (predicted - observed).round(2).tolist(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    tower = "willis-tower"
    old_version, version = 1, 3
    train = [331, 307]
    test = [291, 0, 8, 318, 65, 199, 173]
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
    panorama = json.loads((folder / "panorama.json").read_text(encoding="utf8"))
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

        result = evaluate(data, poses, photos, test, projection, yaw=reg["yaw"])
        for k, p in poses.items():
            if len(p) > 7:
                sample = result["images"][k]
                sample.update(
                    tip_errors(np.array(sample["tip"]), photos[k], p[2], cy=p[7])
                )
        vertices, _, _ = mesh_edges(data)
        tips = []
        # 旧版也换到新锚点的 ENU，保留两版天线高度、间距及自身偏移。
        shift = reg["delta"] if delta else [0, 0]
        for part in (
            vertices[vertices[:, 0] < shift[0] + 13.5],
            vertices[vertices[:, 0] >= shift[0] + 13.5],
        ):
            head = part[part[:, 2] > part[:, 2].max() - 0.001]
            tips.append((head.max(0) + head.min(0)) / 2)
        result["tipENU"] = tips[0][:2].round(5).tolist()
        result["secondTip"] = tips[1].round(5).tolist()
        result["panorama"] = panorama_check(panorama, reg, np.array(tips) - [*shift, 0])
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
