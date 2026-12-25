# 巴黎埃菲尔铁塔 v2 · Blender 自建与实拍复核

2026-12-24，第十二座存量地标，用户已确认提交。保留 `eiffel-tower` 和 330 m 高度。**Tamatamatori** 独立制作的模型按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。

从夏约宫看，旧版塔脚张得过宽，塔身上段较粗。新版按四个塔脚重建，塔下拱门和一、二层之间的空隙均可透视。五张复核照的外缘偏差中位数都减小了。塔尖改善较小，照片 300 上还多偏了 0.35 px。

## 位置与高度

| 版本 | 北纬 | 东经 | 天线最高点中心相对本版推算目标 |
| --- | ---: | ---: | --- |
| v1 | 48.858263768° | 2.294487925° | 西 0.28 m，南 0.79 m |
| v2 | 48.85826082° | 2.29449906° | 水平偏移小于 1 mm |

- [地图摘录](eiffel-tower-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，z14/8296/5636，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。取 ID 690341270 的四个 4 m 塔脚轮廓外接矩形中点，求平均作为塔轴。按四条对角线方向的四倍角平均取底边方向，从东向北逆时针 45.79°。塔身按四重对称处理，90° 等价方向无法区分。
- 推算目标向东移 0.82 m、向南移 0.33 m，合计约 0.88 m。按地标 ID 重新推算采用新锚点。已保存的固定机位经纬度不变。表中偏移描述模型自身的轴线关系，不能推断真实塔尖的地理精度。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/eiffel-tower.json)保持 77 m 匹配半径与 9 个分部 ID，按瓦片、位置、ID、高度和底高核对。34 个轮廓中替换 23 个，保留另 11 个 3–5 m 低层体块。Mapterhorn 在塔心约 34 m，周边 90 m 范围抽样约 33.5–35 m。四脚各下延 2 m 并在配方中登记相同深度，地上尺寸保持 1∶1。地面只用地形近似。

## 几何与来源

