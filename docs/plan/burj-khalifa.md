# 哈利法塔 v2 · Blender 自建与实拍复核

2026-12-24。第十座存量地标，本地完成对照，用户已确认提交。沿用 `burj-khalifa` 和 828 m 总高。模型由 **Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

**构图变化**　旧版推算目标与模型塔尖水平相距 16.78 m。新版让塔尖落在推算点正上方。旧塔尖本来就在新塔轴附近，因此同一机位的画面里，变化主要在三翼退台和塔冠。使用地标 ID 重新推算时，目标位置会随目录更新。保存成经纬度的固定目标和已存机位不自动平移。

## 塔轴、三翼与地面

| 锚点 | 北纬 | 东经 | 模型针顶相对本版目标的水平偏移 |
| --- | ---: | ---: | --- |
| v1 | 25.197078181° | 55.274215202° | 西 7.22 m，北 15.15 m |
| v2 | 25.197218714° | 55.274156034° | 0 m |

- [地图摘录](burj-khalifa-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，z14/10707/7006，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。取 828 m 分部包围框中心作为塔轴，较原锚点向西 5.96 m、向北 15.57 m，离旧针顶平面位置 1.32 m。地图中心仅是近似。
- 主塔十二个分部各取离塔轴最远的一点，将方向角乘三做圆平均，再除三。按最早退台的西北翼解除 120° 歧义，本地 +X 朝东北，自东逆时针 **24.58°**。地图分部高度用于识别次序，建模高度独立设定。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/burj-khalifa.json)保留原来 27 个分部 ID，覆盖切片中 29 片可见轮廓。六片 15 m 裙房及其他低层体块保留，忽略标为隐藏的 597 m 分部。Mapterhorn 在轴心采样约 15.17 m，沿翼向外每 10 m 采到 60 m，起伏约 12.65–20.29 m。塔底向下延伸 5 m 用于接地，未计入建筑总高。地面读数不代表测绘高程。

## 几何与资料

