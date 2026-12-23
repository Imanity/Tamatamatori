# 东方明珠 v3 · Blender 自建与实拍复核

2026-12-23。第四座存量地标，已完成本地复核，用户已确认提交。保留 `oriental-pearl`、原锚点和 468 m 总高。新模型由 **Tamatamatori** 独立制作，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。

**构图结论**　球体的宽度和位置更接近三张复核照，长焦能看到桁架间的天空。两版塔尖几乎重合，日月贴塔尖的精度没有明显改善。近看塔脚仍有误差，东南仰拍时左侧斜撑偏外约 56 px。

## 同机位画面

[北外滩测试机位](oriental-pearl-evidence/north-shot.json)距塔约 0.7 km，离地 35 m，全画幅 48 mm，3:2 竖构图。用于比较的机位均为合成输入，未核实实地可达性。两版使用相同的镜头、时刻和方向，在原有地图分部上直接加载。

| v2 · drosovila | v3 · Tamatamatori |
| --- | --- |
| ![旧版北外滩](oriental-pearl-evidence/v2-north.jpg) | ![新版北外滩](oriental-pearl-evidence/north.jpg) |
| ![旧版上球和钢桅杆](oriental-pearl-evidence/v2-close.jpg) | ![新版上球和钢桅杆](oriental-pearl-evidence/close.jpg) |

其他机位有外滩 [v2](oriental-pearl-evidence/v2-bund.jpg) / [v3](oriental-pearl-evidence/bund.jpg)、斜撑 [v2](oriental-pearl-evidence/v2-base.jpg) / [v3](oriental-pearl-evidence/base.jpg)、南侧 [v2](oriental-pearl-evidence/v2-south.jpg) / [v3](oriental-pearl-evidence/south.jpg)、东南 [v2](oriental-pearl-evidence/v2-east.jpg) / [v3](oriental-pearl-evidence/east.jpg) 和 6.4 km 远景 [v2](oriental-pearl-evidence/v2-far.jpg) / [v3](oriental-pearl-evidence/far.jpg)。外滩、南侧和远景有前景遮挡，东南侧近景的塔脚超出画幅。

