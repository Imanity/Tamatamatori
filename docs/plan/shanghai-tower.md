# 上海中心 v2 · Blender 自建与实拍复核

2026-12-23。第三座存量地标，已通过用户验收，下一座为东方明珠。模型由 **Tamatamatori** 独立制作并按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。保留 `shanghai-tower`、原推算坐标和 632 m 高度。

新版修复了当前地图数据下近景回退的问题。三张复核照中，两侧轮廓都更贴近实拍。**塔冠仍不宜用于精确贴边**。尤其是东侧黄昏，照片左段略高，模型中右段更高。选地标推算时的目标点也未必落在机位所见的最高处。

## 同机位画面

[西北侧测试机位](shanghai-tower-evidence/day-shot.json)离塔约 0.9 km，离地 145 m，全画幅 46 mm，3:2 竖构图。测试机位为合成输入，未核实实地可达性。应用对地标使用统一建筑色，蓝灰玻璃和铝合金的材质只保留在 Blender 工程。

| v1 · NanoRay | v2 · Tamatamatori |
| --- | --- |
| ![旧版西北](shanghai-tower-evidence/v1-day.jpg) | ![新版西北](shanghai-tower-evidence/day.jpg) |
| ![旧版塔冠](shanghai-tower-evidence/v1-crown.jpg) | ![新版塔冠](shanghai-tower-evidence/crown.jpg) |

| 其余测试机位 | 旧版 | 新版 |
| --- | --- | --- |
| 北侧 38 mm | [v1](shanghai-tower-evidence/v1-north.jpg) | [v2](shanghai-tower-evidence/north.jpg) |
| 东侧 38 mm | [v1](shanghai-tower-evidence/v1-east.jpg) | [v2](shanghai-tower-evidence/east.jpg) |
| 西南侧 51 mm | [v1](shanghai-tower-evidence/v1-south.jpg) | [v2](shanghai-tower-evidence/south.jpg) |
| 江畔 66 mm | [v1](shanghai-tower-evidence/v1-bund.jpg) | [v2](shanghai-tower-evidence/bund.jpg) |
| 江畔局部 200 mm | [v1](shanghai-tower-evidence/v1-close.jpg) | [v2](shanghai-tower-evidence/close.jpg) |
| 约 6.3 km 远景 310 mm | [v1](shanghai-tower-evidence/v1-far.jpg) | [v2](shanghai-tower-evidence/far.jpg) |

