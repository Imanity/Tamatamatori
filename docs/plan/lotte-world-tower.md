# 乐天世界塔 v2 · Blender 自建与实拍复核

2026-12-24。第八座存量地标，已在本地完成对照，用户已确认提交。模型由 **Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。沿用 `lotte-world-tower`、塔轴坐标和地上 555 m 总高。

**构图结论**　从清潭大桥、圣水大桥方向看，旧版塔冠合成一块，新版能看到两瓣间的天空和横桥。四张复核照中三张外轮廓更接近实拍，奥林匹克公园方向偏宽。另有三张的可见顶缘偏差增大。推算仍对准塔轴上方的单点，落点可能在两瓣间的天空里，长焦对齐某一瓣或桥面需单独微调。

## 同机位对照

[清潭方向机位](lotte-world-tower-evidence/river-shot.json)距塔约 3.3 km。每对应用截图的位置、镜头、时间和方向一致，均为全画幅 3:2 竖构图。合成机位用于比较，未核实可达性。近楼有遮挡，远景超出普通周边建筑的加载范围。

| 方向 | 离地 m | 焦距 mm | NanoRay | Blender |
| --- | ---: | ---: | --- | --- |
| 南侧 | 75 | 38 | [v1](lotte-world-tower-evidence/v1-south.jpg) | [v2](lotte-world-tower-evidence/south.jpg) |
| 清潭方向 | 86 | 182 | [v1](lotte-world-tower-evidence/v1-river.jpg) | [v2](lotte-world-tower-evidence/river.jpg) |
| 西侧 | 130 | 112 | [v1](lotte-world-tower-evidence/v1-west.jpg) | [v2](lotte-world-tower-evidence/west.jpg) |
| 东侧 | 152 | 93 | [v1](lotte-world-tower-evidence/v1-east.jpg) | [v2](lotte-world-tower-evidence/east.jpg) |
| 北侧 | 61 | 85 | [v1](lotte-world-tower-evidence/v1-north.jpg) | [v2](lotte-world-tower-evidence/north.jpg) |
| 湖畔 | 153 | 43 | [v1](lotte-world-tower-evidence/v1-lake.jpg) | [v2](lotte-world-tower-evidence/lake.jpg) |
| 远景 | 121 | 595 | [v1](lotte-world-tower-evidence/v1-far.jpg) | [v2](lotte-world-tower-evidence/far.jpg) |
| 塔冠特写 | 86 | 768 | [v1](lotte-world-tower-evidence/v1-crown.jpg) | [v2](lotte-world-tower-evidence/crown.jpg) |

## 建模与放置

- [KPF 项目页](https://www.kpf.com/project/lotte-world-tower)给出 555 m 与 123 层。[KPF 开放公告](https://www.kpf.com/news/sky-bridge-opens-at-lotte-world-tower-541-meters-above-seoul)和[乐天介绍](https://www.lotte.co.kr/upload/post/magazine/200805153507871.pdf#page=4)给出桥高 541 m、长 11 m。参考[钢结构研究](https://www.ksscjournal.or.kr/_common/do.php?a=full&aidx=13929&b=22&bidx=1060)辨认设备区，照片中的七组横带只作近似定位。未将结构层号换算为精确立面标高。
- [截面表](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/lotte_profile.py)记录局部 X 轴沿开缝、Y 轴朝向双瓣的轮廓。根据南侧和清潭方向的照片，分层改变圆角方形的宽度、圆角和两侧凹槽。[建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/lotte-world-tower.py)在约 505 m 以上分出两瓣开放钢架，分别生成斜撑、走道、栏杆和桥面。设备平台、幕墙分格与桁架均简化，无室内、标牌或照片贴图。未使用 Google 影像、网格或旧模型几何作为建模输入。
- [地图摘录](lotte-world-tower-evidence/map.json)来自 OpenFreeMap 的 20261220_080001_pt 矢量瓦片 14/13976/6347，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。去掉外缘狭长分部和顶端双瓣，九个主体轮廓的包围盒中心距原锚点最多 0.43 m，保留北纬 37.512540601°、东经 127.102657939°。取高度字段为 154、183、200、290、312 的主边，按长度加权求四倍角均值。两瓣中心连线与正东方向成 71.74°，据此选择近乎垂直的对角线作为开缝方向，得到 ENU 从东逆时针 −22.45°。地图用于定轴，轮廓高度分部仅作定位参考。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/lotte-world-tower.json)保留 35 m 的分部匹配半径和 12 个编号，样本中命中 31 个塔身多边形，另 5 个低层或隐藏多边形不作替换。为接合起伏地形向下延伸 9 m，不计入地上总高。周围商场来自原地图。

## 照片复核

