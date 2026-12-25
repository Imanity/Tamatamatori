# 伦敦伊丽莎白塔（大本钟） v3 · Blender 建模与实拍复核

2026-12-24，第十三座存量地标，用户已确认提交。沿用 `big-ben` 和 96 m 总高。**Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

旧版的钟面图案依赖贴图，网页去材质后只剩空白立面。新版把表盘、罗马数字、刻度、指针、尖拱和双层尖顶建成几何。四面指针固定在 10:10，不随拍摄时刻走动。应用按统一建筑色显示，近景可辨认浮雕，远景主要看轮廓。

## 位置与轮廓

| 版本 | 纬度 | 经度 | 塔尖中心相对各自推算目标的水平偏移 |
| --- | ---: | ---: | --- |
| v2 | 51.500700941 | -0.124573856 | 小于 1 mm |
| v3 | 51.50070028 | -0.12457252 | 小于 1 mm |

- [地图摘录](big-ben-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，z14/8186/5448，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。取高度 61、82、88 m 三层主要四边形外接矩形的中点平均为塔轴。各边方向取四倍角平均，按长度四次方加权，底边自东向北逆时针 353.61°，90° 旋转等价。
- 新锚点向东移 0.09 m、向南移 0.07 m。按地标 ID 再次推算时采用新位置。既有机位坐标不变。表中偏移从成品最高点的水平包围盒读出，反映模型与推算目标的内部一致性。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/big-ben.json)保留 10 m 匹配半径和 18 个分部 ID。摘录中有 54 片符合替换条件，保留威斯敏斯特宫相邻结构和匹配半径以外的同 ID 轮廓。Mapterhorn 在塔心约 4.78 m，周边 10 m 内抽样约 4.03–6.11 m。基础在 Blender 内向下延伸 2 m，与转换深度一致，地面按地形近似。

## 形体资料和建模

