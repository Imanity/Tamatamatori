# 晴空塔 v2 · Blender 自建与新旧对照

2026-12-23。存量地标迁移的第二座。由 **Tamatamatori** 独立建模，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。保留 `tokyo-skytree`、原塔轴坐标和总高。已通过用户验收，下一座为上海中心。

两张复核照片中，天望甲板和塔身两侧更接近实拍。可见顶缘的偏差在两张照片中都增加了。用地标做日月对齐时，推算瞄准的塔轴位置没有改变。

## 同机位对照

[北侧测试机位](skytree-v2-evidence/north-shot.json)离塔约 1.3 km，离地 110 m，全画幅 66 mm、3:2 竖幅。机位为测试合成，未核实现场可达性。应用对两版使用相同的建筑色和光照，钢材与蓝灰色窗带的材质保留在 Blender 文件里。

| v1 · Noah | v2 · Tamatamatori |
| --- | --- |
| ![旧版北侧](skytree-v2-evidence/v1-north.jpg) | ![新版北侧](skytree-v2-evidence/north.jpg) |

| 观察方向 | 旧版 | 新版 | 画面 |
| --- | --- | --- | --- |
| 南侧 63 mm | [v1](skytree-v2-evidence/v1-park.jpg) | [v2](skytree-v2-evidence/park.jpg) | 观察塔身收分及钢架透空 |
| 东侧 74 mm | [v1](skytree-v2-evidence/v1-east.jpg) | [v2](skytree-v2-evidence/east.jpg) | 近楼挡住部分塔脚 |
| 隅田川 55 mm | [v1](skytree-v2-evidence/v1-river.jpg) | [v2](skytree-v2-evidence/river.jpg) | 前景高楼遮住下半段 |
| 局部 131 mm | [v1](skytree-v2-evidence/v1-close.jpg) | [v2](skytree-v2-evidence/close.jpg) | 天望甲板、中继段与天望回廊 |
| 西侧约 6.9 km，350 mm | [v1](skytree-v2-evidence/v1-far.jpg) | [v2](skytree-v2-evidence/far.jpg) | 塔基附近超出普通建筑 5 km 显示范围 |

