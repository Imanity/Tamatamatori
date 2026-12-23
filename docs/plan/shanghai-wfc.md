# 上海环球金融中心 v2 · Blender 自建与实拍复核

2026-12-23。第五座存量地标，已完成本地复核，用户已确认提交。新模型由 **Tamatamatori** 独立制作，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。沿用 `shanghai-wfc`、原推算点和 492 m 总高。

**构图结论**　旧版在仰拍时透出的天空偏多。新版加入天桥、上方长廊和风洞内壁，三个复核视角的开口和外轮廓都更接近实拍。高处近拍仍有明显偏差。照片拟合用了屋顶两角，无法由此验证楼顶绝对位置的精度。

## 同机位对照

[北侧测试机位](shanghai-wfc-evidence/north-shot.json)距楼约 0.8 km，离地 193 m。地标在网页里采用统一建筑色，Blender 工程保留玻璃和铝合金的颜色。下列场景采用全画幅 3:2 竖构图，每对图片共用相同机位、方向、时刻与镜头。测试位置及高度为合成输入，未验证可达性。

| v1 · NanoRay | v2 · Tamatamatori |
| --- | --- |
| ![旧版北侧 50 mm](shanghai-wfc-evidence/v1-north.jpg) | ![新版北侧 50 mm](shanghai-wfc-evidence/north.jpg) |
| ![旧版正对开口 168 mm](shanghai-wfc-evidence/v1-arch.jpg) | ![新版正对开口 168 mm](shanghai-wfc-evidence/arch.jpg) |

| 其他机位 | v1 | v2 |
| --- | --- | --- |
| 东侧斜看塔冠 150 mm | [旧版](shanghai-wfc-evidence/v1-slope.jpg) | [新版](shanghai-wfc-evidence/slope.jpg) |
| 东南 45 mm | [旧版](shanghai-wfc-evidence/v1-front.jpg) | [新版](shanghai-wfc-evidence/front.jpg) |
| 东侧 43 mm | [旧版](shanghai-wfc-evidence/v1-east.jpg) | [新版](shanghai-wfc-evidence/east.jpg) |
| 沿长轴侧视 39 mm | [旧版](shanghai-wfc-evidence/v1-side.jpg) | [新版](shanghai-wfc-evidence/side.jpg) |
| 西北近景 17 mm | [旧版](shanghai-wfc-evidence/v1-west.jpg) | [新版](shanghai-wfc-evidence/west.jpg) |
| 约 6.6 km 远景 377 mm | [旧版](shanghai-wfc-evidence/v1-far.jpg) | [新版](shanghai-wfc-evidence/far.jpg) |

