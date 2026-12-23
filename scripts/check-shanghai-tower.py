"""上海中心的地图分层定位、凹槽朝向拟合和独立实拍复核。"""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from landmark_photo import evaluate, tip_errors
from scipy.optimize import least_squares
from shanghai_profile import BELTS, CORNER, HALF, HEIGHT, OFFSET, PLAN, D, R, transform

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "docs/plan/shanghai-tower-evidence"
IMAGES = {int(k): v for k, v in json.loads((DIR / "observations.json").read_text(encoding="utf8")).items()}
TRAIN = [10, 46]
TEST = [20, 28, 47]
# 旧版锚点和塔址纬度处 WGS84 局部比例，经纬度顺序。
ORIGIN = np.array([121.50132179260254, 31.235511180721932])
SCALE = np.array([95270, 110873])


def unit(degrees):
    return np.exp(1j * np.radians(degrees))


def metres(lonlat):
    return ((lonlat - ORIGIN) * SCALE) @ [1, 1j]


def xy(q):
    return np.array([q.real, q.imag])


def fit_section(poly):
    # 按相同弧长间隔取样，拟合三个大弧和三个小圆角，凹槽及地图棱角按软损失处理。
    v = metres(poly["geometry"]["coordinates"][0])
    s = np.r_[0, np.cumsum(abs(np.diff(v)))]
    q = np.interp(np.arange(120) * s[-1] / 120, s, v)
    z = (poly["base"] + poly["height"]) / 2
    transition = np.angle(OFFSET + CORNER * np.exp(1j * HALF))

    def residual(params):
        x, y, scale, deg = params
        local = (q - x - 1j * y) * unit(-deg)
        angle = abs((np.angle(local) + np.pi / 3) % (2 * np.pi / 3) - np.pi / 3)
        u = abs(local) * np.exp(1j * angle)
        return np.where(
            angle <= transition,
            abs(u - scale * OFFSET) - scale * CORNER,
            abs(u * unit(-60) + scale * D) - scale * R,
        )

    # 地图轮廓的 V 口自西南转向西北，选择相应的 120° 分支。
    fit = least_squares(residual, [-5, 5, 1 - 0.0008 * z, -140 - z * 120 / HEIGHT], loss="soft_l1")
    return [z, *fit.x, np.sqrt(np.mean(fit.fun**2))]


def projection(pose, u, z):
    d, el, f, az, tilt, roll, cy = pose
    x, y, z = u.real, d + u.imag, z - el
    a, b, c = np.radians([az, tilt, roll])
    right = x * np.cos(a) - y * np.sin(a)
    forward = x * np.sin(a) + y * np.cos(a)
    up = z * np.cos(b) - forward * np.sin(b)
    m = f / (forward * np.cos(b) + z * np.sin(b))
    return np.array([m * (right * np.cos(c) - up * np.sin(c)), cy - m * (up * np.cos(c) + right * np.sin(c))])


def camera(img, axis):
    return metres(img["camera"][::-1]) - axis


def fit_camera(img, axis):
    # 用环带标高、可见中点和近侧平均半径估计姿态，允许原图裁切或透视校正引起主点偏移。
    d = abs(camera(img, axis))
    w, h = img["size"]
    k, ys, xs = np.array(img["controls"]).T
    z = np.array(BELTS)[k - 1]
    u = -44j * np.array([abs(transform(v)) for v in z])

    def err(p):
        x, y = projection(p, u, z)
        return np.r_[
            (y + h / 2 - ys) / (0.0028 * h),
            (x + w / 2 - xs) / (0.004 * h),
            (p[0] - d) / 50,
            (p[1] - 5) / 9,
            p[5] / 3,
            p[6] / (0.25 * h),
        ]

    return least_squares(err, [d, 4, d * h / 650, 0, 17, 0, 0], loss="soft_l1").x


def registration():
    parts = json.loads((DIR / "map.json").read_text(encoding="utf8"))["polys"]
    fits = np.array([fit_section(p) for p in parts if p["height"] <= 588])
    axis = xy_to_complex(np.median(fits[:, 1:3], axis=0))
    yaw0 = np.median(fits[:, 4] + 120 * fits[:, 0] / HEIGHT)
    poses = {i: fit_camera(img, axis) for i, img in IMAGES.items()}
    angles = {i: np.angle(camera(img, axis), deg=True) for i, img in IMAGES.items()}

    def groove_error(yaw):
        residual = []
        z = np.arange(0.0, HEIGHT + 1)
        for i in TRAIN:
            img = IMAGES[i]
            w, h = img["size"]
            # 取 V 形两侧端点的中线，在照片中按标出的行号求水平位置。
            u = PLAN[0].real * np.array([transform(v) for v in z]) * unit(yaw - 90 - angles[i])
            x, y = projection(poses[i], u, z)
            a, b = np.array(img["groove"]).T
            residual.extend((np.interp(b, y[::-1] + h / 2, x[::-1] + w / 2) - a) / (0.004 * h))
        return np.array(residual)

    yaw = round(
        float(
            least_squares(
                lambda a: np.r_[groove_error(a[0]), (a[0] - yaw0) / 12],
                [yaw0],
                bounds=(yaw0 - 30, yaw0 + 30),
                loss="soft_l1",
            ).x[0]
        ),
        2,
    )
    return axis, yaw, fits, yaw0, poses, angles


def xy_to_complex(v):
    return complex(*v)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--asset", type=Path, default=ROOT / "public/landmarks/shanghai-tower-v2.ttlm.gz")
    parser.add_argument("--placement", action="store_true")
    args = parser.parse_args()
    axis, yaw, fits, yaw0, poses, angles = registration()
    # 维持两版共用的推算锚点。把拟合得到的塔轴偏移转回 Blender 本地坐标。
    centre = -axis * unit(-yaw)
    lon, lat = ORIGIN
    result = {
        "yaw": yaw,
        "axis": xy(axis).round(5).tolist(),
        "mapYaw": round(float(yaw0), 2),
        "center": xy(centre).round(6).tolist(),
        "latitude": lat,
        "longitude": lon,
        "sections": fits.round(4).tolist(),
        "training": TRAIN,
        "validation": TEST,
        "poses": {k: v.round(7).tolist() for k, v in poses.items()},
        "observerENU": {k: round(float(v), 6) for k, v in angles.items()},
    }
    if args.placement:
        print(json.dumps(result))
        return
    before = (
        args.baseline.read_bytes()
        if args.baseline
        else subprocess.check_output(
            [
                "git",
                "show",
                "f905a3e47bbd72acf00394bc18e66f15f7a828a7:public/landmarks/shanghai-tower-v1.ttlm.gz",
            ],
            cwd=ROOT,
        )
    )

    def project(i, p, e, n, z):
        a = (e + 1j * n - axis) * unit(-90 - angles[i])
        x, y = projection(p, a, z)
        w, h = IMAGES[i]["size"]
        return np.array([x + w / 2, y + h / 2])

    result["v1"] = evaluate(before, poses, IMAGES, TEST, project, skyline=True)
    result["v2"] = evaluate(args.asset.read_bytes(), poses, IMAGES, TEST, project, skyline=True)
    result["aim"] = {
        i: tip_errors(project(i, p, 0, 0, HEIGHT), IMAGES[i], p[2], cy=p[6]) for i, p in poses.items()
    }
    report = json.dumps(result, indent=2)
    if args.output:
        args.output.write_text(report + "\n", encoding="utf8", newline="\n")
    else:
        print(report)


if __name__ == "__main__":
    main()
