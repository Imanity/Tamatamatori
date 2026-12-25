import { t, message } from "../../domain/i18n/locale";
import { useMemo } from "react";
import type { ShootingPlan } from "../../domain/core/plan";
import { skyPointView } from "../../domain/sky/sky-frame";
import { bodyPolygons } from "../../domain/core/celestial-projection";
import { occlusionOf, occlusionText } from "../../domain/core/visibility";
import type { Horizon } from "../../domain/core/visibility";
import type { WeatherSample } from "../../domain/environment/weather";
import { cloudTransmission } from "../../domain/environment/clouds";
import { refractDirection } from "../../domain/core/refraction";
import {
  skyAppearance,
  starOpacity,
  STAR_LABEL_ALPHA,
} from "../../domain/sky/sky-appearance";
import { useLazyModule } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";
import { starCatalogs } from "./star-catalog-source";

export function TargetSearchResults({
  plan,
  query,
  horizon,
  update,
  additionalCount = 0,
  artificialMcd,
  weather,
}: {
  plan: ShootingPlan;
  query: string;
  horizon: Horizon;
  update: (patch: Partial<ShootingPlan>) => void;
  additionalCount?: number;
  artificialMcd?: number;
  weather?: WeatherSample;
}) {
  // The catalogues are read when a search is first typed (docs/plan/lazy-loading.md).
  const load = useLazyModule(starCatalogs, true);
  const catalogs = load.module;
  const result = useMemo(() => {
    if (!catalogs) return null;
    try {
      return { targets: catalogs.searchTargets(plan, query), error: "" };
    } catch {
      return { targets: [], error: "目标位置计算失败，请检查机位与拍摄时刻。" };
    }
  }, [plan.latitude, plan.longitude, plan.instant, plan.refraction, plan.eyeElevation, query, catalogs]);
  if (!catalogs || !result)
    return (
      <section className="target-search-results" aria-label={t("目标搜索结果")}>
        <ModuleStatus load={load} name={t("星表")} />
      </section>
    );
  return (
    <section className="target-search-results" aria-label={t("目标搜索结果")}>
      <p className="search-result-count" role="status">
        {t(result.error ||
          (!(result.targets.length + additionalCount)
            ? "没有找到匹配目标"
            : `找到 ${result.targets.length + additionalCount} 个目标`))}
      </p>
      {!result.error && !result.targets.length && !additionalCount && (
        <p className="info-empty">{t("试试“织女星”“Vega”或“Ori”。")}</p>
      )}
      {result.targets.map((target) => {
        const projected = target.deep
            ? catalogs.deepSkyView(plan, target.deep)
            : skyPointView(plan, target),
          bodyView = target.body ? bodyPolygons(plan, target.body) : null;
        const state = bodyView?.state ?? projected.state,
          enabled = plan.layers[target.layer],
          below = state === "地平线下";
        const ray = refractDirection(target.direction, plan);
        const occlusion = occlusionOf(horizon, plan, ray, target.body?.angularRadius);
        let status = state === "画面内" ? occlusionText(occlusion,plan) : state;
        if (!enabled) status = `图层已关闭 · ${state}`;
        else if (target.deep && state === "画面内") {
          if (occlusion === "clear" || occlusion === "partial") {
            const sky = catalogs.skyReference(plan);
            if (
              skyAppearance(sky.sunElevation, sky.moon, artificialMcd).galaxyStrength <
              STAR_LABEL_ALPHA
            )
              status = "天空较亮 · 难以拍到";
          }
        } else if (
          target.layer === "stars" &&
          state === "画面内" &&
          occlusion === "clear"
        ) {
          const sky = catalogs.skyReference(plan);
          if (
            starOpacity(target, skyAppearance(sky.sunElevation, sky.moon, artificialMcd)) <
            STAR_LABEL_ALPHA
          )
            status = "天空较亮 · 难以看到";
        }
        if (enabled && state === "画面内" && (occlusion === "clear" || occlusion === "partial") && weather) {
          const sky = catalogs.skyReference(plan), appearance = skyAppearance(sky.sunElevation, sky.moon, artificialMcd);
          const baseOpacity = target.body || target.layer === "constellations" ? 1
            : target.deep ? appearance.galaxyStrength : starOpacity(target, appearance);
          if (baseOpacity >= STAR_LABEL_ALPHA && baseOpacity * cloudTransmission(weather, ray, plan.eyeElevation) < STAR_LABEL_ALPHA)
            status = "云层遮蔽";
        }
        const action = !enabled ? (below ? "开启图层" : "开启并朝向") : "朝向";
        return (
          <div
            className="celestial-row search-target"
            data-search-target={target.id}
            key={target.id}
          >
            <span>
              {t(target.name)}
              <small>
                {t(target.kind)}
              </small>
            </span>
            <span>{t(status)}</span>
            <span>
              {t(target.azimuth.toFixed(1))}{t("° / 几何 ")}{t(target.elevation.toFixed(1))}°
            </span>
            <button
              aria-label={message("{0}{1}", [t(action), t(target.name)])}
              disabled={enabled && below}
              onClick={() => {
                const layers = { ...plan.layers, [target.layer]: true };
                if (target.layer === "constellations") layers.stars = true;
                if (below) {
                  update({ layers });
                  return;
                }
                update({
                  layers,
                  azimuth: target.azimuth,
                  pitch:
                    bodyView?.visualElevation ??
                    (Math.asin(Math.max(-1, Math.min(1, projected.ray[2]))) *
                      180) /
                      Math.PI,
                });
              }}
            >
              {t(action)}
            </button>
          </div>
        );
      })}
    </section>
  );
}
