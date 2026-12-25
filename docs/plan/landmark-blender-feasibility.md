# 地标自建模型与实拍校准可行性

后续已用 Blender 完成[神户港塔试点](kobe-port-tower.md)，并从[东京塔](tokyo-tower.md)开始逐座更新存量地标。以下保留实施前的评估与当时的环境记录。

2026-12-23，基于 `main` 的 `038e6d3`。本轮只做评估、文件兼容性检查与数据抽样，未增加地标、修改运行时或发布资源。

**建议试做一座神户港塔。** 用公开尺寸建立无纹理轮廓，按有地理坐标的开放数据放置，在不同机位的自摄或获授权照片中检验。Blender 可以作为离线制作工具。现有网站继续读取静态资源，用户无需安装 Blender。按 Google 公开的常规使用条件，街景不适合作为模型几何或位置参数的来源。

## 现有流程能复用什么

Tamatamatori 用真实机位、镜头、方向与时间预览地形、建筑、日月和星空，也能给定画面位置反推机位与时间。对“月亮挂在塔尖”这类需求，最重要的是塔尖在哪、轮廓多宽、哪些地方能透出天空。

| 环节 | 当前实现 | 对自建模型的影响 |
| --- | --- | --- |
| 普通建筑 | [建筑生成](../../src/domain/buildings/buildings.ts)按 OpenFreeMap 的 OSM 轮廓和上下高度拉伸，覆盖约 5 km，受瓦片及场景预算约束 | 保留邻楼和未建模的裙楼 |
| 21 处精模 | [配方](https://github.com/Imanity/Tamatamatori/tree/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/)记录 Sketchfab 社区 GLB 的作者、许可、哈希、轴向、中心、总高、旋转角和 WGS84 锚点。现有 20 份 CC BY 4.0、1 份 CC BY-NC 4.0 | 自制几何可走相同的[离线转换](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/scripts/lib/landmark-model.mjs)，来源和授权按实登记 |
| 放置 | 最低点归零，按总高等比缩放，在东、北、上（ENU）坐标中旋转。运行时在锚点采一次地形高程，按 [WGS84 变换](../../src/domain/buildings/landmarks.ts)投到观察者视角 | 坡地、台基和跨高差建筑需查清零点。不使用任意高程常数凑单张照片 |
| 加载与遮挡 | 加载器（已随旧预览删除）在约 50 km 内按预算加载模型。与普通建筑重叠时，须逐一确认瓦片、分部 ID、上下高度和位置，成功后才移除对应体块。远处没有相应粗体块可回退 | 缺少分部登记时，近景不会应用精模。需验证同城预算、重复楼体、失败回退和前景遮挡 |
| 构图推算 | [界面](../../src/ui/solve/CompositionEditors.tsx)与[请求解析](../../src/domain/solve/solve.ts)默认用地标经纬度和距地表总高，未从网格寻找塔尖 | 先核对瞄准点。偏心尖顶、双塔和天桥应分别定义想对准的特征 |

以往的定位主要靠几何配准。[东京塔](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/tokyo-tower.json)按 333 m 定标，用 OSM 四脚拟合约 56.25°，脚中心均方根残差约 2.12 m。[晴空塔](skytree-landmark.md)用 PLATEAU 的 30、100、200 m 三层截面拟合约 10.25°，轮廓残差约 6.48 m，仍有 120° 对称歧义。两种残差衡量的对象不同。[其余批量记录](landmark-batch.md)主要比较模型与 OSM 的多层俯视轮廓。以往浏览器截图检验了显示、替换和回退，尚不能据此声称完成了多机位实拍校准。

## 先分清模型位置和摄影瞄准点

本轮解码了[已发布资源](https://github.com/Imanity/Tamatamatori/tree/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/)，抽取尖顶明确的样本。取最高点以下 0.10 m 内的顶点，用水平包围盒中心估算尖顶中心。双子塔按局部东坐标正负拆成两组。以下距离都相对于目录锚点正上方，仅描述模型内部关系。

| 模型 | 向东 / 向北（m） | 平面距离（m） |
| --- | ---: | ---: |
| 东京塔 | −0.13 / +0.35 | 0.37 |
| 帝国大厦 | +8.62 / −5.68 | 10.32 |
| 双子塔东北尖顶 | +45.80 / +28.11 | 53.74 |
| 双子塔西南尖顶 | −35.77 / −40.87 | 54.32 |

**影响可以直接在画面上看出来。** 以帝国大厦为例，合成机位在锚点正南 0.045°（约 5 km），同一零高程平地，离地 1.6 m。全画幅 36 × 24 mm、3:2 横幅、200 mm、3600 × 2400 像素，镜头对正默认目标。用项目的 [WGS84 射线](../../src/domain/core/geodesy.ts)与[相机投影](../../src/domain/core/celestial-projection.ts)计算，模型最上部顶点投影范围的中心约在目标右侧 34.4 px、上方 2.0 px。实际差异随方位和距离变化。此例未量测建筑的真实坐标，也未测 GPU。

建议每座新模型随制作资料保留塔脚中心、尖顶、观景层等特征的 ENU 米制坐标。单尖塔可把原点选在尖顶垂足并同步调整地理锚点，保持整体落位。双塔可先用现有自定义地面点分别验证，若要从菜单选塔尖再扩展目录和推算。不要为了让某一塔尖居中而平移整栋楼。平屋顶和多峰屋顶也不宜自动把最高顶点当作瞄准点。

## Google 街景与可用替代资料

| 用法 | 判断 |
| --- | --- |
| 单独打开 Google Maps 浏览周边 | 可作一般浏览。将建模和校准依据保留在可独立使用的资料中 |
| 把街景截图导入 Blender 描边、提取尺寸或纹理，用多张街景做摄影测量 | [Google 地理产品指南的 Street View 部分](https://about.google/brand-resource-center/products-and-services/geo-guidelines/)限制截图、离线下载、描摹、创建数据以及软件提取，非商业项目也适用 |
| 自己画模型，只根据街景反推并保存坐标、朝向或修正量 | 这些参数仍来自影像。按上述数据提取限制，建议排除这种用途。普通付费 API 也受 [Maps Platform 条款第 3.2.3 节](https://cloud.google.com/maps-platform/terms)约束。若有另行授权，按其范围重新核查 |
| 建筑运营方、设计方、施工方资料 | 用总高、檐高、塔脚间距、分层尺寸等数值交叉核对。区分结构顶、避雷针、海拔和离地高度。图纸、照片、标志的复制与再发布需另查授权 |
| 开放地理数据 | 日本优先核查具体栋的 [PLATEAU](https://www.mlit.go.jp/plateau/site-policy/) 年份、细节等级、坐标和高程基准，按适用条款注明来源与加工。OSM 可核对底面及分部，遵守[署名与 ODbL](https://www.openstreetmap.org/copyright)，衍生数据库的义务单独判断 |
| 自摄、明确授权、CC0 或许可合适的实拍 | 用于透视匹配、测量和独立验收。逐张记录作者、许可、日期、是否裁切、相机信息和用途，分别确认参考、衍生成果及公开截图的权利。项目允许[直接下载衍生模型](../../src/ui/workspace/AboutSources.tsx)，发布前还应核对建筑所在地对建筑与附属艺术品的规定，例如[日本文化厅说明](https://www.bunka.go.jp/seisaku/chosakuken/seidokaisetsu/pdf/94283401_01.pdf#page=95) |

## 神户港塔试点

这座塔尚未列入目录，结构有规律，适合检验造型、透空和放置。后续若要扩充，优先选尺寸资料充分的塔、灯塔和规则高楼。复杂自由曲面、历史建筑群、沿坡台基的建模和核验成本明显更高，先查开放三维数据。

| 已核对的资料 | 可用信息与局限 |
| --- | --- |
| [大林组施工记录](https://www.obayashi.co.jp/thinking/detail/back003.html)、[日本建设业联合会](https://www.nikkenren.com/publication/ACe/ce/ace1107/bcs.html)、[运营方展望层](https://www.kobe-port-tower.com/shop/gallery-360/) | 总高 108 m，外筒有 32 根直钢管。上、下端直径约 15、25 m，各分 16 份，扭转 135°。展望一层玻璃地板距地约 75 m。可用两圈控制点生成交叉钢管，中央筒、展望层和顶部独立建模。总高含避雷针，不能直接当作钢管跨度 |
| [OpenFreeMap](https://tiles.openfreemap.org/planet) · © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | 取[公开位置](https://en.wikipedia.org/wiki/Kobe_Port_Tower)附近一个 z14 瓦片，版本 `20261220_080001_pt`，坐标 `14/14344/6507`。60 m 内按包围盒中心筛得一个可用体块，瓦片要素 ID `994579212`，底 0 m、顶 108 m，平面包围盒约 26.5 × 26.5 m，中心约 34.682629°N、135.186725°E。可作初始锚点，仍需复核版本、真北朝向与替换范围 |
| [改修后的照片，2024-05-12](https://commons.wikimedia.org/wiki/File:リニューアル後の神戸ポートタワー.jpg) | 小田急4000系ファン，页面标注 CC0，含相机位置和 35 mm 等效焦距 14 mm。按坐标距上述中心约 62 m。方向字段为磁北，不能直接当作项目真北方位。超广角畸变、手机裁切、相机高度都需核对。[另一张 CC0 照片](https://commons.wikimedia.org/wiki/File:Kobe_Port_Tower_on_17th_January_2025.jpg)未见可靠机位。本轮仅核对页面和元数据，未做照片拟合 |

**还需补齐**钢管上下端实际标高、改修后屋顶及避雷针位置、基座与周边地坪关系、能辨认朝向的非对称构件，以及相互独立的实拍机位。目标距大阪城约 31 km，两处可能同时加载。单根直管若用八边截面，两端封口，32 根的理论面数仅为 `32 × (16 + 12) = 896` 个三角面，未计横撑、核心筒、观景台与其他细节。这个估算只用来判断初模成本。

## 试做与验收建议

1. **建立尺寸表。** 给每项参数记下单位、来源、年份和可信范围。对称塔先辨认入口、招牌、外梯等能确定真北方向的构件。单张照片不能独立解出真实尺寸、距离和焦距。对角度或背面缺乏证据的部分保留近似说明。
2. **本地建模。** Blender 以米为单位，原点靠近基座，X 东、Y 北、Z 上。可手工建模或用 [Blender 后台 Python](https://docs.blender.org/manual/en/5.0/advanced/command_line/arguments.html)生成重复结构。把桁架空隙做成真实几何，优先保留逆光轮廓，省略窗纹和室内。保存可复做的脚本、尺寸表或工程，原始影像与制作缓存留在本地。
3. **放置与照片校准。** 用开放轮廓与非对称特征给出初始位置和旋转角。建议至少两处方位拉开的已知机位参与拟合，另留一个未参加拟合的机位验收。用独立周边控制点先校相机位置、高度、视场、滚转、畸变和裁切，再把同一模型的塔脚、层边、轮廓与塔尖投回各张照片，联合调整一个平移和真北旋转角，保持可靠尺寸固定。整栋同向偏移先查相机和锚点，只有上部偏移再查分段比例。避免逐照片移动建筑或随意调焦距。
4. **接入。** 从 [Blender 导出 GLB](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html)，使用单场景、已烘焙的静态三角网格、Float32 坐标与法线，关闭动画、量化、几何压缩和实例扩展。若导出采用 +Y 向上且转换符合预期，世界空间轴映射可用 `["+x","-z","+y"]`。先用不对称测试点检查东西方向。已对真北的模型避免再次旋转。`yawDegrees` 为 ENU 平面逆时针角，与摄影方位角约定不同。
5. **复用[批量制作流程](landmark-pipeline.md)。** `inspect` 后可直接写经核查的配方，再按 ID 执行 `batch`、`check` 和 `integrate --dry-run`。[现有 draft](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/scripts/landmarks.mjs)依赖下载候选表，但批处理不要求来自 Sketchfab。来源和作者页须为真实 HTTPS 链接，许可仅接受 CC BY 4.0、CC0 1.0、CC BY-NC 4.0，自制模型需由权利人确定许可。若不适用，先改许可支持。正式接入还要更新清单及 About 的“社区外观模型”描述、三语词条和公开格式，使用生成命令更新目录及署名。现有模型改动几何或定位要升版重验。

| 验收层次 | 判据 |
| --- | --- |
| 转换和数值 | 单体 ≤ 128,000 顶点、100,000 面、压缩 2 MiB、解压 4 MiB。全场 300,000 面。现有[六方向检查](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/scripts/lib/landmark-coverage.mjs)要求减面前后轮廓交并比 ≥ 0.98、最大栅格覆盖距离 ≤ 1 m。这些只检验转换损失 |
| 浏览器画面 | 近处核对塔脚、有无重影、邻楼和镂空，远处核对长焦、地形遮挡、同城预算和载入失败。CPU 检查不能替代 GPU 画面 |
| 实景构图 | 逐机位报告尖顶、观景层、底边的角度与像素偏差。建议先以留出照片尖顶偏差 ≤ 0.05° 作为试点目标，约相当于 5 km 横向 4.4 m。若机位或镜头本身的不确定度已超过目标，仅登记近似验证。未达标时先排查实拍信息、坐标基准、瞄准点和造型，再决定是否重建 |

**投入建议。** 先投入一座塔的尺寸核查和粗模。若公开资料不足以定位关键点，先保留普通建筑。若多视角均能对上，再细化桁架和批量脚本。现有 21 处优先排查瞄准点与明显造型偏差，无需整体替换。

## 本轮核查范围

- `npm run landmarks:verify` 通过，21 处已有画面登记，待验 0 项。`node --experimental-strip-types --test "tests/buildings/*.test.mjs"` 通过 57 项。既有画面记录未重新拍摄。
- 兼容性抽样使用 Khronos 的 [OrientationTest](https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/OrientationTest/README.md)（GLB 内署名 Analytical Graphics, Inc. / Ed Mackey，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。文件标注由 Blender glTF 导出器生成，另有三处旋转表达经过手工修改。源 SHA-256 为 `a91cf448f37de06ab61bc615e123692dd29ac185e6c69e1fdbf1cf53e41045b2`。在内存中按世界变换、合成高度 100 m、无减面转换为 TTLM，1,048 顶点、524 面、压缩 9,984 字节，六方向轮廓交并比均为 1，资源校验与运行时解码通过。未将样本写入应用。
- 本机常用安装目录、命令路径和当前 Python 环境未发现可调用的 Blender 或 `bpy`。未安装软件、未在 Blender 实际建模导出、未接入神户港塔、未做新的 GPU 或实拍精度验收。没有获取或处理 Google 街景影像。
