# 吉隆坡双子塔 v3 · Blender 自建与实拍复核

2026-12-24。第九座存量地标，本地完成对照，用户已确认提交。沿用 `petronas-towers` 与总高 451.9 m。模型由 **Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

**构图结论**　旧版已经拉开两塔并降低天桥，斜撑仍过平。新版将桥中部连接到塔身较低的支点，恢复实拍中桥下的三角形开口。四张复核照的双塔轮廓偏差中位数均下降，塔尖整体改善较小。

## 塔尖和推算点

| 位置 | 北纬 | 东经 |
| --- | ---: | ---: |
| 西南塔轴 | 3.157605436° | 101.711425781° |
| 两塔中点 | 3.157918778° | 101.711791903° |
| 东北塔轴 | 3.158232120° | 101.712158024° |

推算目录仍只有一个双子塔目标。其对准点在两针之间，距各塔轴约 53.45 m。需要对齐某一根塔针时，可单独指定该塔坐标。两座塔共用中点的地形高程，若直接给单个坐标加 451.9 m，单塔所在处地形高程与中点的差值也会进入结果。数字保留到与配方一致的位数，现场精度受底图和高程限制。

[地图摘录](petronas-towers-evidence/map.json)来自 OpenFreeMap 20261220_080001_pt 的 14/12820/8048 与 14/12821/8048 瓦片，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。

- 西南塔靠近瓦片边界，东侧瓦片缓冲区同时包含两塔完整上部轮廓。取其中高度字段至少 370 m 的轮廓，按东西分组，分别取包围盒中心坐标的中位数。中心距 106.895 m，从西南指向东北的轴线在 ENU 中由东逆时针转 40.41°。
- 新锚点比旧锚点向东 4.66 m、向南 5.84 m，移动约 7.47 m。旧塔尖的实际落位已接近地图上的塔轴，改动主要纠正目录中点与两针中点的错位。新模型用各自塔轴定位，没有额外平移整组建筑。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/petronas-towers.json)将分部匹配半径从 61 m 调至 70 m，补入两块瓦片的 185 m 圆形附楼。26 组瓦片与分部编号覆盖 39 个多边形，含合并编号和重复缓冲区。其余 6 个低层或隐藏轮廓不替换，保留 Suria KLCC 商场。塔底向下延伸 6 m 以接合地形，不计入地上高度。

## 建模依据

