# 神户港塔 · Blender 建模与实拍校准

2026-12-23，本地跑通第一座自建地标。现有 21 份社区模型保持不变。神户港塔以 `kobe-port-tower` 加入地标、构图推算与三语检索，模型作者为 Tamatamatori，按用户选择使用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。制作与校准均在本地完成，网站继续加载无纹理、统一光照的静态模型。

**结论**　远近轮廓适合构图预览。两张未参与建模的照片上，留出的横向轮廓点与最终网格投影的绝对偏差中位数分别为 1.88、1.77 原图像素。能量到针尖的一张复核照片偏差为 **0.1042°**，超过[试点建议](landmark-blender-feasibility.md)的 0.05°。避免把该模型当作月亮精确贴合针尖的实地保证。

## 查看与复做

- 开启「建筑」，在神户港附近搜索「神户港塔 / Kobe Port Tower / 神戸ポートタワー」，也可导入[跨港试看机位](kobe-port-tower-evidence/harbor-shot.json)。机位为合成测试点，未核实通行或拍摄条件。
- [跨港预览](kobe-port-tower-evidence/harbor.jpg) · [东侧](kobe-port-tower-evidence/side.jpg) · [北侧遮挡](kobe-port-tower-evidence/north.jpg) · [8.9 km 长焦](kobe-port-tower-evidence/far.jpg) · [失败回退](kobe-port-tower-evidence/fail.jpg) · [手机视口](kobe-port-tower-evidence/mobile.jpg)。
- [生成脚本](https://github.com/Imanity/KeshikiEngine/blob/main/landmarks/kobe-port-tower.py)在新的 Blender 后台进程中运行，内部会初始化空场景。原始工程、GLB 与实拍照片留在本地缓存。脚本只依赖 Blender 自带 Python。数值复核另用 NumPy、SciPy，本次采用 Python 3.12、NumPy 2.5.5 和 SciPy 1.18.1。两项均不进入网站或常规 CI。

```powershell
# 在 KeshikiEngine 中生成
& 'D:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python landmarks/export.py -- kobe-port-tower
pnpm data:landmarks
# 在本仓库中用照片复核
python scripts/check-kobe-port-tower.py
```

生成器写入 `.cache/kobe/kobe-port-tower.blend` 和同名 GLB。用 Blender 5.3.1 重复导出核对哈希。校准脚本从仓库里的像素观测和已集成 TTLM 复算，不下载原图。若要替换应用资产，按[地标批量流程](landmark-pipeline.md)复核源哈希、升版和重新验收。不可沿用旧资源的画面登记。

## 几何与定位

- [大林组](https://www.obayashi.co.jp/thinking/detail/back003.html)给出 108 m 总高和 32 根直钢管。[日本建设业联合会](https://www.nikkenren.com/publication/ACe/ce/ace1107/bcs.html)给出下端直径 25 m、上端直径 15 m、每圈 16 个等分点和 135° 扭转角。[神户建筑结构专访](https://kobecco.hpg.co.jp/110830/)记录了 95 m 的外筒设计高度和 19 道环梁。生成器连接两组反向偏转的端点，用实几何保留镂空。以[运营方的展望一层约 75 m](https://www.kobe-port-tower.com/shop/gallery-360/)作为标高的软约束。
- 第一版试装后按复算结果将最低一道梁的中心从 6.86 m 调整到 6.85 m，第三版修正屋顶字标排列方向。仅保留最终版。钢管直径、入口、玻璃、内筒、横撑、屋顶护栏与字标均简化。改修后的顶部按[开放观景廊](https://www.kobe-port-tower.com/shop/brilliance-tiara-open-air-deck/)表达。Blender 工程有区分部件的材质，应用不模拟实际颜色、玻璃透光和灯光。
- [配方](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/landmarks/recipes/kobe-port-tower.json)锚点取 [OpenFreeMap](https://tiles.openfreemap.org/planet) 的建筑轮廓包围盒中心，34.68262865°N、135.18672466°E。© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL。版本 `20261220_080001_pt`，瓦片 `14/14344/6507`，该塔分部 ID `994579212`，高度 0–108 m，半径 16 m 内才认作同一建筑。地面由当前地形高程确定。经纬度保留位数仅便于复算，实际定位仍近似。
- 北侧相机用照片坐标估计方向，跨港相机以大仓酒店外轮廓中心为参照，解得第一对钢管的起始角约 9.98°、10.48°。取均值到最近 0.25°，最终为正东向北逆时针 10.25°。塔身每 22.5° 重复，入口与字标朝向不能仅由此确定。几何中心轴通过模型最高端截面中心，推算默认瞄准锚点正上方 108 m。

## 五张实拍的校准与检查

[观测值](kobe-port-tower-evidence/observations.json)保存图源、原图哈希、像素尺寸、相机初始值、从上至下的环梁行号及横向测线。每条测线为 `[y, x左, x右]`，左上为原点。从原图颜色或明度的逐行变化定位环梁前缘，结合实拍判读筛选横向边缘。复算从这些固定观测开始，未使用街景、图纸描摹或照片纹理。

[复算脚本](../../scripts/check-kobe-port-tower.py)以针孔相机和软损失最小二乘拟合。每台相机的六参数依次为水平距离、相对于塔脚的镜头高度、像素焦距、相对于朝塔方向的水平转角、俯仰和滚转。距离和高度以米计，角度以度计。`observerENU` 是塔指向机位的东起逆时针角。没有可靠机位时只能近似定向。机位、焦距和位置有耦合，等效焦距与 EXIF 坐标均可能受裁切、站位记录和镜头畸变影响。

| 照片与用途 | 尺寸 | 环梁纵向偏差中位数 | 轮廓横向偏差中位数 / 最大值 |
| --- | --- | ---: | ---: |
| [7 · 2019 跨港](https://commons.wikimedia.org/wiki/File:20190901_Kobe_Port_Tower_and_Maritime_Museum-1.jpg)，拟合 | 5710 × 3807 | 0.49 px | 0.69 / 3.62 px |
| [2 · 2019 仰拍](https://commons.wikimedia.org/wiki/File:20190901_Kobe_Port_Tower-1.jpg)，拟合 | 3840 × 5760 | 2.29 px | 4.74 / 17.30 px |
| [0 · 2024 北侧](https://commons.wikimedia.org/wiki/File:リニューアル後の神戸ポートタワー.jpg)，拟合 | 4032 × 2268 | 0.66 px | 3.18 / 12.57 px |
| [3 · 2015 远景](https://commons.wikimedia.org/wiki/File:KOBE_PORT_TOWER.JPG)，复核 | 1916 × 2558 | 2.05 px | 1.88 / 3.21 px |
| [6 · 2024 改修后](https://commons.wikimedia.org/wiki/File:Kobe_port_tower_on_9th_November_2024.jpg)，复核 | 1920 × 2560 | 0.49 px | 1.77 / 9.22 px |

7、2 由 Balon Greyjoy 拍摄，0 由小田急4000系ファン拍摄，3、6 由 Tokumeigakarinoaoshima 拍摄。0、2、3、7 使用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。6 为 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，只作完成建模后的对照，没有用于生成几何。应用与仓库均不分发实拍照片。

- 三张拟合照片共同解算 19 个标高，7 包含避雷针控制点。2 的 GPS 距锚点约 135 m，拟合距离约 79 m，所以只用来约束比例。0 的磁北朝向没有代替真北角。塔的位置固定在开放建筑数据的中心，以上数值不能证明绝对落位精度。
- 3、6 不参与确定建筑几何和朝向。固定模型后，每张用自顶向下第 2、5、8、11、14、17 道环梁和首尾各两组宽度估算相机，仅统计其他 13 道环梁和剩余横向测线的绝对偏差。环梁对照理想外筒前侧中心线，轮廓用[最终网格](https://github.com/Imanity/Tamatamatori/blob/4c0d5061466080c18acb1ead13b91a80bfd3e097/public/landmarks/kobe-port-tower-v3.json)的三角形投影横截面。图 3 有 5 条留出测线，图 6 有 12 条。样本有限，未校正前景遮挡及镜头局部畸变。
- [实测结果](kobe-port-tower-evidence/calibration.json)中，3 的针尖约在 (855, 181)，模型约为 (850.69, 196.37)，相差 15.96 px。6 的针尖贴近图像边界，不能独立判读完整针尖。旧实拍与当前形态可能不同。未根据复核照片改变 108 m 总高。若要进一步区分顶部造型、坐标与镜头误差，需要改修后能看清避雷针、带已知机位及独立环境控制点的长焦照片。

## 数值与浏览器验收

- 40,060 顶点、37,944 三角面，未减面。TTLM 压缩 394,931 字节，解压 1,416,800 字节。六方向 CPU 轮廓交并比均为 1，只说明转换保持轮廓。
- [Chrome 场景与资源身份](kobe-port-tower-evidence/gpu.json)记录了真实 GPU 上的 6 组检查。跨港、东侧、北侧和手机视口中模型成功替换，北侧有邻楼遮挡。约 8.9 km 仍能看到塔，拦截精模后近处恢复普通体块。大阪城在同一场景加载成功。390 × 844 为浏览器仿真，标签可能挡住塔顶，未测实体手机和帧耗时。
- 自动检查覆盖模型资源与复核记录一致性、总高、针尖中心、许可和分部匹配。画面登记与实拍精度分开，`verified` 仅表示浏览器画面已核对。