[v1 为 NanoRay 的 Shanghai Tower](https://sketchfab.com/3d-models/shanghai-tower-e24fd5a66bbb4faaa7a8e26d3e7478fa)，按 CC BY 4.0 移除材质、换轴、缩放、定位与减面，见[历史记录](landmark-expansion.md)。原版在近景找不到旧的三个分部，会显示普通楼块。为比较造型，近景只在测试浏览器将 v1 的匹配列表改成当前 15 个分部，保留 v1 的几何、比例与朝向。远景两版均直接加载。各组相机与拍摄时刻相同，全场面数预算可能使外围建筑数量有差异。

## 几何和摆放

- [建模脚本](../../scripts/build-shanghai-tower.py)和[截面参数](../../scripts/shanghai_profile.py)在 Blender 5.3.1 中生成 12 组可编辑部件。按[上海中心官方说明](https://www.shanghaitower.com/news_2/14.html)，总高 632 m，外幕墙累计旋转 120°。按[外幕墙设计解析](https://www.sohu.com/a/444333077_99927821)以 45 m 为基准面，采用 88.38 m 和 19.453 m 的相切圆弧，大弧圆心距轴 47.565 m，一角有 95° 凹槽，顶部缩至基准面的 55%。各层沿高度线性顺时针旋转，横向尺度按指数插值。
- 结合 [Wang、Lu、Mosalam 图 1.1](https://sstl.cee.illinois.edu/papers/aeseancrisst15/177_Wang_Multi-Modal.pdf#page=1)和[塔冠施工报道](https://politics.people.com.cn/n/2014/0803/c70731-25392136.html)布置设备层、百叶与鳍片。可见横带中点按分区标高低 5.5 m 近似。外梃、斜切顶缘曲线、屋面收水结构及门厅简化，细横梃按隔一根竖梃采样。未复制旧模型，未使用 Google 影像或照片贴图。
- [地图记录](shanghai-tower-evidence/map.json)来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 经 OpenFreeMap 提供的 `20261220_080001_pt`、`14/13721/6694`。分部匹配覆盖 15 个可见源 ID，隐藏总轮廓 1657921232 不参与替换。沿用 ID、瓦片、位置、顶高和底高联合匹配，缺分部或下载失败时保留普通楼块。
- 只用 588 m 以下的 10 层完整轮廓拟合塔轴。每层按弧长取 120 点，使用软损失拟合圆角三角形。各层边界距离均方根约 0.58—1.94 m。相对原锚点（31.23551118° N，121.50132179° E），各层中心的中位数向西偏 4.71 m、向北偏 6.04 m。经[配方](../../landmarks/recipes/shanghai-tower.json)的局部原点变换应用该偏移。地面沿用同源高程，仍有地图量化和高程基准误差。
- 将每层方位按其中间标高反推回基座，得到自正东顺时针 118° 的初值。再结合 [Balon Greyjoy 的西北侧实拍](https://commons.wikimedia.org/wiki/File:20191114_Shanghai_Tower.jpg)（CC0）及 [Supanut Arunoprayote 的西南侧实拍](https://commons.wikimedia.org/wiki/File:Shanghai_Tower_20251126.jpg)（CC BY 4.0）中的 9 个凹槽中线读数，确定凹槽基座朝向为自正东顺时针 135.45°。旧网格使用不同的本地轴，不能直接比较旋转值。

## 独立照片复核

另三张照片只用拍摄地点先验、设备层横带的标高与图像中点估计相机，保留两侧宽度和顶缘作为检查项。两版使用同一组相机，投影最终 TTLM 网格并取水平测线最左、最右交点。[原始标注](shanghai-tower-evidence/observations.json)保留作者、许可和照片校验值。原片不进仓库。

| 复核照 | 测线数 | 两侧偏差中位数 v1 → v2 | 顶缘最高点二维偏差 v1 → v2 | 仅看顶缘高度的绝对差 v1 → v2 |
| --- | ---: | ---: | ---: | ---: |
| [东侧，2003 × 3000](https://commons.wikimedia.org/wiki/File:Pudong_21836-Shanghai_%2832910112532%29.jpg)，xiquinhosilva，CC BY 2.0 | 41 | 28.52 → 6.04 px | 182.29 → 40.04 px | 108.73 → 29.01 px |
| [西南，3055 × 4630](https://commons.wikimedia.org/wiki/File:Shanghai_-_Shanghai_Tower_-_0003.jpg)，Stefan Fussan，CC BY-SA 3.0 | 35 | 52.10 → 17.49 px | 117.21 → 12.01 px | 106.16 → 11.86 px |
| [东侧黄昏，1692 × 3373](https://commons.wikimedia.org/wiki/File:Shanghai_Tower_at_dusk_20260418.jpg)，DvTor8303，CC0 | 47 | 31.32 → 10.94 px | 191.85 → 187.11 px | 110.59 → 20.70 px |

246 个边缘点合并后的中位数 40.70 → 9.54 px，95 分位 125.81 → 28.03 px，最大偏差 182.79 → 62.28 px。原图分辨率不同，统计只用于同样本前后比较。可见顶缘取最高 1 px 范围的水平中点，纵坐标取最高投影。黄昏照的顶缘高度更接近，最高点横向仍偏到另一侧。

**推算与可见顶缘**　两版共用的 632 m 瞄准点与这三张照片的可见最高点分别相差约 0.67°、0.65°、0.42°。斜切宽顶会随观察方向改变可见最高点。机位、主点偏移、楼层标高和手工读数均有不确定性，不能将这些角差用作固定补偿。要让日月贴住某一段边缘，仍需按具体机位核对。

[复算结果](shanghai-tower-evidence/calibration.json)中，`sections` 依次为中间标高、东西和南北偏移、比例、角度和轮廓残差。标注中 `controls` 为环带序号、图像行、水平中点，`edges` 为行号和左右边界，`groove` 为凹槽中线像素坐标。相机 `poses` 依次为距离、相对高度、像素焦距、水平偏角、仰角、横滚角和主点纵向偏移。允许原片有裁切或透视校正。塔身绝对位置与相机外参没有现场测量。

## 复现与检查

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-shanghai-tower.py
node scripts/landmarks.mjs inspect --input=.cache/shanghai/shanghai-tower.glb
node scripts/landmarks.mjs batch --ids=shanghai-tower --input=.cache/shanghai/shanghai-tower.glb
node scripts/landmarks.mjs check --ids=shanghai-tower
node scripts/landmarks.mjs integrate --ids=shanghai-tower --dry-run
python scripts/check-shanghai-tower.py
npm run landmarks:verify
```

- 输出可编辑的 `.cache/shanghai/shanghai-tower.blend` 和不含材质的 GLB。[复核脚本](../../scripts/check-shanghai-tower.py)依赖 NumPy 和 SciPy，默认从 Git 提交 `f905a3e` 取得旧版，浅克隆可用 `--baseline` 指定[旧文件](https://github.com/Imanity/Tamatamatori/blob/f905a3e47bbd72acf00394bc18e66f15f7a828a7/public/landmarks/shanghai-tower-v1.ttlm.gz)。`--placement` 可只计算放置参数。
- [v2 清单](../../public/landmarks/shanghai-tower-v2.json)记录 44,836 个顶点、39,522 个三角面、压缩 879,208 B。v1 为 59,701 个顶点、54,682 个三角面、压缩 975,220 B。六方向 CPU 轮廓交并比均为 1，仅表示转换前后保持一致。
- [Chrome GPU 记录](shanghai-tower-evidence/gpu.json)使用 RTX 5070 Ti。核对八组同机位对照、[390 × 844 视口](shanghai-tower-evidence/mobile.jpg)和[拦截下载](shanghai-tower-evidence/fail.jpg)。上海中心失败时，东方明珠、环球金融中心仍正常加载。未测实体手机。547 项检查通过，Windows 符号链接检查跳过 1 项，Pages 子路径和本地构建通过。