- [双子塔官网](https://www.petronastwintowers.com.my/the-towers/the-stories/)给出 451.9 m 总高与 88 层。[设计与结构](https://www.petronastwintowers.com.my/the-towers/design-structure/)介绍平面、穹顶与天桥，桥高 170 m，长 58.4 m。[结构说明](https://koerstue.nl/media/KOersief/Online%20artikelen/2023-2024/The%20Petronas%20Twin%20Towers/Petronas%20Twin%20Towers.pdf#page=3)给出四根桥撑和钢管直径，[建筑资料](https://www.usmodernist.org/AJ/A-1996-09.pdf#page=92)介绍主体退台。
- [尺寸表](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/petronas_profile.py)与[建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/petronas-towers.py)以两塔连线为局部 X 轴。底图的八个突出尖角给出两塔各自的旋角，尖角间嵌入圆弧。按实拍估计退台、檐口、分层塔冠、球饰和塔针，另参考 [andre oortgijs 的塔冠近照](https://commons.wikimedia.org/wiki/File:Kuala_Lumpur,_Petronas_Twin_Towers,_the_top_-_panoramio.jpg)（[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）。
- 双层天桥以 170 m 为下缘，沿 Y 偏移约 −3.1 m，简化为宽 5.29 m、高 9.45 m。四根直径 1.1 m 的钢管从约 122 m 高的支座接到桥中部。横截面、桥端节点、塔冠球心约 413.4 m 等尺寸为外观近似。未制作室内、精细连接件和照片贴图，未使用 Google 影像或旧模型几何作为建模输入。

## 实拍测量

[标注与图片出处](petronas-towers-evidence/observations.json)保留原图像素坐标和文件哈希，不提交照片。基线是已经修正塔距和桥高的 [NanoRay 模型 v2](https://sketchfab.com/3d-models/petronas-twin-towers-4111f3de53f24ab0a9547205723665b1)，见[历史处理记录](landmark-batch.md)。两版使用同一台拟合相机，按各自的原始地理位置投影。旧版扣除新旧锚点之差以统一原点，不单独吸附任一座塔。

[复算脚本](../../scripts/check-petronas-towers.py)以球饰中心和天桥近侧框中心为主要控制点，辅以低权重的塔轴、桥框厚度与机位初值。拟合的相机只用于对照，无法据此验证原拍摄位置。两张照片参与估计形状，其余四张只复核。每行测量两塔共四条轮廓边界。相对误差以同一张照片中两球饰中心间的像素距离为分母，塔尖按画面从左到右列出，35 号照片的左针超出画面。

| 用途 | 实拍与许可 | 横测线 | 轮廓中位偏差 px | 相对误差 % | 塔尖偏差 px |
| --- | --- | ---: | ---: | ---: | ---: |
| 定标 | [南侧 35](https://commons.wikimedia.org/wiki/File:FourSeasonsKL_January2018.jpg) · Benjy8769 · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 10 | 18.81 → 3.15 | 3.02 → 0.51 | 7.92 → 6.06 |
| 定标 | [东南侧 229](https://commons.wikimedia.org/wiki/File:View_of_Petronas_Towers_from_KLCC_Park,_Kuala_Lumpur,_Malaysia,_20250819_1316_1906.jpg) · Jakub Hałun · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 10 | 8.00 → 7.58 | 1.33 → 1.26 | 12.64 / 11.41 → 13.71 / 12.96 |
| 复核 | [公园仰拍 51](https://commons.wikimedia.org/wiki/File:KLCC_Park_Petronas_Twin_Towers_%2853331134437%29.jpg) · Takeshi Aida from Hong Kong, Hong Kong · [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 10 | 53.02 → 13.78 | 4.87 → 1.27 | 21.05 / 17.80 → 16.84 / 11.24 |
| 复核 | [西北广场 181](https://commons.wikimedia.org/wiki/File:Petronas_Towers_20260320.jpg) · DvTor8303 · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 10 | 83.20 → 18.48 | 5.57 → 1.24 | 14.49 / 11.33 → 10.78 / 15.59 |
| 复核 | [北向远景 66](https://commons.wikimedia.org/wiki/File:KLCC_view_from_Titiwangsa_%28230507%29.jpg) · \*angys\* · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 6 | 4.05 → 2.81 | 1.34 → 0.93 | 0.47 / 1.55 → 1.31 / 1.08 |
| 复核 | [湖畔远景 223](https://commons.wikimedia.org/wiki/File:Lake_Titiwangsa.jpg) · SpOt ON · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 6 | 7.06 → 5.00 | 2.43 → 1.72 | 3.07 / 2.53 → 1.72 / 1.55 |

- [复算结果](petronas-towers-evidence/calibration.json)中，四张复核照共 128 个轮廓端点的绝对偏差中位数从 **40.58 降到 10.18 px**，95 分位从 124.50 降到 46.77 px。近景原图较大，合并像素值只描述这批样本。两张近景的外缘仍有局部偏窄，最大轮廓偏差 62.66 px。
- 51、181 号照片另各取四行，测桥下两根内侧斜撑之间的空隙。16 个内缘样本的中位偏差由 **167.16 降到 11.88 px**。桥框参与了定相机，这里只比较斜撑位置，不独立验证桥高。
- 八个塔尖偏差的中位数由 7.20 降到 6.25 px。66 号左针从 0.47 增至 1.31 px，181 号右针从 11.33 增至 15.59 px。近距离仰拍可能受镜头畸变、透视校正和控制点估读影响，长焦对齐需留余量。
- `balls`、`tips` 为两球饰、两塔尖。每组 `axes` 为两条塔轴的像素点，`bridge` 为中心横坐标及上、下边缘，`edges`、`opening` 为行号和从左到右的边界。`poses` 依次为等效距离、相对眼高、像素焦距、水平偏角、俯仰角、横滚角与绕塔角，单位为米、像素和度。

## 应用对照

[公园方向机位](petronas-towers-evidence/front-shot.json)距双塔约 0.55 km。每对画面在同一机位、镜头、时间和方向拍摄，采用全画幅 3:2 竖构图。均为合成测试机位，未核实实地可达性。部分方向有近楼遮挡，远景超出普通建筑加载半径。

| 方向 | 离地 m | 焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 公园 | 9 | 45 | [v2](petronas-towers-evidence/v2-park.jpg) | [v3](petronas-towers-evidence/park.jpg) |
| 正面 | 93 | 36 | [v2](petronas-towers-evidence/v2-front.jpg) | [v3](petronas-towers-evidence/front.jpg) |
| 背面 | 183 | 66 | [v2](petronas-towers-evidence/v2-back.jpg) | [v3](petronas-towers-evidence/back.jpg) |
| 西侧 | 199 | 65 | [v2](petronas-towers-evidence/v2-west.jpg) | [v3](petronas-towers-evidence/west.jpg) |
| 北侧 | 113 | 145 | [v2](petronas-towers-evidence/v2-north.jpg) | [v3](petronas-towers-evidence/north.jpg) |
| 南侧 | 161 | 95 | [v2](petronas-towers-evidence/v2-south.jpg) | [v3](petronas-towers-evidence/south.jpg) |
| 沿塔轴 | 194 | 73 | [v2](petronas-towers-evidence/v2-axis.jpg) | [v3](petronas-towers-evidence/axis.jpg) |
| 远景 | 185 | 535 | [v2](petronas-towers-evidence/v2-far.jpg) | [v3](petronas-towers-evidence/far.jpg) |
| 天桥特写 | 145 | 126 | [v2](petronas-towers-evidence/v2-bridge.jpg) | [v3](petronas-towers-evidence/bridge.jpg) |
| 塔冠特写 | 158 | 184 | [v2](petronas-towers-evidence/v2-crown.jpg) | [v3](petronas-towers-evidence/crown.jpg) |

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- petronas-towers
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-petronas-towers.py
```

- Blender 5.3.1 在 `.cache/petronas/` 生成可编辑工程和无材质 GLB。复算需要 NumPy 与 SciPy，浅克隆可用 `--baseline` 指定[旧版资源](https://github.com/Imanity/Tamatamatori/blob/75e2262478a4bf4dd9fa76831d0757d6fcadb6e0/public/landmarks/petronas-towers-v2.ttlm.gz)。
- GLB 为 82,056 面。网页去掉遮阳带和细窗梃，[正式资源](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/petronas-towers-v3.json)为 26,208 顶点、21,656 面、246,210 B，旧版为 31,220 面、501,548 B。GLB、TTLM 与校准 JSON 重复生成哈希相同。六方向 CPU 轮廓交并比均为 1，比较对象为排除细节后的输入与转换结果。
- [Chrome GPU 验收](petronas-towers-evidence/gpu.json)使用 RTX 5070 Ti，核对十组同机位画面、[390 × 844 窄屏](petronas-towers-evidence/mobile.jpg)、[下载中断回退](petronas-towers-evidence/fail.jpg)和最终构建的机位导入。未测实体手机或帧耗时。
- 554 项测试通过，Windows 符号链接测试因权限跳过 1 项。Pages 子路径与本地构建均通过。