东侧和东南侧有楼体遮挡，沿塔冠长轴观察时开口不可见。近景塔脚超出画面。旧版使用 [NanoRay 的 Shanghai WFC](https://sketchfab.com/3d-models/shanghai-wfc-ce4389da68b54732b216fc04f765d4db)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 转换坐标、去材质、缩放和定位。旧几何只用于比较。

## 建模与放置

- [建模脚本](../../scripts/build-shanghai-wfc.py)使用 Blender 5.3.1 生成 18 组部件。依据 [KPF 设计说明](https://www.kpf.com/project/shanghai-world-financial-center)及 [Katz、Robertson 的结构论文](https://global.ctbuh.org/resources/papers/download/1324-shanghai-world-financial-center-without-compromise.pdf#page=3)，从 58 m 见方的方柱沿一对相对棱角切入两道弧面，截面接近六边形，长轴沿方柱对角线。采用[截面参数](../../scripts/swfc_profile.py)中简化的二次曲线，32.5 m 以下近似方柱，弧面间的半厚逐渐收至 2 m。
- [项目介绍](https://swfc-shanghai.com/pdf/swfc_project_brochure_cn.pdf#page=6)记载 100 层长廊标高 474 m，长约 55 m。[开业资料](https://www.swfc-shanghai.com/up_pdf/1318565882_17134.pdf#page=9)记载每 12 层设置一处避难广场。参考[屋顶俯拍](https://commons.wikimedia.org/wiki/File:20191114_SWFC_from_Shanghai_Tower-2.jpg)（Balon Greyjoy，CC0）和[西南定标照](https://commons.wikimedia.org/wiki/File:Shanghai_World_Financial_Center_in_evening_light,_Southwest_view_20090906_1.jpg)（DXR，CC BY-SA 4.0）估计曲面、横带和开口尺寸。开口两侧随弧面收分，97 层天桥含弧形顶棚，100 层长廊底面约 470.5 m，二者之间可透视。外挑遮阳板、转角竖肋及首层入口简化，未建裙楼、机电设备和室内，未使用 Google 影像或照片贴图。
- [地图记录](shanghai-wfc-evidence/map.json)是 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 经 OpenFreeMap 提供的 `20261220_080001_pt`、`14/13721/6694` 瓦片摘录。三个可见分部沿用原 ID、顶高、底高。隐藏轮廓 106911002 的边长约 60 m，取其中心与四边方向。以屋顶分部长边约 49.81° 确定对角线，局部 X 轴由正东逆时针转 50.13°。旧版以方形边为局部轴，旋转参数相差约 45° 不代表建筑在地面上转了 45°。
- 原锚点为 31.236572824° N、121.503035774° E。校正后模型中心较锚点向东 0.51 m、向北 0.53 m，地面取同源高程。地图轮廓存在量化误差，位移量仅是拟合结果。

## 实拍独立测线

[照片标注](shanghai-wfc-evidence/observations.json)保留作者、许可和 SHA-256，原片不入库。仅西南照用于确定弧面和开口参数。其余三张按屋顶正面两角及立面横带与弧面相接的位置拟合相机，两版共用同一相机。实拍的测线在原片中按局部亮度差和颜色梯度取值。开口与外侧测线均不参与拟合。相机依赖所选的横带高度和弧面假设，横带位置有估计成分。

[复核脚本](../../scripts/check-shanghai-wfc.py)分别读取两版 TTLM，先裁剪跨过相机近面的三角形，再做两种比较。

1. 水平线取投影的左右外缘，与原片两侧作差，按绝对像素值统计。
2. 每张复核照在实拍开口内取 15 条竖线，合并线上所有实体投影区间，将最长内部间隙与实拍可见天空段比较。每张照片的开口重合度为各测线交集长度之和除以并集长度之和。最后对三张取算术平均。这只衡量已取样的竖线，未覆盖开口外的全部像素。

| 照片 | 横线数 | 外缘偏差中位数 v1 → v2 | 开口重合度 v1 → v2 |
| --- | ---: | ---: | ---: |
| [反向全景，1540 × 2876](https://commons.wikimedia.org/wiki/File:%E4%B8%8A%E6%B5%B7%E7%8E%AF%E7%90%83%E9%87%91%E8%9E%8D%E4%B8%AD%E5%BF%83_(09032024).jpg)，Bechology，CC BY-SA 4.0 | 28 | 13.08 → 9.39 px | 53.19% → 89.89% |
| [斜向仰拍，2835 × 4345](https://commons.wikimedia.org/wiki/File:Shanghai_World_Financial_Center_5166295-HDR.jpg)，Ermell，CC0 | 29 | 44.79 → 20.51 px | 35.04% → 76.91% |
| [高处近拍，2304 × 3072](https://commons.wikimedia.org/wiki/File:Shanghai_Office_Tower_with_a_Hole_in_it_-_panoramio.jpg)，A J Butler，CC BY 3.0 | 26 | 137.29 → 25.91 px | 64.13% → 80.55% |

合并 166 个外缘点，绝对偏差中位数从 44.33 降至 11.63 px，95 分位从 172.16 降至 76.48 px，最大值从 230.68 降至 125.89 px。三张照片的开口重合度平均从 50.79% 提升至 82.45%。原图分辨率不同，像素值只用于同一批样本的前后比较。

**限制**　高处近拍只有两道可读横带，最大外缘偏差出现在这张照片。斜向仰拍的拟合高度达到 0 m 下限，控制点坐标均方根偏差为 14.88 px。部分机位标注与画面透视不一致，拟合的距离和角度只用于形状对比。不能用来推定实地机位、保证日月穿洞，或校准地形高程。

[复算结果](shanghai-wfc-evidence/calibration.json)中，`poses` 依次为水平距离、相对高度、像素焦距、水平偏角、仰角、横滚角、相对开口正面的观察角。`bands` 按横带序号、左右侧符号和像素坐标排列，`edges` 为行号及左右边缘，`opening` 为列号及可见天空的上下端点。`gaps` 按对应竖线给出模型间隙。

## 复现与检查

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-shanghai-wfc.py
node scripts/landmarks.mjs inspect --input=.cache/wfc/shanghai-wfc.glb
node scripts/landmarks.mjs batch --ids=shanghai-wfc --input=.cache/wfc/shanghai-wfc.glb
node scripts/landmarks.mjs check --ids=shanghai-wfc
node scripts/landmarks.mjs integrate --ids=shanghai-wfc --dry-run
python scripts/check-shanghai-wfc.py
npm run landmarks:verify
```

- 输出 `.cache/wfc/shanghai-wfc.blend` 和无材质 GLB。复核依赖 NumPy 和 SciPy。浅克隆可用 `--baseline` 指定[旧模型](https://github.com/Imanity/Tamatamatori/blob/d88e41d5dfedb730754adcb1fbe9e6b0f3f044cc/public/landmarks/shanghai-wfc-v1.ttlm.gz)，`--placement` 可单独复算放置和相机。
- [v2 清单](../../public/landmarks/shanghai-wfc-v2.json)记录 23,744 个顶点、21,324 个三角面，压缩 259,414 B。旧版为 6,950 个三角面、168,233 B。上海三座新版同场共 102,338 面，占用全场 30 万面预算的一部分。六方向 CPU 轮廓交并比均为 1，只证明转换保持轮廓。重建 GLB 和 TTLM 哈希一致，复算结果逐字节相同。
- [Chrome GPU 验收](shanghai-wfc-evidence/gpu.json)使用 RTX 5070 Ti，覆盖八组同机位画面、[390 × 844 手机视口](shanghai-wfc-evidence/mobile.jpg)和[拦截模型下载](shanghai-wfc-evidence/fail.jpg)。回退时上海中心和东方明珠仍正常显示。未测实体手机与帧耗时。549 项测试通过，Windows 符号链接检查跳过 1 项。Pages 子路径及本地构建通过。
