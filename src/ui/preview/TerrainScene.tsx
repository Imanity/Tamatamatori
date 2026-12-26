import { t } from "../../domain/i18n/locale";
import { useEffect, useRef, useState } from "react";
import { isMapPosition } from "../../domain/core/map";
import { emptyReport } from "../../domain/core/preview-report";
import type { PreviewReport } from "../../domain/core/preview-report";
import { horizonKey } from "../../domain/core/visibility";
import type { Stride } from "../../domain/core/walk";
import type { Position, Preview, PreviewInput } from "../../render/preview/preview";
import { useLocale } from "../common/Language";

/** Shorter waits pass without a notice, so dragging the time or the lens does not make it flicker. */
const NOTICE_AFTER = 800;

/** The photographic preview. The renderer is read once the page is up (docs/plan/lazy-loading.md). */
export function TerrainScene({ plan, artificialMcd, forecast, comets, orbits, meteors, aurora, onReport, buildingAttempt = 0, stride = null, onWalked }: Omit<PreviewInput, "language"> & {
  onReport?: (report: PreviewReport) => void;
  /** Which way to walk, null to stand still. */
  stride?: Stride | null;
  onWalked?: (position: Position) => void;
  /** Counts the requests to read the buildings again. */
  buildingAttempt?: number;
}) {
  const language = useLocale();
  const container = useRef<HTMLDivElement>(null);
  const preview = useRef<Preview | null>(null);
  const covered = isMapPosition(plan);
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState("");
  const [report, setReport] = useState(emptyReport);
  const input: PreviewInput = { plan, language, artificialMcd, forecast, comets, orbits, meteors, aurora };
  const latest = useRef(input);
  latest.current = input;
  const arrive = useRef(onWalked);
  arrive.current = onWalked;

  useEffect(() => {
    const host = container.current;
    if (!covered || !host) return;
    let disposed = false;
    setFailure("");
    setReport(emptyReport);
    void import("../../render/preview/preview").then((module) => {
      if (disposed) return;
      try {
        preview.current = new module.Preview(host, latest.current, {
          onReport: setReport,
          onWalked: (position) => arrive.current?.(position),
          onLost: () => setFailure("预览图形环境已中断，请重试。"),
        });
      } catch (error) {
        console.warn("三维预览无法启动", error);
        setFailure("三维预览无法启动，请检查浏览器 WebGL 2 支持。");
      }
    }, () => { if (!disposed) setFailure("预览模块未能加载，请检查网络后重试。"); });
    return () => {
      disposed = true;
      preview.current?.dispose();
      preview.current = null;
    };
  }, [attempt, covered]);

  useEffect(() => preview.current?.update(latest.current),
    [plan, language, artificialMcd, forecast, comets, orbits, meteors, aurora]);
  useEffect(() => preview.current?.walk(stride), [stride]);
  useEffect(() => { if (buildingAttempt) preview.current?.reloadBuildings(); }, [buildingAttempt]);

  const key = horizonKey(plan), broken = !covered || !!failure;
  useEffect(() => {
    onReport?.(broken ? { ...emptyReport, horizon: { ...emptyReport.horizon, key, phase: "error" }, loading: {} } : report);
  }, [report, broken, key, onReport]);

  const notice = !covered ? { phase: "error" as const, message: "当前机位超出地形约 ±85.05° 的覆盖范围。" }
    : failure ? { phase: "error" as const, message: failure }
    : report === emptyReport ? { phase: "loading" as const, message: "正在建立拍摄视角…" } : report.notice;
  const loading = notice?.phase === "loading";
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    setDelayed(false);
    if (!loading) return;
    const timer = setTimeout(() => setDelayed(true), NOTICE_AFTER);
    return () => clearTimeout(timer);
  }, [loading, plan.latitude, plan.longitude, attempt]);
  /** Something of this preview is on screen, even if its terrain is still that of the last place. */
  const drawn = !broken && (report.ground !== null || report.retained);
  return (
    <div className="terrain-scene" aria-label={t("真实地形山体与水体预览，积雪、地表颜色、波浪、白沫、雨雪、云与极光的形状、灯光为推算或示意")}>
      <div className="terrain-canvas" ref={container} role="img" aria-label={t("山体与水体摄影预览")}
        data-ready={report.ground !== null && !broken} data-rendered={drawn} />
      {notice && (!loading || delayed) && (
        <div
          className={`terrain-feedback ${drawn ? "terrain-feedback-partial" : ""} ${loading ? "" : "terrain-feedback-error"}`}
          role="status"
        >
          <span>{t(notice.message)}{report.retained && !broken && t(" · 暂留上一机位画面")}</span>
          {!loading && covered && (
            <button
              onPointerDown={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setAttempt((value) => value + 1);
              }}
            >{t("重试预览")}</button>
          )}
        </div>
      )}
    </div>
  );
}
