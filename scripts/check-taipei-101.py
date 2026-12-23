"""台北 101。由如意、钱纹与针座定相机，核对实际 TTLM 的外缘和塔尖。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate
from scipy.optimize import least_squares
from taipei_profile import COIN_D, COIN_Z, COLLAR, MODULE, RUYI_D, RUYI_Z

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/taipei-101-evidence"
PHOTOS = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [1, 23]
TEST = [2, 13, 56]


def placement():
    features = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    old = np.array([121.564797225, 25.033669764])
    factor = np.array([100924, 110773])

    def path(height):
        part = next(p for p in features if p["height"] == height and not p["hide"])
        return (np.array(part["geometry"]["coordinates"][0]) - old) * factor

    # 三个同心上部构件取外接矩形中点，避免抽稀后的不规则顶点密度带偏针尖。
    centers = []
    for h in (439, 448, 508):
        p = path(h)
        centers.append((p.min(axis=0) + p.max(axis=0)) / 2)
    delta = np.mean(centers, axis=0)
    longitude, latitude = (old + delta / factor).round(9)
    # 只取近方形楼层的长边，按长度加权且消除四重对称。
    edges = np.concatenate([np.diff(path(h) @ [1, 1j]) for h in (337, 386, 439)])
    long = edges[abs(edges) > 10]
    yaw = np.angle(np.sum(abs(long) * (long / abs(long)) ** 4), deg=True) / 4
    return {
        "yaw": round(float(yaw), 2),
        "delta": delta.round(5).tolist(),
        "latitude": latitude,
        "longitude": longitude,
        "centerSpread": round(float(np.max(np.linalg.norm(centers - delta, axis=1))), 4),
    }


def controls(i):
    im = PHOTOS[i]
    xyz = [(0, 0, COLLAR)]
    obs = [im["collar"]]
    for j, pair in enumerate(im["marks"]):
        z = RUYI_Z - MODULE * j
        xyz.append((0, -RUYI_D, z))
        obs.append(pair[:2])
        if len(pair) == 4:
            xyz.append((RUYI_D, 0, z))
            obs.append(pair[2:])
    if "coin" in im:
        xyz.append((0, -COIN_D, COIN_Z))
        obs.append(im["coin"][0])
        if len(im["coin"]) == 2:
            xyz.append((COIN_D, 0, COIN_Z))
            obs.append(im["coin"][1])
    xyz = np.array(xyz)
    if i == 13:
        xyz[:, :2] *= -1
    return xyz.T, np.array(obs)


def project(i, p, x, y, z):
    d, eye, f, pan, tilt, roll, theta = p
    a, b, c, g = np.radians([pan, tilt, roll, theta])
    plan = (x + 1j * y) * np.exp(-1j * g) + 1j * d
    horizontal = plan * np.exp(1j * a)
    vertical = (horizontal.imag + 1j * (z - eye)) * np.exp(-1j * b)
    screen = (horizontal.real - 1j * vertical.imag) * np.exp(-1j * c) * f / vertical.real
    w, h = PHOTOS[i]["size"]
    return np.array([screen.real + w / 2, screen.imag + h / 2])


def fit(i):
    prior = np.array(PHOTOS[i]["initial"])
    xyz, obs = controls(i)

    def difference(p):
        return project(i, p, *xyz).T - obs

    def residual(p):
        # 控制点约半米的量测容差，距离与焦距使用宽松初值。未使用塔尖和横测线。
        return np.r_[
            difference(p).ravel() / (prior[2] / prior[0] * 0.47),
            (p - prior) / [prior[0] * 0.25, 10, prior[2] * 0.18, 6, 7, 3, 4],
        ]

    res = least_squares(
        residual, prior, bounds=([100, -15, 500, -40, -20, -15, -185], [9900, 400, 90000, 40, 70, 15, 185])
    )
    if not res.success:
        raise RuntimeError(i)
    return res.x, round(float(np.sqrt(np.mean(difference(res.x) ** 2))), 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/taipei-101-v2.ttlm.gz")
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
                "1dabb9b9c93ab983f60ccd1cee3b0ee4e33a7553:public/landmarks/taipei-101-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )
    # 对 v1 仅换回同一原点。保留其几何、朝向与放置误差，两版的塔底同为零。
    delta = complex(*reg["delta"]) * np.exp(-1j * np.radians(reg["yaw"]))

    def before(i, p, x, y, z):
        return project(i, p, x - delta.real, y - delta.imag, z)

    report["v1"] = evaluate(old, poses, PHOTOS, TEST, before, yaw=reg["yaw"])
    report["v2"] = evaluate(args.asset.read_bytes(), poses, PHOTOS, TEST, project, yaw=reg["yaw"])
    output = json.dumps(report, indent=2)
    if args.output:
        args.output.write_text(output + "\n", encoding="utf8", newline="\n")
    else:
        print(output)


if __name__ == "__main__":
    main()
