import { generated, t, message } from "../../domain/i18n/locale";
import { useEffect, useMemo, useState } from "react";
import { Detail, where } from "../common/readout";
import { compassDirection } from "../../domain/core/plan";
import type { ShootingPlan } from "../../domain/core/plan";
import { milkyWayArch } from "../../domain/sky/milky-way-arch";
import { skyPointView } from "../../domain/sky/sky-frame";
import type { SkyPoint } from "../../domain/sky/sky-frame";
import type { WeatherSample } from "../../domain/environment/weather";
import { cloudTransmission } from "../../domain/environment/clouds";
import { refractDirection } from "../../domain/core/refraction";
import type { DeepSkyTarget } from "../../domain/sky/deep-sky";
import { occlusionOf, occlusionText } from "../../domain/core/visibility";
import type { PreviewReport } from "../../domain/core/preview-report";
import {
  skyAppearance,
  starOpacity,
  STAR_LABEL_ALPHA,
} from "../../domain/sky/sky-appearance";
import { useLazyModule } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";
import { starCatalogs } from "./star-catalog-source";

export function useStarScene(plan: ShootingPlan, report: PreviewReport, artificialMcd?: number, weather?: WeatherSample) {
  // The catalogues are read when a star layer is first turned on (docs/plan/lazy-loading.md).
  const starLayers = !!(plan.layers.stars || plan.layers.milkyWay || plan.layers.constellations || plan.layers.deepSky);
  const catalogLoad = useLazyModule(starCatalogs, starLayers);
  const catalogs = catalogLoad.module;
  const result = useMemo(() => {
    if (!starLayers || !catalogs)
      return {
        model: null,
        appearance: null,
        figures: [],
        deep: [],
        error: "",
      };
    try {
      const model = catalogs.skyReference(plan);
      return {
        model,
        appearance: skyAppearance(model.sunElevation, model.moon, artificialMcd),
        figures: plan.layers.constellations
          ? catalogs.constellationScene(plan).anchors
          : [],
        deep: plan.layers.deepSky ? catalogs.deepSkyScene(plan).objects : [],
        error: "",
      };
    } catch {
      return {
        model: null,
        appearance: null,
        figures: [],
        deep: [],
        error: "星空计算失败，请检查机位与拍摄时刻。",
      };
    }
  }, [
    plan.latitude,
    plan.longitude,
    plan.instant,
    plan.layers.stars,
    plan.layers.milkyWay,
    plan.layers.constellations,
    plan.layers.deepSky,
    plan.refraction,
    plan.eyeElevation,
    artificialMcd,
    catalogs,
  ]);
  const points = result.model
    ? [
        ...(plan.layers.stars
          ? result.model.points.filter((p) => !!p.name)
          : []),
        ...(plan.layers.milkyWay ? [result.model.core] : []),
      ]
    : [];
  const project = (point: SkyPoint, { reference = false, radius = 0 } = {}) => {
    const isDeep = point.id.startsWith("dso-");
    // Deep-sky points exist only once the catalogues are read.
    const projected = isDeep && catalogs ? catalogs.deepSkyView(plan, point as DeepSkyTarget) : skyPointView(plan, point);
    const ray = refractDirection(point.direction, plan);
    const baseOpacity = reference ? 1 : isDeep ? (result.appearance?.galaxyStrength ?? 0)
      : result.appearance ? starOpacity(point, result.appearance) : 0;
    const opacity = baseOpacity * cloudTransmission(weather, ray, plan.eyeElevation);
    return {
      point,
      ...projected,
      occlusion: occlusionOf(report.horizon, plan, ray, radius),
      partialFrame: "partialFrame" in projected && projected.partialFrame,
      opacity,
      cloudHidden: baseOpacity >= STAR_LABEL_ALPHA && opacity < STAR_LABEL_ALPHA,
    };
  };
  return {
    catalogs: catalogLoad,
    appearance: result.appearance,
    milkyWay: report.milkyWay,
    deepSky: report.deepSky,
    error: result.error,
    targets: points.map((point) => project(point)),
    figures: result.figures.map((point) => project(point, { reference: true })),
    // The disc of the same area as the outline.
    deep: result.deep.map((point) => ({
      ...project(point, { radius: Math.sqrt(point.entry.majorArcmin * point.entry.minorArcmin) / 120 }),
      entry: point.entry,
    })),
  };
}
type Scene = ReturnType<typeof useStarScene>;
function useDelayedLoading(phase: string) {
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    setDelayed(false);
    if (phase !== "loading") return;
    const timer = setTimeout(() => setDelayed(true), 800);
    return () => clearTimeout(timer);
  }, [phase]);
  return phase === "loading" && delayed;
}

