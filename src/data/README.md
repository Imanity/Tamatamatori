# 天文目录与影像数据

`deep-sky.json` 是 [OpenNGC 固定提交](https://github.com/mattiaverga/OpenNGC/tree/be3cd6c5498806a2fbb2f7e0452ef802dbb02be0)的衍生数据，作者 Mattia Verga，采用 **CC BY-SA 4.0**，共 15 个目标：13 个取自 OpenNGC，巴纳德环与蛇夫座复合体的位置与大小另取，来源见各自的 `positionSource`、`sizeSource`。保留 J2000 RA/Dec、目录全角径与可用位置角（北向东），缺失的位置角为 `null`。`bounds` 是天体的范围：有 Aladin/DSS2 轮廓的取其外接矩形，否则取目录椭圆，四周各加 12%，用来判断是否入画。

重建：`node scripts/build-deep-sky.mjs`，下载固定提交并保存输入哈希。坐标参考由 `scripts/build-deep-sky-reference.py` 使用 `pyerfa==2.0.1.5` 生成，固定 DUT1/极移为零及无折射，未来日期仅作为固定闰秒假设下的矩阵回归。

预览中的星云、星系与银河影像由渲染库读取，不在这里，见关于页「预览画面」。

`bright-stars.json` 是 David Nash / Astronexus 的 HYG Database v4.1 衍生子集，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分发。原始数据、作者、固定版本链接、SHA-256、字段和修改声明保留在 JSON 元数据中。

修改：排除太阳；保留 V 星等 ≤4.5 的 925 颗恒星及必要数值字段；为主要亮星保留 90 个名称，89 个为中文，缺失中文时使用目录固有名。原有常用中文名优先，其余中文星名由 d3-celestial 按 Hipparcos ID 匹配，保留其 BSD-3-Clause 来源、哈希及原始许可。赤经单位小时、赤纬单位度、距离单位 pc、笛卡尔空间速度单位 pc/年，位置历元 J2000.0；颜色索引允许为空。HYG 衍生数据继续按 CC BY-SA 4.0 分发，不改变其余项目代码的许可。

`constellations.json` 提取 [Olaf Frohn / d3-celestial 固定版本](https://github.com/ofrohn/d3-celestial/tree/7e720a3de062059d4c5400a379146a601d9010e0/data)的 88 星座名称与参考连线（89 分区），按 BSD-3-Clause 保留署名和许可；名称转简体，巨蛇座区分蛇头/蛇尾。连线端点匹配 HYG ID，不使用星座插画或边界。

`constellation-stars.json` 是所需的额外 121 个 HYG 端点数据，按 CC BY-SA 4.0 分发；不增加默认亮星目录的显示数量。端点匹配的最大原始方向差为约 0.004517°，这是两个目录的匹配差，不是实景精度承诺。三份 JSON 随应用提供下载，全部运行时计算均为本地。

重建：`node scripts/build-star-catalog.mjs`。仅重建时下载固定来源；应用运行时使用本地文件。About 提供完整子集下载，第三方许可页保留作者和许可证链接。

搜索别名保留原始 HYG 固有名、HIP 编号及 d3-celestial 星座英文名/缩写，作为本地搜索索引使用；不新增在线搜索或外部运行时请求。

## World Atlas 2015 光污染

`light-pollution.json` 保存 GFZ 版本 1.1 的来源、许可、原始 SHA256、地理注册、对数编码和分块校验。`public/light-pollution/atlas-2015/*.bin` 是显式 gzip 压缩的 126 份字节分块，文件扩展名避开静态服务的自动 Content-Encoding 解压，运行时先校验压缩字节，再显式解码。有效原生 3×3 像元按线性亮度平均为约 2.8 km 格网，采样时对解码后的值作双线性插值。无效编码 0 与真实零亮度编码 1 分开。

生成入口为 `scripts/build-light-pollution.py`，不参与正常构建或 CI 下载。原始和衍生数据均为 CC BY-NC 4.0，仅限非商业使用，完整作者与两份引用在 About 和第三方说明。版本、边界和验证见[光污染计划](../../docs/plan/light-pollution.md)。

## 流星雨工作表

`meteor-showers.json` 摘录 [IMO Meteor Shower Calendar 2026](https://www.imo.net/files/meteor-shower/cal2026.pdf)（IMO INFO(3-25)，Jürgen Rendtel 编）的表 5“目视流星雨工作表”38 个流星雨，以及表 6 的 234 个辐射点位置。活动曲线的上升/衰减指数取自 [Moorhead 等（2019）](https://arxiv.org/abs/1904.06370)表 5，共 22 个流星雨。两份 PDF 的 SHA-256、权利说明，以及表 6 各列与表 5 辐射点的匹配差值都保存在 JSON 元数据中。

IMO 资料标注 © International Meteor Organization，没有明示许可。经用户确认，本应用署名摘录这些事实数值，不单独提供下载；权利人要求时撤下，商业使用前需另行确认。中文名称为本应用翻译。日期保留 2026 年日历的月-日形式，由应用换算为 J2000 太阳黄经。表 6 的 “Jan 0” 记为 12-31。

重建：在隔离的 Python 环境安装 `pypdf==7.0.0`，下载两份 PDF，然后执行 `python scripts/build-meteor-showers.py cal2026.pdf 1904.06370.pdf`。运行、构建和 CI 直接使用已提交的 JSON。

脚本处理表 6 的方式：表 6 的列在年内依次给不同流星雨使用，因此不按列标签取数；而是按文字坐标取出连续数值段，在辐射点跳变处切开，再用表 5 的极大日期和辐射点以全局最小距离匹配，并把跨年的两段重新接上。

两表不一致之处：波江座η、天鹅座κ、九月天猫座在极大日分别相差 2.2°、4.9°、6.8°，其余不超过 1.04°。运行时以表 5 为准，表 6 只提供漂移。范围与验收见[流星雨计划](../../docs/plan/meteor-showers.md)。
