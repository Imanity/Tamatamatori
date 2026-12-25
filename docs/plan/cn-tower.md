# 多伦多加拿大国家电视塔（CN 塔） v2 · Blender 建模与实拍复核

2026-12-24，第十四座存量地标，用户已确认提交。沿用 `cn-tower` 和 553.3 m 总高。**Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

新版把下段做成独立的三翼与核心筒，主观景舱分出白色微波罩、玻璃带和外挑步道。塔上段重建了上层观景台和阶梯天线。网页资源缩小约 81%。五张复核照的外缘偏差中位数都下降了，塔尖改善很小。

## 位置与轮廓

| 版本 | 纬度 | 经度 | 塔尖中心相对各自推算目标的水平偏移 |
| --- | ---: | ---: | --- |
| v1 | 43.642593936 | -79.387087553 | 东 5.7 cm，北 1.7 cm |
| v2 | 43.64258874 | -79.38708687 | 小于 1 mm |

- [地图摘录](cn-tower-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，z14/4578/5980 与 z14/4579/5980，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。在塔心瓦片取高度 338、360、440、457、553 m 的五个分部外接矩形中点平均为塔轴。用三个 330 m 翼部轮廓中点相对塔心的方向取三倍角平均，第一翼朝东偏北 43.32°。旋转 120° 形状相同。
- 新锚点向东移 0.06 m、向南移 0.58 m。按地标 ID 再次推算时采用新位置。既有机位坐标不变。表中偏移从成品最高点的水平包围盒读出，反映模型与推算目标的内部一致性。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/cn-tower.json)保留 24 m 匹配半径和两个瓦片各 11 个分部 ID。缓冲区会重复包含相同轮廓，匹配时核对瓦片、ID、高度、底高和位置。各瓦片命中 13 片，保留全部 4 片 5 m 低层结构。Mapterhorn 在塔心约 79.37 m，周边 30 m 内抽样约 79–81.29 m。基础在 Blender 内向下延伸 2 m，与转换深度一致，地面按地形近似。

## 形体资料和建模

