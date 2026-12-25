# 克莱斯勒大厦 v2 · Blender 建模与实拍复核

2026-12-25，第十六座重建的存量地标。沿用 `chrysler-building` 和 318.9 m 总高。**Tamatamatori** 独立建模，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。已完成本地对照，并按用户要求提交推送。

**主要改善在塔冠外形。** 六张复核照中，每张的轮廓偏差中位数都下降，合并所有端点从 19.23 px 降至 6.97 px。塔尖偏差中位数从 13.99 px 增至 14.43 px。用塔尖对准日月时仍需留余量。

[塔冠旧版](chrysler-building-evidence/v1-crown.jpg) · [塔冠新版](chrysler-building-evidence/crown.jpg) · [三角窗旧版](chrysler-building-evidence/v1-detail.jpg) · [三角窗新版](chrysler-building-evidence/detail.jpg) · [导入塔冠机位](chrysler-building-evidence/crown-shot.json)

## 放置和建模

| 版本 | 纬度 | 经度 | 高度 | 三角形 | 下载量 |
| --- | ---: | ---: | ---: | ---: | ---: |
| [v1 · NanoRay](https://sketchfab.com/3d-models/chrysler-building-26be9287b12d4234af009e4162135897) | 40.751599222 | −73.975332345 | 318.9 m | 17,343 | 222,336 B |
| [v2 · Tamatamatori](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/chrysler-building-v2.json) | 40.75160130 | −73.97533268 | 318.9 m | 34,564 | 497,536 B |

- 高度取自 [The Skyscraper Center](https://www.skyscrapercenter.com/building/chrysler-building/422)。[地图片段](chrysler-building-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，瓦片 14/4825/6157，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。
- 裙房不对称。取高度为 199 m 和 227–319 m 各分部包围盒中心的中位数定轴。对较大的四边形边向量求四次方之和，再将幅角除以四，使互相垂直的边指示同一组方向。局部 +X 从正东顺时针转 28.77°，沿 42 街朝东河，+Y 朝上城。新锚点相对旧点向西 0.03 m、向北 0.23 m。尖端中心与新推算目标在网格内的水平差小于 1 mm，这只检查模型内部对齐。
- [建筑立面](https://en.wikipedia.org/wiki/Chrysler_Building#Architecture)与[塔冠构造](https://en.wikipedia.org/wiki/Chrysler_Building#Crown_and_spire)用于核对退台、鹰饰、钢拱和窗洞。地图中高 282 m 的方形分部只能提供平面参考。按下表照片估计退台宽度与拱高，四面交拱逐层向内退，七层每面分别做 9、7、5、4、3、1、1 扇三角窗，共 120 扇。玻璃后退 0.42 m，保留侧壁。裙楼两侧采光井、八只鹰饰、窗格与天线均为近似造型。未使用街景贴图或旧版网格。
- [建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/chrysler-building.py)输出的 GLB 有 41,796 面。[转换配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/chrysler-building.json)排除细立缝及部分天线共 7,232 面，保留其余顶点分组。网页成品 51,268 顶点，压缩后比旧版多 275,200 B。

## 实拍复核

[照片标注与原图散列](chrysler-building-evidence/observations.json) · [相机与逐测线误差](chrysler-building-evidence/calibration.json) · [复算脚本](../../scripts/check-chrysler-building.py)

三张照片用于调整外形，另六张统计误差。标点时已查看全部照片，未做盲测。照片来自 Wikimedia Commons，作者与许可逐张列出。仓库只保存数值和链接。

| 原图与作者 | 许可 | 用途 | 像素尺寸 | 横测线 | 外缘中位偏差 px，v1 → v2 | 塔尖偏差 px，v1 → v2 |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [115 · Buffers on tour](https://commons.wikimedia.org/wiki/File:Chrysler_Building_-_panoramio_%281%29.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 校准 | 3072 × 1726 | 18 | 10.36 → 3.42 | 4.76 → 5.30 |
| [248 · Tony Hisgett from Birmingham, UK](https://commons.wikimedia.org/wiki/File:Chrysler_Building_2_%284685482230%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 校准 | 2165 × 4318 | 18 | 56.02 → 14.96 | 10.68 → 13.22 |
| [405 · Tony Hisgett from Birmingham, UK](https://commons.wikimedia.org/wiki/File:Chrysler_Building_from_East_River_2_%286215708346%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 校准 | 1878 × 3616 | 19 | 49.74 → 8.52 | 5.88 → 6.78 |
| [130 · TwilightLiliez](https://commons.wikimedia.org/wiki/File:Chrysler_Building_from_Empire.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 3024 × 3678 | 14 | 20.60 → 8.69 | 17.48 → 18.27 |
| [390 · Carlos Delgado](https://commons.wikimedia.org/wiki/File:Chrysler_Building_-_01.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 复核 | 2000 × 3000 | 14 | 26.14 → 10.48 | 23.25 → 23.27 |
| [397 · Christoph Radtke](https://commons.wikimedia.org/wiki/File:Chrysler_Building_2_Spitze_Detail.JPG) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 复核 | 1536 × 2048 | 17 | 24.96 → 6.17 | 10.50 → 9.74 |
| [414 · Mikin24seven](https://commons.wikimedia.org/wiki/File:Chrysler_building_with_contrails_in_background.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 2916 × 4373 | 17 | 51.22 → 19.53 | 54.90 → 55.95 |
| [420 · Majonaise](https://commons.wikimedia.org/wiki/File:Chrysler_top1.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 复核 | 340 × 848 | 17 | 9.05 → 2.44 | 5.44 → 5.13 |
| [442 · Tilman von Meltzer](https://commons.wikimedia.org/wiki/File:USA_9010.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 1200 × 1798 | 17 | 20.86 → 7.04 | 10.47 → 10.58 |

1. 每张照片按可见立面取六个控制点。前四个是方尖柱根部、主拱下砖墙顶点、鹰饰檐口中点和下一道退台中点。最后两个用相邻立面的对应点或成对的鹰饰基部。依据初估机位与焦距约束距离、视点高度、像素焦距、偏航、俯仰、横滚和绕楼角度，最小二乘拟合一次，两版共用。
2. 塔尖与测线端点不参与相机拟合。在实际导出的 TTLM 上保留两版相对位置，将三角形投到原图，用每条横线最左、最右交点与照片标注比较。统计绝对偏差，宽度按同一行两端间距计算。照片分辨率和构图不同，合并像素数只用于同批对照。

| 六张复核照 | 样本数 | 中位数 v1 → v2（px） | P95 v1 → v2（px） |
| --- | ---: | ---: | ---: |
| 左右外缘 | 192 | 19.23 → 6.97 | 72.74 → 42.86 |
| 宽度 | 96 | 33.15 → 13.48 | 147.07 → 57.97 |
| 塔尖 | 6 | 13.99 → 14.43 | 46.99 → 47.78 |

塔尖误差两张变小、四张变大。414 号最明显，v2 差 55.95 px，按拟合的两条视线换算约 0.234°。照片机位、焦距、裁切、透视校正和控制点位置都有不确定性。没有据此挪动塔尖或改写总高。这里不能证明绝对定位精度，裙房也缺少独立近景测量。

## 新引擎下的画面对照

两版都用 KeshikiEngine 0.4.0、Chrome、RTX 5070 Ti、Direct3D 11。旧版取自 [100b229](https://github.com/Imanity/Tamatamatori/commit/100b229dad6c884c370c3603c82b66f997015333)。同组机位、时刻、镜头及各图层参数完全相同。桌面视口 2240 × 1720，截图取 3:2 竖幅取景区。均为合成机位，未核实可达性。详见[场景记录](chrysler-building-evidence/gpu.json)。

| 方向 | 离地 m | 焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 东侧 | 78 | 62 | [v1](chrysler-building-evidence/v1-east.jpg) | [v2](chrysler-building-evidence/east.jpg) |
| 南侧 | 155 | 66 | [v1](chrysler-building-evidence/v1-south.jpg) | [v2](chrysler-building-evidence/south.jpg) |
| 东河 | 73 | 113 | [v1](chrysler-building-evidence/v1-river.jpg) | [v2](chrysler-building-evidence/river.jpg) |
| 北侧 | 189 | 55 | [v1](chrysler-building-evidence/v1-north.jpg) | [v2](chrysler-building-evidence/north.jpg) |
| 西侧 | 181 | 45 | [v1](chrysler-building-evidence/v1-west.jpg) | [v2](chrysler-building-evidence/west.jpg) |
| 西南 | 199 | 173 | [v1](chrysler-building-evidence/v1-tower.jpg) | [v2](chrysler-building-evidence/tower.jpg) |
| 塔冠 | 78 | 178 | [v1](chrysler-building-evidence/v1-crown.jpg) | [v2](chrysler-building-evidence/crown.jpg) |
| 塔尖 | 199 | 489 | [v1](chrysler-building-evidence/v1-spire.jpg) | [v2](chrysler-building-evidence/spire.jpg) |
| 街角遮挡 | 2 | 21 | [v1](chrysler-building-evidence/v1-low.jpg) | [v2](chrysler-building-evidence/low.jpg) |
| 远景 | 65 | 327 | [v1](chrysler-building-evidence/v1-far.jpg) | [v2](chrysler-building-evidence/far.jpg) |
| 三角窗 | 192 | 256 | [v1](chrysler-building-evidence/v1-detail.jpg) | [v2](chrysler-building-evidence/detail.jpg) |

- 楼身的规则窗格会盖住拱顶三角窗。[场景适配](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/src/render/preview/landmark-models.ts)将同一份模型分成玻璃、砖石、金属三组，分别指定底色，统一关闭自动窗格。按解压后的资源散列匹配这次导出的连续区间。改版时需重核区间，散列不同就按整件显示。项目仍下载一份资源，只有一个地标读数和推算目标。未改引擎、相机或光照算法，未模拟不锈钢镜面和夜景灯带。
- 帝国大厦复核时发现，库会把各组最低的顶点接到地面，克莱斯勒大厦的鹰饰也受影响。现给每组附加同高的地下底面，库在绘制前略过这片向下的三角形。实测接地后鹰饰保留原高度。更新后的对照图中，周边的帝国大厦也由 v1 换成了 v3。
- [替换测试](../../tests/buildings/landmarks.test.mjs)按库实际使用的三组凸包检查地图摘录。排除 1 个已隐藏的分部，71 个旧分部均被替换，旁边 11 m 和 20 m 两栋楼保留。[分组测试](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/tests/preview/landmark-models.test.mjs)逐项复核顶点和三角形绕向。街角两版均被邻楼完全挡住，东河及西南等方向只能看到上部。
- 首轮部分旧版截图没有等到背景楼群就绪，少数背景影像请求失败。重新载入并核对后留存上表画面。两版 11 对截图的目标模型请求均返回 200。最终 Pages 子路径构建从分享链接载入塔冠机位，截图与表中 v2 散列一致。[390 × 844 窄屏](chrysler-building-evidence/mobile.jpg)正常载入。[拦截下载](chrysler-building-evidence/fail.jpg)时状态为 `failed`，预览保留地图体块。未测实体手机、其他浏览器和每帧耗时。

## 复现

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- chrysler-building
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-chrysler-building.py
```

Blender 5.3.1 在 `.cache/ch/` 生成工程和 GLB。复算使用 NumPy 和 SciPy，默认用 Git 读取旧资源。浅克隆可用 `--baseline` 指向 [v1 文件](https://github.com/Imanity/Tamatamatori/blob/100b229dad6c884c370c3603c82b66f997015333/public/landmarks/chrysler-building-v1.ttlm.gz)。重新生成的 GLB、网页资源和校准 JSON 散列均一致。

初次对照时 475 项自动检查中 474 项通过。接地修正与帝国大厦加入后 477 项中 476 项通过。两次均跳过 Windows 符号链接权限相关的 1 项，Pages 子路径与本地版构建均通过。
