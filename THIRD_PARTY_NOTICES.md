# 第三方许可

MapLibre GL JS 6.16.0 的本地修改还包括：为带有本项目 LOD 回调标记的 DEM/地形覆盖遍历克隆远裁剪范围，补齐远景地标下方的真实 DEM 网格；不修改实际相机及普通地图。版本/签名校验与修改源码随仓库提供，继续保留原 BSD-3-Clause 许可，详见[远景校准](docs/plan/landmark-ground-calibration.md)。

## Open-Meteo 天气

天气预报由 Open-Meteo 提供，汇集各国气象机构的数值模式，数据采用 CC BY 4.0。当前使用免密钥免费服务，仅限非商业用途，服务限额与数据许可分别适用。[Open-Meteo](https://open-meteo.com/)、[来源模式](https://open-meteo.com/en/docs)、[服务条件](https://open-meteo.com/en/terms)、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

应用对云量进行时间插值，降水按累计区间采样。点位低中高云量用于控制程序云层，云块方位、光学透过、配色与降水粒子属于显示近似。预报抓取时间与有效时段在全局信息中展示，实际预测误差随地区和时效变化。

## 潮位（Open-Meteo Marine · Copernicus Marine）

潮汐图层读取 Open-Meteo Marine API 的 `sea_level_height_msl`：MeteoFrance SMOC 海流与潮汐模型，generated using E.U. Copernicus Marine Service Information（[SMOC](https://doi.org/10.48670/moi-00016)）。约 8 km 网格、逐小时，相对全球平均海平面，不是海图基准面，近岸与海湾精度有限，不可用于航行。Open-Meteo 免密钥免费服务仅限非商业用途。[Marine API](https://open-meteo.com/en/docs/marine-weather-api)、[服务条件](https://open-meteo.com/en/terms)

## 极光（NOAA SWPC）与模型

极光图层读取 NOAA Space Weather Prediction Center 的 OVATION Prime 临近预报、行星 Kp 预报与 27 天展望。美国政府数据可自由使用，按 NOAA 要求注明来源，不表示 NOAA 背书。[SWPC](https://www.swpc.noaa.gov/)

地磁坐标使用 IGRF-14（IAGA，2025.0）的一、二阶高斯系数构造偏心偶极（Fraser-Smith 1987）。极光带赤道侧边界使用 Carbary, J. F. (2005), A Kp-based model of auroral boundaries, Space Weather, 3, S10001, [doi:10.1029/2005SW000162](https://doi.org/10.1029/2005SW000162)；系数取自 [carbary-auroral-model](https://github.com/mmatroskin/carbary_auroral_model) 0.0.1（MIT 许可）的转录，未逐项对照原文表格。

## World Atlas 2015 光污染

使用 Fabio Falchi、Pierantonio Cinzano、Dan Duriscoe、Christopher C. M. Kyba、Christopher D. Elvidge、Kimberly Baugh、Boris Portnov、Nataliya A. Rybnikova、Riccardo Furgoni / ISTIL / GFZ Data Services 的 World Atlas 2015，发布版本 1.1。数据按 CC BY-NC 4.0 提供，仅限非商业使用。官方 DataCite 元数据记录 2019-11-13 许可变更，压缩包内 2016 README 的旧禁再分发说明按该更新处理。[数据与许可](https://doi.org/10.5880/GFZ.1.4.2016.001)，[许可文本](https://creativecommons.org/licenses/by-nc/4.0/legalcode)

引用 Falchi 等（2016），Supplement to: The New World Atlas of Artificial Night Sky Brightness，GFZ Data Services，DOI `10.5880/GFZ.1.4.2016.001`，以及 Falchi 等（2016），The new world atlas of artificial night sky brightness，Science Advances 2(6), e1600377，DOI `10.1126/sciadv.1600377`。

本项目去掉北部覆盖外填充值，将有效原生 3×3 像元按线性 mcd/m² 平均为约 2.8 km 格网，保留原始格网注册，再对数编码、gzip 分块。衍生文件位于 `public/light-pollution/atlas-2015/`，继续按 CC BY-NC 4.0 提供。原始和逐块校验值、坐标、处理步骤及下载索引见 [light-pollution.json](src/data/light-pollution.json)，完整来源在 About。

## 地点搜索（Nominatim）

地图的地点搜索使用 OpenStreetMap 基金会运营的 Nominatim 公共服务，结果数据 © OpenStreetMap contributors，ODbL 1.0。按其[使用条款](https://operations.osmfoundation.org/policies/nominatim/)只在用户主动提交时查询、不做边输边搜，本页相邻请求间隔至少 1.1 秒并缓存相同查询；服务方要求停止使用时应改用自建或第三方服务。“我的位置”使用浏览器定位，坐标只在本机使用。

## 当地时区与 tz-lookup

“当地时区”按机位坐标查询 IANA 时区，使用 @photostructure/tz-lookup 11.7.0，CC0 1.0（原 Dark Sky tz-lookup 亦为 CC0）。其有损压缩网格由 Evan Siroky 的 timezone-boundary-builder 生成，后者以 ODbL 1.0 发布、基于 © OpenStreetMap contributors。边境附近与海上可能返回相邻时区，结果仅用于显示当地钟点，拍摄时刻按 UTC 保存。[tz-lookup](https://github.com/photostructure/tz-lookup)、[timezone-boundary-builder](https://github.com/evansiroky/timezone-boundary-builder)、[ODbL 1.0](https://opendatacommons.org/licenses/odbl/)

## 空间站轨道与 satellite.js

ISS（25544）与天宫天和核心舱（48274）的 GP JSON 由 CelesTrak 提供。保留原始轨道字段、UTC 历元及独立的检查状态，空间站白名单筛选和静态镜像均在本项目完成。遵守两小时最短请求间隔和错误暂停要求，署名与快照下载入口在 About。[数据说明](https://celestrak.org/NORAD/documentation/gp-data-formats.php)，[使用政策](https://celestrak.org/usage-policy.php)

传播使用 satellite.js 7.1.0，MIT 许可，Copyright (C) 2013 Shashwat Kandadai, UCSC Jack Baskin School of Engineering。完整许可随应用分发。空间站标记和短轨迹由轨道计算生成，日照参考不构成观测可见性保证。[上游项目](https://github.com/shashwatak/satellite-js)

## 巴纳德环与蛇夫座区域

巴纳德环采用 Sun Shuwei 的 `barnard_loop-1..4.png`。固定上游 CREDITS 4.29 声明这些影像为公有领域，保留原作者署名及声明。Sh2-276 的中心和角径事实引用同版本合并目录的 Sharpless 条目，源文件哈希与记录标识存于目标数据。[固定影像与声明](https://github.com/Stellarium/stellarium/blob/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/CREDITS.md)

蛇夫座复合体采用 `rho-a00/a10/a11/a01.png`，署名 **ESO/S. Guisard (www.eso.org/~sguisard)**。参考来自 ESO0934a 的 B/V/R 光学拼接，上游 CREDITS 4.94 及 ESO 按 CC BY 4.0 使用。两目标依公开四角拼接为派生 TAN 影像，保留原生分辨率说明、源 RGB 及作者处理的有限覆盖。巴纳德环采用显示信号亮度，蛇夫座红光增量排除黄色和蓝色反射结构。生成 PNG 按 CC BY-SA 4.0 提供，制作与输入哈希保存在来源清单。[ESO 资料](https://www.eso.org/public/images/eso0934a/)，[使用条款](https://www.eso.org/public/outreach/copyright/)

## Astronomy Engine 2.1.19

用于本地日月、金木星星历及恒星/银河坐标旋转，使用 MIT 许可。[项目主页](https://github.com/cosinekitty/astronomy)

完整版权与许可随应用发布，见 [third-party-notices.txt](public/third-party-notices.txt)。

## HYG Database v4.1

David Nash / Astronexus 的亮星目录，使用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。本项目提取 V 星等 ≤4.5 的 925 颗恒星，排除太阳、精简字段并加入中文名称。该衍生数据保留相同许可；[子集说明与来源](src/data/README.md)，应用内署名提供完整 JSON 下载。

## OpenNGC 深空数据与轮廓

使用 Mattia Verga / OpenNGC 固定提交，按 CC BY-SA 4.0 分发 12 个目标的衍生目录与独立分量图。轮廓由原项目使用 CDS Aladin 从 DSS2 Color 描绘。已增加中文名称、搜索别名、切平面边界和定性显示分量。摄影参考资料包含九份 CC BY 4.0、两份 CC0 1.0 与一份 CC BY-SA 4.0 来源。来源哈希、历元和修改记录随数据分发。独立 PNG 衍生数据按 CC BY-SA 4.0 提供下载。[OpenNGC 固定版本](https://github.com/mattiaverga/OpenNGC/tree/be3cd6c5498806a2fbb2f7e0452ef802dbb02be0)，[衍生数据](src/data/deep-sky.json)，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

## 深空宽幅影像与色彩参考

- M31：[heic1112f](https://www.astropix.org/image/esahubble/heic1112f)，完整署名 **ESA/Hubble & Digitized Sky Survey 2. Acknowledgment: Davide De Martin (ESA/Hubble)**。这是 ESA/Hubble 已发布并按 CC BY 4.0 提供的成品合成图，不是原始 DSS 数据服务；[ESA/Hubble 使用政策](https://esahubble.org/copyright/)。
- M42：[noao-m42steinberg](https://www.astropix.org/image/noirlab/noao-m42steinberg)，完整署名 **KPNO/NOIRLab/NSF/AURA/Ryan Steinberg and Family/Adam Block**，发布方 NOIRLab 的 AstroPix 存档明确标为 CC BY 4.0，使用可见光 LRGB。
- M45：[noao-m45denton](https://www.astropix.org/image/noirlab/noao-m45denton)，完整署名 **KPNO/NOIRLab/NSF/AURA/Tad Denton/Adam Block**，可见光 RGB。
- M8：[noao-m8wideblock](https://www.astropix.org/image/noirlab/noao-m8wideblock)；NGC7000：[noao-n7000mosblock](https://www.astropix.org/image/noirlab/noao-n7000mosblock)。两幅完整署名均为 **KPNO/NOIRLab/NSF/AURA/Adam Block**，可见光 LRGB。三份新增资料均按 NOIRLab/AstroPix 明示的 CC BY 4.0 使用。
- NGC1499：[noao-n1499block](https://www.astropix.org/image/noirlab/noao-n1499block)，**KPNO/NOIRLab/NSF/AURA/Adam Block**，光学 LRGB、CC BY 4.0；完整 TIFF/AVM 重投影，保留 RGB 细节并加入扩散光支持和独立红色增量。
- IC1805/IC1848：**Giuseppe Donatiello, post-processing: Sun Shuwei**；使用 [Stellarium 固定提交的纹理](https://github.com/Stellarium/stellarium/tree/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/nebulae/default)。[固定 CREDITS 的 4.63 项](https://github.com/Stellarium/stellarium/blob/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/CREDITS.md)及[作者原页](https://www.flickr.com/photos/133259498@N05/54332176110/)明确按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。保留上游去星外观、四角数值注册、重投影、线性化与独立红色增强；不把原图或处理宣称为实测去星/相机定标。未引入 Stellarium 程序代码。

修改：完整可用覆盖的 AVM/TAN 或四角数值注册重投影、缩放、部分星点抑制、线性化及背景扣除；保留基础 RGB，并将定性的额外红色结构单独打包。不用椭圆截断或目录外壳，本项目不生成或扩展资料外的影像；上游去星外观按发布资料保留。原图保留各自 CC BY 4.0 / CC0 1.0，组合 atlas 继续按 CC BY-SA 4.0 提供。不是实测谱线、相机曝光或原始天球精度承诺。完整来源和输入/输出哈希见 [deep-sky.json](src/data/deep-sky.json)。

M45/M8/北美使用同一发布资料的原尺寸 TIFF，最终 RGB 保留高频结构；背景与扩散光支持分别滤波，不对最终 RGB 整体去星或模糊；颜色支持的形态重建抑制外围照片星场并填补白色星核支持孔洞。三图采样边缘为 40 工作像素，M31/M42 为 3 像素。照片星点与光刺保留为参考，不是新增星历或光度定标。

历史验收截图仍包含上一版 eso1103a（ESO/Igor Chekalin）与 heic0512d（÷ 2002 R. Gendler, Photo by R. Gendler）的结构衍生外观，按当时发布方 CC BY 4.0 保留署名；它们不再用于当前运行时图集。

## 四个新增深空参考

- M20 署名 KPNO/NOIRLab/NSF/AURA/Lawrence Johnson and Kathy Ortega/Adam Block，光学 LRGB、CC BY 4.0。使用原尺寸 TIFF、AVM 重投影和联合红蓝扩散结构支持。[发布资料](https://www.astropix.org/image/noirlab/noao-m20johnson)
- M33 署名 KPNO/NOIRLab/NSF/AURA/Ken Hotelling/Flynn Haase，光学 LRGB、CC BY 4.0。使用原尺寸 TIFF、AVM 重投影和连续谱结构支持。[发布资料](https://www.astropix.org/image/noirlab/noao-m33hotelling)
- 玫瑰署名 Kees Scherer，采用 Stellarium 固定版本的 `n2244.png` 与四角坐标。原资料为 Hα+RGB，按 CC BY-SA 4.0 使用。已重投影、缩放并提取定性红光增量。许可依据为上游 CREDITS 第 4.58 项。[来源页](https://commons.wikimedia.org/wiki/File:2244_and_the_Rosette_Nebula.jpg)，[固定许可记录](https://github.com/Stellarium/stellarium/blob/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/CREDITS.md)
- 马头区域署名 Manuel Peitsch, post-processing: Sun Shuwei，采用同一固定版本的 `ic434.png` 与四角坐标。作者资料采用 ASI2600MC-Pro、Optolong L-Pro 和可见光拼接，按 CC BY 4.0 使用。已重投影、提取扩散结构并估计暗区背景对比。许可依据为上游 CREDITS 第 4.132 项。[作者资料](https://manuel-astro.ch/project/south-of-orions-belt/)，[固定纹理与坐标](https://github.com/Stellarium/stellarium/tree/230f2bd84b7827fb16be2a54c2ebdae07edf17a6/nebulae/default)

四份参考的输入/输出 SHA256、原许可、派生处理及注册字段均保存在 `deep-sky.json`。四角资料的 TAN 拟合误差单独记录，既有心脏/灵魂继续使用原来的半像素验收界限。应用采用 12 份独立纹理，并按 CC BY-SA 4.0 提供生成后的 PNG。NGC2024 火树星云共享上述 IC434 参考的注册与像素，新增目录位置、别名和局部查询范围；马头暗区显示权重已减弱。两目标共享一次可见绘制，原作者及许可沿用。[完整数据](src/data/deep-sky.json)

## ESO 银河全景

银河外观衍生自 [ESO eso0932a](https://www.eso.org/public/images/eso0932a/)，署名 **ESO/S. Brunier**，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。已裁切银河平面、缩放、压低星点/光晕、降噪、调整黑位及接缝，转换为 WebP；未使用 AI 修改。原始与输出 SHA-256、坐标约定和改动详见 [milky-way.json](src/data/milky-way.json)，生成入口为 `scripts/build-milky-way.py`。全景不作为星历或光度标定，完整署名在 header 的 About 中按银河影像列出，不依赖图层开关。

## Earcut 3.2.4

用于日月凹多边形及建筑屋顶（含孔洞）三角化，使用 ISC 许可。版权与许可同样包含在 [third-party-notices.txt](public/third-party-notices.txt)。

## OpenFreeMap / OpenStreetMap 建筑及 MVT 解码

建筑按当前机位周边有限范围读取 OpenFreeMap 的版本化 MVT，源数据采用 ODbL，署名为 © OpenStreetMap contributors 与 © OpenMapTiles。渲染高度可能由层数换算或缺省生成，应用未将其作为实测楼高；具体版本和体块近似在右栏表达，来源完整说明集中于 About。地图已有来源署名继续保留。[数据来源](https://openfreemap.org/)、[OSM 版权与许可](https://www.openstreetmap.org/copyright)。

建筑解码直接使用 @mapbox/vector-tile 3.0.0、pbf 5.1.2 及其 @mapbox/point-geometry 1.1.0 依赖，均为 BSD-3-Clause。完整版权及许可随 [third-party-notices.txt](public/third-party-notices.txt) 提供。运行时建筑不写入仓库；评估抽样记录保留来源 URL、版本与校验值。

## 晴空塔无纹理地标

[晴空塔对照记录](docs/plan/skytree-v2.md)中的 v1 画面使用 [Tokyo Skytree, Japan](https://sketchfab.com/3d-models/tokyo-skytree-japan-b4d347b8703f45f48ea8d5fe45d454b9)，作者 [Noah (smiN5214)](https://sketchfab.com/smiN5214)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 去纹理、转换局部坐标、按 634 m 总高缩放、近似定位并减面，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/dcc61bff1016c7ee79699e6d9c98ccb1b57d2a02/public/landmarks/skytree-v1.json)。当前分发的是 [Tamatamatori 独立制作的 v2](public/landmarks/skytree-v2.json)，同样采用 CC BY 4.0。关于模型的来源与署名、[压缩几何](public/landmarks/skytree-v2.ttlm.gz)和清单下载见应用内 About。

锚点参考 OpenStreetMap；朝向参考国土交通省 Project PLATEAU 的东京都墨田区 2025 LOD2.1 水平轮廓，经加工仅提取近似注册参数，未把其几何作为精细塔架。按 [PLATEAU 使用政策](https://www.mlit.go.jp/plateau/site-policy/)保留来源及加工说明。源样本 URL 与哈希见[资料核查](docs/plan/landmark-assessment-evidence/plateau-targets.json)及[注册记录](docs/plan/skytree-evidence/section-registration.json)。

## 上海中心无纹理地标

[上海中心对照记录](docs/plan/shanghai-tower.md)中的 v1 画面使用 [NanoRay 的 Shanghai Tower](https://sketchfab.com/3d-models/shanghai-tower-e24fd5a66bbb4faaa7a8e26d3e7478fa)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、移除材质、缩放、近似定位和减面，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/f905a3e47bbd72acf00394bc18e66f15f7a828a7/public/landmarks/shanghai-tower-v1.json)。

当前分发的 [v2](public/landmarks/shanghai-tower-v2.json) 为 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。地图分部与轮廓参考 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 经 OpenFreeMap 提供的数据。About 提供来源、署名、清单和[压缩几何](public/landmarks/shanghai-tower-v2.ttlm.gz)下载。

离线转换使用 @gltf-transform/core 4.5.0（MIT）及 meshoptimizer 1.3.0（MIT），不进入网页运行时包；版权与许可保留在安装包中。

## d3-celestial 星座及星名数据

使用 Olaf Frohn 项目的固定版本数据（BSD-3-Clause），不引入其渲染库。中文星名按 Hipparcos ID 匹配；星座名称转简体，巨蛇座分为两片，连线端点匹配 HYG v4.1。原始 BSD 许可和修改说明见 [third-party-notices.txt](public/third-party-notices.txt)，[数据说明](src/data/README.md)保留固定来源与导出方式。

## MapLibre GL JS 6.16.0

地形与地图渲染，使用 BSD-3-Clause 许可。本项目为地形绘制补充公开 LOD 函数的传递，并增加按 WebGL 上下文启用的摄影地形 ENU 顶点投影及对数主深度；修改由 `scripts/patch-maplibre.mjs`、`scripts/patch-terrain-perspective.mjs` 和 `scripts/patch-terrain-depth.mjs` 在安装后校验并应用。以上是本项目修改，不代表上游接口。完整版权与许可见 [third-party-notices.txt](public/third-party-notices.txt)。

## 地标批量资源清单

[台北 101 对照记录](docs/plan/taipei-101.md)中的 v1 画面使用 [NanoRay 的 Taipei 101](https://sketchfab.com/3d-models/taipei-101-3ad8ae3d456f425a9602166f35bf0d6e)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/1dabb9b9c93ab983f60ccd1cee3b0ee4e33a7553/public/landmarks/taipei-101-v1.json)。当前分发的 [v2](public/landmarks/taipei-101-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/taipei-101-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[乐天世界塔对照记录](docs/plan/lotte-world-tower.md)中的 v1 画面使用 [NanoRay 的 Lotte World Tower](https://sketchfab.com/3d-models/lotte-world-tower-a1fffe81ef5b419a92e423f59cd32f10)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/11443939f24e675f7e5bf7ae6536d1d90e9f1585/public/landmarks/lotte-world-tower-v1.json)。当前分发的 [v2](public/landmarks/lotte-world-tower-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/lotte-world-tower-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[伊丽莎白塔对照记录](docs/plan/big-ben.md)中的 v2 画面使用 [ManySince910 的 Clock Tower (Big Ben)](https://sketchfab.com/3d-models/clock-tower-big-ben-9a1c691fac774bcca4e2ba565c4c9d9b)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/big-ben-v2.json)。当前分发的 [v3](public/landmarks/big-ben-v3.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/big-ben-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[CN 塔对照记录](docs/plan/cn-tower.md)中的 v1 画面使用 [zayshaa 的 CN Tower](https://sketchfab.com/3d-models/cn-tower-532b6478637c4f6894d9070719a45aaa)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/cn-tower-v1.json)。当前分发的 [v2](public/landmarks/cn-tower-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/cn-tower-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[埃菲尔铁塔对照记录](docs/plan/eiffel-tower.md)中的 v1 画面使用 [Dimiter 的 Eiffel Tower (night lit)](https://sketchfab.com/3d-models/eiffel-tower-night-lit-ba8a39a7219447a0b734a3d17b076d4f)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/002315ca0ec725f7b672270c68bd9c6a5891b14b/public/landmarks/eiffel-tower-v1.json)。当前分发的 [v2](public/landmarks/eiffel-tower-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/eiffel-tower-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[哈利法塔对照记录](docs/plan/burj-khalifa.md)中的 v1 画面使用 [ManySince910 的 Burj Khalifa](https://sketchfab.com/3d-models/burj-khalifa-59e6dd74e5f647158de568b5a7f9cab7)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/04f1835121278389b96d268132e406dc271a8d19/public/landmarks/burj-khalifa-v1.json)。当前分发的 [v2](public/landmarks/burj-khalifa-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/burj-khalifa-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[帆船酒店对照记录](docs/plan/burj-al-arab.md)中的 v1 画面使用 [Success isaac 的 18-burj-al-arab-jumeirah](https://sketchfab.com/3d-models/18-burj-al-arab-jumeirah-70302a0ddc804715ae3aa61db8a7d444)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/04f1835121278389b96d268132e406dc271a8d19/public/landmarks/burj-al-arab-v1.json)。当前分发的 [v2](public/landmarks/burj-al-arab-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑与停机坪摘录](docs/plan/burj-al-arab-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[双子塔对照记录](docs/plan/petronas-towers.md)中的 v2 画面使用 [NanoRay 的 Petronas Twin Towers](https://sketchfab.com/3d-models/petronas-twin-towers-4111f3de53f24ab0a9547205723665b1)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放、调整塔距和桥高并定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/75e2262478a4bf4dd9fa76831d0757d6fcadb6e0/public/landmarks/petronas-towers-v2.json)。当前分发的 [v3](public/landmarks/petronas-towers-v3.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/petronas-towers-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[大阪城天守阁对照记录](docs/plan/osaka-castle.md)中的 v1 画面使用 [Joanthan To 的 Osaka-jo Castle Japan - Toshueyi](https://sketchfab.com/3d-models/osaka-jo-castle-japan-toshueyi-f0aa96d7efd841e2b99c853f8cb08d64)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、减面、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/1188daf75815a040042d6ed08b934506d3b4177d/public/landmarks/osaka-castle-v1.json)。当前分发的 [v2](public/landmarks/osaka-castle-v2.json) 由 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。[建筑分部摘录](docs/plan/osaka-castle-evidence/map.json)由 OpenFreeMap 提供，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。实拍出处与授权见对照记录，仓库不含照片。

[上海环球金融中心对照记录](docs/plan/shanghai-wfc.md)中的 v1 画面使用 [NanoRay 的 Shanghai WFC](https://sketchfab.com/3d-models/shanghai-wfc-ce4389da68b54732b216fc04f765d4db)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去除材质、缩放和定位，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc/public/landmarks/shanghai-wfc-v1.json)。当前分发的 [v2](public/landmarks/shanghai-wfc-v2.json) 为 Tamatamatori 在 Blender 中独立制作，同样采用 CC BY 4.0。轮廓与方向参考由 OpenFreeMap 提供的 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 数据。

[东方明珠对照记录](docs/plan/oriental-pearl.md)中的 v2 画面使用 [drosovila 的 Oriental Pearl, Shanghai.](https://sketchfab.com/3d-models/oriental-pearl-shanghai-a80155b3f47240ce9a2f79fb8bff9024)，按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 去纹理、缩放并转换到当地坐标，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc/public/landmarks/oriental-pearl-v2.json)。旧作及其对照画面仅限非商业使用。当前分发的 [v3](public/landmarks/oriental-pearl-v3.json) 由 Tamatamatori 在 Blender 中独立制作，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。地图分部与方向参考由 OpenFreeMap 提供的 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 数据。

每个已接入模型的作者、原始来源、许可、加工说明及注册参考自动汇总于 [CREDITS.txt](public/landmarks/CREDITS.txt)，并由 About 提供原页面与衍生几何/清单下载。完整来源身份和变换参数随 `public/landmarks/*.json` 分发，源文件只留本地。其他待下载候选不属于已分发资源。

[东京塔对照记录](docs/plan/tokyo-tower.md)中的 v1 画面使用 [Void 的 Tokyo Tower](https://sketchfab.com/models/4f667743965e4260b451ad38efcc3712)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 去纹理、转换本地坐标、按 333 m 总高缩放、近似定位并减面，见[历史处理记录](https://github.com/Imanity/Tamatamatori/blob/bb0d1da37b2ce185d28482a9d1470040efa39f76/public/landmarks/tokyo-tower-v1.json)。当前分发的是 [Tamatamatori 独立制作的 v2](public/landmarks/tokyo-tower-v2.json)，同样采用 CC BY 4.0。