- [CN Tower 官网](https://www.cntower.ca/plan-your-visit/at-the-tower/common-questions)给出 553.33 m 总高，项目沿用原来的 553.3 m。[楼层说明](https://www.cntower.ca/explore-the-tower)列出上层观景台 447 m。三翼截面参考[混凝土结构论文](https://selfranga-prod11.ethz.ch/cntmng?bot=1&pid=bse-cr-001%3A1976%3A10%3A%3A1410#page=36)和底部地图轮廓。微波罩的圆角剖面参考[更换工程案例](https://doczz.net/doc/1828031/a-case-study--the-replacement-of-the-cn-tower-radome)的直径 42.1 m、高度 7.8 m。
- 下段按不同高度的六角筒、三条混凝土翼和电梯面放样。主舱、上层观景台和收分天线用回转截面。对照时标的是舱体可见部分中心，和访客站立楼层存在高度差。墙厚、轨道间距、设备架及天线收分按外观估计。
- [Blender 脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/cn-tower.py)从米制参数生成模型，未导入旧网格、Google 街景、实拍贴图或内装。旧版 [zayshaa 的 CN Tower](https://sketchfab.com/3d-models/cn-tower-532b6478637c4f6894d9070719a45aaa) 采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，经去材质、缩放和定位，本轮用其已发布几何作对照。

## 照片对照

[观测数据](cn-tower-evidence/observations.json)记录照片页面、署名、协议、原图哈希、像素标注和相机初值。原图仅在本地使用。用两张校准图调整观景舱及翼部收分，复核照片不计入校准组。通过横测线处的颜色变化定位边缘，并人工检查干扰物。细杆与主体之间有空隙时，最外侧可见杆件也计入轮廓。

以微波罩中心、上观景舱可见部分中心、天线第一处明显收窄带为控制点，局部高度分别取 334.3、444.8、490.2 m。三个控制点同轴，无法约束相机绕塔方位。20、75、108 用照片记录坐标估计距离和方位，其余保留目测方位先验。拟合距离、视点高度、像素焦距与视角。两版使用同一台拟合相机，保留相对位置和朝向差。塔尖和测线外缘不用于解算相机。控制点与新版几何相关，可能使比较偏向新版。

| 用途 | 照片、作者与授权 | 测线 | 外缘中位数 v1 → v2（px） | 塔尖 v1 → v2（px） |
| --- | --- | ---: | ---: | ---: |
| 校准 | [远景校准 0](https://commons.wikimedia.org/wiki/File:CN_Tower_-_Toronto,_Ontario_2024-06-12.jpg) · Ryan Hodnett · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 31 | 8.69 → 3.12 | 15.97 → 16.03 |
| 校准 | [仰拍校准 42](https://commons.wikimedia.org/wiki/File:CN_Tower_from_BMO_buildings.jpg) · Jason Zhang · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 29 | 20.05 → 18.51 | 105.55 → 100.15 |
| 复核 | [西侧天际线 20](https://commons.wikimedia.org/wiki/File:Toronto_Skyline,_2023-09-23.jpg) · Crisco 1492 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 32 | 4.24 → 1.62 | 7.58 → 7.75 |
| 复核 | [街道远眺 37](https://commons.wikimedia.org/wiki/File:View_of_Toronto_Skyline_from_McCaul_St.jpg) · Iamnoone069 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 31 | 5.73 → 1.66 | 7.95 → 5.61 |
| 复核 | [蓝调时刻 75](https://commons.wikimedia.org/wiki/File:CN_Tower_-_Toronto,_Ontario,_Canada_-_August_10,_2015_-_panoramio.jpg) · Giorgio Galeotti · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 32 | 6.95 → 3.15 | 11.77 → 15.46 |
| 复核 | [观景舱近景 89](https://commons.wikimedia.org/wiki/File:CNTowerTop7.jpg) · Raysonho @ Open Grid Scheduler / Grid Engine · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 30 | 24.02 → 15.48 | 9.5 → 7.88 |
| 复核 | [湖心岛 108](https://commons.wikimedia.org/wiki/File:Toronto_Islands_Laslovarga_(1).JPG) · Laslovarga · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 32 | 3.34 → 1.56 | 2.48 → 2.57 |

[复算结果](cn-tower-evidence/calibration.json)使用网页 TTLM 三角形的投影。下表只统计复核图，单位为各图原始像素，按偏差绝对值汇总。

| 误差 | 样本量 | 中位数 v1 → v2 | 95 分位 v1 → v2 |
| --- | ---: | ---: | ---: |
| 外缘水平偏差 | 314 个端点 | 5.45 → 2.27 | 46.32 → 26.09 |
| 同一行宽度偏差 | 157 条横测线 | 9.6 → 3.42 | 94.94 → 49.04 |
| 塔尖二维偏差 | 5 张图 | 7.95 → 7.75 | 11.32 → 13.94 |

照片 20、75、108 的塔尖偏差分别增大 0.17、3.69、0.09 px，塔尖 95 分位也增大。仰拍校准图 42 的塔尖偏差仍达 100.15 px。高仰角时小观景舱和微波罩的可见中心难以准确估读。各图分辨率、裁切和透视不同，未校正镜头畸变，叠图也未计算前景遮挡。结果适合检查这些角度下的外形，无法验证绝对地理位置、天体对齐或所有焦段的实景精度。

## 浏览器画面

Windows Chrome、RTX 5070 Ti、ANGLE Direct3D 11，运行 Pages 子路径构建。各行两版使用相同位置、时间、镜头和朝向，全画幅 3∶2 竖幅。[GPU 记录](cn-tower-evidence/gpu.json)保存机位参数、加载状态与截图。机位仅为测试设置，未核实可达性。多个视角的塔底被附近建筑挡住。近地和东南侧视角可观察三翼。

| 方向或构图 | 离地（m） | 焦距（mm） | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 湖面 | 6 | 121 | [v1](cn-tower-evidence/v1-lake.jpg) | [v2](cn-tower-evidence/lake.jpg) |
| 南侧 | 3 | 34 | [v1](cn-tower-evidence/v1-west.jpg) | [v2](cn-tower-evidence/west.jpg) |
| 体育场 | 38 | 104 | [v1](cn-tower-evidence/v1-bmo.jpg) | [v2](cn-tower-evidence/bmo.jpg) |
| Puente de Luz | 12 | 51 | [v1](cn-tower-evidence/v1-park.jpg) | [v2](cn-tower-evidence/park.jpg) |
| 港区 | 85 | 156 | [v1](cn-tower-evidence/v1-port.jpg) | [v2](cn-tower-evidence/port.jpg) |
| 近地仰拍 | 2 | 16 | [v1](cn-tower-evidence/v1-low.jpg) | [v2](cn-tower-evidence/low.jpg) |
| 观景舱 | 6 | 665 | [v1](cn-tower-evidence/v1-face.jpg) | [v2](cn-tower-evidence/face.jpg) |
| 天线 | 6 | 472 | [v1](cn-tower-evidence/v1-crown.jpg) | [v2](cn-tower-evidence/crown.jpg) |
| 东南侧 | 92 | 15 | [v1](cn-tower-evidence/v1-east.jpg) | [v2](cn-tower-evidence/east.jpg) |
| 远景 | 104 | 221 | [v1](cn-tower-evidence/v1-far.jpg) | [v2](cn-tower-evidence/far.jpg) |

[导入湖面机位](cn-tower-evidence/lake-shot.json)。已在最终构建打开分享链接并确认加载 v2，另核对了 [390 × 844 窄屏](cn-tower-evidence/mobile.jpg)与[拦截模型下载时的回退](cn-tower-evidence/fail.jpg)。未验实体手机、其他浏览器或每帧耗时。

## 复现

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- cn-tower
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-tower-photos.py cn-tower
```

- Blender 5.3.1 在 `.cache/cn/` 生成工程和 GLB。[复算脚本](../../scripts/check-tower-photos.py)使用 NumPy、SciPy 和仓库中的标注。浅克隆可用 `--baseline` 指向[旧版资产](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/cn-tower-v1.ttlm.gz)，转换暂存文件可用 `--asset .cache/landmarks/staging/cn-tower/model.ttlm.gz`。
- 原始 GLB 为 21,256 面。省略细栏杆和部分横撑后，[网页成品](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/cn-tower-v2.json)为 13,526 顶点、14,008 面、164,284 B，旧版 39,801 面、854,570 B。排除细节后输入与成品的六方向 CPU 轮廓交并比均为 1，重复生成 GLB、网页资产和校准 JSON 的哈希一致。
- 559 项检查通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径与本地构建均通过。
