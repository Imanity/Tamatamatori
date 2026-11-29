import { t, message } from "../../domain/i18n/locale";
import { useEffect, useMemo, useState } from "react";
import { Detail, where } from "../common/readout";
import { compassDirection } from "../../domain/core/plan";
import type { ShootingPlan } from "../../domain/core/plan";
import { milkyWayArch } from "../../domain/sky/milky-way-arch";
import { emptySkyVisibility, skyPointView } from "../../domain/sky/sky-frame";
import type { SkyPoint, SkyVisibility } from "../../domain/sky/sky-frame";
import type { WeatherSample } from "../../domain/environment/weather";
import { cloudOpacity, weatherClouds } from "../../domain/environment/weather-appearance";
import { refractDirection } from "../../domain/core/refraction";
import type { DeepSkyTarget } from "../../domain/sky/deep-sky";
import { celestialPlanKey, skyLabelKey, occlusionText } from "../../domain/core/visibility";
import {
  skyAppearance,
  starOpacity,
  STAR_LABEL_ALPHA,
} from "../../domain/sky/sky-appearance";
import { useLazyModule } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";
import { starCatalogs } from "./star-catalog-source";

export { emptySkyVisibility };
export function useStarScene(plan: ShootingPlan, visibility: SkyVisibility, artificialMcd?: number, weather?: WeatherSample, renderView?: { azimuth: number; pitch: number }) {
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
    artificialMcd,
    catalogs,
  ]);
  const current = visibility.planKey === celestialPlanKey(plan),
    view = { ...plan, ...((current && visibility.ready ? visibility.view : null) ?? renderView) };
  const labelStates = visibility.labelKey === skyLabelKey(plan) && !visibility.message
    ? visibility.labelStates : current && visibility.ready ? visibility.states : undefined;
  const clouds = weather ? weatherClouds(weather, plan) : undefined;
  const points = result.model
    ? [
        ...(plan.layers.stars
          ? result.model.points.filter((p) => !!p.name)
          : []),
        ...(plan.layers.milkyWay ? [result.model.core] : []),
      ]
    : [];
  const project = (point: SkyPoint, reference = false) => {
    const isDeep = point.id.startsWith("dso-");
    const resource = visibility.deepSkyTargets?.[point.id] ?? visibility.deepSky;
    // Deep-sky points exist only once the catalogues are read.
    const projected = isDeep && catalogs
        ? catalogs.deepSkyView(view, point as DeepSkyTarget)
        : skyPointView(view, point),
      occlusion =
        current &&
        (visibility.message || visibility.occlusionUnavailable ||
          (isDeep && resource?.phase === "error"))
          ? "error"
          : current &&
              visibility.ready &&
              (!isDeep || resource?.phase === "ready")
            ? (visibility.states[point.id] ?? "waiting")
            : "waiting";
    const baseOpacity = reference ? 1 : isDeep ? (result.appearance?.galaxyStrength ?? 0)
      : result.appearance ? starOpacity(point, result.appearance) : 0;
    const opacity = baseOpacity * (1 - cloudOpacity(refractDirection(point.direction, plan.refraction), clouds));
    return {
      point,
      ...projected,
      occlusion,
      resource,
      labelBodyOcclusion: !isDeep || resource?.phase === "ready" ? labelStates?.[point.id] ?? "waiting" : "waiting",
      labelOcclusion: labelStates?.[isDeep ? `${point.id}:label` : point.id] ?? "waiting",
      partialFrame: "partialFrame" in projected && projected.partialFrame,
      opacity,
      cloudHidden: baseOpacity >= STAR_LABEL_ALPHA && opacity < STAR_LABEL_ALPHA,
    };
  };
  return {
    catalogs: catalogLoad,
    appearance: result.appearance,
    milkyWay: !plan.layers.milkyWay
      ? { phase: "off" as const }
      : current && visibility.milkyWay
        ? visibility.milkyWay
        : { phase: "loading" as const },
    deepSky: !plan.layers.deepSky
      ? { phase: "off" as const }
      : current && visibility.deepSky
        ? visibility.deepSky
        : { phase: "loading" as const },
    error: result.error || (current ? (visibility.message ?? "") : ""),
    targets: points.map((point) => project(point)),
    figures: result.figures.map((point) => project(point, true)),
    deep: result.deep.map((point) => ({
      ...project(point),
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

export function StarLabels({ scene }: { scene: Scene }) {
  const galaxyLoading = useDelayedLoading(scene.milkyWay.phase);
  const deepLoading = useDelayedLoading(scene.deepSky.phase);
  const placed: { x: number; y: number }[] = [];
  const placedFigures: { x: number; y: number }[] = [];
  return (
    <>
      <div className="sky-feedback-stack">
        {(galaxyLoading ||
          scene.milkyWay.phase === "error") && (
          <p className="sky-texture-feedback" role="status">
            {t(scene.milkyWay.phase === "error"
              ? scene.milkyWay.message
              : "正在加载银河细节…")}
          </p>
        )}
        {(deepLoading ||
          scene.deepSky.phase === "error") && (
          <p className="deep-sky-feedback" role="status">
            {t(scene.deepSky.phase === "error"
              ? scene.deepSky.message
              : "正在加载深空轮廓…")}
          </p>
        )}
      </div>
      {[...scene.targets, ...scene.figures, ...scene.deep].map(
        ({ point, pixel, state, labelOcclusion, labelBodyOcclusion, opacity }) => {
          const figure = point.id.startsWith("constellation-"),
            occupied = figure ? placedFigures : placed;
          if (
            !pixel ||
            state !== "画面内" ||
            labelOcclusion !== "clear" ||
            (labelBodyOcclusion !== "clear" && labelBodyOcclusion !== "partial") ||
            Math.abs(pixel.x) > 1 ||
            Math.abs(pixel.y) > 1 ||
            opacity < STAR_LABEL_ALPHA ||
            occupied.some(
              (p) =>
                Math.abs(p.x - pixel.x) < 0.18 && Math.abs(p.y - pixel.y) < 0.1,
            )
          )
            return null;
          occupied.push(pixel);
          return (
            <span
              className={`sky-label ${point.id === "galactic-center" ? "sky-core-label" : ""} ${figure ? "constellation-label" : ""}`}
              key={point.id}
              data-sky-label={point.name}
              data-dso-label={
                point.id.startsWith("dso-") ? point.name : undefined
              }
              data-constellation-label={figure ? point.name : undefined}
              style={{
                opacity: Math.min(1, opacity / 0.35),
                left: `clamp(50px, ${(pixel.x + 1) * 50}%, calc(100% - 50px))`,
                top: `clamp(22px, calc(${(pixel.y + 1) * 50}% + ${figure ? 18 : -12}px), calc(100% - 20px))`,
              }}
            >
              {t(point.name)}
              {point.id === "galactic-center" && <small>{t("方向参考")}</small>}
            </span>
          );
        },
      )}
    </>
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
    targets.map(({ point, entry, state, occlusion, partialFrame, opacity, cloudHidden, resource }) => (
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
                      ? resource?.phase === "error" ? "深空轮廓加载失败"
                        : resource?.phase === "loading" ? "正在加载影像"
                        : occlusion === "clear" && opacity < STAR_LABEL_ALPHA
                        ? cloudHidden ? "云层遮蔽" : "天空较亮 · 轮廓隐藏"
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
                      ? cloudHidden ? "云层遮蔽" : "天空较亮 · 星点隐藏"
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
                {t(arch.flat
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
