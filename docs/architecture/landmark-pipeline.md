# 地标精模

地标的模型、颜色、夜间灯光与制作流程自 2026-12-26 起都在渲染库中，与 HoshizoraMieru 共用，见库的[地标精模](https://github.com/Imanity/KeshikiEngine/blob/main/docs/landmarks.md)。最初的 22 座由本仓库迁入，迁移没有改动几何：模型文件与迁移前逐字节相同，此前的实拍复核仍然有效。

## 本仓库保留的部分

- **目录**：`src/domain/buildings/landmarks.ts` 把库的目录换成度与米，供推算、机位命名与读数使用。
- **推算用的占地**：礁石、小丘与灌丛处，库会修正地形与树林，`src/io/landmark-grounds.ts` 使推算照同样的登记修正。
- **实拍证据**：最初的 22 座在 `docs/plan/<地标>-evidence/` 与各座的说明，例如[东京塔](../plan/tokyo-tower.md)。`tests/buildings/landmarks.test.mjs` 核对复核记录中的 SHA-256 与坐标，库中的模型一有改变便会失败。
- **复核脚本**：`scripts/check-*.py` 把模型投影到标注过的照片上，比较轮廓与尖端。需要 NumPy 与 SciPy，并读取与本仓库并列的 `../KeshikiEngine`。

## 新增或修改一座地标

新增的在库中完成，见库的[地标建模技能](https://github.com/Imanity/KeshikiEngine/blob/main/.agents/skills/landmark-modeling/SKILL.md)，实拍证据也留在库里；升级后补上名称的翻译，并在 `tests/buildings/landmarks.test.mjs` 登记。修改最初的 22 座时：

1. 在库中修改 `landmarks/<id>.py` 或 `landmarks/<id>.json`，重新生成并通过库的测试。
2. 在本仓库运行对应的 `scripts/check-*.py`，与上一版比较，更新复核记录与说明。
3. 库发布新版本后，在这里升级依赖；复核记录与模型不符时测试不会通过。

迁移以前的流程见[地标批量制作与接入](../plan/landmark-pipeline.md)。
