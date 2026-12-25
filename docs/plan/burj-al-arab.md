# 迪拜帆船酒店 v2 · Blender 自建与实拍复核

2026-12-24。第十一座存量地标，已完成本地对照，用户已确认提交。沿用 `burj-al-arab` 和 321 m 总高。**Tamatamatori** 独立建模，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

**构图变化**　从东北海面看，旧版帆面偏宽，桅肩上方的三角开口偏小。新版收窄外弧梁和客房翼，恢复桅肩开口、向岸侧外伸的圆形停机坪和海侧横向悬挑的椭圆餐厅。六张复核照的轮廓偏差中位数和桅尖偏差均下降。广角画面边缘仍有明显误差。

## 位置与高度

| 锚点 | 北纬 | 东经 | 桅尖相对本版推算目标的水平偏移 |
| --- | ---: | ---: | --- |
| v1 | 25.141281038° | 55.185401904° | 西 35.14 m，北 16.03 m |
| v2 | 25.14154398° | 55.18501642° | 0 m |

- [地图摘录](burj-al-arab-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，z14/10703/7009，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。取 [OSM 停机坪](https://www.openstreetmap.org/way/202638340)外接矩形中点 25.141186036° N、55.185551941° E。扇形主楼上离它最远的顶点在海侧，从该点指向停机坪中心作为本地 +X，自东顺时针 36.29°。
- 侧面定标照 54、75 上，桅尖与停机坪中心的水平距离约 145、275 px。根据桅肩和停机坪的高度差估算每米约 2.2、4.1 px，取水平距离约 67 m。沿 +X 反向退到桅尖垂足作为新原点。这个估算受角度和透视影响，未取得测量坐标。
- 新旧推算目标相距 **48.58 m**。旧模型的桅尖与旧推算目标本来就相隔 **38.62 m**，因而两版桅尖平面位置实际相差约 **13.63 m**。使用地标 ID 再推算会跟随新位置。已保存的固定经纬度机位不自动平移。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/burj-al-arab.json)只替换 ID 127005462 的 321 m 主体，保留六片 5 m 低层体块。为覆盖新原点到主楼中点的距离，分部半径由 20 m 扩至 60 m，仍核对瓦片、ID、高度和底高。Mapterhorn 在原点约 4.22 m，沿主轴及两翼方向采样约 2.04–5.72 m。底部向下延伸 4 m，未计入建筑高度。

## 几何资料与实现

- [照明设计方 Speirs Major](https://www.speirsandmajor.com/projects/506/burj-al-arab)给出 321 m 高度和帆面尺度。[Red Bull 的停机坪资料](https://www.redbull.com/us-en/projects/bullseye-landing)给出圆盘直径约 27 m。[建筑构造说明](https://www.designingbuildings.co.uk/wiki/Burj_al_Arab%2C_Dubai)描述了停机坪与悬挑餐厅的位置。海面、岛面与地形数据的起算面不同，模型按实拍比例取相对岛面的停机坪顶高 205 m、餐厅中心高 191 m 和桅肩高 273 m。
- [参数截面](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/arab_profile.py)控制帆面半宽、前缘鼓度、双翼和外弧梁随高度的变化。[建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/burj-al-arab.py)生成十段张拉膜、两道弧梁、三层双弦斜撑、顶部横撑和削尖桅杆。圆盘下方有锥托和支腿，海侧餐厅沿横向伸出。外观属于构图简模，楼层、颜色和结构尺寸均有近似。
- 未导入社区模型、地图网格或 Google 街景素材，不含室内与实拍贴图。旧版仅用于比较，Success isaac 的署名和许可见[第三方说明](../../THIRD_PARTY_NOTICES.md)。

## 实拍复核

三张照片用于确定比例，另外六张用于比较。每张用桅肩、停机坪和近侧餐厅端面的中心拟合相机，能辨认长直边时再取两行约束翻滚角。18、63 和 12 号照片带机位坐标，用作距离和方向的宽松先验。桅尖和下表中的横测线不参与拟合。

[原图标注](burj-al-arab-evidence/observations.json)包括尺寸、SHA-256、初始相机参数、控制点、桅尖和测线。各点按原图左上角为零的像素坐标记录，测线依次为行号、左右边缘。取可辨认的轮廓，参考相邻五行的颜色中位数，避开树木、前景建筑及低对比处。实拍文件只作本地对照。

| 用途 | Wikimedia Commons 照片、作者与许可 | 测线 | 轮廓偏差中位数，px | 桅尖偏差，px |
| --- | --- | ---: | ---: | ---: |
| 定标 | [高处定标 54](https://commons.wikimedia.org/wiki/File:Dubai_skyscrapers,_coastline_and_Burj_Al-Arab.jpg) · Ahmad Ardity · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 19 | 35.38 → 2.82 | 20.02 → 6.15 |
| 定标 | [日落定标 75](https://commons.wikimedia.org/wiki/File:Sunset_of_Dubai_Jumeirah_beach.jpg) · Phil6007 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 21 | 62.82 → 4.77 | 50.47 → 10.30 |
| 定标 | [正面定标 79](https://commons.wikimedia.org/wiki/File:View_Towards_Burj_al_Arab_%285607402333%29.jpg) · neekoh.fi · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 20 | 13.94 → 1.24 | 8.71 → 1.73 |
| 复核 | [海滩逆光 18](https://commons.wikimedia.org/wiki/File:Jumeirah_Beach_-_panoramio_%283%29.jpg) · Aidas U. · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 22 | 44.32 → 7.45 | 37.40 → 7.34 |
| 复核 | [海滩远景 63](https://commons.wikimedia.org/wiki/File:Jumeirah_Beach_-_panoramio_%282%29.jpg) · Aidas U. · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 19 | 28.94 → 2.92 | 24.33 → 4.41 |
| 复核 | [广角边缘 38](https://commons.wikimedia.org/wiki/File:Burj_al_arab_sun_set_view.jpg) · Sathyapriyan22 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 25 | 60.51 → 8.56 | 62.72 → 42.92 |
| 复核 | [公路 33](https://commons.wikimedia.org/wiki/File:Burj_Al_Arab_@_Walk_from_Madinat_Jumeirah_to_Emirates_Mall_@_Dubai_%2815692244700%29.jpg) · Guilhem Vellut from Annecy, France · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 15 | 25.65 → 5.11 | 9.29 → 3.83 |
| 复核 | [水道 19](https://commons.wikimedia.org/wiki/File:Madinat_Jumeirah-Dubai3303.JPG) · Diego Delso · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 17 | 41.92 → 10.93 | 12.41 → 8.10 |
| 复核 | [正面 12](https://commons.wikimedia.org/wiki/File:Burj_Al_Arab,_Dubai.jpg) · Heba Hashem · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 14 | 25.43 → 1.87 | 14.59 → 3.91 |

- [复算结果](burj-al-arab-evidence/calibration.json)将两版 TTLM 置于同一相机下，保留两版真实的相对位置差。六张复核照共 112 条横测线、224 个端点，绝对偏差中位数 **38.24 → 5.76 px**，95 分位 132.83 → 21.55 px。左右误差相减可消除整体水平位移，可见宽度偏差中位数 70.78 → 9.89 px。六个桅尖的偏差中位数 **19.46 → 5.88 px**。
- 最差的广角边缘照 38 中，桅尖仍偏 42.92 px，按拟合相机约 0.46°。塔靠近照片左边缘，未拟合镜头畸变。相机依赖新版近似几何的控制点，可能偏向新版。照片大小、镜头和距离也各不相同，统计只描述当前样本，无法证明绝对地理精度、全方向实景精度或日月对齐精度。

## 浏览器预览

[GPU 记录](burj-al-arab-evidence/gpu.json)使用桌面 Chrome、RTX 5070 Ti 和 Direct3D 11。同组两版的机位、时间、朝向和镜头相同。下列机位仅用于模拟构图，部分在海面或高处，未核实可达性。远景普通建筑可能超出绘制范围。

| 方向 | 离地 m | 全画幅焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 东北海面 | 5 | 85 | [v1](burj-al-arab-evidence/v1-beach.jpg) | [v2](burj-al-arab-evidence/beach.jpg) |
| 南侧 | 22 | 78 | [v1](burj-al-arab-evidence/v1-south.jpg) | [v2](burj-al-arab-evidence/south.jpg) |
| 引桥方向 | 48 | 79 | [v1](burj-al-arab-evidence/v1-bridge.jpg) | [v2](burj-al-arab-evidence/bridge.jpg) |
| 西南侧 | 140 | 241 | [v1](burj-al-arab-evidence/v1-west.jpg) | [v2](burj-al-arab-evidence/west.jpg) |
| 海侧背面 | 3 | 116 | [v1](burj-al-arab-evidence/v1-sea.jpg) | [v2](burj-al-arab-evidence/sea.jpg) |
| 西北斜视 | 25 | 110 | [v1](burj-al-arab-evidence/v1-oblique.jpg) | [v2](burj-al-arab-evidence/oblique.jpg) |
| 东北远眺 | 149 | 320 | [v1](burj-al-arab-evidence/v1-kite.jpg) | [v2](burj-al-arab-evidence/kite.jpg) |
| 桅肩特写 | 12 | 243 | [v1](burj-al-arab-evidence/v1-crown.jpg) | [v2](burj-al-arab-evidence/crown.jpg) |
| 弧梁特写 | 136 | 954 | [v1](burj-al-arab-evidence/v1-frame.jpg) | [v2](burj-al-arab-evidence/frame.jpg) |
| 远景 | 136 | 640 | [v1](burj-al-arab-evidence/v1-far.jpg) | [v2](burj-al-arab-evidence/far.jpg) |

可导入[东北侧海面机位](burj-al-arab-evidence/beach-shot.json)。最终 Pages 子路径构建已验证分享链接载入，另核对 [390 × 844 窄屏](burj-al-arab-evidence/mobile.jpg)和[拦截下载后的粗体块回退](burj-al-arab-evidence/fail.jpg)。未测实体手机、其他浏览器或帧耗时。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- burj-al-arab
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-burj-al-arab.py
```

- Blender 5.3.1 在 `.cache/arab/` 生成工程和无材质 GLB。[复算脚本](../../scripts/check-burj-al-arab.py)使用 NumPy 和 SciPy。浅克隆可用 `--baseline` 指向[旧版资源](https://github.com/Imanity/Tamatamatori/blob/04f1835121278389b96d268132e406dc271a8d19/public/landmarks/burj-al-arab-v1.ttlm.gz)，暂存模型使用 `--asset .cache/landmarks/staging/burj-al-arab/model.ttlm.gz`。
- GLB 为 11,454 面，去掉细层间带和窗饰后，[正式资源](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/burj-al-arab-v2.json)为 8,213 顶点、7,982 面、109,925 B。旧版 29,999 面、598,567 B。排除细节后的输入与转换结果在六个方向的 CPU 轮廓交并比均为 1。GLB、网页资源和校准 JSON 重复生成哈希一致。
- 本地测试 556 项通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径与本地构建通过。
