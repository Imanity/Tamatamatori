import { t, message } from "../../domain/i18n/locale";
import { useMemo } from "react";
import type { BuildingStatus, LandmarkStatus } from "../../domain/buildings/buildings";
import { landmarksInRange, LANDMARK_RADIUS } from "../../domain/buildings/landmarks";
import type { LandmarkDefinition } from "../../domain/buildings/landmarks";
import { ellipsoidalRay } from "../../domain/core/geodesy";
import type { ShootingPlan } from "../../domain/core/plan";

const stages = { map: "地图上的建筑", models: "实测城市模型" } as const;
const landmarkStates: Record<LandmarkStatus["phase"], string> = {
  loading: "加载中", applied: "已加载", failed: "未加载：模型读取失败，显示地图上的同一座",
};
const km = (metres: number) => `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km`;
export function BuildingReadout({ status, retry, plan, update, cameraGround }: {
  status: BuildingStatus; retry: () => void; plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void;
  cameraGround: number | null;
}) {
  const { phase, progress } = status, enabled = phase !== "off", loaded = phase === "ready" || phase === "empty";
  const nearby = useMemo(() => landmarksInRange(plan), [plan.longitude, plan.latitude]);
  const landmark = (id: string) => status.landmarks.find((entry) => entry.id === id);
  const aim = (target: LandmarkDefinition, ground?: number) => {
    const base = ground ?? cameraGround ?? 0;
    const eye = { longitude: plan.longitude, latitude: plan.latitude, ellipsoidalHeight: (cameraGround ?? base) + plan.cameraHeight };
    const [east, north, up] = ellipsoidalRay(eye, { longitude: target.longitude, latitude: target.latitude, ellipsoidalHeight: base + target.bounds.height / 2 });
    const round = (value: number) => Math.round(value * 100) / 100;
    update({
      azimuth: round(((Math.atan2(east, north) * 180) / Math.PI + 360) % 360),
      pitch: round((Math.atan2(up, Math.hypot(east, north)) * 180) / Math.PI),
    });
  };
  return <div className="building-readout" aria-label={t("建筑数据状态")} data-building-phase={phase}>
    <p role="status" className="building-phase">
      {t(phase === "off" ? "建筑已关闭" : phase === "error" ? "建筑未应用" : phase === "empty" ? "附近没有可用的建筑数据"
        : phase === "ready" ? "建筑已加载" : "正在加载建筑")}
      {progress && ` · ${t(stages[progress.stage])} ${Math.round(progress.share * 100)}%`}
    </p>
    {progress && <progress className="building-progress" aria-label={t("建筑加载进度")} max={1} value={progress.share} />}
    {phase === "error" && <p>{t("建筑遮挡未知，地形预览继续显示。")}</p>}
    {enabled && phase !== "loading" && <button type="button" onClick={retry}>{t("重新读取建筑")}</button>}

    {loaded && <section className="building-section" aria-label={t("加载范围")}>
      <h3>{t("加载范围")}</h3>
      <p>{message("地图上的建筑：约 {0} 内 {1} 栋，其中 {2} 栋的高度为估计", [km(status.reach), status.count.toLocaleString(), status.estimated.toLocaleString()])}</p>
      {status.distant > 0 && <p>{message("更远处的高楼：{0} 栋", [status.distant.toLocaleString()])}</p>}
      {status.surveyed > 0 && <p>{message("实测城市模型（PLATEAU）：{0} 栋", [status.surveyed.toLocaleString()])}</p>}
    </section>}

    {enabled && <section className="building-section" aria-label={t("地标精模")}>
      <h3>{t("地标精模")}{nearby.length > 0 && ` · ${message("已加载 {0} / {1}", [status.landmarks.filter((item) => item.phase === "applied").length, nearby.length])}`}</h3>
      {!nearby.length ? <p>{t(LANDMARK_RADIUS / 1000)}{t(" km 内暂无已接入的地标精模。")}</p> : <>
        {nearby.map(({ target, distance }) => {
          const item = landmark(target.id), drawn = item?.phase === "applied";
          const state = drawn ? "applied" : phase === "error" ? "failed" : item?.phase ?? "loading";
          return <div className="building-landmark" key={target.id} data-landmark-id={target.id} data-landmark-phase={state}>
            <span><strong>{t(target.name)}</strong><small>{t(km(distance))} · {t(phase === "error" && !drawn ? "未加载" : landmarkStates[state])}</small></span>
            <button type="button" aria-label={message("朝向{0}", [t(target.name)])} onClick={() => aim(target, item?.ground)}>{t("朝向")}</button>
          </div>;
        })}
        <p className="building-note info-detail">{t("精模为无纹理外观，位置与朝向为近似。")}</p>
      </>}
    </section>}

    {enabled && <p className="building-note info-detail">{t("建筑来自 OpenStreetMap 等开放地图，部分地区缺失；没有高度的按类别与占地估计，外墙、窗户与灯光为示意。日本部分城市采用国土交通省 PLATEAU 的实测模型。")}</p>}
  </div>;
}
