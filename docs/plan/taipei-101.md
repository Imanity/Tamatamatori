# 台北 101 v2 · Blender 自建与实拍复核

2026-12-23。第七座存量地标，本地复核完成，用户已确认提交。模型由 **Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。保留 `taipei-101` 与地面以上 508 m。

**构图结论**　旧版塔冠过早收窄，观景台上方的轮廓偏宽。新版能区分八节塔身、上方圆台、设备层和细长针尖。三个复核视角的外缘偏差均下降。纪念馆方向的塔尖偏差增大 1.43 px，长焦对准日月仍需留出余量。

## 同机位对照

[象山方向测试机位](taipei-101-evidence/hill-shot.json)距主塔约 1.2 km，离地 23 m。各对截图采用相同位置、时刻和方向，镜头为全画幅 3:2 竖构图。机位和相机高度为测试输入，未核实实地可达性。应用采用统一建筑色，Blender 工程保留材质分组。

| v1 · NanoRay | v2 · Tamatamatori |
| --- | --- |
| ![旧版象山方向 76 mm](taipei-101-evidence/v1-hill.jpg) | ![新版象山方向 76 mm](taipei-101-evidence/hill.jpg) |
| ![旧版塔冠 238 mm](taipei-101-evidence/v1-crown.jpg) | ![新版塔冠 238 mm](taipei-101-evidence/crown.jpg) |

| 其他机位 | v1 | v2 |
| --- | --- | --- |
| 南侧 44 mm | [旧版](taipei-101-evidence/v1-south.jpg) | [新版](taipei-101-evidence/south.jpg) |
| 西侧 88 mm | [旧版](taipei-101-evidence/v1-west.jpg) | [新版](taipei-101-evidence/west.jpg) |
| 东侧 43 mm | [旧版](taipei-101-evidence/v1-east.jpg) | [新版](taipei-101-evidence/east.jpg) |
| 北侧 37 mm | [旧版](taipei-101-evidence/v1-north.jpg) | [新版](taipei-101-evidence/north.jpg) |
| 街面仰拍 15 mm | [旧版](taipei-101-evidence/v1-street.jpg) | [新版](taipei-101-evidence/street.jpg) |
| 约 7.7 km 远景 450 mm | [旧版](taipei-101-evidence/v1-far.jpg) | [新版](taipei-101-evidence/far.jpg) |

