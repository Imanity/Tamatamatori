# 东京塔 v2 · Blender 自建与新旧对照

2026-12-23。现有地标迁移的第一座，沿用 `tokyo-tower`、原锚点和总高，旧机位与推算请求仍可用。模型署名 **Tamatamatori**，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。用户已验收东京塔，下一座为晴空塔。

## 同一机位下的变化

全画幅 3:2 竖构图，机位在塔东侧约 580 m，离地 55 m，50 mm。[导入用机位](tokyo-tower-evidence/shiba-shot.json)是用于观察几何的合成输入，未核实现场可达性。应用沿用统一建筑色，红白分段材质只保存在 Blender 工程里。

| v1 · Void | v2 · Tamatamatori |
| --- | --- |
| ![旧版东侧](tokyo-tower-evidence/v1-shiba.jpg) | ![新版东侧](tokyo-tower-evidence/shiba.jpg) |
| [东南 41 mm](tokyo-tower-evidence/v1-park.jpg) · [局部 114 mm](tokyo-tower-evidence/v1-close.jpg) · [远景 660 mm](tokyo-tower-evidence/v1-far.jpg) | [东南 41 mm](tokyo-tower-evidence/park.jpg) · [局部 114 mm](tokyo-tower-evidence/close.jpg) · [远景 660 mm](tokyo-tower-evidence/far.jpg) |