- [铁塔官网](https://www.toureiffel.paris/fr/le-monument/chiffres-cle)给出总高 330 m、底边约 125 m。[尺寸表](https://fr.wikipedia.org/wiki/Donn%C3%A9es_techniques_de_la_tour_Eiffel)列有 124.90 m 外跨、三层标高 57.63、115.73、276.13 m 和前两层平台宽度 70.69、40.96 m。
- 埃菲尔 1902 年著作的[塔脚与下段](https://fr.wikisource.org/wiki/Page:Eiffel_-_La_tour_Eiffel_en_1900,_1902.djvu/40)及[上段与拱门](https://fr.wikisource.org/wiki/Page:Eiffel_-_La_tour_Eiffel_en_1900,_1902.djvu/41)给出塔脚中心距 101.40 m，单腿宽从 15 m 缩到 10.41 m，装饰拱直径约 74 m。上段收分参考 [Weidman 与 Pinelis 的剖面分析](https://imechanica.org/sites/default/files/Eiffel_Equation_Weidman_2004.pdf)。
- [轮廓参数](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/eiffel_profile.py)和 [Blender 脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/eiffel-tower.py)用米制截面生成四腿、拱肋、桁架、带内孔的平台、升降机和分段天线。拱脚向外展开连接塔腿，二层外挑并削角。弦杆粗细、分段折点、展厅和天线细节按外观近似。未复原逐根构件、室内或夜景照明。没有引入旧模型网格、Google 街景或照片贴图。
- 旧版 [Dimiter 的 Eiffel Tower (night lit)](https://sketchfab.com/3d-models/eiffel-tower-night-lit-ba8a39a7219447a0b734a3d17b076d4f) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换、去材质、缩放并定位。本轮仅用其历史成品作对照。

## 实拍校准

[观测记录](eiffel-tower-evidence/observations.json)保存原图来源、哈希、像素坐标、相机初值和控制点。照片只在本地读取，仓库不含原图。先用 209、312 调整塔腿外沿、拱门和二层下缘，其余五张复核。每张图用前两层的可见边角与第三层外沿估计相机，第三层取正面中点或近角。距离、视点高度、像素焦距和角度使用近似初值约束。各相机对两版共用，保留原有锚点和朝向差。拟合不使用天线尖端和横测线。

| 用途 | 实拍、作者与授权 | 横测线 | 外缘中位数 v1 → v2（px） | 塔尖 v1 → v2（px） |
| --- | --- | ---: | ---: | ---: |
| 校准 | [正面校准 209](https://commons.wikimedia.org/wiki/File:Eiffel_tower_in_the_morning.jpg) · Phivospharconides · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 21 | 29.88 → 3.8 | 24.9 → 24.39 |
| 校准 | [屋顶校准 312](https://commons.wikimedia.org/wiki/File:Tour_Eiffel_@_Cit%C3%A9_de_l%27Architecture_et_du_Patrimoine_roof.jpg) · Rémih · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 18 | 24.02 → 9.17 | 23.62 → 26.73 |
| 复核 | [夏约宫 146](https://commons.wikimedia.org/wiki/File:Eiffel_tower_-_Paris,_France_2023-10.jpg) · Stavros Argyropoulos · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 20 | 14.6 → 2.47 | 3.45 → 1.48 |
| 复核 | [远侧斜拍 151](https://commons.wikimedia.org/wiki/File:Eiffel_tower_2a.jpg) · Orgio89 · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 19 | 16.94 → 5.4 | 12.52 → 10.33 |
| 复核 | [人类博物馆 300](https://commons.wikimedia.org/wiki/File:Torre_Eiffel_desde_el_Museo_del_Hombre_15-01-2026.jpg) · emdd105 · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 17 | 6.34 → 1.32 | 7.89 → 8.24 |
| 复核 | [斜侧仰拍 302](https://commons.wikimedia.org/wiki/File:Torre_Eiffel_em_2026-3.jpg) · Alybnp · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 18 | 21.18 → 5.16 | 15.37 → 12.94 |
| 复核 | [塔角近景 316](https://commons.wikimedia.org/wiki/File:Tour_Eiffel,_Paris_14.jpg) · Мандрівниця · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 20 | 35.15 → 3.71 | 11.92 → 4.2 |

[复算结果](eiffel-tower-evidence/calibration.json)按实际 TTLM 三角形计算。下表只汇总复核照，单位为各图原始像素。外缘取每条测线上最左和最右的交点。开口取标注中点所在的连续空隙，若该点被模型挡住则宽度记为零。

| 误差绝对值 | 样本量 | 中位数 v1 → v2 | 95 分位 v1 → v2 |
| --- | ---: | ---: | ---: |
| 外缘水平偏差 | 188 个端点 | 16.68 → 3.16 | 91.05 → 11.59 |
| 可见总宽偏差 | 94 条测线 | 31.05 → 4.22 | 176.16 → 18.91 |
| 塔腿之间及拱下的开口宽度偏差 | 3 张照片共 13 条测线 | 20.49 → 3.61 | 84.04 → 17.77 |
| 天线尖端到标注点的距离 | 5 张照片 | 11.92 → 8.24 | 14.80 → 12.42 |

复核中最大的开口宽度偏差来自 151，拱下窄了 30.60 px。13 条开口测线里只有这一条位于底层拱下，其余测量一、二层间的透空。照片 300 的塔尖偏差为 8.24 px，按拟合相机约 0.38°。校准照 312 的塔尖偏差也增大了。图片分辨率、透视和留白不同，未校正镜头畸变。控制点依赖近似的平台尺寸，可能偏向新版。样本以正面和斜侧为主，结果只用于评估这些视角下的构图，无法证明绝对定位或日月对齐精度。叠图不计算遮挡，树木、地面或前景后方的模型也会显示。

## 应用预览

在 Windows Chrome、RTX 5070 Ti、ANGLE Direct3D 11 实际运行 Pages 子路径构建，见 [GPU 记录](eiffel-tower-evidence/gpu.json)。每行两版使用相同的机位、时间、焦距和视角，全画幅 3∶2 竖幅。机位为合成测试点，未核实可达性。南侧、塞纳河与北侧有建筑遮挡，远景也受普通建筑的加载范围影响。

| 方向或构图 | 离地（m） | 焦距（mm） | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 夏约宫 | 4 | 62 | [v1](eiffel-tower-evidence/v1-trocadero.jpg) | [v2](eiffel-tower-evidence/trocadero.jpg) |
| 战神广场 | 2 | 80 | [v1](eiffel-tower-evidence/v1-champ.jpg) | [v2](eiffel-tower-evidence/champ.jpg) |
| 南侧 | 39 | 66 | [v1](eiffel-tower-evidence/v1-south.jpg) | [v2](eiffel-tower-evidence/south.jpg) |
| 塞纳河 | 78 | 103 | [v1](eiffel-tower-evidence/v1-seine.jpg) | [v2](eiffel-tower-evidence/seine.jpg) |
| 北侧 | 74 | 113 | [v1](eiffel-tower-evidence/v1-north.jpg) | [v2](eiffel-tower-evidence/north.jpg) |
| 拱门 | 2 | 106 | [v1](eiffel-tower-evidence/v1-arch.jpg) | [v2](eiffel-tower-evidence/arch.jpg) |
| 塔顶 | 5 | 272 | [v1](eiffel-tower-evidence/v1-crown.jpg) | [v2](eiffel-tower-evidence/crown.jpg) |
| 远景 | 169 | 560 | [v1](eiffel-tower-evidence/v1-far.jpg) | [v2](eiffel-tower-evidence/far.jpg) |
| 近景 | 2 | 24 | [v1](eiffel-tower-evidence/v1-low.jpg) | [v2](eiffel-tower-evidence/low.jpg) |
| 东南 | 188 | 175 | [v1](eiffel-tower-evidence/v1-mont.jpg) | [v2](eiffel-tower-evidence/mont.jpg) |

[夏约宫方向机位](eiffel-tower-evidence/trocadero-shot.json)可导入。已在最终构建通过分享链接载入并检查模型请求。另验了 [390 × 844 窄屏](eiffel-tower-evidence/mobile.jpg)与[拦截下载后的粗体块回退](eiffel-tower-evidence/fail.jpg)。未测实体手机、其他浏览器或帧耗时。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- eiffel-tower
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-eiffel-tower.py
```

- Blender 5.3.1 在 `.cache/eiffel/` 生成工程与无材质 GLB。[复算脚本](../../scripts/check-eiffel-tower.py)需要 NumPy 和 SciPy。浅克隆用 `--baseline` 指定[旧版资源](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/eiffel-tower-v1.ttlm.gz)。可用 `--asset .cache/landmarks/staging/eiffel-tower/model.ttlm.gz` 检查暂存模型。
- GLB 共 37,528 面。[网页成品](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/eiffel-tower-v2.json)省略细拉杆和栏杆，为 33,656 顶点、32,984 面、500,363 B。旧版 98,633 面、1,320,292 B。排除细节后的输入与转换结果在六方向 CPU 轮廓交并比均为 1。GLB、网页资源和校准 JSON 重复生成哈希一致。
- 全量测试 557 项通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径和本地版构建通过。