/** Loading and failures of the sky images, over the frame. */
export function SkyFeedback({ milkyWay, deepSky }: Pick<PreviewReport, "milkyWay" | "deepSky">) {
  const galaxyLoading = useDelayedLoading(milkyWay.phase);
  const deepLoading = useDelayedLoading(deepSky.phase);
  return (
    <div className="sky-feedback-stack">
      {(galaxyLoading || milkyWay.phase === "error") && (
        <p className="sky-texture-feedback" role="status">
          {t(milkyWay.phase === "error" ? milkyWay.message : "正在加载银河细节…")}
        </p>
      )}
      {(deepLoading || deepSky.phase === "error") && (
        <p className="deep-sky-feedback" role="status">
          {t(deepSky.phase === "error" ? deepSky.message : "正在加载深空影像…")}
        </p>
      )}
    </div>
  );
}
export function StarReadout({
  scene,
  plan,
  update,
  section,
}: {
  scene: Scene;
  plan: ShootingPlan;
  update: (patch: Partial<ShootingPlan>) => void;
  section?: "stars" | "milkyWay" | "deepSky";
}) {
  const stars = !section || section === "stars";
  const galaxy = !section || section === "milkyWay";
  const deep = !section || section === "deepSky";
  // The arch needs no catalogue: only the sky frame (docs/plan/review.md §6).
  const arch = galaxy && plan.layers.milkyWay ? milkyWayArch(plan) : null;
  const deepRows = (targets: Scene["deep"]) =>
    targets.map(({ point, entry, state, occlusion, partialFrame, opacity, cloudHidden }) => (
                <div
                  className="celestial-row"
                  key={point.id}
                  data-dso-status={point.name}
                >
                  <span>
                    {t(point.name)}
                    <small>
                      {t(entry.aliases[0])} · {t(scene.catalogs.module?.deepSkyKinds[entry.model])}
                    </small>
                  </span>
                  <span>
                    {t(state === "画面内"
                      ? occlusion === "clear" && opacity < STAR_LABEL_ALPHA
                        ? cloudHidden ? "云层遮蔽" : "天空较亮 · 难以拍到"
                        : `${partialFrame ? "部分入画 · " : ""}${occlusionText(occlusion,plan)}`
                      : state)}
                  </span>
                  <span>
                    {t(where(point.azimuth, point.elevation))}
                    <Detail>
                      {t(point.azimuth.toFixed(1))}{t("° / 几何")}{t(" ")}
                      {t(point.elevation.toFixed(1))}{t("° · 目录 ")}{t(entry.majorArcmin)}′ ×{t(" ")}
                      {t(entry.minorArcmin)}′
                    </Detail>
                  </span>
                  <button
                    aria-label={message("朝向{0}", [t(point.name)])}
                    disabled={state === "地平线下"}
                    onClick={() => {
                      const ray = skyPointView(plan, point).ray;
                      update({
                        azimuth: point.azimuth,
                        pitch:
                          (Math.asin(Math.max(-1, Math.min(1, ray[2]))) * 180) /
                          Math.PI,
                      });
                    }}
                  >{t("朝向")}</button>
                </div>
    ));
  if (
    !plan.layers.stars &&
    !plan.layers.milkyWay &&
    !plan.layers.constellations &&
    !plan.layers.deepSky
  )
    return null;
  return (
    <div className="sky-readout" aria-label={t("星空与银河状态")}>
      {scene.error && (
        <p role="status" className="celestial-error">
          {t(scene.error)}
        </p>
      )}
      {(scene.catalogs.phase === "loading" || scene.catalogs.phase === "failed") && <ModuleStatus load={scene.catalogs} name={t("星表")} />}
      {deep && plan.layers.deepSky && (
        <>
          <details open>
            <summary>{t("深空目标与朝向")}</summary>
            {t(deepRows(scene.deep.filter((target) => target.state !== "地平线下")))}
            {scene.deep.some((target) => target.state === "地平线下") && (
              <details className="sky-below">
                <summary>{t("另有 ")}{t(scene.deep.filter((target) => target.state === "地平线下").length)}{t(" 个在地平线下")}</summary>
                {t(deepRows(scene.deep.filter((target) => target.state === "地平线下")))}
              </details>
            )}
          </details>
        </>
      )}
      {(arch || scene.targets.some(t => t.point.id === "galactic-center" ? galaxy : stars)) && (
        <details>
          <summary>{t("星空目标与朝向")}</summary>
          {scene.targets.filter(t => t.point.id === "galactic-center" ? galaxy : stars).map(({ point, state, occlusion, opacity, cloudHidden }) => (
            <div
              className="celestial-row"
              key={point.id}
              data-sky-status={point.name}
              data-sky-opacity={opacity.toFixed(3)}
            >
              <span>{t(point.name)}</span>
              <span>
                {t(state !== "画面内"
                  ? state
                  : occlusion !== "clear"
                    ? occlusionText(occlusion,plan)
                    : opacity < STAR_LABEL_ALPHA
                      ? cloudHidden ? "云层遮蔽" : "天空较亮 · 难以看到"
                      : occlusionText(occlusion,plan))}
              </span>
              <span>
                {t(where(point.azimuth, point.elevation))}
                <Detail>{t(point.azimuth.toFixed(1))}{t("° / 几何 ")}{t(point.elevation.toFixed(1))}°</Detail>
              </span>
              <button
                aria-label={message("朝向{0}", [t(point.name)])}
                disabled={state === "地平线下"}
                onClick={() => {
                  const ray = skyPointView(plan, point).ray;
                  update({
                    azimuth: point.azimuth,
                    pitch:
                      (Math.asin(Math.max(-1, Math.min(1, ray[2]))) * 180) /
                      Math.PI,
                  });
                }}
              >{t("朝向")}</button>
            </div>
          ))}
          {arch && (
            <div
              className="celestial-row"
              data-sky-status="银拱"
              title={t("朝向银拱的拍摄中心：方位为银拱最高点的方向，俯仰为最高点高度的一半。银拱两端相隔 180°，需全景拼接。")}
            >
              <span>{t("银拱")}<small>{t("拍摄中心")}</small>
              </span>
              <span>
                {generated(arch.flat
                  ? "银河贴近地平线"
                  : `最高 ${Math.round(arch.apex.elevation)}° · 两端${compassDirection(arch.ends[0])}、${compassDirection(arch.ends[1])}`)}
              </span>
              <span>
                {t(where(arch.center.azimuth, arch.center.pitch))}
                <Detail>{t("最高点 ")}{t(arch.apex.azimuth.toFixed(1))}° / {t(arch.apex.elevation.toFixed(1))}{t("° · 两端")}{t(" ")}
                  {t(arch.ends[0].toFixed(1))}° / {t(arch.ends[1].toFixed(1))}°
                </Detail>
              </span>
              <button
                aria-label={t("朝向银拱拍摄中心")}
                disabled={arch.flat}
                onClick={() => update({ azimuth: arch.center.azimuth, pitch: arch.center.pitch })}
              >{t("朝向")}</button>
            </div>
          )}
        </details>
      )}
      {stars && plan.layers.constellations && (
        <details>
          <summary>{t("星座名称与朝向")}</summary>
          {scene.figures.map(({ point, state, occlusion }) => (
            <div
              className="celestial-row"
              key={point.id}
              data-constellation-status={point.name}
            >
              <span>{t(point.name)}</span>
              <span>
                {t(state === "画面内" ? occlusionText(occlusion,plan) : state)}
              </span>
              <span>
                {t(where(point.azimuth, point.elevation))}
                <Detail>{t(point.azimuth.toFixed(1))}{t("° / 几何 ")}{t(point.elevation.toFixed(1))}°</Detail>
              </span>
              <button
                aria-label={message("朝向{0}", [t(point.name)])}
                disabled={state === "地平线下"}
                onClick={() => {
                  const ray = skyPointView(plan, point).ray;
                  update({
                    azimuth: point.azimuth,
                    pitch: (Math.asin(ray[2]) * 180) / Math.PI,
                  });
                }}
              >{t("朝向")}</button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
