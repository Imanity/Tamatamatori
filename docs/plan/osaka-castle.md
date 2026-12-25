# 大阪城天守阁 v2 · Blender 自建与实拍复核

2026-12-23。第六座存量地标，已完成本地复核，用户已确认提交。保留 `osaka-castle` 与地面以上 54.8 m。模型由 **Tamatamatori** 独立制作，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

**构图结论**　新版将日月推算点对准主楼中轴，修补了石垣下方与地形之间的缝隙。三张复核照片的最高点偏差都缩小了，但东南仰拍的典型轮廓误差略增。目标代表两端金鯱尖端之间的虚拟中点，正下方是低约 2.1 m 的屋脊。长焦拍单个金鯱时需要在预览中另行微调。

## 同机位对照

[北侧机位](osaka-castle-evidence/north-shot.json)距主楼约 216 m，离地 30 m。全部采用全画幅 3:2 竖构图，每对画面沿用相同位置、时刻、方向和镜头。测试位置及高度为合成输入，未验证可达性。应用按统一建筑色着色，Blender 工程中保留瓦、漆、金具和石材分组。

| v1 · Joanthan To | v2 · Tamatamatori |
| --- | --- |
| ![旧版北侧 68 mm](osaka-castle-evidence/v1-north.jpg) | ![新版北侧 68 mm](osaka-castle-evidence/north.jpg) |
| ![旧版俯视 65 mm](osaka-castle-evidence/v1-high.jpg) | ![新版俯视 65 mm](osaka-castle-evidence/high.jpg) |

| 其他机位 | v1 | v2 |
| --- | --- | --- |
| 南侧 63 mm | [旧版](osaka-castle-evidence/v1-front.jpg) | [新版](osaka-castle-evidence/front.jpg) |
| 西南 53 mm | [旧版](osaka-castle-evidence/v1-southwest.jpg) | [新版](osaka-castle-evidence/southwest.jpg) |
| 西侧 106 mm | [旧版](osaka-castle-evidence/v1-west.jpg) | [新版](osaka-castle-evidence/west.jpg) |
| 东侧 116 mm | [旧版](osaka-castle-evidence/v1-east.jpg) | [新版](osaka-castle-evidence/east.jpg) |
| 屋顶 111 mm | [旧版](osaka-castle-evidence/v1-crown.jpg) | [新版](osaka-castle-evidence/crown.jpg) |
| 约 1.8 km 远景 630 mm | [旧版](osaka-castle-evidence/v1-far.jpg) | [新版](osaka-castle-evidence/far.jpg) |

