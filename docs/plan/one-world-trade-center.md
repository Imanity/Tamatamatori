# 纽约世贸中心一号楼 v4

**推算目标改为避雷针的最高点。** [The Skyscraper Center](https://www.skyscrapercenter.com/building/one-world-trade-center/98)把建筑顶和物理最高点分别列为 541.3 m 和 546.2 m。[CTBUH 的高度说明](https://www.iit.edu/news/ctbuh-affirms-one-world-trade-center-height)区分了顶部信标和避雷针。两版均保留约 417 m 的屋顶。v4 将信标上方的细针纳入模型和投影。

[西南机位旧版](one-world-trade-center-evidence/v2-tower.jpg) · [西南机位新版](one-world-trade-center-evidence/tower.jpg) · [通信环](one-world-trade-center-evidence/top.jpg) · [尖端近景](one-world-trade-center-evidence/beacon.jpg) · [导入机位](one-world-trade-center-evidence/tower-shot.json)

## 构图影响

- 沿用 `one-world-trade-center`。旧版 v2 的目标点在 40.712997281° N、74.013192447° W，新版在 40.71300189° N、74.01318787° W。水平移动约 0.64 m，离地高度增加 4.9 m。按 2 km 水平距离与同高地面估算，仰角差约 0.13°。按旧目标对准日月的计划建议重新推算，已保存的固定机位、镜头和方向不自动改变。
- 近景能分辨信标和针尖。远景里细针可能只占一小部分像素，日月构图需要留余量。地面仍取应用的地形高程，未测量基座入口与地形之间的高差。

## 形体和放置

- [建模脚本](../../scripts/build-one-world-trade-center.py)用八片平面三角形拼出从方形经八边形到旋转 45° 的方形屋顶。幕墙按斜边裁切，玻璃、层间带和窗框相邻拼接。基座带玻璃鳍片、门廊和雨篷，顶部增加设备层百叶、三层通信环、拉索、七段桅杆、维护平台与锥形信标。造型参考 [SOM 的设计说明](https://www.som.com/projects/one-world-trade-center/)与下表实拍。小构件和入口为近似，未按施工图复原。
- 首次接入的内部 v3 采用地图近似底宽及 SOM 所述的 150 英尺屋顶，仰拍时偏宽。改用结构工程方 [WSP 的尺寸](https://www.wsp.com/en-th/insights/one-world-trade-center-defines-the-lower-manhattan-skyline)，基座边长 205 英尺，屋顶边长 145 英尺。先固定首轮拟合的相机重新比较，v3 到 v4 的轮廓偏差中位数从 3.94 降到 2.93 px。最终复核以 WSP 尺寸重算相机，下表比较已发布的 v2 与最终 v4。v3 未发布。
- [地图摘录](one-world-trade-center-evidence/map.json)为 OpenFreeMap 20261220_080001_pt 的 14/4823/6160 瓦片，© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 [ODbL](https://opendatacommons.org/licenses/odbl/1-0/) 提供。用方形基座四条边的四次方和定向，以三组不同的通信环和桅杆轮廓拟合圆心并取中位数。局部 +X 从正东顺时针转 27.32°。旧版局部轴与此相差约 90°，方形平面本身不能区分各入口的方向。
- KeshikiEngine 的实际覆盖判断替换了本楼 8 个分部编号下的 12 个多边形，保留另外 34 个可见多边形。西南侧一栋 4 m 高、编号 11247264302 的小建筑原先被连带隐藏，现保留。预览适配层给五个网格分组着色，仍只下载一次，读数和推算使用同一个地标。
- 原创模型由 Tamatamatori 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 发布。未使用实拍贴图、Google 街景素材或旧模型网格。[NanoRay 的旧模型](https://sketchfab.com/3d-models/one-world-trade-center-44e60b2d0d764fdab74d33703847d38e)只作对照，详见[第三方说明](../../THIRD_PARTY_NOTICES.md)。

## 实拍复核

[校准脚本](../../scripts/check-one-world-trade-center.py)读取[原图散列、标注与初值](one-world-trade-center-evidence/observations.json)。五层天线平台中心、两个屋顶折角、设备层下沿的两条棱线作为控制点。能看到基座时另取基座上沿的近角。每张照片只拟合一次针孔相机，保持两版的放置差，将实际下载的三角形投影到原图。比较尖端和未作为控制点的水平测线上左右外缘。四张建模照不计入汇总。

[结果文件](one-world-trade-center-evidence/calibration.json)记录八张复核照的 124 条测线和 248 个端点。下表均为原图像素的绝对偏差。

| 指标 | v2 中位数 | v4 中位数 | v2 P95 | v4 P95 |
| --- | ---: | ---: | ---: | ---: |
| 尖端 | 16.61 | 2.42 | 29.01 | 5.29 |
| 两侧轮廓 | 4.67 | 3.27 | 21.25 | 13.65 |
| 同行宽度 | 7.99 | 4.22 | 39.41 | 19.65 |

八张的尖端偏差均下降。照片 58 和 75 的轮廓中位数分别增大 0.72、0.69 px。照片 75 的针尖模糊，尽管只差 5.51 px，换算的视线差仍约 0.18°。原图分辨率、镜头畸变、裁切和前景遮挡各异，部分拉索难以辨认。相机控制点依赖建模假设，尺寸选择也参考了首轮误差。这是人工复核，不是独立盲测或绝对定位精度。

| Wikimedia Commons 原图与作者 | 许可 | 用途 | 测线数 | 轮廓中位数 v2 → v4（px） | 尖端 v2 → v4（px） |
| --- | --- | --- | ---: | ---: | ---: |
| [58 · Reginald McDowell](https://commons.wikimedia.org/wiki/File:One_World_Trade_(48658371771).jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 复核 | 15 | 4.13 → 4.85 | 19.35 → 3.16 |
| [75 · Julius Barclay](https://commons.wikimedia.org/wiki/File:One_World_Trade_Center_viewed_from_Liberty_Park.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 15 | 3.45 → 4.14 | 11.6 → 5.51 |
| [98 · Kidfly182](https://commons.wikimedia.org/wiki/File:1_%26_7_World_Trade_Center.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 17 | 4.23 → 3.69 | 20.6 → 3.15 |
| [100 · aismallard](https://commons.wikimedia.org/wiki/File:1_WTC_and_7_WTC.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | 复核 | 16 | 5.38 → 1.83 | 17.74 → 1.69 |
| [139 · Randy110912](https://commons.wikimedia.org/wiki/File:NY_By_Helicopter_38_(cropped).jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 复核 | 17 | 3.99 → 3.12 | 15.47 → 1.36 |
| [146 · subherwal from London, United Kingdom](https://commons.wikimedia.org/wiki/File:One_World_and_Statue_of_Liberty_(38559524030).jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 复核 | 16 | 4.23 → 4.01 | 33.54 → 4.89 |
| [157 · GLady](https://commons.wikimedia.org/wiki/File:One_World_Trade_Center_(June_5,_2014).jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 复核 | 15 | 7.09 → 2.52 | 14.79 → 0.79 |
| [163 · Kidfly182](https://commons.wikimedia.org/wiki/File:One_World_Trade_Center_2023_001.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 复核 | 13 | 6.42 → 3.25 | 7.04 → 1.12 |
| [0 · Pedro Szekely from Los Angeles, USA](https://commons.wikimedia.org/wiki/File:One_World_Trade_Center,_New_York_(33224081040).jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) | 建模 | 16 | 5.91 → 5.34 | 35.98 → 19.97 |
| [46 · Pierre Blaché](https://commons.wikimedia.org/wiki/File:New_York_and_Jersey_City_Skyline_Panorama_Crop_2_-_One_World_Trade_Center.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 19 | 7.46 → 4.73 | 25.5 → 6.34 |
| [102 · Billie Grace Ward from New York, USA](https://commons.wikimedia.org/wiki/File:1WTC_at_Sunset_(30200203860).jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | 建模 | 16 | 18.2 → 12.42 | 50.06 → 19.25 |
| [64 · Praneeth Thalla](https://commons.wikimedia.org/wiki/File:One_World_Trade_Center_Building_(2021)_(cropped).jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 建模 | 17 | 4.74 → 2.39 | 26.32 → 6.04 |

## 预览验收

[GPU 记录](one-world-trade-center-evidence/gpu.json)使用 Chrome、RTX 5070 Ti、ANGLE D3D11。早期 v2 机位记录少了彩虹和光晕字段。为排除版本差异，双版本均使用项目的 KeshikiEngine 0.9.0。旧版另建本地预览，只替换为 v2 地标目录，逐项核对另外 21 座目录记录一致。以下机位均为合成测试点，未核实可达性。

| 方向 | 离地 m | 全画幅焦距 mm | 旧版 | 新版 |
| --- | ---: | ---: | --- | --- |
| 西南 | 195 | 41 | [v2](one-world-trade-center-evidence/v2-tower.jpg) | [v4](one-world-trade-center-evidence/tower.jpg) |
| 通信环 | 195 | 109 | [v2](one-world-trade-center-evidence/v2-top.jpg) | [v4](one-world-trade-center-evidence/top.jpg) |
| 正面 | 84 | 32 | [v2](one-world-trade-center-evidence/v2-front.jpg) | [v4](one-world-trade-center-evidence/front.jpg) |
| 塔冠 | 155 | 56 | [v2](one-world-trade-center-evidence/v2-crown.jpg) | [v4](one-world-trade-center-evidence/crown.jpg) |
| 三角幕墙 | 34 | 26 | [v2](one-world-trade-center-evidence/v2-facade.jpg) | [v4](one-world-trade-center-evidence/facade.jpg) |
| 近处仰拍 | 1.6 | 18 | [v2](one-world-trade-center-evidence/v2-low.jpg) | [v4](one-world-trade-center-evidence/low.jpg) |
| 入口 | 2 | 22 | [v2](one-world-trade-center-evidence/v2-entrance.jpg) | [v4](one-world-trade-center-evidence/entrance.jpg) |
| 桅杆 | 86 | 390 | [v2](one-world-trade-center-evidence/v2-spire.jpg) | [v4](one-world-trade-center-evidence/spire.jpg) |
| 设备层 | 162 | 107 | [v2](one-world-trade-center-evidence/v2-detail.jpg) | [v4](one-world-trade-center-evidence/detail.jpg) |
| 信标 | 198 | 227 | [v2](one-world-trade-center-evidence/v2-beacon.jpg) | [v4](one-world-trade-center-evidence/beacon.jpg) |
| 北侧 | 166 | 60 | [v2](one-world-trade-center-evidence/v2-north.jpg) | [v4](one-world-trade-center-evidence/north.jpg) |
| 南侧 | 140 | 62 | [v2](one-world-trade-center-evidence/v2-south.jpg) | [v4](one-world-trade-center-evidence/south.jpg) |
| 东侧 | 177 | 66 | [v2](one-world-trade-center-evidence/v2-east.jpg) | [v4](one-world-trade-center-evidence/east.jpg) |
| 西侧 | 25 | 82 | [v2](one-world-trade-center-evidence/v2-west.jpg) | [v4](one-world-trade-center-evidence/west.jpg) |
| 远景 | 31 | 200 | [v2](one-world-trade-center-evidence/v2-far.jpg) | [v4](one-world-trade-center-evidence/far.jpg) |
| 东河 | 16 | 129 | [v2](one-world-trade-center-evidence/v2-river.jpg) | [v4](one-world-trade-center-evidence/river.jpg) |
| 滨水 | 196 | 20 | [v2](one-world-trade-center-evidence/v2-angle.jpg) | [v4](one-world-trade-center-evidence/angle.jpg) |

17 对桌面机位逐一检查拍摄参数、请求返回值与模型状态。保留前楼遮挡。另验[窄屏 390 × 844](one-world-trade-center-evidence/mobile.jpg)和[拦截 v4 下载](one-world-trade-center-evidence/fail.jpg)，失败时恢复地图体块。没有测试实体手机、其他浏览器或逐帧耗时。

## 复现

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-one-world-trade-center.py
node scripts/landmarks.mjs batch --ids=one-world-trade-center --input=.cache/ow/one-world-trade-center.glb
node scripts/landmarks.mjs check --ids=one-world-trade-center
python scripts/check-one-world-trade-center.py
npm run landmarks:verify
```

- Blender 5.3.1 输出工程和 GLB 到 `.cache/ow/`。[配方](../../landmarks/recipes/one-world-trade-center.json)保留 85,616 个顶点和 47,974 个三角形。压缩资源 878,323 B，旧版为 22,793 个三角形、502,735 B。重新生成 GLB、TTLM 和校准 JSON 的散列一致。
- 复算需要 NumPy 和 SciPy，仓库不含实拍原图。没有基线提交时，可用 `--baseline` 指向[旧资源](https://github.com/Imanity/Tamatamatori/blob/446188cda13a5a85e8033a6b34535e24123ca864/public/landmarks/one-world-trade-center-v2.ttlm.gz)。
- 全量测试 490 项通过、0 项失败，Windows 上跳过 1 项符号链接检查。22 座地标校验、Pages 子路径构建和本地构建均通过。
- 在 Chrome 中从本地对照页打开西南机位并选择“仅应用”，v4 下载返回 HTTP 200，预览显示已加载。再次截图与存档画面同为 841 × 1260 px，RGB 各通道平均绝对差约 0.0085（0–255），构图一致。对照页的 12 张实拍、17 组应用画面及窄屏切换均已检查。
