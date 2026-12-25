# 纽约大都会人寿大厦 v2

[200 Park Avenue](https://www.200parkavenue.com/) 在中央车站北侧。新版沿用 `metlife-building` 和 [246.3 m](https://www.skyscrapercenter.com/building/building/909) 的屋顶高度，推算目标移到八边形塔楼的屋顶中心。西南同机位的[旧版](metlife-building-evidence/v1-tower.jpg)与[新版](metlife-building-evidence/tower.jpg)可直接对照。

## 建模和定位

- [建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/metlife-building.py)从平面截面生成向北延伸的裙房、内收的铝板层、八边形办公层、两道凹入设备层、顶部百叶、字牌和屋面冷却设备。窗洞与预制板拼接，竖肋外凸。参考[立面与设备层资料](https://en.wikipedia.org/wiki/MetLife_Building#Facade)和下表三张建模照的窗格、折角及层间比例。现状侧标按 [SUMMIT 俯视照片](https://commons.wikimedia.org/wiki/File:MetLife_building_rooftop_view_from_The_SUMMIT_at_One_Vanderbilt.jpg)简化成两片色块，部分旧照片仍为星形标识。省略细天线、内装和站场结构。
- 新版由 Tamatamatori 原创，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 发布。许可不授予商标权。未使用外部模型、字体、照片纹理或 Google 街景素材。对照基线为 [NanoRay 的旧模型](https://sketchfab.com/3d-models/metlife-building-32d3a4a1810a4d64abb9547bb661f7f3)，授权与改动见[第三方说明](../../THIRD_PARTY_NOTICES.md)。
- [地图摘录](metlife-building-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，[ODbL](https://opendatacommons.org/licenses/odbl/1-0/)。在 246 m 塔楼轮廓上取两条长边的轴向平均，局部 +X 相对正东顺时针 28.99°。取转正后的外接矩形中心，得到 40.75341841° N、73.97672162° W。
- 旧版资源用基底外包框居中，推算轴与塔楼有偏移。新锚点向西 9.55 m、向南 17.79 m，总计约 20.19 m。按 v1 高 242.5 m 以上顶点的平面包围盒估算，屋顶本身的中心只移动约 1.02 m。地面高程仍由预览取样。
- 地图轮廓约 91.2 × 42.1 m。对照照片 75、90、91，结合设备层间距和两侧折角，取塔身约 98.2 × 43.7 m，正面中段宽 38.3 m，端面宽 27 m。按楼层外观分段，未逐层核对建筑图。裙房按地图近似。应用使用同一锚点的六个分组上色，保留一份下载、一条读数和一个推算目标。引擎未改动。

## 实拍复核

[相机与轮廓复算](../../scripts/check-metlife-building.py)读取[标注](metlife-building-evidence/observations.json)与两版 TTLM。对每张照片只拟合一次针孔相机，保留两版的摆放差。控制点取百叶下沿和设备层折角，公园大道两张照片的中段被挡，改取翼侧柱。用相同水平测线截两版塔身投影，避开前景遮挡的端点。近仰拍时低处裙房可越过相机平面，测线仅使用高度至少 40 m 的塔身边。平顶取同一列的可见屋顶线，按垂直误差记录在 `tipError` 中。

七张复核照共 82 条测线、164 个端点。[结果文件](metlife-building-evidence/calibration.json)按原图像素汇总，数值为绝对误差。三张建模照不参加汇总。

| 指标 | v1 中位数 | v2 中位数 | v1 P95 | v2 P95 |
| --- | ---: | ---: | ---: | ---: |
| 左右轮廓 | 34.27 | 6.32 | 68.13 | 27.63 |
| 同行楼宽 | 71.39 | 8.62 | 104.78 | 36.52 |
| 屋顶线 | 13.69 | 7.17 | 18.09 | 9.75 |

七张的左右轮廓中位数都下降。公园大道两张（8、35）的屋顶线误差增大。两张都被前楼遮住中段，折角和高度约束有限。照片 115 的拟合滚转约 11°，控制点均方根误差 7.9 px，结果受裁切和姿态估计影响较大。照片分辨率不同，控制点也依赖新模型的几何假设。人工选点和调整后复核有偏差，不能证明绝对定位、海拔或现场机位精度。

| Wikimedia Commons 原图和作者 | 许可 | 用途 | 测线数 | 轮廓中位数 v1 → v2（px） | 屋顶线 v1 → v2（px） |
| --- | --- | --- | ---: | ---: | ---: |
| [2 · Chris06](https://commons.wikimedia.org/wiki/File:2013_MetLife_Building_New_York.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 12 | 31.96 → 4.37 | 3.78 → 1.47 |
| [8 · Photograph by Mike Peel (www.mikepeel.net).](https://commons.wikimedia.org/wiki/File:At_New_York_City_2024_029.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 13 | 23 → 19.02 | 3.19 → 7.9 |
| [35 · Beyond My Ken](https://commons.wikimedia.org/wiki/File:Helmsley_and_Met_Life_Buildings.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 12 | 34.81 → 6.53 | 1.16 → 9.08 |
| [51 · Kidfly182](https://commons.wikimedia.org/wiki/File:Met_Life_Building_December_2022.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 12 | 45.78 → 4.1 | 14.28 → 5.67 |
| [54 · Kidfly182](https://commons.wikimedia.org/wiki/File:Met_Life_Building_January_2023_001.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 11 | 50.04 → 3.65 | 13.69 → 10.04 |
| [85 · Postdlf](https://commons.wikimedia.org/wiki/File:MetLife_Building_side.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 复核 | 11 | 11.44 → 7.77 | 18.48 → 6.01 |
| [115 · Trxr4kds at English Wikipedia](https://commons.wikimedia.org/wiki/File:MetLifeBuilding1a.JPG) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 复核 | 11 | 52.42 → 9.96 | 17.18 → 7.17 |
| [75 · David Shankbone](https://commons.wikimedia.org/wiki/File:MetLife_Building_by_David_Shankbone.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 建模 | 9 | 41.16 → 17.7 | 0.62 → 12.52 |
| [90 · Choinowski](https://commons.wikimedia.org/wiki/File:MetLife_Building.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 12 | 4.52 → 12.74 | 52.73 → 11.53 |
| [91 · JSquish](https://commons.wikimedia.org/wiki/File:MetLife_from_Empire_State_Building.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 建模 | 12 | 92.85 → 12.11 | 9.19 → 18.63 |

## 应用画面

[实机记录](metlife-building-evidence/gpu.json)使用 Chrome、RTX 5070 Ti、ANGLE D3D11 与 KeshikiEngine 0.4.0。12 对桌面画面都检查了同一机位、朝向、镜头、时刻、资源下载和加载状态。机位为合成测试点，未核实可达性。

| 方向 | 离地 m | 全画幅焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 北侧 | 26 | 64 | [v1](metlife-building-evidence/v1-north.jpg) | [v2](metlife-building-evidence/north.jpg) |
| 南侧 | 110 | 62 | [v1](metlife-building-evidence/v1-south.jpg) | [v2](metlife-building-evidence/south.jpg) |
| 东侧 | 195 | 46 | [v1](metlife-building-evidence/v1-east.jpg) | [v2](metlife-building-evidence/east.jpg) |
| 西侧 | 200 | 27 | [v1](metlife-building-evidence/v1-west.jpg) | [v2](metlife-building-evidence/west.jpg) |
| 西北 | 200 | 108 | [v1](metlife-building-evidence/v1-rock.jpg) | [v2](metlife-building-evidence/rock.jpg) |
| 西南 | 185 | 39 | [v1](metlife-building-evidence/v1-tower.jpg) | [v2](metlife-building-evidence/tower.jpg) |
| 正面字牌 | 146 | 86 | [v1](metlife-building-evidence/v1-crown.jpg) | [v2](metlife-building-evidence/crown.jpg) |
| 侧标 | 193 | 57 | [v1](metlife-building-evidence/v1-detail.jpg) | [v2](metlife-building-evidence/detail.jpg) |
| 裙房入口 | 6 | 14 | [v1](metlife-building-evidence/v1-low.jpg) | [v2](metlife-building-evidence/low.jpg) |
| 远景 | 71 | 168 | [v1](metlife-building-evidence/v1-far.jpg) | [v2](metlife-building-evidence/far.jpg) |
| 车站上方 | 153 | 29 | [v1](metlife-building-evidence/v1-roof.jpg) | [v2](metlife-building-evidence/roof.jpg) |
| 公园大道 | 190 | 38 | [v1](metlife-building-evidence/v1-avenue.jpg) | [v2](metlife-building-evidence/avenue.jpg) |

- 旧版近处裙房机位出现穿模，保留原画面。北侧绿顶、南侧投影和西北视角的前楼遮挡也保留。在地图摘录的 80 个可见建筑分部中，实际预览库替换了目标楼的 7 个多边形，另外 73 个保留。
- [390 × 844 窄屏](metlife-building-evidence/mobile.jpg)正常载入。单独[拦截精模请求](metlife-building-evidence/fail.jpg)后状态为 `failed`，回退到地图体块。最终 Pages 子路径构建经分享链接载入[西南机位](metlife-building-evidence/tower-shot.json)，画面与上表新版截图散列相同。未测实体手机、其他浏览器或每帧耗时。

## 复现

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- metlife-building
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-metlife-building.py
```

- Blender 5.3.1 在 `.cache/ml/` 输出工程和 GLB。[配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/metlife-building.json)保留 98,888 个顶点和 49,484 个三角形，压缩资源 565,258 B。旧版为 77,108 个三角形、1,081,953 B。两次生成的 GLB、TTLM 和校准 JSON 逐字节一致。
- 复算使用 NumPy 和 SciPy，无需联网下载照片。若本地没有基线提交，用 `--baseline` 指向[旧版资源](https://github.com/Imanity/Tamatamatori/blob/100b229dad6c884c370c3603c82b66f997015333/public/landmarks/metlife-building-v1.ttlm.gz)。
- 478 项检查中 477 项通过，Windows 符号链接检查按现有规则跳过。Pages 子路径和本地版构建通过。
