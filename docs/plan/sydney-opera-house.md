# 悉尼歌剧院 v2 · Blender 建模与实拍复核

2026-12-24，第十五座存量地标，本地完成对照，用户已确认提交。沿用 `sydney-opera-house` 和 65 m 高度。**Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

**对构图影响最大的是帆顶方向。** 从西侧看，音乐厅最高帆位于北半部，旧模型把它放在了南半部。v2 的主帆尖位于新推算目标正上方。用该地标安排日月对齐的旧计划需要重新推算，固定经纬度的机位和朝向不会跟着移动。

[西侧旧画面](sydney-opera-house-evidence/v1-west.jpg) · [西侧新画面](sydney-opera-house-evidence/west.jpg) · [东侧旧画面](sydney-opera-house-evidence/v1-east.jpg) · [东侧新画面](sydney-opera-house-evidence/east.jpg)

## 位置与造型

| 版本 | 纬度 | 经度 | 最高帆尖相对各自推算目标的水平偏移 |
| --- | ---: | ---: | --- |
| v1 | -33.857110084 | 151.21506513 | 西 0.13 m，南 50.56 m |
| v2 | -33.85670926 | 151.21498883 | 小于 1 mm |

- 新锚点相对旧锚点向西 7.06 m、向北 44.46 m，移动约 45 m。两版网格最高点的平面位置相差约 95 m。表中毫米数只检查模型和程序目标是否一致。
- [两片地图分部摘录](sydney-opera-house-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。音乐厅反向帆脊南端到最高帆脊北端定出厅轴，扣掉厅轴在模型内的夹角后，局部 +X 在东、北平面内逆时针转 66.98°。最高帆脊北端的短边中点给出新锚点。
- 主瓦片的 94 个 5 m 分部共用编号 95968730。112 m 替换半径内有 93 个，东侧瓦片另有 27 个缓冲分部。南侧约 167 m 外的同号轮廓及两片瓦片中标记隐藏的 19 m 台基都不命中。地图的 5 m 标签只供匹配。
- [建模脚本](../../scripts/build-sydney-opera-house.py)按三条不同的中轴生成音乐厅、琼·萨瑟兰剧院和餐厅。每组主壳取帆尖、后脊和支座三个控制点，在穿过它们的两个定半径球中选取球心位于脊线另一侧的一个。左右两片在中轴平面共用圆弧。相邻支座之间另接扇形侧帆、拱口厚边和折线幕墙。沿海端逐级抬高平台，南侧保留大阶梯。未复制旧模型、地图网格或实拍贴图。
- 构造思路见[歌剧院官方球面方案](https://www.sydneyoperahouse.com/our-story/the-spherical-solution)。[公开激光点云分析](https://flatcad.com/sydney-opera-house-shells-from-one-sphere)给出 75.2 m 的球面半径和两厅屋面标高 67.7、61.1 m。本次只采用半径和 6.6 m 高差，以[既有 65 m 高度口径](https://en.wikipedia.org/wiki/Sydney_Opera_House)设两厅相对高度为 65、58.4 m。未读取原始点云或套用绝对标高。地形贴合沿用预览地面，基础下延 3 m。台阶、窗框、次帆高度、台基外沿和支座均为近似。

## 实拍与投影

[照片出处、散列与标注](sydney-opera-house-evidence/observations.json) · [相机和逐列偏差](sydney-opera-house-evidence/calibration.json) · [离线复算](../../scripts/check-sydney-opera-house.py)

四幅照片用于调整帆尖、支座与弧线，另六幅用于复核。同一张照片只估计一次相机，两版 TTLM 三角形按各自实际摆放投到同一画面。相机以台基附近的旧坐标原点为参考，参数依次为距离、眼高、像素焦距、水平转角、仰角、滚转与绕建筑的方位。用次帆尖及支座拟合，每张图的最高帆尖和屋面测线均不参与求相机。

沿各标注列取投影三角形的最上缘，比较与实拍屋面之间的垂直像素差。另以最高顶点与实拍主帆尖的二维距离检查构图目标。照片取自 Wikimedia Commons，只在本地查看和量取，仓库不含照片。下表从 v1 到 v2，单位为原图像素。

| 图号 | 作者与授权 | 原图尺寸 | 列数 | 屋面绝对偏差中位数 | 主帆尖偏差 |
| --- | --- | ---: | ---: | ---: | ---: |
| 187 校准 | [James Cridland from London, UK](https://commons.wikimedia.org/wiki/File:Aerial_view_of_the_Sydney_Opera_House.jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 2848 × 2136 | 19 | 165.19 → 2.47 | 719.62 → 4.61 |
| 328 校准 | [Mfield, Matthew Field, http://www.photography.mattfield.com](https://commons.wikimedia.org/wiki/File:Sydney_opera_house_side_view.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 3072 × 2048 | 21 | 306.89 → 4.75 | 1181.99 → 3.72 |
| 423 校准 | [शंतनू](https://commons.wikimedia.org/wiki/File:Opera_House,_Sydney.JPG) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 4000 × 3000 | 19 | 539.49 → 10.46 | 1072.07 → 13.16 |
| 475 校准 | [NotTarts](https://commons.wikimedia.org/wiki/File:Sydney_Opera_House_from_the_east.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 1643 × 1024 | 20 | 213.49 → 2.33 | 803.28 → 1.91 |
| 258 复核 | [Gsubashb4u](https://commons.wikimedia.org/wiki/File:Scenic_Sydney_Opera_House_view_from_ferry.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 1920 × 1080 | 22 | 96.62 → 2.38 | 393.72 → 1.7 |
| 277 复核 | [Photographs by Gnangarra...commons.wikimedia.org](https://commons.wikimedia.org/wiki/File:Sydney_by_taxi_gnangarra_16.jpg) · [CC BY 2.5 AU](https://creativecommons.org/licenses/by/2.5/au/) | 4548 × 3022 | 26 | 320.96 → 6.76 | 1564.22 → 3.68 |
| 288 复核 | [Phil Whitehouse from London, United Kingdom](https://commons.wikimedia.org/wiki/File:Sydney_Opera_House_(2049711095).jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 2048 × 1536 | 22 | 120.94 → 5.7 | 587.43 → 3.43 |
| 353 复核 | [Rob](https://commons.wikimedia.org/wiki/File:SydneyOperaHouse2.jpg) · [公有领域](https://commons.wikimedia.org/wiki/File:SydneyOperaHouse2.jpg#Licensing) | 500 × 375 | 23 | 54.43 → 1 | 220.36 → 1.27 |
| 454 复核 | [Christine Leist](https://commons.wikimedia.org/wiki/File:Sydney_harbourbridge%2Boperahouse.JPG) · [公有领域](https://commons.wikimedia.org/wiki/File:Sydney_harbourbridge%2Boperahouse.JPG#Licensing) | 2304 × 1536 | 22 | 151.49 → 2.78 | 380.33 → 4.12 |
| 502 复核 | [Bernard Gagnon](https://commons.wikimedia.org/wiki/File:View_from_Mrs_Macquaries_Point,_Sydney.jpg) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 4452 × 1381 | 26 | 139.98 → 5.35 | 733.14 → 1.96 |

六张复核照共 141 列，两版均覆盖全部测线。屋面偏差中位数 **122.97 → 3.98 px**，P95 **467.61 → 18.85 px**，新版最大 45.77 px。主帆尖偏差中位数 **490.57 → 2.70 px**，新版最大 4.12 px。初版球壳在西侧校准照的两帆交界偏高，查看首轮复核结果后按校准照片调整了两厅后脊。复核组用于过程检查，未做独立盲测。

照片分辨率、焦距和裁切不同，汇总按原图像素计。主帆与反向帆交界、侧帆开口和低处幕墙仍可能与实景有差异。相机参数由建筑上的控制点反推，能检查造型和相对位置，无法独立验证绝对经纬度、实地高程或月面精确相切的时刻。

## 应用画面

Chrome、RTX 5070 Ti、Direct3D 11，[画面记录](sydney-opera-house-evidence/gpu.json)。十个合成机位逐一核对了新旧机位、朝向、镜头与时刻相同。九个能看见屋面，码头机位两版都被近楼遮住。网页沿用统一建筑色。未核实机位可达性。

| 方向 | 离地 m | 焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 西侧 | 3 | 68 | [v1](sydney-opera-house-evidence/v1-west.jpg) | [v2](sydney-opera-house-evidence/west.jpg) |
| 大桥方向 | 55 | 105 | [v1](sydney-opera-house-evidence/v1-bridge.jpg) | [v2](sydney-opera-house-evidence/bridge.jpg) |
| 北侧 | 4 | 119 | [v1](sydney-opera-house-evidence/v1-north.jpg) | [v2](sydney-opera-house-evidence/north.jpg) |
| 东侧 | 6 | 100 | [v1](sydney-opera-house-evidence/v1-east.jpg) | [v2](sydney-opera-house-evidence/east.jpg) |
| 东北 | 9 | 90 | [v1](sydney-opera-house-evidence/v1-ferry.jpg) | [v2](sydney-opera-house-evidence/ferry.jpg) |
| 花园 | 7 | 57 | [v1](sydney-opera-house-evidence/v1-garden.jpg) | [v2](sydney-opera-house-evidence/garden.jpg) |
| 俯视 | 186 | 39 | [v1](sydney-opera-house-evidence/v1-high.jpg) | [v2](sydney-opera-house-evidence/high.jpg) |
| 帆尖 | 5 | 195 | [v1](sydney-opera-house-evidence/v1-crown.jpg) | [v2](sydney-opera-house-evidence/crown.jpg) |
| 远景 | 32 | 202 | [v1](sydney-opera-house-evidence/v1-far.jpg) | [v2](sydney-opera-house-evidence/far.jpg) |
| 码头遮挡 | 5 | 71 | [v1](sydney-opera-house-evidence/v1-quay.jpg) | [v2](sydney-opera-house-evidence/quay.jpg) |

[导入西侧机位](sydney-opera-house-evidence/west-shot.json)。在最终 Pages 子路径构建打开分享链接时，首次模型请求成功但 WebGL 中断，画面为空。单独重试三次均载入 v2，三张截图与西侧对照图的散列完全一致，中断原因未确定。另核对了 [390 × 844 窄屏](sydney-opera-house-evidence/mobile.jpg)和[拦截下载后的回退](sydney-opera-house-evidence/fail.jpg)。未测实体手机、其他浏览器和每帧耗时。

## 复现

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-sydney-opera-house.py
node scripts/landmarks.mjs batch --ids=sydney-opera-house --input=.cache/soh/sydney-opera-house.glb
node scripts/landmarks.mjs check --ids=sydney-opera-house
python scripts/check-sydney-opera-house.py
npm run landmarks:verify
```

- Blender 5.3.1 在 `.cache/soh/` 生成工程和 GLB。复算脚本需要 NumPy、SciPy，默认取 Git 提交 `6047ae0` 的 v1 与当前公开目录中的 v2 比较。浅克隆可用 `--baseline` 指向[旧版资产](https://github.com/Imanity/Tamatamatori/blob/6047ae0248d86ea4c94c4c35d4a3c97ddbafaece/public/landmarks/sydney-opera-house-v1.ttlm.gz)。
- 原始 GLB 为 65,996 面，网页排除细筋和窗框组。[成品](../../public/landmarks/sydney-opera-house-v2.json)为 14,626 顶点、13,168 面、227,969 B，旧版 30,022 面、509,035 B。排除细节后，输入与成品的六方向 CPU 轮廓交并比均为 1。重复转换时遇到一次内存分配失败，单独重跑通过。GLB、网页资产和校准 JSON 均可重复生成，散列一致。
- 560 项自动检查通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径和本地版构建均通过。
- 2026-12-25 并入[换用渲染库](keshiki-engine.md)后的主干：473 项检查中 472 项通过、跳过上述 1 项，两种构建通过。上面的对照画面来自旧预览；在新预览中复看了西侧、东北与俯视三个机位，造型、朝向与旧画面一致。台基两侧窄槽的阴影有锯齿，原因是阴影图的精度有限。