近处楼体、购物中心和远景前方建筑会遮挡塔脚。街面仰拍可见下部钱纹，塔顶受透视遮挡。旧版使用 [NanoRay 的 Taipei 101](https://sketchfab.com/3d-models/taipei-101-3ad8ae3d456f425a9602166f35bf0d6e)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、缩放和定位。旧几何仅用于对照。

## 建模与放置

- [台北 101 官网](https://www.taipei-101.com.tw/tw/corporate/about)给出 508 m 总高，[建筑说明](https://www.taipei-101.com.tw/tw/concept/structure)和[结构顾问](https://www.thorntontomasetti.com/project/taipei-101)说明了每节八层的外扩形体。结合 [CTBUH 结构设计论文](https://global.ctbuh.org/resources/papers/download/1650-structural-design-of-taipei-101-the-worlds-tallest-building.pdf)按 4.2 m 估算标准层高。连续八节按每节 33.6 m 处理，顶部收在约 390 m。另参照[结构设计案例](https://www.pg.gda.pl/cure/docs/sschool2005/prof_Kowalczyk.pdf#page=19)中的下部内收和约 60 m 高的顶部构造。
- [控制尺寸](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/taipei_profile.py)用两张实拍的中段外缘估算竹节截面。结构案例描述的外倾角为 7°。两张照片在扣除转角退台后，单侧外缘每升高 1 m 分别外扩约 0.089 和 0.084 m，取 0.087 m 近似可见轮廓。它只描述投影拟合，不用于判定实际幕墙的工程倾角。顶部半宽约 26.3 m。针座上沿约 463.8 m，钱纹和如意为简化浮饰。
- [建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/taipei-101.py)从局部东、北、上坐标生成网格。玻璃、层间带、金属收边及纹饰分组，无纹理和室内。首次网页预览在窄屏上出现波纹，最终[配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/taipei-101.json)跳过细窗框与层间带节点。细节仍在 Blender 工程中。
- [地图摘录](taipei-101-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt，14/13724/7014，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL。取 439、448、508 m 三个分部外接矩形的共同中心，得 25.033668370° N、121.564809680° E。337、386、439 m 三层长边按长度加权求四倍角均值，局部东轴从正东顺时针转 1.29°，四面基本对称。
- 推算点向东 1.26 m、向南 0.15 m，落到塔尖中轴。旧塔尖相对旧登记点已向东约 1.35 m、向南约 0.46 m，所以模型针尖的水平位移仅约 0.32 m。保留 34 m 匹配半径，七个编号覆盖十个主塔多边形，商场及邻楼保留。地形中心约 8.5 m，附近采样最低约 7.8 m，基础向下延伸 1.5 m，地面和目标高度的算法不变。

## 实拍复核

用[象山方向，Sinsyuan](https://commons.wikimedia.org/wiki/File:Taipei_101_from_Xiangshan_20250731.jpg)和[长焦，Zairon](https://commons.wikimedia.org/wiki/File:Taipeh_Taipei_101_01.jpg)估计楼身和塔冠比例，两张均为 CC BY-SA 4.0。塔尖构造另参考[局部实拍](https://commons.wikimedia.org/wiki/File:Taipei_Taiwan_Taipei-101-Tower-02.jpg)，Photo by CEphoto, Uwe Aranas / CC-BY-SA-3.0。照片只用于本地参照。

另外三张照片各自用如意、圆钱纹和针座上沿解相机。塔尖与横线两端均未参与解相机。旧模型先换算为新锚点坐标，再将两版 TTLM 按同一相机投影。外缘取三角形和各条水平线的最左、最右交点，塔尖取最高顶点组的投影均值。

| 复核照片 | 横线数 | 外缘中位绝对偏差 v1 → v2 | 塔尖偏差 v1 → v2 |
| --- | ---: | ---: | ---: |
| [正面斜拍 1520 × 2048](https://commons.wikimedia.org/wiki/File:Tower_of_Taipei_101.jpg)，AnthonySantiago101，CC BY-SA 4.0 | 34 | 4.77 → 1.31 px | 6.01 → 5.46 px |
| [纪念馆方向 3376 × 6000](https://commons.wikimedia.org/wiki/File:2017-06-29_Taipei_101,_viewed_from_the_Sun_Yat-sen_Memorial_Hall.jpg)，Felix Filnkoessl，CC BY-SA 2.0 | 37 | 16.80 → 6.07 px | 35.85 → 37.28 px |
| [永春亭方向 3456 × 5184](https://commons.wikimedia.org/wiki/File:%E5%BE%9E%E8%B1%A1%E5%B1%B1%E6%B0%B8%E6%98%A5%E4%BA%AD%E7%9C%8B%E5%90%91%E5%8F%B0%E5%8C%97101.JPG)，De-Shao Liu (Terry850324)，CC BY-SA 4.0 | 38 | 9.27 → 4.37 px | 13.48 → 13.02 px |

合并 218 个外缘点，中位绝对偏差 8.34 → 2.54 px，95 分位 46.20 → 10.81 px，最大 218.45 → 34.02 px。原图分辨率各异，合并值只适用于同批比较。新版塔尖角偏差分别为 0.0904°、0.1908°、0.0527°。相机拟合使用了本模型的控制尺寸，拍摄位置、裁剪和镜头畸变并未独立标定，因此结果不能证明绝对坐标、高程或日月对齐的实地精度。

[标注与原图哈希](taipei-101-evidence/observations.json)中，`marks` 从上至下记录一面或相邻两面的如意中心，`coin` 为可见钱纹中心，`collar` 为针座上沿中点，`edges` 为行号、左右边界。[复算结果](taipei-101-evidence/calibration.json)中 `poses` 依次为距离、相对眼高、像素焦距、水平偏角、仰角、横滚角和绕塔角。地图与照片只用于外观和位置估计。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- taipei-101
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-taipei-101.py
```

- Blender 5.3.1 生成 `.cache/taipei/taipei-101.blend` 和无材质 GLB。复算需要 NumPy、SciPy。浅克隆可用 `--baseline` 指定[旧模型](https://github.com/Imanity/Tamatamatori/blob/1dabb9b9c93ab983f60ccd1cee3b0ee4e33a7553/public/landmarks/taipei-101-v1.ttlm.gz)。
- GLB 共 38,564 面，去掉 12,304 面细节后，[网页资源](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/taipei-101-v2.json)为 35,592 顶点、26,260 面、297,026 B。旧版为 2,894 面、48,992 B。重复生成的 GLB 和 TTLM 哈希均一致，复算 JSON 逐字节相同。六方向 CPU 轮廓交并比均为 1，只比较去掉细节后的输入和转换结果。
- [Chrome GPU 验收](taipei-101-evidence/gpu.json)使用 RTX 5070 Ti，检查八组同机位画面、[390 × 844 窄屏](taipei-101-evidence/mobile.jpg)和[下载中断回退](taipei-101-evidence/fail.jpg)。未测实体手机或帧耗时。552 项测试通过，Windows 符号链接测试按设置跳过 1 项，Pages 子路径和本地构建通过。
