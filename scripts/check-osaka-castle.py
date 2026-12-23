"""大阪城天守阁。以屋脊与檐角求相机，复核两版 TTLM 外轮廓与最高可见金鯱。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate
from osaka_profile import EAVES, GABLES, PLINTH, RIDGE, WALLS
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/osaka-castle-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [140, 52]
TEST = [108, 17, 91]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    old = np.array([135.525863838, 34.687266594])
    factor = np.array([91636, 110935])
    centres = []
    angles = []
    for part in features:
        if part["tile"]["y"] != 6507 or part["hide"] or part["height"] not in (15, 19, 22, 30):
            continue
        path = (np.array(part["geometry"]["coordinates"][0]) - old) * factor
        centres.append(path[:-1].mean(0))
        sides = np.diff(path @ [1, 1j])
        angles.append(np.angle(np.mean((sides / abs(sides)) ** 4), deg=True) / 4)
    delta = np.mean(centres, axis=0)
    longitude, latitude = (old + delta / factor).round(9)
    return {
        "yaw": round(float(np.mean(angles)), 2),
        "angles": np.round(angles, 4).tolist(),
        "delta": delta.round(5).tolist(),
        "latitude": latitude,
        "longitude": longitude,
    }


def controls(i):
    # 正面、背面及侧面的边角按照片从左至右编号。侧面只用东西对称的上部。
    main = GABLES[1, 0][0]
    upper = GABLES[3, 0][0]
    points = {
        "a": (0, -6, RIDGE),
        "k": (0, 6, RIDGE),
        "b": (0, -EAVES[2][1] + upper[3], upper[2]),
        "c": (0, -EAVES[0][1] + main[3], main[2]),
        "d": (WALLS[0][0], -WALLS[0][1], PLINTH),
    }
    for j, (x, y, z) in enumerate(EAVES, 1):
        for name, s, t in [("l", -1, -1), ("r", 1, -1), ("t", 1, 1)]:
            points[name + str(j)] = (x, s * y, z) if i == 52 else (s * x, t * y, z)
        if j in (2, 4):
            g = GABLES[j, 1][0]
            points["w" + str(j)] = (x - g[3], 0, g[2])
    xyz = np.array([points[k] for k in PHOTOS[i]["controls"]])
    if i == 91:
        xyz[:, :2] *= -1
    return xyz.T


def project(i, p, x, y, z):
    d, eye, f, pan, tilt, roll, cy, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = PHOTOS[i]["size"]
    return np.array([screen.real + w / 2, screen.imag + h / 2 + cy])


def fit(i):
    im = PHOTOS[i]
    prior = np.array(im["initial"])
    xyz = controls(i)
    obs = np.array(list(im["controls"].values()))

    # 主点固定画面中心。相机水平距离、眼高、焦距像素、三轴姿态及绕楼角度为未知数。
    def difference(p):
        return project(i, np.insert(p, 6, 0), *xyz).T - obs

    def residual(p):
        return np.r_[difference(p).ravel() * prior[0] / prior[2], (p - prior) / [90, 4, 1200, 20, 15, 4, 15]]

    res = least_squares(
        residual,
        prior,
        bounds=([45, -15, 1000, -60, -15, -15, -200], [800, 15, 12000, 60, 50, 15, 200]),
        loss="soft_l1",
        f_scale=0.5,
    )
    if not res.success:
        raise RuntimeError(i)
    return np.insert(res.x, 6, 0), round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/osaka-castle-v2.ttlm.gz")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    reg = placement()
    fits = {k: fit(k) for k in PHOTOS}
    poses = {k: p for k, (p, _) in fits.items()}
    report = dict(
        **reg,
        training=TRAIN,
        validation=TEST,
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
                "1188daf75815a040042d6ed08b934506d3b4177d:public/landmarks/osaka-castle-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    # 对 v1 仅换回同一原点。保留其几何、朝向与放置误差，两版的石垣底同为零。
    delta = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def before(i, p, x, y, z):
        return project(i, p, x - delta.real, y - delta.imag, z)

    report["v1"] = evaluate(old, poses, PHOTOS, TEST, before, yaw=reg["yaw"], skyline=True)
    report["v2"] = evaluate(
        args.asset.read_bytes(), poses, PHOTOS, TEST, project, yaw=reg["yaw"], skyline=True
    )
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
