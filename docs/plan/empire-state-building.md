# 帝国大厦 v3 · Blender 建模与实拍复核

2026-12-25，第十七座重建的存量地标。沿用 `empire-state-building` 和 443.2 m 总高。**Tamatamatori** 独立建模，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。已完成本地对照，并按用户要求提交推送。

**旧模型的天线尖端与推算目标相差约 10.31 m。** 本次把目标移到新塔轴上，目标平移约 11.10 m，两版网格中天线尖端的平面位置只差约 1.14 m。按帝国大厦安排日月对齐的旧计划建议重新推算。保存好的固定机位与镜头方向不自动移动。

[西南侧旧版](empire-state-building-evidence/v1-tower.jpg) · [西南侧新版](empire-state-building-evidence/tower.jpg) · [300 mm 远景](empire-state-building-evidence/far.jpg) · [导入西南侧机位](empire-state-building-evidence/tower-shot.json)

## 定位和形体

| 版本 | 推算纬度 | 推算经度 | 网格天线尖端相对推算点的水平偏移 |
| --- | ---: | ---: | --- |
| [v1 · NanoRay](https://sketchfab.com/3d-models/empire-state-building-2174e71baa1d43e896461ed149dad54a) | 40.748482640 | −73.985776336 | 东 8.61 m，南 5.68 m |
| [v3 · Tamatamatori](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/empire-state-building-v3.json) | 40.74842131 | −73.98567259 | 小于 1 mm |

- [地图分部摘录](empire-state-building-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，瓦片 14/4824/6157，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 五层裙楼在 34 街方向偏出，天线在瓦片上只有几米宽。取 75–330 m 的八个塔身分部包围盒中心的中位数，得到新塔轴，相对旧目标向东 8.76 m、向南 6.81 m。对轮廓边向量取四次方求和，将幅角除以四得到轴向。建筑 +X 从正东顺时针转 29.16°，指向第五大道，+Y 指向 34 街。表中偏移取网格最高一毫米内顶点的平面均值，只检查模型与目标的内部一致性。
- [大厦官网](https://www.esbnyc.com/visit/faq)给出顶部楼层 1,250 英尺、计入天线 1,454 英尺。[观景台说明](https://www.esbnyc.com/blog/what-difference-between-esbs-86th-102nd-floor-observation-decks)用于区分 86 层露天平台和 102 层玻璃环廊。结合[退台与立面资料](https://en.wikipedia.org/wiki/Empire_State_Building#Architecture)重建五层裙房、两翼与中间凹槽、72 层和 81 层退台、露台护栏、桅杆翼肋及广播桁架。
- [桅杆在 2019–2020 年整修](https://en.wikipedia.org/wiki/Empire_State_Building#Renovations)，较早的 400、695 号照片主要参考楼身和退台。上部造型参考 6 号和 [8 号近景](https://commons.wikimedia.org/wiki/File:Art_Deco_spire_of_the_Empire_State_Building.jpg)（Oleg Yunakov，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。窗格、检修架、天线横档和入口有简化。没有使用社区网格、街景或照片贴图。

## 实拍复核

[照片标注与原图散列](empire-state-building-evidence/observations.json) · [逐张结果](empire-state-building-evidence/calibration.json) · [复算脚本](../../scripts/check-empire-state-building.py)

三张校准照不计入汇总。另八张用于复核，标点和检查相机参数时已看过照片，未做盲测。来源为 Wikimedia Commons，仓库只存数值和链接。

| 原图与作者 | 许可 | 用途 | 像素尺寸 | 横测线 | 外缘中位偏差 px，v1 → v3 | 塔尖偏差 px，v1 → v3 |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [6 · Oleg Yunakov](https://commons.wikimedia.org/wiki/File:Architectural_crown_and_antenna_tower_of_the_Empire_State_Building.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 校准 | 3024 × 4032 | 18 | 20.15 → 6.74 | 27.52 → 23.83 |
| [400 · Domenico Convertini from Zurich, Schweiz](https://commons.wikimedia.org/wiki/File:Empire_State_Building_from_Rockefeller_Center_%2851197886181%29.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 校准 | 4000 × 6000 | 19 | 14.54 → 5.93 | 8.24 → 7.21 |
| [695 · Tony Hisgett from Birmingham, UK](https://commons.wikimedia.org/wiki/File:Empire_State_Building_from_the_East_River_%286215706514%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 校准 | 3456 × 5184 | 17 | 19.32 → 9.21 | 23.79 → 21.62 |
| [25 · NevinThompson](https://commons.wikimedia.org/wiki/File:Empire_State_Building_at_dusk_above_Midtown_rooftops,_New_York_City,_October_2025_%281%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 6048 × 8064 | 16 | 11.43 → 4.12 | 2.47 → 6.87 |
| [41 · Oleg Yunakov](https://commons.wikimedia.org/wiki/File:Upper_tiers_and_antenna_of_the_Empire_State_Building_glowing_with_blue_LED_lighting.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 3024 × 4032 | 17 | 34.16 → 7.83 | 26.31 → 11.55 |
| [182 · Benoît Prieur](https://commons.wikimedia.org/wiki/File:Empire_State_Building,_May_2023.JPG) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 复核 | 1752 × 2880 | 17 | 10.65 → 8.24 | 17.55 → 24.30 |
| [195 · Alberto-g-rovi](https://commons.wikimedia.org/wiki/File:Empire_State-2023_01.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 复核 | 4247 × 6989 | 16 | 23.21 → 14.71 | 21.21 → 1.43 |
| [222 · Kidfly182](https://commons.wikimedia.org/wiki/File:High_Line_August_2021_007.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 3264 × 2448 | 15 | 4.47 → 1.99 | 5.18 → 2.56 |
| [750 · Ethan Long](https://commons.wikimedia.org/wiki/File:American_Radiator_Building_and_Empire_State_Building,_2025_%2854981909107%29.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 5472 × 3648 | 16 | 10.57 → 5.92 | 6.96 → 7.68 |
| [752 · Ethan Long](https://commons.wikimedia.org/wiki/File:Empire_State_Building_from_Madison_Avenue_%2855005537856%29.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 3648 × 5472 | 18 | 6.55 → 4.92 | 16.38 → 18.00 |
| [753 · Kidfly182](https://commons.wikimedia.org/wiki/File:Flatiron_District_Manhattan_2025_102.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 4608 × 2072 | 16 | 10.90 → 4.11 | 10.44 → 5.25 |

- 每张图取三个天线平台中心及同一立面两道退台各自的左右上角。七个控制点拟合距离、视点高度、焦距、偏航、俯仰、横滚及绕楼角度，用初值作软约束。退台尺寸来自这次的几何估计，因此结果会受估计误差影响。天线尖端与外缘横测线另行标注，未直接参与求解。
- 两版共用相机，保留锚点差。把实际 TTLM 的三角形投到原图，每行取最左、最右交点。照片上先标大致外缘，再按附近颜色梯度细调。统计端点误差绝对值、两端间距偏差和塔尖到标注点的距离。合并像素仅供同一批照片对照。

| 八张复核照 | 样本数 | 中位数 v1 → v3（px） | P95 v1 → v3（px） |
| --- | ---: | ---: | ---: |
| 左右外缘 | 262 | 10.75 → 4.91 | 57.88 → 44.52 |
| 宽度 | 131 | 21.84 → 9.74 | 67.03 → 63.97 |
| 塔尖 | 8 | 13.41 → 7.28 | 24.52 → 22.09 |

八张外缘中位偏差都下降。塔尖四张变好，25、182、750、752 号变差，最大为 182 号的 24.30 px，按拟合相机约 0.280°。实拍相机的真实位置、裁切、透视校正与高程都存在不确定性，尤其是近距离大仰角照片。不能从这些结果推出绝对地理精度。

## KeshikiEngine 预览

本地初版 v2 把窗格放在墙面前数厘米。近看可辨，但 300 mm 长焦下部分窗带与墙面深度冲突。v3 在[生成网格时](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/empire-state-building.py)切去窗带所在的整块墙面，将窗间柱、玻璃和横档拼成同一立面。v2 只作本地排查，不分发。[场景适配](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/src/render/preview/landmark-models.ts)根据解压后的资源散列识别四组网格，分别指定底色，关闭自动窗格。一次下载，一个地标读数和推算目标。未改渲染库，未模拟夜间彩灯。

接近入口时，早期截图里的窗框出现斑纹，雨篷下缘垂到地面。库将每组最低处当作墙脚，因此外观分组也要共用地基。适配层在每组追加一片向下的地下三角形，顶点位于锚点下方 2 m，库会略过这片底面。横档和雨篷恢复到原标高，下载的网格、塔轴和推算均不变。克莱斯勒大厦共用这项处理。

[地标测试](../../tests/buildings/landmarks.test.mjs)核对楼身收分、塔尖和玻璃、横档、石材的独立射线交点。使用库的分部替换规则，摘录中 1 个隐藏分部不计，11 个同楼分部全部替换，附近另 10 个分部保留。[网格测试](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/tests/preview/landmark-models.test.mjs)检查各组原有顶点、索引、绕向及锚点，并用库的 ModelBuilder 核对接地后的最低点。

两版均在 KeshikiEngine 0.4.0 下用 Chrome、RTX 5070 Ti、Direct3D 11 验证，克莱斯勒大厦均为 v2。桌面视口 2240 × 1720，截图取 3:2 竖幅预览区域。每对机位、时刻、镜头、取向与图层相同。机位为合成测试点，未确认可达性。[场景记录](empire-state-building-evidence/gpu.json)

| 方向 | 离地 m | 焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 北侧 | 200 | 108 | [v1](empire-state-building-evidence/v1-north.jpg) | [v3](empire-state-building-evidence/north.jpg) |
| 东侧 | 184 | 47 | [v1](empire-state-building-evidence/v1-east.jpg) | [v3](empire-state-building-evidence/east.jpg) |
| 西侧 | 128 | 68 | [v1](empire-state-building-evidence/v1-west.jpg) | [v3](empire-state-building-evidence/west.jpg) |
| 南侧 | 135 | 82 | [v1](empire-state-building-evidence/v1-south.jpg) | [v3](empire-state-building-evidence/south.jpg) |
| 东河遮挡 | 65 | 156 | [v1](empire-state-building-evidence/v1-river.jpg) | [v3](empire-state-building-evidence/river.jpg) |
| 西南 | 166 | 92 | [v1](empire-state-building-evidence/v1-tower.jpg) | [v3](empire-state-building-evidence/tower.jpg) |
| 塔冠 | 184 | 106 | [v1](empire-state-building-evidence/v1-crown.jpg) | [v3](empire-state-building-evidence/crown.jpg) |
| 天线 | 128 | 300 | [v1](empire-state-building-evidence/v1-spire.jpg) | [v3](empire-state-building-evidence/spire.jpg) |
| 街角 | 1.6 | 18 | [v1](empire-state-building-evidence/v1-low.jpg) | [v3](empire-state-building-evidence/low.jpg) |
| 远景 | 99 | 300 | [v1](empire-state-building-evidence/v1-far.jpg) | [v3](empire-state-building-evidence/far.jpg) |
| 退台 | 186 | 194 | [v1](empire-state-building-evidence/v1-detail.jpg) | [v3](empire-state-building-evidence/detail.jpg) |
| 入口 | 2 | 22 | [v1](empire-state-building-evidence/v1-entrance.jpg) | [v3](empire-state-building-evidence/entrance.jpg) |

12 对机位均检查了两版的下载响应、地标加载状态与拍摄参数。部分早期截图的背景楼群未载完，已等待载入后重拍。最终 Pages 子路径构建通过分享链接导入西南侧机位，截图与上表西南侧 v3 的散列一致。东河方向两版都被前楼完全挡住，保留这组画面检查遮挡。[窄屏 390 × 844](empire-state-building-evidence/mobile.jpg)载入精模。首次[拦截模型下载](empire-state-building-evidence/fail.jpg)时地图体块未及时出现，等楼群载入再核对，状态为 `failed`，显示地图体块。未测实体手机、其他浏览器或每帧耗时。

## 复现

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- empire-state-building
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-empire-state-building.py
```

- Blender 5.3.1 在 `.cache/es/` 输出工程和 GLB。需要 NumPy 和 SciPy 复算标注。校准脚本用 Git 读取 v1，浅克隆可用 `--baseline` 指向[原始资源](https://github.com/Imanity/Tamatamatori/blob/100b229dad6c884c370c3603c82b66f997015333/public/landmarks/empire-state-building-v1.ttlm.gz)。
- GLB 为 35,940 面，[配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/empire-state-building.json)排除 1,616 面的次要斜撑与小附件。网页成品 61,440 顶点、34,324 面、393,360 B，旧版 37,513 面、527,018 B。重复生成的 GLB、页面资源和校准 JSON 均逐字节一致。
- 接地修正后，477 项自动检查中 476 项通过，Windows 符号链接权限相关的 1 项跳过。Pages 子路径与本地版构建均通过。