旧版为 [Noah (smiN5214) 的 Tokyo Skytree, Japan](https://sketchfab.com/3d-models/tokyo-skytree-japan-b4d347b8703f45f48ea8d5fe45d454b9)，按 CC BY 4.0 去纹理、缩放、定位和减面，见[原始接入记录](skytree-landmark.md)。当前地图上的建筑分部已变动，原版在近景自动保留粗体块。为单独比较几何，近景对照只在测试浏览器把 v1 的匹配列表换成当前列表，保留旧模型和旧朝向。远景两版均直接加载。每组使用相同的机位、镜头和时刻。受全场面数预算影响，周边普通楼房的数量可能有变化。

## 结构与放置

- [建模脚本](../../scripts/build-tokyo-skytree.py)在 Blender 5.3.1 中生成 24 个可编辑部件。依据[晴空塔官方构造介绍](https://www.tokyo-skytree.jp/group/pre-learning/skytree/construction/parts.php)与[结构说明](https://www.tokyo-skytree.jp/about/spec/structure/)，塔脚按边长 68 m 的正三角形布置，约 50 m 合龙，内设心柱。天望甲板保留 340、345、350 m 三层窗带，上方另建天望回廊的螺旋外廊。
- 参照[日本制铁剖面图](https://www.nipponsteel.com/news/old_nsc/news/data/20101216102856_1.pdf#page=2)、[日本溶接協会的结构资料](https://www-it.jwes.or.jp/rumpes/rumpes026-03.pdf#page=10)和[大林组的天线塔施工说明](https://www.obayashi.co.jp/solution_technology/detail/skytree23.html)。三角截面向约 315 m 处的正二十四边形过渡，497 m 附近以上为六边形天线塔、设备外罩、制振机房及屋顶避雷构件，总高 634 m。梁间距、外廊起止方位、设备和屋顶细节为近似值。建模不读取 v1 几何，未使用 Google 街景或实拍贴图。
- 以 [OpenFreeMap / © OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 窄塔尖分部中心为锚点，纬度 35.71004508243534、经度 139.81071889400482。地面取现有地形高程，未改变基准。核对 `20261220_080001_pt` 的 `14/14554/6450`，450 m 分部 2882691482 的底高从 410 改为 0，增加 497 m 分部 5579385930，保留 350 和 634 m 分部。[配方](../../landmarks/recipes/tokyo-skytree.json)要求四个分部都匹配，缺失或下载失败时保留普通建筑。
- 取[国土交通省 Project PLATEAU](https://www.mlit.go.jp/plateau/site-policy/) 墨田区 2025 LOD2.1 [水平截面的目标轮廓](skytree-evidence/section-registration.json)。排除混有裙房的 30 m 层，按 100、200 m 各三个外角拟合首个塔脚朝向。由正东顺时针 23.79°，另两脚相隔 120°。两层角点均方根差各约 1.61 m。三角对称仍有 120° 歧义。两版模型本地轴和拟合方法不同，旋转值和残差不能直接相减。

## 实拍复核

用 [Akonnchiroll 的 2023 年照片](https://commons.wikimedia.org/wiki/File:Tokyo_Skytree_2023.jpg)（CC0）和 [Adrian Kauz 的 2024 年桥上照片](https://commons.wikimedia.org/wiki/File:View_towards_Tokyo_Skytree,_Komata_Bridge,_Tokyo,_Japan,_2024-01-01.jpg)（CC BY 4.0）确定外形细节。另两张复核照只用楼层及横梁标高和相机先验估计姿态，留出塔顶与左右边缘。每张照片对两版使用同一相机，将最终 TTLM 三角形投影到原图像素坐标，逐行比较可见左右边缘。原图不进仓库。

| 复核原图 | 测线 | 边缘绝对差中位数 v1 → v2 | 可见顶缘中心偏差 v1 → v2 | 顶缘角差 v1 → v2 |
| --- | ---: | ---: | ---: | ---: |
| [西北侧北とぴあ，2019](https://commons.wikimedia.org/wiki/File:Tokyo_Sky_Tree_viewed_from_Hoku_Topia_2019-05-04.jpg)，6000 × 4000，Cheng-en Cheng，CC BY-SA 2.0 | 26 | 6.10 → 2.83 px | 8.73 → 8.95 px | 0.0264° → 0.0270° |
| [南侧，2014](https://commons.wikimedia.org/wiki/File:Tokyo_Skytree_2014_Ⅲ.jpg)，1632 × 2500，Kakidai，CC BY-SA 3.0 | 32 | 8.85 → 3.15 px | 2.66 → 5.40 px | 0.0208° → 0.0422° |

116 个边缘点合并后，中位数 7.11 → 2.92 px，95 分位 27.41 → 11.90 px，最大偏差 39.20 → 22.04 px。不同原图的像素尺度不同，合并统计仅供同一批照片前后对比。塔顶较宽，横坐标取最高 3 m 内投影左右极值的中点，纵坐标取投影最高处。两张图的顶缘角差均小于试点参考值 0.05°，均较 v1 增加。

**日月对齐的限制**　推算以塔轴高出地面 634 m 的点为目标。仰拍时，近侧屋檐可能投影到轴心上方。在两张拟合照片里，轴心点到实拍可见顶缘的差为 7.97 px（0.0241°）和 12.84 px（0.1002°）。这个量对两版相同，含相机估计和读图误差。北とぴあ的具体拍摄位置仅为估计，南侧照片缺少精确方位，按正南近似，拍摄年代也不同。样本不足以给出通用瞄准补偿或绝对实景精度。

[标注与照片校验值](skytree-v2-evidence/observations.json)中，`observerENU` 为塔到机位从正东逆时针的角度，`controls` 依次为标高、向相机方向的水平偏移、图像 x 和 y，`edges` 为图像行号和左右端点。[复算结果](skytree-v2-evidence/calibration.json)中，`poses` 按水平距离、相对高度、像素焦距、水平偏角、仰角和横滚角排列，`axis634` 记录两版共用的塔轴投影。

## 复现与验证

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-tokyo-skytree.py
node scripts/landmarks.mjs inspect --input=.cache/skytree/tokyo-skytree.glb
node scripts/landmarks.mjs batch --ids=tokyo-skytree --input=.cache/skytree/tokyo-skytree.glb
node scripts/landmarks.mjs check --ids=tokyo-skytree
node scripts/landmarks.mjs integrate --ids=tokyo-skytree --dry-run
python scripts/check-tokyo-skytree.py
npm run landmarks:verify
```

- Blender 输出 `.cache/skytree/tokyo-skytree.blend` 和无材质 GLB。[复核脚本](../../scripts/check-tokyo-skytree.py)需要 NumPy、SciPy，默认从 Git 提交 `dcc61bf` 读取 v1，浅克隆可用 `--baseline` 指定[旧文件](https://github.com/Imanity/Tamatamatori/blob/dcc61bff1016c7ee79699e6d9c98ccb1b57d2a02/public/landmarks/skytree-v1.ttlm.gz)。历史建筑预算复算使用同一提交的 v1 几何和旧目录，配合当时的缓存地图运行 `node scripts/check-building-budget.mjs --dry-run`。
- [v2 清单](../../public/landmarks/skytree-v2.json)记录 64,788 顶点、64,416 三角面，压缩后 876,860 B。v1 为 88,581 三角面、1,236,544 B。六方向 CPU 栅格轮廓交并比均为 1，仅说明转换保留输入轮廓。
- [Chrome 实机 GPU 记录](skytree-v2-evidence/gpu.json)使用 NVIDIA RTX 5070 Ti，核对上述场景、[390 × 844 视口](skytree-v2-evidence/mobile.jpg)和[拦截晴空塔下载](skytree-v2-evidence/fail.jpg)。失败时晴空塔退回粗体块，东京塔仍加载。未测实体手机。全量测试 546 项通过，Windows 符号链接检查跳过 1 项，Pages 子路径与本地构建均通过。