- [SOM 项目页](https://www.som.com/projects/burj-khalifa/)给出 828 m 总高。[哈利法塔建筑介绍](https://www.burjkhalifa.ae/the-tower/architecture-design/)说明三翼 Y 形平面及随高度依次后退的结构。塔尖分段参考[早期分层研究](https://www.burjdubaiskyscraper.com/2007/Fury_plans/The%20Tier%20Methodology%20of%20the%20Burj%20Dubai.pdf)，只用于理解形态。
- [截面](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/burj_profile.py)用二次曲线生成翼端与弧面，再按高度重组每个方向的截面。三翼在 35 m 以上依次缩到 52.5、43.5、34.5、25.5 m 的半径。最后三处主翼退台约为西北 398 m、东北 452 m、南 514 m。核心上段交错收窄，632–768 m 的短翼按两个方向的实拍轮廓近似，最上方用分段细杆收尾。
- [建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/burj-khalifa.py)分组生成外墙、露台、设备腰线、尖杆、窗梃和层间带。楼层节距、设备位置、表面颜色为示意。无室内、实拍纹理或周边裙房模型。未导入旧模型几何、地图网格或 Google 街景素材。
- [旧版来源及转换说明](../../THIRD_PARTY_NOTICES.md)保留 ManySince910 的署名。旧资源只用于画面对照。

## 实拍对照

用两张公开照片估算各层比例。另四张用于复核，每张都用塔尖和几个退台外角拟合一次相机。86 和 111 有机位坐标先验，其他照片的位置与焦距为估计值。两版沿用完全相同的拟合相机，v1 换算到同一坐标原点并保留旧版放置偏差。横测线不参与拟合。

[标注](burj-khalifa-evidence/observations.json)记录原图 SHA-256、尺寸、相机初值、塔尖、控制点和测线。控制点为高度与原图横纵坐标，测线为原图行号及左右轮廓横坐标，零点在左上角。取可辨认的天空背景，避开遮挡，参考邻近五行的轮廓中位数。仓库不附原照。

| 用途 | Wikimedia Commons 实拍、作者与许可 | 测线 | 左右轮廓偏差中位数，px | 95 分位，px |
| --- | --- | ---: | ---: | ---: |
| 定标 | [东南侧 38](https://commons.wikimedia.org/wiki/File:Burj_Khalifa_%2816260269606%29.jpg) · Laika ac · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 24 | 3.42 → 2.67 | 11.81 → 5.26 |
| 定标 | [溪港 111](https://commons.wikimedia.org/wiki/File:View_from_Rise_-_Dubai_Creek_Harbour.jpg) · Shaheerc · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 18 | 1.44 → 0.84 | 6.88 → 2.53 |
| 复核 | [西侧街景 86](https://commons.wikimedia.org/wiki/File:Dubai_street_view.jpg) · Slywire · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 17 | 2.20 → 1.36 | 8.83 → 5.01 |
| 复核 | [渡轮 43](https://commons.wikimedia.org/wiki/File:Burj_Khalifa_from_a_ferry,_Dubai.jpg) · Jpbowen · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 20 | 5.23 → 1.75 | 9.47 → 4.70 |
| 复核 | [设计区 65](https://commons.wikimedia.org/wiki/File:Dubai_Design_District_View_of_Burj_Khalifa_Afternoon.jpg) · Leakingh · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 20 | 6.87 → 1.07 | 14.90 → 5.00 |
| 复核 | [天际线 76](https://commons.wikimedia.org/wiki/File:Dubai_Skyline_2016.jpg) · Tonenight · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 17 | 1.27 → 0.81 | 6.08 → 4.46 |

[复算结果](burj-khalifa-evidence/calibration.json)比较两版正式 TTLM 三角形与实拍轮廓。四张复核照共 74 条测线、148 个端点，绝对偏差中位数 **3.29 → 1.23 px**，95 分位 **11.74 → 4.83 px**，最大值 24.70 → 7.55 px。单看同一行的可见宽度，消去整体水平位移后，偏差中位数也从 3.91 降至 2.17 px。

**适用范围**　每张照片的退台角点按新截面近似定位，拟合可能偏向新版。塔尖也参与配准，不能用它的残差证明绝对经纬度或日月对齐精度。照片的分辨率、镜头和距离不同，以上像素值只描述这批照片。低层常被前景挡住，近距离立面、各层准确标高和 360° 方向均未全面验证。

## 应用内同机位对照

[Chrome GPU 记录](burj-khalifa-evidence/gpu.json)使用 RTX 5070 Ti、Direct3D 11。每组新旧截图均核对机位、镜头、时间和方向一致。机位均为构图测试点，未核实现场可达性。可导入[湖畔仰拍机位](burj-khalifa-evidence/lake-shot.json)。远处普通建筑可能超出绘制范围，溪港和远景主要看塔形。

| 视角 | 离地 m | 全画幅焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 湖畔仰拍 | 13 | 17 | [v1](burj-khalifa-evidence/v1-lake.jpg) | [v2](burj-khalifa-evidence/lake.jpg) |
| 溪港方向 | 55 | 252 | [v1](burj-khalifa-evidence/v1-creek.jpg) | [v2](burj-khalifa-evidence/creek.jpg) |
| 东侧 | 193 | 115 | [v1](burj-khalifa-evidence/v1-east.jpg) | [v2](burj-khalifa-evidence/east.jpg) |
| 西侧 | 136 | 86 | [v1](burj-khalifa-evidence/v1-west.jpg) | [v2](burj-khalifa-evidence/west.jpg) |
| 南侧 | 171 | 83 | [v1](burj-khalifa-evidence/v1-south.jpg) | [v2](burj-khalifa-evidence/south.jpg) |
| 北侧 | 180 | 83 | [v1](burj-khalifa-evidence/v1-north.jpg) | [v2](burj-khalifa-evidence/north.jpg) |
| 塔冠 | 37 | 340 | [v1](burj-khalifa-evidence/v1-crown.jpg) | [v2](burj-khalifa-evidence/crown.jpg) |
| 三翼 | 55 | 530 | [v1](burj-khalifa-evidence/v1-wings.jpg) | [v2](burj-khalifa-evidence/wings.jpg) |
| 西南侧 | 37 | 113 | [v1](burj-khalifa-evidence/v1-park.jpg) | [v2](burj-khalifa-evidence/park.jpg) |
| 远景 | 130 | 388 | [v1](burj-khalifa-evidence/v1-far.jpg) | [v2](burj-khalifa-evidence/far.jpg) |

另核对 [390 × 844 窄屏](burj-khalifa-evidence/mobile.jpg)、[拦截模型下载后的建筑回退](burj-khalifa-evidence/fail.jpg)和最终子路径构建的机位导入。未测实体手机、跨浏览器一致性或帧耗时。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- burj-khalifa
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-burj-khalifa.py
```

- Blender 5.3.1 在 `.cache/burj/` 生成可编辑工程和无材质 GLB。[复算脚本](../../scripts/check-burj-khalifa.py)需要 NumPy 和 SciPy。浅克隆可用 `--baseline` 指定[旧版 TTLM](https://github.com/Imanity/Tamatamatori/blob/04f1835121278389b96d268132e406dc271a8d19/public/landmarks/burj-khalifa-v1.ttlm.gz)。复算新生成的暂存模型可加 `--asset .cache/landmarks/staging/burj-khalifa/model.ttlm.gz`。
- GLB 为 140,338 面。网页去掉细窗梃与层间带，[正式资源](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/burj-khalifa-v2.json)为 32,284 顶点、20,830 面、246,765 B，旧版为 8,325 面、126,426 B。六方向 CPU 轮廓交并比均为 1，比较对象为排除细节后的输入与转换结果。GLB、TTLM 与校准 JSON 重复生成哈希一致。
- 本地测试 555 项通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径与本地构建通过。