旧版画面使用 [drosovila 的 Oriental Pearl, Shanghai.](https://sketchfab.com/3d-models/oriental-pearl-shanghai-a80155b3f47240ce9a2f79fb8bff9024)，去纹理、缩放、转换坐标并近似定位，仍按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 署名且仅限非商业使用。见[历史记录](landmark-batch.md#东方明珠替换v2)。旧几何只在对照和复算时读取。

## 建模和放置

- [建模脚本](../../scripts/build-oriental-pearl.py)在 Blender 5.3.1 中生成 24 组可编辑部件。按[文旅部介绍](https://sjfw.mct.gov.cn/site/dataservice/culdetails?curId=10&id=34847)取塔身高 350 m、总高 468 m。[设计回顾](https://www.jfdaily.com/wx/detail.do?id=12785)给出直径 9 m 的主柱、直径 7 m 的斜撑和七组连梁。下球、上球直径分别为 50、45 m，按[图集中的标高](https://k.sina.cn/article_6489140332_p182c86c6c00100j7pa.html)将下球、上球和太空舱的中心放在 93、272.5、342 m。
- 三个支承球、五个小球、两个大球和太空舱分开制作。桅杆使用立杆、交叉斜杆与检修台，避免旧版去纹理后透空部分变实心。球面分格、入口雨篷、通信设备及天线变截面简化，塔座只做中央平台和入口雨篷，省略外围商场及绿化屋面。塔脚参考 [Tim Sheerman-Chase 的照片](https://commons.wikimedia.org/wiki/File:Base_of_Oriental_Pearl_Tower.jpg)（CC BY 2.0）。玫红幕墙等材质只用于 Blender，应用沿用统一建筑色。未使用 Google 影像或照片贴图。
- [地图记录](oriental-pearl-evidence/map.json)来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 经 OpenFreeMap 提供的 `20261220_080001_pt`、`14/13721/6693`。沿用全部 34 个分部的 ID、顶高与底高，锚点为 31.241893518° N、121.495260006° E，地面取同源高程。以三柱和十层斜撑的中心方向合并估计朝向。首柱从正东逆时针转 8.91°，斜撑与主柱相差 60°，斜撑方位残差均方根 2.07°。主体每 120° 重合，入口方向只能近似。v2 使用另一套局部轴，两个旋转参数不能直接相减。
- 主柱中心距轴 9.25 m。斜撑中心半径随标高线性拟合为 `56.99 − 0.5827 × z` 米，倾角约 59.8°。设计回顾和图集分别记 58°、60°，模型采用地图拟合值。斜撑底面按水平面截断到 0 m。
- 太空舱直径也有出入。设计回顾记 14 m，图集记 16 m，旧模型约 19 m。用[北外滩定标照](https://commons.wikimedia.org/wiki/File:Oriental_Pearl_Tower_view_from_the_North_Bund,_Oct._21st,_2026.jpg)（Bechology，CC BY-SA 4.0）在第 1220、1250、1275 行测量。固定相机后对比理想球面投影，三种直径的宽度绝对偏差中位数分别为 15.65、5.06、35.39 px，因此取 16 m。这张照片不计入复核统计。

## 实拍复核

[原始标注](oriental-pearl-evidence/observations.json)记录照片作者、来源、许可、校验值和像素坐标，原片不入库。每张图用下球、上球、太空舱的椭圆中心以及拍摄位置和高度估计相机。按主点居中的针孔模型校正球心投影与椭圆中心的差。塔尖和边缘不参与相机拟合。先在原片标出左右轮廓附近的搜索区，用局部颜色梯度定位边缘。斜撑与背景或阴影交错处直接读可见外缘，避开被树挡住的区域。两版都投影实际 TTLM 三角形，对每条水平测线取最左及最右交点。

| 复核照 | 测线数 | 两侧偏差中位数 v2 → v3 | 塔尖二维偏差 v2 → v3 | v3 塔尖角差 |
| --- | ---: | ---: | ---: | ---: |
| [金茂俯拍，2083 × 3703](https://commons.wikimedia.org/wiki/File:Oriental_Pearl_Tower_from_Jin_Mao_Tower.jpg)，Zossolino，CC BY-SA 4.0 | 38 | 10.71 → 4.19 px | 19.59 → 19.59 px | 0.1757° |
| [江面远景，2736 × 1824](https://commons.wikimedia.org/wiki/File:2014.11.16.144847_Oriental_Pearl_Tower_Shanghai.jpg)，Hermann Luyken，CC0 | 31 | 3.87 → 0.97 px | 7.06 → 7.06 px | 0.1321° |
| [东南仰拍，2000 × 3000](https://commons.wikimedia.org/wiki/File:Oriental_Pearl_Tower_in_Shanghai.jpg)，Dmitry A. Mottl，CC BY-SA 4.0 | 33 | 12.19 → 3.07 px | 26.94 → 26.93 px | 0.4687° |

合并三张照片的 204 个边缘点，中位数从 8.70 降至 2.46 px，95 分位从 46.21 降至 16.09 px，最大值从 77.99 降至 55.62 px。分辨率不同，像素统计仅用于同样本前后比较。最大偏差在东南仰拍第 2380 行的左侧支撑。定标照下部也有偏宽现象。相机位置、姿态、主点及标注均有不确定性，不能把照片角差当作地标坐标的固定补偿量。

另有[一张近景](https://commons.wikimedia.org/wiki/File:Oriental_Pearl_Tower_20251126.jpg)（Supanut Arunoprayote，CC BY 4.0），拍摄位置距轴约 332 m，拟合却得到 571 m，塔尖偏差 165 px。无法确认照片投影和机位标注是否匹配，保留在 `diagnostic` 中，未计入复核统计。

[复算结果](oriental-pearl-evidence/calibration.json)中，`poses` 依次为水平距离、相对高度、像素焦距、水平偏角、仰角和横滚角。`observerENU` 为从塔轴看向拍摄位置的方向，从正东逆时针计算。`edges` 按图像行、左边缘、右边缘排列，`edgeOffsets` 是投影横坐标减实拍横坐标。

## 复现与检查

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-oriental-pearl.py
node scripts/landmarks.mjs inspect --input=.cache/pearl/oriental-pearl.glb
node scripts/landmarks.mjs batch --ids=oriental-pearl --input=.cache/pearl/oriental-pearl.glb
node scripts/landmarks.mjs check --ids=oriental-pearl
node scripts/landmarks.mjs integrate --ids=oriental-pearl --dry-run
python scripts/check-oriental-pearl.py
npm run landmarks:verify
```

- 输出可编辑的 `.cache/pearl/oriental-pearl.blend` 和无材质 GLB。[复核脚本](../../scripts/check-oriental-pearl.py)使用 NumPy 和 SciPy，默认从 Git 提交 `d88e41d` 读取旧版。浅克隆可用 `--baseline` 指定[旧文件](https://github.com/Imanity/Tamatamatori/blob/d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc/public/landmarks/oriental-pearl-v2.ttlm.gz)。`--placement` 只计算地图放置和相机参数，不读取模型。
- [v3 清单](../../public/landmarks/oriental-pearl-v3.json)记录 37,884 个顶点、41,492 个三角面，压缩 420,535 B。v2 为 5,063 个三角面、79,422 B。新版多占 36,429 面，上海三处地标同场共 87,964 面，挤占普通建筑预算。六方向 CPU 轮廓交并比均为 1，只证明转换前后轮廓一致。重建得到相同的 GLB 和 TTLM 哈希，复算结果逐字节一致。
- [Chrome GPU 记录](oriental-pearl-evidence/gpu.json)使用 RTX 5070 Ti，覆盖七组同机位对照、[390 × 844 视口](oriental-pearl-evidence/mobile.jpg)和[拦截下载](oriental-pearl-evidence/fail.jpg)。东方明珠回退时，上海中心、环球金融中心仍正常应用。未测实体手机或帧耗时。548 项检查通过，Windows 符号链接检查跳过 1 项。Pages 子路径及本地构建通过。
