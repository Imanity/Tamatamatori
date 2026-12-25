# 芝加哥威利斯大厦 v3

**推算目标改到西天线正下方，最高点仍为 527 m。** 地标坐标向西移动约 27.5 m，旧模型的最高点本来就偏西，两版模型的西天线尖在地图上仅相差约 0.26 m。若用旧地标推算日月贴着天线尖的机位，建议重新推算。已保存的固定机位和拍摄角度不会自动修改。

[西南旧版](willis-tower-evidence/v1-tower.jpg) · [西南新版](willis-tower-evidence/tower.jpg) · [双天线](willis-tower-evidence/tips.jpg) · [玻璃观景箱](willis-tower-evidence/ledge.jpg) · [导入机位](willis-tower-evidence/tower-shot.json)

## 地图位置

- 沿用 `willis-tower`。从 41.878887° N、87.635868344° W 调到 41.87888028° N、87.63620004° W。旧坐标靠近东天线。取高 527 m 的两块地图分部各自轮廓顶点均值，投影间距约 27 m。选西侧一块作新锚点，向西 27.53 m、向南 0.75 m，距离 2 km 且位移垂直于视线时方位差约 0.79°。
- v1 的西天线尖相对旧锚点为东 −27.78 m、北 −0.80 m，v3 相对新锚点为 (0, 0)。两根天线仍共用一座地标，不能单独选东天线。地面沿用应用的地形高程，未实测地面和入口高差。
- [地图摘录](willis-tower-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt 的 14/4203/6089 瓦片，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。对基座主轮廓四边按边长四次方加权平均四倍角，局部 +X 从正东逆时针转 1.18°。地图中 200/205、260/265、355、442 m 等高度用于辨认分部。
- 按 KeshikiEngine 的实际覆盖规则，替换 17 块可见多边形，保留另 38 块，包括两个 10 m 低层分部的全部多边形。地图编号可重复，按多边形分别核对。

## 建模依据

- [Skydeck 教师指南](https://theskydeck.com/wp-content/uploads/2015/08/TeachersGuide-2015.pdf#page=8)给出九个边长 75 英尺的方筒。西北、东南筒止于 50 层，西南、东北筒到 66 层，南、北、东筒到 90 层，西筒和中央筒到主屋面。参考 [SkyscraperPage 整理的高度](https://skyscraperpage.com/b5/chicago/willis-tower)，三道退台和主屋面分别取 658、874、1,186、1,432 英尺。屋顶中央设备体按 [The Skyscraper Center](https://www.skyscrapercenter.com/building/willis-tower/169/) 的建筑高度 442.1 m 近似。
- [Blender 脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/willis-tower.py)按[普林斯顿大学结构资料](https://khan.princeton.edu/khanSears.html)布置 15 英尺柱距的深色竖肋和设备层百叶。西立面 103 层按 [The Ledge](https://theskydeck.com/plan-a-visit/the-ledge/) 加五个外伸 4.3 英尺的玻璃箱。六组几何分别设色，共用一个下载文件。层间距、屋顶设备、百叶、入口和天线构件简化，不模拟幕墙透射、反射或夜景灯光。
- 西天线按地标原有最高点 527 m，东天线取约 524.9 m。[西侧 ASR 1032959](https://www.fcc.report/ASR/1032959) 和[东侧 ASR 1032960](https://fccinfo.com/CMDProASRLookup.php?sASR=1032960&tabSearchType=ASR+Search)登记高度分别为 527.3 m、524.9 m。登记坐标间距超过主屋面长度，平面位置取自地图分部。天线高度为近似值。
- [2024 年 2 月](https://commons.wikimedia.org/wiki/File:Chicago_Skyline_from_Southgate_Market_Parking_Garage,_Canal_Street,_Near_West_Side,_Chicago,_IL_-_54193556966.jpg)和[同年 6 月](https://commons.wikimedia.org/wiki/File:Sears_Tower,_Wacker_Drive_and_Jackson_Boulevard,_Chicago,_IL_-_54190042480.jpg)的照片中西天线明显较短（w_lemay，[CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/)），只用于辨别历史状态。[2026 年 3 月报道](https://www.fox32chicago.com/video/fmc-x14rzo03e4uaqd1n.amp)及[施工方回顾](https://www.tvtechnology.com/insights/case-studies/big-lift-brings-dielectric-antennas-to-the-top-of-chicagos-willis-tower)记录了天线更换。按 8 月实拍制作双天线，不随拍摄日期切换历史外形。

## 实拍复核

[照片测点](willis-tower-evidence/observations.json) · [全景测点](willis-tower-evidence/panorama.json) · [计算脚本](../../scripts/check-willis-tower.py) · [逐图结果](willis-tower-evidence/calibration.json)

对每张照片用主屋面和退台转角拟合一台针孔相机。距离、眼高、焦距、角度采用近似初值和软约束，部分裁切或竖直线接近平行的照片允许主点竖向偏移。初值不是测绘机位。两版沿用同一个解，保留旧锚点与旧朝向的差。将下载资源中的三角形投影，与未参加拟合的水平测线左右端点和西天线尖比较。控制点本身依赖建筑尺寸，照片分辨率也不同，像素数仅用于同一批照片的新旧比较。

| 原图 | 作者与许可 | 原图像素 | 测线数 | 轮廓中位偏差 v1 → v3（px） | 西天线尖偏差 v1 → v3（px） |
| --- | --- | ---: | ---: | ---: | ---: |
| [331 · 东南建模](https://commons.wikimedia.org/wiki/File:Willis_Tower,_Chicago_September_2016-26.jpg) | Alvesgaspar · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 4242 × 6604 | 14 | 57.34 → 11.22 | 43.22 → 42.47 |
| [307 · 西侧建模](https://commons.wikimedia.org/wiki/File:Willis_Tower_4-1-22_(cropped_9_to_16).jpg) | Sea Cow · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 1028 × 1832 | 14 | 5.81 → 2.51 | 9.10 → 8.76 |
| [291 · 南环区](https://commons.wikimedia.org/wiki/File:Willis_(Sears)_Tower_from_South_Loop.jpg) | Beyond My Ken · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 1290 × 2048 | 14 | 20.84 → 0.96 | 23.98 → 24.34 |
| [0 · 东南远景](https://commons.wikimedia.org/wiki/File:KM_6167_sears_tower_august_2007_D.jpg) | Kelly Martin · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 1286 × 3857 | 14 | 36.84 → 2.03 | 27.53 → 27.95 |
| [8 · 东侧街景](https://commons.wikimedia.org/wiki/File:2004-08-16_800x2400_chicago_sears_tower.jpg) | J. Crocker · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 800 × 2400 | 13 | 15.55 → 1.81 | 15.73 → 15.94 |
| [318 · 湖滨](https://commons.wikimedia.org/wiki/File:Willis_Tower_From_Lake.jpg) | Chris6d · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 1476 × 2182 | 14 | 16.27 → 0.78 | 10.01 → 10.20 |
| [65 · 东北高机位](https://commons.wikimedia.org/wiki/File:Chicago_-_View_of_Sears_Tower_Willis_Tower_from_John_Hancock_Center.jpg) | Harshil Shah · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 2304 × 3072 | 10 | 9.96 → 1.58 | 6.81 → 7.29 |
| [199 · 西侧街谷](https://commons.wikimedia.org/wiki/File:Sears_Tower_Chicago_2019-1319.jpg) | James Conkis · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 2847 × 5061 | 14 | 39.14 → 2.36 | 37.30 → 39.12 |
| [173 · 月亮同框](https://commons.wikimedia.org/wiki/File:Moon_and_Sears_Tower_(21992447939).jpg) | bradhoc from USA · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 3640 × 4853 | 14 | 59.37 → 8.77 | 113.55 → 115.03 |

前两张用于建模检查，不计入汇总。其余七张共 93 条测线，186 个端点，七张的轮廓中位偏差都减小。按原图像素汇总，未按图等权或按分辨率归一化。

| 指标（px） | v1 中位数 | v3 中位数 | v1 P95 | v3 P95 |
| --- | ---: | ---: | ---: | ---: |
| 轮廓端点 | 25.32 | 1.74 | 104.53 | 10.50 |
| 楼体宽度 | 50.99 | 2.84 | 209.42 | 18.15 |
| 西天线尖 | 23.98 | 24.34 | 90.67 | 92.26 |

**西天线尖端误差略增。** 七张旧照片中 v3 的西天线尖偏差均略高于 v1，最大出现在 173 号照片（115.03 px，约 0.26°）。两版尖端位置很接近。照片裁切、相机拟合、历史天线外形和标记点选择都会影响这一读数，不能从楼体轮廓改善推断天线绝对对齐精度提高。

另用 [NorbertNagel 的 2026-08-11 芝加哥全景](https://commons.wikimedia.org/wiki/File:Chicago_Skyline_-_August_2026_-_03.jpg)（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）检查双天线相对位置。取照片 GPS，眼高相对塔基暂估 2 m，用主屋面东南角和 66 层西南角分别标定这一小段的水平与竖直角比例。将西天线尖作为共同原点，向右、向下为正。全景拼接、局部角比例和人工读点均有误差。

| 东尖相对西尖（px） | 实拍 | v1 | v3 |
| --- | ---: | ---: | ---: |
| 水平 | 45.20 | 56.06 | 45.35 |
| 垂直 | −17.00 | +7.02 | −7.68 |

该机位在东南方，东天线更近，画面里东尖高于西尖。v3 恢复了这个前后关系，竖向差仍少约 9.32 px。此图参与外形判断，单列检查，不混入七张历史照片的统计。

## 应用预览

[GPU 记录](willis-tower-evidence/gpu.json) · [手机视口](willis-tower-evidence/mobile.jpg) · [拦截下载后回退](willis-tower-evidence/fail.jpg)

Chrome、ANGLE Direct3D 11、RTX 5070 Ti、KeshikiEngine 0.9.0。16 组使用同一版引擎、相同的机位、朝向、镜头和时间，启用周边建筑。机位是为检查构图设置的合成输入，未核实现场可达性。北侧和东北侧大部分塔身被前楼挡住，保留用于检查遮挡。手机为 390 × 844 视口，未测实体手机。

| 机位 | 离地（m） | 焦距（mm） | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 西南 | 149 | 23 | [v1](willis-tower-evidence/v1-tower.jpg) | [v3](willis-tower-evidence/tower.jpg) |
| 塔冠 | 149 | 52 | [v1](willis-tower-evidence/v1-crown.jpg) | [v3](willis-tower-evidence/crown.jpg) |
| 南侧 | 175 | 37 | [v1](willis-tower-evidence/v1-south.jpg) | [v3](willis-tower-evidence/south.jpg) |
| 西侧 | 145 | 49 | [v1](willis-tower-evidence/v1-west.jpg) | [v3](willis-tower-evidence/west.jpg) |
| 东侧 | 170 | 73 | [v1](willis-tower-evidence/v1-east.jpg) | [v3](willis-tower-evidence/east.jpg) |
| 北侧 | 178 | 64 | [v1](willis-tower-evidence/v1-north.jpg) | [v3](willis-tower-evidence/north.jpg) |
| 地面仰拍 | 1.6 | 21 | [v1](willis-tower-evidence/v1-low.jpg) | [v3](willis-tower-evidence/low.jpg) |
| 西北 | 114 | 24 | [v1](willis-tower-evidence/v1-front.jpg) | [v3](willis-tower-evidence/front.jpg) |
| 入口 | 1.6 | 22 | [v1](willis-tower-evidence/v1-entrance.jpg) | [v3](willis-tower-evidence/entrance.jpg) |
| 主屋面 | 175 | 134 | [v1](willis-tower-evidence/v1-roof.jpg) | [v3](willis-tower-evidence/roof.jpg) |
| 天线 | 172 | 238 | [v1](willis-tower-evidence/v1-tips.jpg) | [v3](willis-tower-evidence/tips.jpg) |
| 观景箱 | 178 | 158 | [v1](willis-tower-evidence/v1-ledge.jpg) | [v3](willis-tower-evidence/ledge.jpg) |
| 河畔 | 57 | 80 | [v1](willis-tower-evidence/v1-river.jpg) | [v3](willis-tower-evidence/river.jpg) |
| 湖畔 | 11 | 156 | [v1](willis-tower-evidence/v1-lake.jpg) | [v3](willis-tower-evidence/lake.jpg) |
| 转角 | 145 | 51 | [v1](willis-tower-evidence/v1-detail.jpg) | [v3](willis-tower-evidence/detail.jpg) |
| 东北 | 191 | 25 | [v1](willis-tower-evidence/v1-northwing.jpg) | [v3](willis-tower-evidence/northwing.jpg) |

从本地对照页导入西南机位，选择“仅应用”。最终 Pages 子路径构建中 v3 下载返回 HTTP 200，状态已加载。该次预览与存档同为 841 × 1260 px，逐像素 RGB 一致。另拦截模型下载，页面提示失败并保留普通地图建筑。

## 复现和许可

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- willis-tower
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-willis-tower.py
```

- Blender 5.3.1 在 `.cache/wt/` 生成工程和 GLB。[配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/willis-tower.json)保留 23,800 个顶点和 13,744 个三角形，压缩后 167,522 B。v1 为 24,798 个三角形、280,724 B。中间稿 v2 未发布，v3 单独建立 2 m 地下基础，避免导出时连同地上建筑一起放大。
- Python 需要 NumPy 和 SciPy。复算只读标注，无需下载照片。缺少基线提交时用 `--baseline` 指向[旧版资源](https://github.com/Imanity/Tamatamatori/blob/e958cd7cc6af1c9bf9b5d57a580e5d9f4cbc2aa6/public/landmarks/willis-tower-v1.ttlm.gz)。重复生成的 GLB、TTLM 和校准结果散列一致。
- 旧版使用 [NanoRay 的 Sears (Willis) Tower](https://sketchfab.com/3d-models/sears-willis-tower-67d445f8cab84e75af0a6f031fc55e45)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 去材质、缩放、减面及定位。新版由 Tamatamatori 独立建模，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。未使用旧网格或实拍纹理。仓库不含实拍原图。
- 三语 About 都列出 22 座地标，威利斯大厦的下载链接指向 v3。用本地版服务（`server/app.mjs` 加 `dist-local`）在 Chrome 下载的模型和清单与仓库文件逐字节一致。开发验收用的 Vite preview 为 `.gz` 设置了 HTTP gzip 编码，Chrome 保存的文件仍叫 `.ttlm.gz`，但内容已解压为 736,160 B 的 TTLM，与清单的解压散列相符。应用支持两种形式。未检查线上 Pages 的响应头。
- 全量测试 492 项通过，0 项失败。Windows 跳过 1 项符号链接检查。22 座地标校验、Pages 子路径及本地构建通过。