东侧及西南侧有部分楼体遮挡，远景背后有高楼，屋顶特写不含塔脚。旧版使用 [Joanthan To 的 Osaka-jo Castle Japan - Toshueyi](https://sketchfab.com/3d-models/osaka-jo-castle-japan-toshueyi-f0aa96d7efd841e2b99c853f8cb08d64)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 去材质、减面、转换坐标和定位。旧几何只用于对照。

## 形体和放置

- [大阪市](https://www.city.osaka.lg.jp/hodoshiryo/kyoiku/0000689032.html)记载建筑南向、外观五重、内部八层，石垣 13.3 m，总高 52.7 m。[小田原市改修资料](https://www.city.odawara.kanagawa.jp/global-image/units/73845/1-20111031145018.pdf#page=1)给出的总高为 54.8 m。[大林组史料](https://www.obayashi.co.jp/chronicle/100yrs/t1c4s3.html)记载金鯱高七尺。这里将两种总高近似解释为脊顶与金鯱顶，未找到统一的测高定义。
- [控制尺寸](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/osaka_profile.py)以米为单位。[建模脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/osaka-castle.py)生成反翘的五重屋檐、南北大破风、侧面小破风、顶层栏杆与两端金鯱。石垣收分、门窗、金饰、南侧小天守台、入口和外梯简化，无室内、照片贴图或街景数据。
- [两块瓦片中的分部](osaka-castle-evidence/map.json)取自 OpenFreeMap 20261220_080001_pt，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL。仅在 14/14359/6507 取 15、19、22、30 m 的四层可见矩形，逐层均分角点并用边方向的四倍角求均值。以南侧入口消除旋转歧义，局部东轴从正东顺时针转 5.04°。14/14359/6506 也含对应分部，避免跨瓦片重复叠楼。
- 新中心 34.687372812° N、135.525855124° E，相对旧登记点向北 11.78 m、向西 0.80 m。旧模型主楼本来就偏在旧原点以北，变化主要是纠正推算点。替换半径从 29 m 扩到 39 m，匹配 10 个分部编号、12 个多边形。与入口共用 22635910 的西侧独立楼体距新中心约 39.75 m，保留原楼。
- 在同源 Mapterhorn 地形上，中心读数约 38.5 m，石垣周边低至约 33 m。配方可指定 `foundationDepth`，以显式中心和登记深度确定模型下界。此处只把石垣等基础下延至 −8 m，地面和目标高度保持原有计算方式。六方向轮廓检查覆盖地下部分。未指定深度的模型仍以 0 m 为下界。

## 实拍对照

[南面，Rebirth10](https://commons.wikimedia.org/wiki/File:Osaka_Castle_2020,3.jpg)及[侧面，Mc681](https://commons.wikimedia.org/wiki/File:Osaka_Castle_Keep_Tower_in_201504_009.JPG)用于估算檐角宽深与高度，均为 CC BY-SA 4.0。另三张照片用檐角、破风、脊端及可见石垣角点拟合相机。每张照片的两版共用相同相机，旧版换算到主楼中心，均以石垣底为零。对实际 TTLM 的投影取横线两端与最高可见点，未用这些测线或最高点直接求相机。

| 复核照片 | 横线数 | 外轮廓中位绝对偏差 v1 → v2 | 最高点距离 v1 → v2 |
| --- | ---: | ---: | ---: |
| [南面 2500 × 1518](https://commons.wikimedia.org/wiki/File:2018_Osaka_Castle_02.jpg)，Kakidai，CC BY-SA 4.0 | 12 | 41.38 → 26.54 px | 40.31 → 35.39 px |
| [东南 3072 × 4080](https://commons.wikimedia.org/wiki/File:Osaka_Castle_August_2024.jpg)，Takipoint123，CC BY-SA 4.0 | 10 | 43.02 → 45.42 px | 50.74 → 44.92 px |
| [内濠 2448 × 3264](https://commons.wikimedia.org/wiki/File:Tenshu_and_Inner_Moat_of_Osaka_Castle_1.jpg)，そらみみ，CC BY-SA 3.0 | 11 | 14.40 → 11.51 px | 22.16 → 16.53 px |

66 个外缘点合并，中位绝对偏差 36.48 → 22.74 px，95 分位 103.51 → 117.52 px，最大 244.21 → 209.26 px。近乎水平的檐角会放大横向偏差。东南仰拍的控制点均方根偏差为 28.49 px，屋檐处仍有明显错开。相机拟合依赖新版的控制尺寸，照片分辨率、树木遮挡、手选边界和未知镜头校正也影响结果。像素只适于同批比较。新版最高点角偏差仍有 0.34°–0.42°，不能证明绝对定位、地形基准或日月相切精度。

[标注与原图哈希](osaka-castle-evidence/observations.json)中的 `edges` 依次为行号、左右边缘，`tip` 为最高可见点。[复算结果](osaka-castle-evidence/calibration.json)的 `poses` 依次为距离、相对眼高、像素焦距、水平偏角、仰角、横滚角、主点垂直偏移（固定为零）、绕主楼观察角。照片只在本地对照，仓库保留来源及标注。

## 复现与检查

```sh
# 在 KeshikiEngine 中生成
blender --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- osaka-castle
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-osaka-castle.py
```

- Blender 5.3.1 生成 `.cache/osaka/osaka-castle.blend` 和无材质 GLB。实拍复核需要 NumPy、SciPy。浅克隆可用 `--baseline` 指定[旧版资源](https://github.com/Imanity/Tamatamatori/blob/1188daf75815a040042d6ed08b934506d3b4177d/public/landmarks/osaka-castle-v1.ttlm.gz)。
- [模型清单](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/osaka-castle-v2.json)登记 113,416 个顶点、59,204 个三角面，压缩 1,038,517 B。旧版 49,994 面、707,947 B。重建 GLB 与 TTLM 哈希相同，复算 JSON 逐字节一致。六方向 CPU 转换轮廓交并比均为 1。
- [Chrome GPU 检查](osaka-castle-evidence/gpu.json)使用 RTX 5070 Ti。八组同机位画面、[390 × 844 窄屏](osaka-castle-evidence/mobile.jpg)和[中止模型下载后的回退](osaka-castle-evidence/fail.jpg)已核对，神户港塔仍正常加载。未测实体手机与帧耗时。551 项测试通过，Windows 符号链接检查跳过 1 项。Pages 子路径与本地构建通过。