- 新版收窄主展望台下方的钢架，去掉旧模型多出的下部平台。主展望台下移，天线筒、顶层展望台与桅杆分开建模。底部的 FootTown 继续使用地图建筑。
- [旧版原样运行](tokyo-tower-evidence/v1-fallback.jpg)时，现行地图的 150 m 分部编号为 `3156575190`，旧表使用 `3156575192`，近处退回粗体块。上表前三个近景的 v1 在浏览器测试时仅对该条目替换分部列表，沿用原网格、朝向和镜头。7.3 km 远景两版均直接加载。相同输入下，模型占用的面数也会影响周边楼房的预算。
- v1 为 [Void 的 Tokyo Tower](https://sketchfab.com/models/4f667743965e4260b451ad38efcc3712)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，原作经去纹理、坐标转换、缩放、定位与减面。仅用于对照，详细记录见[旧版制作说明](landmark-pipeline.md)。

## 尺寸与放置

1. [日本文化厅](https://kunishitei.bunka.go.jp/heritage/detail/101/00009591)给出总高 333 m 和脚间距 80 m。[宮地技報 No.18 图 1](https://www.miyaji-eng.co.jp/technology/newsletter/media/18/no18-p085-091.pdf#page=2)与 [No.28 图 1](https://www.miyaji-eng.co.jp/technology/newsletter/media/28/no28-p064-070.pdf#page=2)给出结构标高和分段。拱顶约 40 m，主展望台楼面约 120 和 125 m，特别展望台约 223.55 m，塔身到 252.65 m，顶端钢架到 312.6 m。[标高对照](https://kiti.main.jp/Tower/tower3.htm)区分了宣传高度和离地高度。个别中间层按图估读。
2. [建模脚本](../../scripts/build-tokyo-tower.py)在 Blender 5.3.1 中从空场景构造米制网格。主弦半跨由两张实拍估算，展望台遮住的节点、拱脚、维护平台、折返梯、通信设备和针状段采用近似形状。无旧模型几何、照片纹理或街景数据。两座塔共用[网格与导出函数](../../scripts/landmark_blender.py)，重做神户港塔后源 GLB 哈希不变。
3. [配方](../../landmarks/recipes/tokyo-tower.json)保留中心 35.65859077°N、139.74544466°E。对[上次记录](landmark-pipeline-evidence/tokyo-registration.json)中来自 [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 的四个目标脚点，固定 80 m 方形拟合水平旋转。局部 X 轴从东逆时针 56.34°，四脚平面均方根误差 2.33 m，四重对称。旧版为 2.12 m，固定脚间距后此项略有增加。两版在同一锚点取一次地面高程。新版最高点截面的中心与求解器瞄准点在水平面相差小于 1 mm，这是模型内部一致性。
4. 复核 OpenFreeMap `20261220_080001_pt` 的 `14/14551/6452` 瓦片，更新 150 m 分部，补齐 66、77、88、106 m 四个重合塔身体块。11 种分部都匹配后才替换，排除 FootTown（`42473133`）。上游编号再次变化时仍会保守回退。

## 实拍复核

[原图像素量测](tokyo-tower-evidence/observations.json)使用按 EXIF 方向摆正后的坐标，左上角为原点。每张图的 `prior`、[拟合值](tokyo-tower-evidence/calibration.json)中的 `poses` 依次为水平距离、机位相对塔脚的高差（m）、像素焦距、相对方位、俯仰、横滚及塔身在相机水平坐标中的旋转（°）。`joints` 按结构层号记录左、前、右角点，`edges` 为行号和左右边界横坐标。

- 校准使用 [15 · 2026 年 5 月 3 日](https://commons.wikimedia.org/wiki/File:Tokyo_Tower_2026-05-03_01.jpg) 和 [0 · 2015 年](https://commons.wikimedia.org/wiki/File:Tokyo_Tower_%283%29.JPG)。联合拟合相机和 H3–H22 半跨，0 的针尖贴边，只作近似约束。建模时少量中间层取整或按相邻层平滑。
- 复核照片只用部分钢架节点估计相机。相机固定后，投影两版 TTLM 的实际三角形，求每条水平测线最外侧两个交点。轮廓统计取水平绝对差，塔尖取像素欧氏距离和两条视线的夹角。所有测线均保留。两版共用由真实塔身节点估计的相机，不能据此验证绝对经纬度、地面高程或所有机位。
- 15、10 由 ノボホショコロトソ 拍摄（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），0 由 Tokumeigakarinoaoshima 拍摄（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)），1 由 Akonnchiroll 拍摄（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，仅复核）。仓库和站点不分发照片。

| 复核原图 | 测线数 | 边缘绝对差中位数 v1 → v2 | 针尖 v1 → v2 | 针尖角差 v1 → v2 |
| --- | ---: | ---: | ---: | ---: |
| [1 · 2023 远摄](https://commons.wikimedia.org/wiki/File:Tokyo_Tower_2023.jpg)，3456 × 4608 | 23 | 16.83 → 1.74 px | 4.27 → 1.30 px | 0.0169° → 0.0051° |
| [10 · 2026 街道](https://commons.wikimedia.org/wiki/File:Tokyo_Tower_2026-05-04.jpg)，3024 × 4032 | 17 | 4.41 → 1.06 px | 3.68 → 3.71 px | 0.0231° → 0.0232° |

80 个边缘点合并后中位数由 7.73 降至 1.46 px，95 分位由 80.11 降至 8.01 px。新版最大偏差 27.05 px，出现在街道照片主展望台下方。街道照片的塔尖略差 0.03 px，差值小于手工判读精度。两张照片中的针尖角差均低于试点参考值 0.05°。样本少、相机缺少独立控制点，底部多有遮挡，未验证实地测量精度。

## 制作与验证

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/build-tokyo-tower.py
node scripts/landmarks.mjs inspect --input=.cache/tokyo/tokyo-tower.glb
node scripts/landmarks.mjs batch --ids=tokyo-tower --input=.cache/tokyo/tokyo-tower.glb
node scripts/landmarks.mjs check --ids=tokyo-tower
node scripts/landmarks.mjs integrate --ids=tokyo-tower --allow-pending-visual --dry-run
python scripts/check-tokyo-tower.py
npm run landmarks:verify
```

- Blender 输出可编辑的 `.cache/tokyo/tokyo-tower.blend` 与无材质 GLB。改变几何或定位需升版、重新集成并重新检查浏览器画面。正式步骤见[批量制作流程](landmark-pipeline.md)。[复核脚本](../../scripts/check-tokyo-tower.py)依赖 NumPy、SciPy，默认从本地 Git 提交 `bb0d1da` 读取旧 TTLM，浅克隆可用 `--baseline` 指定[旧文件](https://github.com/Imanity/Tamatamatori/blob/bb0d1da37b2ce185d28482a9d1470040efa39f76/public/landmarks/tokyo-tower-v1.ttlm.gz)。无需联网或原片即可复算。
- [新版成品](../../public/landmarks/tokyo-tower-v2.json)有 43,242 顶点、42,970 三角面，gzip 548,510 B。旧版 74,767 面、1,225,486 B。六方向 CPU 轮廓交并比均为 1，只说明转换保留了输入轮廓。
- [真实 Chrome GPU](tokyo-tower-evidence/gpu.json)核对同城双塔、[西侧](tokyo-tower-evidence/west.jpg)、[手机视口](tokyo-tower-evidence/mobile.jpg)和[拦截下载](tokyo-tower-evidence/fail.jpg)等场景。[北侧低机位](tokyo-tower-evidence/north.jpg)虽加载成功，视野被建筑挡住，[同点抬高](tokyo-tower-evidence/elevated.jpg)后可见。远景下半截被近楼遮挡。手机为 390 × 844 浏览器仿真，未测实体手机。
