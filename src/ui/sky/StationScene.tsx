import { t, message } from "../../domain/i18n/locale";
import type { ShootingPlan } from "../../domain/core/plan";
import { where } from "../common/readout";
import type { StationScene } from "../../domain/stations/stations";
import type { OrbitFeed } from "./useOrbits";
import { skyPointView } from "../../domain/sky/sky-frame";
import { occlusionOf, occlusionText } from "../../domain/core/visibility";
import type { Horizon } from "../../domain/core/visibility";
import { apparentElevation } from "../../domain/core/refraction";
import { matchingStations, stationCatalog } from "../../domain/stations/orbit-data";
import type { ModuleLoad } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";

const utc = (instant: string | null) => instant
  ? `${new Date(instant.endsWith("Z") ? instant : `${instant}Z`).toISOString().slice(0, 19).replace("T", " ")} UTC`
  : "未记录";

function stationView(plan: ShootingPlan, horizon: Horizon, point: StationScene["points"][number]) {
  const projected = skyPointView(plan, point);
  return { ...projected, occlusion: occlusionOf(horizon, plan, projected.ray) };
}

/** The stations before the SGP4 module is read: no positions yet. */
export const waitingStations: StationScene = { key: "", points: [], trail: [], rows: stationCatalog.map((station) => ({ ...station, message: "等待轨道计算" })) };

export function StationReadout({ plan, scene, horizon, feed, query, update, load }: {
  plan: ShootingPlan; scene: StationScene; horizon: Horizon; feed: OrbitFeed;
  query: string; update: (patch: Partial<ShootingPlan>) => void;
  /** The SGP4 module (layer-modules.ts): its loading or failure is shown above the rows. */
  load?: ModuleLoad<unknown>;
}) {
  const matches = matchingStations(query);
  if (!plan.layers.stations && !matches.length) return null;
  const rows = query.trim() ? scene.rows.filter((row) => matches.some((match) => match.id === row.id)) : scene.rows;
  const source = feed.snapshot;
  const sourceOld = source?.fetchedAt && feed.clock - Date.parse(source.fetchedAt) > 6 * 3_600_000;
  return (
    <section className="info-section station-readout" aria-label={t("空间站与轨道数据")}>
      <h3>{t("空间站与轨道")}</h3>
      <div className="station-feed-status" role="status">
        {feed.phase === "loading" && <p>{t("正在检查轨道数据…")}</p>}
        {feed.error && <p className="station-warning">{t(feed.error)}{t(source && "，暂用已保存的轨道数据")}</p>}
        {source?.error && <p className="station-warning">{t(source.error)}</p>}
        {source?.status === "seed" && <p>{t("使用网页附带的轨道数据")}</p>}
        {sourceOld && <p className="station-warning">{t("轨道数据超过 6 小时未更新")}</p>}
        {source?.fetchedAt && <p>{t("轨道数据更新于 ")}{t(utc(source.fetchedAt))}</p>}
      </div>
      <div className="station-actions">
        <button type="button" disabled={!feed.canRefresh || feed.phase === "loading"} onClick={feed.refresh}>{t("检查轨道更新")}</button>
        <button type="button" onClick={() => update({ instant: new Date(Math.floor(Date.now() / 1000) * 1000).toISOString() })}>{t("使用当前时刻")}</button>
      </div>
      <p className="station-instant">{t("拍摄时刻 ")}{t(utc(plan.instant))}</p>
      {load && (load.phase === "loading" || load.phase === "failed") && <ModuleStatus load={load} name={t("轨道计算")} />}
      <div className="station-actions" aria-label={t("空间站时间微调")}>
        {[-10, -1, 1, 10].map((seconds) => (
          <button key={seconds} type="button" onClick={() => update({ instant: new Date(Date.parse(plan.instant) + seconds * 1000).toISOString() })}>
            {t(seconds > 0 ? "+" : "−")}{t(Math.abs(seconds))}{t(" 秒")}</button>
        ))}
      </div>
      {rows.map((row) => {
        const point = row.point;
        const projected = point ? stationView(plan, horizon, point) : null;
        const state = projected?.state === "画面内" ? occlusionText(projected.occlusion,plan) : projected?.state;
        const action = point && point.elevation > 0 ? (plan.layers.stations ? "朝向" : "开启并朝向") : "开启图层";
        return (
          <div className="station-row" data-station-status={row.id} key={row.id}>
            <strong>{t(row.name)}</strong>
            {row.message && <p className="station-warning">{t(row.message)}</p>}
            {point && <>
              <p>{t(!plan.layers.stations && "图层已关闭 · ")}{t(state)}</p>
              <p>{t(where(point.azimuth, point.elevation))}</p>
              <p className="info-detail">{t("方位 ")}{t(point.azimuth.toFixed(1))}{t("° · 几何高度 ")}{t(point.elevation.toFixed(1))}{t("° · 距离 ")}{t(point.rangeKm.toFixed(0))} km</p>
              <p>{t(point.shadow > 0.99 ? "地影中" : point.shadow > 0.01 ? "地球半影中" : "太阳照明中")}</p>
            </>}
            <button type="button" aria-label={message("{0}{1}", [t(action), t(row.name)])}
              disabled={!!plan.layers.stations && (!point || point.elevation <= 0)}
              onClick={() => update(point && point.elevation > 0 ? {
                layers: { ...plan.layers, stations: true }, azimuth: point.azimuth,
                pitch: apparentElevation(point.elevation, plan),
              } : { layers: { ...plan.layers, stations: true } })}>
              {t(action)}
            </button>
          </div>
        );
      })}
    </section>
  );
}