- [英国议会资料](https://www.parliament.uk/globalassets/documents/commons-information-office/Big-Ben.pdf#page=2)给出 12 m 见方的底座、55 m 钟盘中心标高和 7 m 钟盘直径，总高沿用[议会公布的 96 m](https://www.parliament.uk/about/living-heritage/building/palace/big-ben/facts-figures/)。塔体按竖直近似，未复原真实倾斜。
- 石砌塔身顶部是钟盘和钟室，上方两段金属斜屋顶以分段截面放样，窗列与尖顶饰件按四个立面布置。屋顶转折、灯室、风向标和浮雕深度为近似值。
- [Blender 脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/big-ben.py)从米制参数生成模型，未导入旧网格、Google 街景、实拍贴图或内装。旧版 [ManySince910 的 Clock Tower (Big Ben)](https://sketchfab.com/3d-models/clock-tower-big-ben-9a1c691fac774bcca4e2ba565c4c9d9b) 采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，经去材质、缩放和定位，本轮用其已发布几何作对照。

## 照片对照

[观测数据](big-ben-evidence/observations.json)记录照片页面、署名、协议、原图哈希、像素标注和相机初值。原图仅在本地使用。用两张校准图调整塔身层次和角部饰杆，复核照片不计入校准组。通过横测线处的颜色变化定位边缘，并人工检查干扰物。细杆与主体之间有空隙时，最外侧可见杆件也计入轮廓。

拟合点依次为正面钟盘中心、钟面下缘廊底檐线、两处尖顶的起始檐线。檐线取立面中点，斜视另用邻面钟盘中心。表盘按 55 m 标高建模，其中心已经参与相机拟合。拟合距离、视点高度、像素焦距与视角。两版使用同一台拟合相机，保留相对位置和朝向差。塔尖和测线外缘不用于解算相机。控制点与新版几何相关，可能使比较偏向新版。

| 用途 | 照片、作者与授权 | 测线 | 外缘中位数 v2 → v3（px） | 塔尖 v2 → v3（px） |
| --- | --- | ---: | ---: | ---: |
| 校准 | [正面校准 44](https://commons.wikimedia.org/wiki/File:Big_Ben_in_the_sun.jpg) · John Dillenbeck · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 24 | 12.73 → 2.47 | 8.51 → 6.9 |
| 校准 | [高处校准 91](https://commons.wikimedia.org/wiki/File:Elizabeth_clock,_July_2024.jpg) · PEPSI697 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 15 | 22.31 → 10.17 | 10.85 → 11.06 |
| 复核 | [议会北翼 0](https://commons.wikimedia.org/wiki/File:Elizabeth_Tower_and_the_north_front_of_the_Palace_of_Westminster,_London.jpg) · Christian David · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 24 | 42.58 → 20.32 | 33.53 → 27.36 |
| 复核 | [钟面近景 13](https://commons.wikimedia.org/wiki/File:Big_Ben_2022-12-26.jpg) · Jim Bowen · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 24 | 29.59 → 11.24 | 104.56 → 103.01 |
| 复核 | [桥头 19](https://commons.wikimedia.org/wiki/File:Big_Ben_at_the_north_end_of_the_Palace_of_Westminster.jpg) · Fatih Renkligil · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 24 | 26.9 → 15.48 | 21.04 → 20.19 |
| 复核 | [俯瞰 23](https://commons.wikimedia.org/wiki/File:Big_Ben_from_the_London_Eye_2.jpg) · PhilDaBirdMan · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 13 | 24.78 → 21.03 | 37.16 → 35.26 |
| 复核 | [街角 25](https://commons.wikimedia.org/wiki/File:Big_Ben_in_2025.01.jpg) · CAPTAIN RAJU · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 24 | 27.27 → 11.36 | 37.99 → 33.06 |
| 复核 | [远侧街景 55](https://commons.wikimedia.org/wiki/File:BigBenApr2026.jpg) · Ddoherty958 · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 15 | 39.67 → 9.03 | 12.74 → 10.73 |

[复算结果](big-ben-evidence/calibration.json)使用网页 TTLM 三角形的投影。下表只统计复核图，单位为各图原始像素，按偏差绝对值汇总。

| 误差 | 样本量 | 中位数 v2 → v3 | 95 分位 v2 → v3 |
| --- | ---: | ---: | ---: |
| 外缘水平偏差 | 248 个端点 | 31.27 → 14.16 | 121.13 → 59.64 |
| 同一行宽度偏差 | 124 条横测线 | 55.99 → 24.41 | 197.23 → 92.35 |
| 塔尖二维偏差 | 6 张图 | 35.34 → 30.21 | 87.92 → 86.07 |

照片 13 的尖顶偏差仍为 103.01 px。照片 19 的一条测线穿过孤立尖饰，与模型外缘相差 176.10 px。窄杆附近几像素的高度变化就可能令测线落在不同构件上。各图分辨率、裁切和透视不同，未校正镜头畸变，叠图也未计算前景遮挡。结果适合检查这些角度下的外形，无法验证绝对地理位置、天体对齐或所有焦段的实景精度。

## 浏览器画面

Windows Chrome、RTX 5070 Ti、ANGLE Direct3D 11，运行 Pages 子路径构建。各行两版使用相同位置、时间、镜头和朝向，全画幅 3∶2 竖幅。[GPU 记录](big-ben-evidence/gpu.json)保存机位参数、加载状态与截图。机位仅为测试设置，未核实可达性。北侧、河面和远景中有前景建筑遮挡。

| 方向或构图 | 离地（m） | 焦距（mm） | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 威斯敏斯特桥 | 6 | 99 | [v2](big-ben-evidence/v2-bridge.jpg) | [v3](big-ben-evidence/bridge.jpg) |
| 议会广场 | 2 | 43 | [v2](big-ben-evidence/v2-square.jpg) | [v3](big-ben-evidence/square.jpg) |
| 北侧 | 39 | 111 | [v2](big-ben-evidence/v2-north.jpg) | [v3](big-ben-evidence/north.jpg) |
| 泰晤士河 | 16 | 123 | [v2](big-ben-evidence/v2-river.jpg) | [v3](big-ben-evidence/river.jpg) |
| 伦敦眼方向 | 117 | 142 | [v2](big-ben-evidence/v2-eye.jpg) | [v3](big-ben-evidence/eye.jpg) |
| 街角 | 2 | 31 | [v2](big-ben-evidence/v2-street.jpg) | [v3](big-ben-evidence/street.jpg) |
| 钟面 | 6 | 448 | [v2](big-ben-evidence/v2-face.jpg) | [v3](big-ben-evidence/face.jpg) |
| 尖顶 | 6 | 277 | [v2](big-ben-evidence/v2-crown.jpg) | [v3](big-ben-evidence/crown.jpg) |
| 西侧 | 3 | 68 | [v2](big-ben-evidence/v2-west.jpg) | [v3](big-ben-evidence/west.jpg) |
| 远景 | 166 | 700 | [v2](big-ben-evidence/v2-far.jpg) | [v3](big-ben-evidence/far.jpg) |

[导入威斯敏斯特桥机位](big-ben-evidence/bridge-shot.json)。已在最终构建打开分享链接并确认加载 v3，另核对了 [390 × 844 窄屏](big-ben-evidence/mobile.jpg)与[拦截模型下载时的回退](big-ben-evidence/fail.jpg)。未验实体手机、其他浏览器或每帧耗时。

## 复现

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- big-ben
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-tower-photos.py big-ben
```

- Blender 5.3.1 在 `.cache/bb/` 生成工程和 GLB。[复算脚本](../../scripts/check-tower-photos.py)使用 NumPy、SciPy 和仓库中的标注。浅克隆可用 `--baseline` 指向[旧版资产](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/big-ben-v2.ttlm.gz)，转换暂存文件可用 `--asset .cache/landmarks/staging/big-ben/model.ttlm.gz`。
- 原始 GLB 为 40,588 面。省略次级窗棂后，[网页成品](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/big-ben-v3.json)为 42,452 顶点、36,620 面、452,192 B，旧版 25,000 面、402,772 B。新增几何钟面等细节使压缩体积增加约 12.3%。排除细节后输入与成品的六方向 CPU 轮廓交并比均为 1，重复生成 GLB、网页资产和校准 JSON 的哈希一致。
- 559 项检查通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径与本地构建均通过。
