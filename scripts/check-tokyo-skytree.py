"""东京晴空塔水平定位与同相机实拍复核。依赖 NumPy 和 SciPy。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, landmark_file, tip_errors
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[1]
folder = root / "docs/plan/skytree-v2-evidence"
images = {int(i): d for i, d in json.loads((folder / "observations.json").read_text(encoding="utf8")).items()}
train = [1, 4]
test = [2, 6]


def registration():
    # 只取 PLATEAU 目标截面，不读旧社区模型的几何尺寸。30 m 西南角混入裙房。
    sections = json.loads(
        (root / "docs/plan/skytree-evidence/section-registration.json").read_text(encoding="utf8")
    )["sections"]
    data = {q["z"]: np.array(q["target"]) for q in sections}
    rings = {100: [3, 5, 0], 200: [5, 9, 0]}
    axis = np.exp(2j * np.pi * np.arange(3) / 3)
    tips = {z: (data[z][idx] @ [1, 1j]) for z, idx in rings.items()}
    yaw = round(float(np.angle(sum(np.vdot(axis, pts) for pts in tips.values()), deg=True)), 2)
    # 截面为外轮廓，用主弦半径修正至最外侧，报告到三个角点的均方根距离。
    errors = {}
    for z, pts in tips.items():
        radius = (68 / np.sqrt(3)) * (1 - z / 315) + 15.24 * z / 315 + 0.99 - 0.46 * z / 250
        corners = radius * np.exp(1j * np.radians(yaw)) * axis
        errors[z] = round(float(np.sqrt(np.mean(abs(pts - corners) ** 2))), 2)
    return yaw, errors


def proj(i, p, x, y, z):
    d, h, f, az, tilt, roll = p
    w, H = images[i]["size"]
    a, b, c = np.radians([az, tilt, roll])
    z = z - h
    u = (d + y) * np.cos(a) + x * np.sin(a)
    xx = x * np.cos(a) - (d + y) * np.sin(a)
    yy = z * np.cos(b) - u * np.sin(b)
    m = f / (u * np.cos(b) + z * np.sin(b))
    return np.array(
        [w / 2 + m * (xx * np.cos(c) - yy * np.sin(c)), H / 2 - m * (yy * np.cos(c) + xx * np.sin(c))]
    )


def project(i, pose, e, n, z):
    theta = np.radians(images[i]["observerENU"])
    return proj(i, pose, n * np.cos(theta) - e * np.sin(theta), -e * np.cos(theta) - n * np.sin(theta), z)


# 控制点为 [标高, 靠相机一侧的水平偏移, x, y]。两张复核照片均不使用塔顶、宽度来估相机。
def pose(i):
    p0 = images[i]["prior"]
    s = {1: 3, 4: 9, 2: 2, 6: 3}[i]
    z, r, x, y = np.array(images[i]["controls"]).T

    def err(p):
        return np.r_[
            ((proj(i, p, 0, -r, z) - [x, y]) / s).ravel(),
            (p[0] - p0[0]) / {1: 12, 4: 22, 2: 50, 6: 400}[i],
            (p[1] - p0[1]) / {1: 5, 4: 5, 2: 14, 6: 35}[i],
            (p[2] - p0[2]) / (0.11 * p0[2]),
            p[5] / 2,
        ]

    return least_squares(err, p0, loss="soft_l1").x


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--asset", type=Path, default=landmark_file("tokyo-skytree"))
    args = parser.parse_args()
    yaw, rms = registration()
    poses = {i: pose(i) for i in train + test}
    baseline = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            ["git", "show", "dcc61bff1016c7ee79699e6d9c98ccb1b57d2a02:public/landmarks/skytree-v1.ttlm.gz"],
            cwd=root,
        )
    )
    result = {
        "yaw": yaw,
        "cornerRmsMetres": rms,
        "training": train,
        "validation": test,
        "poses": {i: p.round(6).tolist() for i, p in poses.items()},
        # 推算瞄准轴心标高，两版相同。另列与照片可见顶缘的差，避免混同网格外轮廓。
        "axis634": {i: tip_errors(project(i, p, 0, 0, 634), images[i], p[2]) for i, p in poses.items()},
        "v1": evaluate(baseline, poses, images, test, project, rim=True),
        "v2": evaluate(args.asset.read_bytes(), poses, images, test, project, rim=True),
    }
    report = json.dumps(result, indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf8", newline="\n")
    else:
        print(report)


if __name__ == "__main__":
    main()
