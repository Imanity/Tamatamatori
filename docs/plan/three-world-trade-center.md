# 纽约世贸中心三号楼 v2

**推算目标移到屋顶中心，楼高保持 328.9 m。** 旧版地标坐标靠近屋顶一角，模型顶层网格本身相对地标向西南偏约 34 m。新版把坐标、模型原点和屋顶中心统一，适合用日月对准平顶中央。

[纪念广场旧版](three-world-trade-center-evidence/v1-tower.jpg) · [纪念广场新版](three-world-trade-center-evidence/tower.jpg) · [两翼近景](three-world-trade-center-evidence/crown.jpg) · [导入机位](three-world-trade-center-evidence/tower-shot.json)

## 放置与推算

- 继续使用 `three-world-trade-center`。从 40.711026363° N、74.011118793° W 调到 40.71089297° N、74.01149020° W。推算坐标向西 31.38 m、向南 14.81 m，合计约 34.7 m。在水平距离 2 km、位移垂直于视线的情况下，方位差约 0.99°。沿用此地标的旧构图建议重算。固定机位和拍摄方向不会自动改变。
- 按每版下载模型最高一毫米内顶点的水平包围框取中心。v1 相对旧地标为东 −31.67 m、北 −11.90 m，v2 相对新地标为 (0, 0)。抵消模型自身偏移后，两版屋顶中心的水平距离约 2.92 m。立面形状和朝向另有改变。地面仍取应用的地形高程，未实测地面与入口的高差。
- [地图摘录](three-world-trade-center-evidence/map.json)取自 OpenFreeMap 20261220_080001_pt 的 14/4823/6160 瓦片，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。略去裙房临街斜边，取建筑外轮廓长边的主方向中位数，局部 +X 从正东顺时针转 27.03°。在最高分部取东西两条端边的中点再平均。地图分部的标高只用于辨认分部。
- 同一地图编号 2742858290 在 220 m 层有两块独立多边形。调用 KeshikiEngine 的实际覆盖判断后，仅四块三号楼轮廓消失，保留其余 36 块可见轮廓，包括同编号的另一块和四号楼主体。

## 建模依据

