import { t, message } from "../../domain/i18n/locale";
import type { ForestStatus } from "../../domain/core/preview-report";

/** How tall the trees nearby are, and what about them is only an illustration. */
export function ForestReadout({ forest: { phase, height, measured } }: { forest: ForestStatus }) {
  if (phase === "off") return <p className="info-empty">{t("树林已关闭")}</p>;
  if (phase === "loading") return <p className="info-empty" role="status">{t("正在查找四周的树林…")}</p>;
  if (phase === "error") return <p className="info-empty" role="status">{t("树林未能载入，画面中没有树，实际的视野可能更窄。")}</p>;
  if (height === null) return <p className="info-empty">{t("附近没有树林")}</p>;
  return <div className="building-readout" aria-label={t("树林")}>
    <p>{message(measured ? "附近的树约高 {0} m，由卫星高程推算，误差约 6 m" : "附近的树按 {0} m 画：此处没有树高数据，取一般的高度", [Math.round(height)])}</p>
    <p className="building-note">{t("每棵树的位置与样子是示意。从枝叶间能看到多少天空，请以现场为准。")}</p>
    <p className="building-note info-detail">{t("哪里是树林取自 2021 年的卫星影像（ESA WorldCover），此后的砍伐与火灾没有反映，也分辨不出单棵的行道树。变色与落叶的日期由北美的记录推算，西欧会差几周。")}</p>
  </div>;
}