[标注](lotte-world-tower-evidence/observations.json)保留原始像素、文件哈希和来源，不分发照片。[复算脚本](../../scripts/check-lotte-world-tower.py)按设备横带的立面高度和中心位置估算每张照片共用的相机。绕塔角根据拍摄方向和纵槽位置近似固定，南侧近景另允许主点上下偏移。未用顶缘和外轮廓测线解算相机。两张定标照用于估算截面，其余四张只复核。基线为 [NanoRay 的 Lotte World Tower](https://sketchfab.com/3d-models/lotte-world-tower-a1fffe81ef5b419a92e423f59cd32f10)，历史转换见[署名记录](../../THIRD_PARTY_NOTICES.md)。

| 用途 | 原照、作者与许可 | 测线 | 外缘绝对偏差中位数 px | 顶缘偏差 px |
| --- | --- | ---: | ---: | ---: |
| 定标 | [南侧近景 27](https://commons.wikimedia.org/wiki/File:Lotte_World_day_view_2.jpg) · kallerna · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 17 | 43.45 → 3.12 | 12.86 → 13.90 |
| 定标 | [清潭大桥 43](https://commons.wikimedia.org/wiki/File:Lotte_World_Tower_near_Cheongdam_Bridge_2022.jpg) · Ox1997cow · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 15 | 11.24 → 0.73 | 7.54 → 10.94 |
| 复核 | [圣水大桥 42](https://commons.wikimedia.org/wiki/File:Lotte_World_Tower_from_Seongsu_Bridge.jpg) · Ox1997cow · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 18 | 5.25 → 0.97 | 5.77 → 7.23 |
| 复核 | [汉江 22](https://commons.wikimedia.org/wiki/File:Han_River_and_Lotte_World_Tower.jpg) · mauveine.kim · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 18 | 10.71 → 5.68 | 4.51 → 4.34 |
| 复核 | [奥林匹克大桥 49](https://commons.wikimedia.org/wiki/File:Olympic_Bridge_and_Lotte_World_Tower.jpg) · lazy fri13th · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 18 | 6.43 → 0.96 | 4.42 → 4.88 |
| 复核 | [奥林匹克公园 61](https://commons.wikimedia.org/wiki/File:Seoul_Olympic_Park_April_2022.jpg) · Woohyun Photos · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 18 | 7.62 → 10.24 | 6.94 → 13.57 |

- [测量结果](lotte-world-tower-evidence/calibration.json)使用正式 TTLM 三角形。取水平测线与轮廓的左右交点，合并四张复核照共 144 个端点。绝对偏差中位数由 **7.60 降到 2.85 px**，95 分位由 21.75 降到 11.45 px。奥林匹克公园方向中位偏差增大 2.62 px。各张照片分辨率不同，合并值只描述这批样本。
- 顶缘参考点取最高 3 m 构件投影的水平包围盒中点及画面最高点。四张复核照中只有汉江方向略有改善。倾角、裁剪、估计的横带高度、地形和摄影点均有不确定性，无法由这组照片确认绝对高程或定位精度。
- 另在实拍缝隙中避开桥面取水平切线，统计覆盖实拍中心的空白区间。旧版两个方向共六条线均被遮住。圣水大桥实拍宽 15、15、13 px，新版 13.64、13.82、13.66 px。清潭大桥实拍宽 18、17、17 px，新版 30.96、17.96、17.68 px。清潭最高一条贴近斜切顶缘，投影顶缘比实拍低约 11 px，测线切到较少钢架，开口明显偏大。
- `bands` 为估计标高与图像中心点，`edges`、`gap` 为行号与左右边界。`poses` 依次为距离、眼高相对塔底、像素焦距、水平偏角、仰角、横滚角、主点纵向位移和绕塔角。影像角度用度表示，图像原点在左上角。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- lotte-world-tower
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-lotte-world-tower.py
```

- Blender 5.3.1 在 `.cache/lotte/` 生成分材质工程和无材质 GLB。复算使用 NumPy、SciPy，浅克隆可用 `--baseline` 指定[旧资源](https://github.com/Imanity/Tamatamatori/blob/11443939f24e675f7e5bf7ae6536d1d90e9f1585/public/landmarks/lotte-world-tower-v1.ttlm.gz)。
- GLB 共 34,784 面。网页排除细窗框、层间带与设备横带，保留 [15,154 顶点、15,052 面、250,429 B](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/lotte-world-tower-v2.json)，旧版 9,766 面、206,047 B。重复生成的 GLB、TTLM 哈希和复算 JSON 均一致。六方向 CPU 轮廓交并比均为 1，比较范围为排除细节后的输入与转换结果。
- [Chrome GPU 记录](lotte-world-tower-evidence/gpu.json)使用 RTX 5070 Ti，覆盖上述八组、[390 × 844 窄屏](lotte-world-tower-evidence/mobile.jpg)与[下载失败回退](lotte-world-tower-evidence/fail.jpg)。窄屏关闭日月标记以免遮挡塔顶。完成最终预览机位导入和资源加载检查。未测实体手机和帧耗时。
- 全量测试 553 项通过，Windows 符号链接检查因权限跳过 1 项。Pages 子路径及本地构建通过。