- [业主资料](https://wtc.com/work-place/3wtc/)给出 80 层、1,079 英尺。[RSHP](https://rshp.com/news/archive/rshp-celebrates-the-completion-of-3-world-trade-center-in-new-york/)说明三处露台位于 17、60 和 76 层。[FIELD CONDITION 现场记录](https://www.fieldcondition.com/blog/2018/6/12/building-tour-3-world-trade-center)给出第 76 层露台高 935 英尺。结合[港务局说明](https://wtcprod.panynj.gov/en/local/learn-about-wtc/3-world-trade-center.html)和实拍建立外露支撑、挑高玻璃大堂及分区幕墙。
- [Blender 脚本](../../scripts/build-three-world-trade-center.py)沿街道斜切西侧裙房，在南翼约 219.2 m、北翼约 284.9 m 处收进。玻璃端墙在斜撑之前，屋顶分设备百叶、设备箱和透空围屏。用下表三张建模照片的斜撑、退台、裙房和顶缘估计比例，斜撑节点竖向间距约 16.42 m。外挑、分格、入口、栏杆和设备为近似几何。
- 预览按玻璃、侧翼、拼缝、钢框和斜撑分色。只下载一份资源，读数、推算、署名和下载仍按一座处理。玻璃为不透明着色。
- 模型由 Tamatamatori 在 Blender 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。未使用街景素材、照片贴图或旧网格。[NanoRay 的旧模型](https://sketchfab.com/3d-models/3-world-trade-center-47d1943cfa97409e983a7acab4f109f1)仅用于对照，见[第三方说明](../../THIRD_PARTY_NOTICES.md)。

## 实拍复核

[复算脚本](../../scripts/check-three-world-trade-center.py)读取[照片来源、散列、标注及初值](three-world-trade-center-evidence/observations.json)。按 EXIF 方向读原图，取两翼斜撑交点和可见裙房折角拟合相机。每张照片共用一组参数，同时投影 v1 和 v2 的实际三角形，保留两版的平移和旋转差。水平测线取两侧外缘，平顶在同一标注列取最上方网格的纵坐标。测线和顶缘不参与复核照的相机拟合。

[结果](three-world-trade-center-evidence/calibration.json)按原图像素统计绝对偏差。7 张复核照合计 113 条横线、226 个端点和 7 个顶缘点。表中宽度取每条横线左右端点之差。

| 指标 | v1 中位数 | v2 中位数 | v1 P95 | v2 P95 |
| --- | ---: | ---: | ---: | ---: |
| 两侧轮廓 | 87.00 | 5.21 | 193.92 | 18.52 |
| 同行宽度 | 150.77 | 7.76 | 298.40 | 24.20 |
| 屋顶垂直偏差 | 29.22 | 5.21 | 34.36 | 27.61 |

7 张的轮廓中位数均下降。36 号照片的竖线几乎平行，EXIF 记有 Lightroom 处理。固定主点时初次求得异常的负机位高度，因此为该图加入垂直主点偏移，并对所有地面机位约束高度。该图仍有约 35.58 px（0.19°）的顶缘偏差，比 v1 增大 9.49 px。373 号在退台折角处有约 78 px 的单点误差。与 368 号同机同秒、构图近似的 374 号没有重复计入。复核照片主要面向西立面，摄影视角和分辨率各异，人工识别与拟合均有误差。数值用于比较轮廓，无法据此证明绝对坐标精度。

| Wikimedia Commons 原图与作者 | 许可 | 用途 | 横线数 | 轮廓中位数 v1 → v2（px） | 顶缘 v1 → v2（px） |
| --- | --- | --- | ---: | ---: | ---: |
| [36 · Ajay Suresh](https://commons.wikimedia.org/wiki/File:3_World_Trade_Center_(55314069614).jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 17 | 83.12 → 3.50 | 26.09 → 35.58 |
| [352 · Chapsam](https://commons.wikimedia.org/wiki/File:New3WorldTradeCenter_IMG_1744.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 15 | 115.18 → 12.16 | 29.22 → 4.94 |
| [360 · Florent Pécassou](https://commons.wikimedia.org/wiki/File:September_11_Memorial,_3_%26_4_World_Trade_Center,_New_York_City.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 15 | 86.52 → 7.38 | 28.88 → 7.02 |
| [368 · Ken Lund](https://commons.wikimedia.org/wiki/File:Three_%26_Four_World_Trade_Centre.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 复核 | 19 | 55.18 → 3.94 | 23.01 → 3.69 |
| [373 · JJBers](https://commons.wikimedia.org/wiki/File:Three_World_Trade_Center,_New_York,_NY.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 15 | 83.37 → 9.49 | 29.85 → 0.40 |
| [190 · Kidfly182](https://commons.wikimedia.org/wiki/File:3_World_Trade_Center_154.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 15 | 112.57 → 6.70 | 34.69 → 5.21 |
| [398 · Meowmeowbowwow](https://commons.wikimedia.org/wiki/File:Wtc3_4.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 17 | 58.17 → 2.46 | 33.60 → 9.02 |
| [17 · Kidfly182](https://commons.wikimedia.org/wiki/File:3_%26_4_World_Trade_Center_016.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 16 | 30.54 → 3.90 | 11.17 → 2.32 |
| [369 · Jmex](https://commons.wikimedia.org/wiki/File:Three_Word_Trade_Center_January_2019.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 19 | 81.16 → 5.39 | 19.37 → 3.47 |
| [372 · Cyclonetracker7586](https://commons.wikimedia.org/wiki/File:Three_World_Trade_Center_and_Four_World_Trade_Center,_and_South_Pool_One_World_Observatory_October_2019.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 16 | 52.87 → 4.96 | 23.22 → 21.40 |

## 预览验收

[GPU 记录](three-world-trade-center-evidence/gpu.json)取自 Chrome、RTX 5070 Ti、ANGLE D3D11。两版均使用项目的 KeshikiEngine 0.9.0 和新版一号楼，逐项核对 15 对机位、时间、焦距、拍摄方向、资源 HTTP 200 和模型加载状态。机位用于检验构图，未核实可达性。

| 方向 | 离地 m | 全画幅焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 纪念广场 | 145 | 22 | [v1](three-world-trade-center-evidence/v1-tower.jpg) | [v2](three-world-trade-center-evidence/tower.jpg) |
| 西侧 | 144 | 31 | [v1](three-world-trade-center-evidence/v1-west.jpg) | [v2](three-world-trade-center-evidence/west.jpg) |
| 东侧 | 161 | 44 | [v1](three-world-trade-center-evidence/v1-east.jpg) | [v2](three-world-trade-center-evidence/east.jpg) |
| 北侧遮挡 | 127 | 26 | [v1](three-world-trade-center-evidence/v1-north.jpg) | [v2](three-world-trade-center-evidence/north.jpg) |
| 南侧遮挡 | 180 | 44 | [v1](three-world-trade-center-evidence/v1-south.jpg) | [v2](three-world-trade-center-evidence/south.jpg) |
| 两翼 | 179 | 85 | [v1](three-world-trade-center-evidence/v1-crown.jpg) | [v2](three-world-trade-center-evidence/crown.jpg) |
| 设备层 | 198 | 84 | [v1](three-world-trade-center-evidence/v1-top.jpg) | [v2](three-world-trade-center-evidence/top.jpg) |
| 正面 | 36 | 20 | [v1](three-world-trade-center-evidence/v1-front.jpg) | [v2](three-world-trade-center-evidence/front.jpg) |
| 近处仰拍 | 2 | 17 | [v1](three-world-trade-center-evidence/v1-low.jpg) | [v2](three-world-trade-center-evidence/low.jpg) |
| 裙房 | 1.6 | 20 | [v1](three-world-trade-center-evidence/v1-entrance.jpg) | [v2](three-world-trade-center-evidence/entrance.jpg) |
| 斜撑 | 149 | 42 | [v1](three-world-trade-center-evidence/v1-detail.jpg) | [v2](three-world-trade-center-evidence/detail.jpg) |
| 西北 | 81 | 22 | [v1](three-world-trade-center-evidence/v1-angle.jpg) | [v2](three-world-trade-center-evidence/angle.jpg) |
| 远景 | 130 | 160 | [v1](three-world-trade-center-evidence/v1-far.jpg) | [v2](three-world-trade-center-evidence/far.jpg) |
| 东河 | 136 | 120 | [v1](three-world-trade-center-evidence/v1-river.jpg) | [v2](three-world-trade-center-evidence/river.jpg) |
| 幕墙 | 95 | 36 | [v1](three-world-trade-center-evidence/v1-facade.jpg) | [v2](three-world-trade-center-evidence/facade.jpg) |

北侧、南侧机位大部分视线被前楼挡住，保留这两组用于遮挡检查。首次北侧预览有卫星图层请求中断，斜撑特写出现地形加载提示，重新加载后检查了最终截图。另验[窄屏 390 × 844](three-world-trade-center-evidence/mobile.jpg)和[人为中止模型下载](three-world-trade-center-evidence/fail.jpg)，失败后恢复地图体块。未测实体手机、其他浏览器和帧率。

## 复现

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-three-world-trade-center.py
node scripts/landmarks.mjs batch --ids=three-world-trade-center --input=.cache/tw/three-world-trade-center.glb
node scripts/landmarks.mjs check --ids=three-world-trade-center
python scripts/check-three-world-trade-center.py
npm run landmarks:verify
```

- Blender 5.3.1 在 `.cache/tw/` 下输出工程和 GLB。[配方](../../landmarks/recipes/three-world-trade-center.json)保留 24,452 个顶点、12,364 个三角形，压缩后 155,801 B。旧版为 20,000 个三角形、243,116 B。重复生成的 GLB、TTLM 和校准 JSON 散列一致。
- 需要 NumPy 和 SciPy，复算使用标注数据，不需要原图。缺少基线提交时用 `--baseline` 指向[旧版资源](https://github.com/Imanity/Tamatamatori/blob/e958cd7cc6af1c9bf9b5d57a580e5d9f4cbc2aa6/public/landmarks/three-world-trade-center-v1.ttlm.gz)。
- 全量测试 491 项通过、0 项失败。Windows 上跳过 1 项符号链接检查。22 座地标校验、Pages 子路径构建和本地构建均通过。
- 在 Chrome 实际打开对照页，切换 10 张照片和 15 组应用画面，再从对照页导入纪念广场机位并选择“仅应用”。最终构建中三号楼 v2 返回 HTTP 200 并显示已加载。预览与存档同为 841 × 1260 px，RGB 各通道平均绝对差约 0.70（0–255），构图一致。
