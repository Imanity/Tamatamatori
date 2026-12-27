import { generated, t, message } from "../../domain/i18n/locale";
import { useMemo } from "react";
import { Detail, where } from "../common/readout";
import type { PlanLabels, ShootingPlan } from "../../domain/core/plan";
import { bodyPath, pathView, PATH_SEARCH_HOURS } from "../../domain/sun-moon/body-paths";
import type { PathPass } from "../../domain/sun-moon/body-paths";
import { celestialBodies, moonPhaseLabel } from "../../domain/core/ephemeris";
import { bodyPolygons } from "../../domain/core/celestial-projection";
import { occlusionOf, occlusionText } from "../../domain/core/visibility";
import type { Horizon } from "../../domain/core/visibility";
import type { WeatherSample } from "../../domain/environment/weather";
import { cloudTransmission } from "../../domain/environment/clouds";
import { refractDirection } from "../../domain/core/refraction";

export function useCelestialScene(plan: ShootingPlan, horizon: Horizon) {
  const result = useMemo(() => {
    try { return { bodies: celestialBodies(plan), error: "" }; }
    catch { return { bodies: null, error: "日月计算失败，请检查机位与拍摄时刻。" }; }
  }, [plan.latitude, plan.longitude, plan.instant]);
  const sunPath = plan.layers.sun && !!plan.layers.sunPath, moonPath = plan.layers.moon && !!plan.layers.moonPath;
  const sources = useMemo(() => {
    try { return (["sun", "moon"] as const).filter((id) => (id === "sun" ? sunPath : moonPath)).map((id) => bodyPath(plan, id)); }
    catch { return []; }
  }, [plan.latitude, plan.longitude, plan.instant, plan.timeZone, plan.refraction, plan.eyeElevation, sunPath, moonPath]);
  const paths = sources.map((path) => pathView(plan, path));
  const views = result.bodies ? [result.bodies.sun, result.bodies.moon].map((body) => ({
    body, ...bodyPolygons(plan, body), enabled: plan.layers[body.id],
    occlusion: occlusionOf(horizon, plan, refractDirection(body.direction, plan), body.angularRadius),
  })) : [];
  return { ...result, views, paths };
}
type CelestialScene = ReturnType<typeof useCelestialScene>;
const name = (id: "sun" | "moon") => id === "sun" ? "太阳" : "月亮";

/** Which way to turn for the Sun and Moon outside the frame. Inside it the preview names them itself. */
export function CelestialDirections({ scene, labels }: { scene: CelestialScene; labels: PlanLabels }) {
  const outside = scene.views.filter(view=>view.enabled&&labels[view.body.id]&&view.indicator);
  // At conjunction keep both names readable instead of drawing overlapping pills.
  const close = outside.length===2 && Math.hypot(outside[0].indicator!.x-outside[1].indicator!.x,
    outside[0].indicator!.y-outside[1].indicator!.y)<0.6;
  const groups = close ? [outside] : outside.map(view=>[view]);
  return <div className="celestial-directions">{groups.map(group=>{
      const x=group.reduce((sum,v)=>sum+v.indicator!.x,0)/group.length;
      const y=group.reduce((sum,v)=>sum+v.indicator!.y,0)/group.length;
      return <div className="celestial-direction-group" key={group.map(v=>v.body.id).join('-')}
        style={{left:`clamp(56px, ${(x+1)*50}%, calc(100% - 56px))`,top:`clamp(max(48px, 11%), ${(y+1)*50}%, calc(100% - 52px))`}}>
        {group.map(({body,indicator})=><span key={body.id} className={`celestial-direction celestial-direction-${body.id}`}
          data-body-direction={body.id} data-behind={indicator!.behind}
          role="img" aria-label={message("{0}在画面{1}{2}，视场外方向参考", [t(name(body.id)), t(indicator!.label), t(indicator!.behind&&indicator!.label!=="后方"?"（相机后方）":"")])}>
          <svg className="celestial-direction-arrow" viewBox="0 0 16 16" aria-hidden="true"
            style={{transform:`rotate(${indicator!.angle}deg)`}}><path d="M2 8h11M8 3l5 5-5 5" /></svg>
          <span>{t(name(body.id))}{indicator!.behind&&<small>{t("后方")}</small>}</span>
        </span>)}
      </div>;
    })}</div>;
}

const passNames: Record<PathPass, string> = { current: "本次出没", next: "下一次出没", previous: "上一次出没", long: "不落，显示 24 小时" };

/** Path switch for a body's information group; the path belongs to its body layer. */
export function PathToggle({ scene, plan, update, bodyId }: {
  scene: CelestialScene; plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void; bodyId: "sun" | "moon";
}) {
  const key = bodyId === "sun" ? "sunPath" : "moonPath";
  const available = plan.layers[bodyId], on = available && !!plan.layers[key];
  const view = scene.paths.find((path) => path.id === bodyId);
  return <>
    <label className="subsetting-toggle layer-toggle">
      <span>{t("运行轨迹")}</span>
      <input type="checkbox" role="switch" aria-label={message("显示{0}运行轨迹", [t(name(bodyId))])} checked={on} disabled={!available}
        onChange={() => update({ layers: { ...plan.layers, [key]: !on } })} />
    </label>
    {on && !scene.error && <p className="path-status" data-path-status={bodyId}>
      {generated(!view ? "轨迹计算失败" : !view.pass ? `前后 ${PATH_SEARCH_HOURS} 小时均在地平线下`
        : `${passNames[view.pass]} · ${view.state === "画面内" ? "经过画面" : "在视场外"}`)}
    </p>}
  </>;
}

export function CelestialReadout({ scene, plan, update, bodyId, weather }: {
  scene: CelestialScene; plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void; bodyId?: "sun" | "moon"; weather?: WeatherSample;
}) {
  if (scene.error) return <p className="celestial-error" role="status">{t(scene.error)}</p>;
  return <div className="celestial-readout" aria-label={t("日月图层状态")}>
    {scene.views.filter(view => !bodyId || view.body.id === bodyId).map(({ body, enabled, state, visualElevation, occlusion }) => <div key={body.id} className="celestial-row" data-body-status={body.id}>
      <span className="celestial-name">{t(name(body.id))}</span>
      <span className="celestial-state">{t(!enabled ? "已关闭" : state === "画面内" ? occlusionText(occlusion,plan) : state)}</span>
      {enabled && <>
        <span className="celestial-coordinates">{t(where(body.azimuth, visualElevation))}<Detail>{t(body.azimuth.toFixed(1))}{t("° / 视 ")}{t(visualElevation.toFixed(2))}{t("°（几何 ")}{t(body.elevation.toFixed(2))}{t("°）")}</Detail></span>
        {body.id === "moon" && <span>{t(moonPhaseLabel(body.phaseAngle))}{t(" · 亮面 ")}{t((body.illuminatedFraction * 100).toFixed(0))}%</span>}
        {weather && <span>{t("云层平均透过约 ")}{t((cloudTransmission(weather, refractDirection(body.direction, plan), plan.eyeElevation) * 100).toFixed(0))}%</span>}
        <button aria-label={message("朝向{0}", [t(name(body.id))])} disabled={state === "地平线下"}
          onClick={() => update({ azimuth: body.azimuth, pitch: visualElevation })}>{t("朝向")}</button>
      </>}
    </div>)}
  </div>;
}
