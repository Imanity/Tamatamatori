// The library's scene state as the page's readouts need it.
import { isLookSettled } from "keshiki-engine/state/scene";
import type { SceneState } from "keshiki-engine/state/scene";
import { seasonDateAt } from "keshiki-engine/state/season";
import { isSnowSettled } from "keshiki-engine/state/snow";
import { swellOf } from "keshiki-engine/state/swell";
import { wantsModels } from "keshiki-engine/state/buildings";
import { freshSnowOf } from "keshiki-engine/state/weather";
import { buildingKey } from "../../domain/buildings/buildings.ts";
import type { BuildingStatus } from "../../domain/buildings/buildings.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { ForestStatus, ImageStatus, PreviewLoading, PreviewReport, SeasonReport, SnowReport, SwellReport } from "../../domain/core/preview-report.ts";
import { horizonKey } from "../../domain/core/visibility.ts";
import type { Horizon } from "../../domain/core/visibility.ts";
import { freshSnowIn } from "../../domain/environment/ground-weather.ts";

function horizonIn(state: SceneState, key: string): Horizon {
  const { terrain, buildings, forest, layers } = state;
  const wanted = layers.buildings && terrain.status !== "unavailable" ? [terrain.status, buildings.status] : [terrain.status];
  // Trees only illustrate: without them the horizon is still worth reading, and the notice says so.
  const isPlanting = layers.forest && forest.status === "loading";
  const phase = wanted.includes("unavailable") ? "error" : wanted.includes("loading") || isPlanting || !isLookSettled(state) ? "waiting" : "ready";
  return { key, phase, skyline: terrain.skyline, townscape: layers.buildings ? buildings.items : null };
}

function buildingsIn({ layers, terrain, buildings, downloads }: SceneState, key: string): BuildingStatus {
  const { items, status } = buildings;
  const phase = !layers.buildings ? "off" : terrain.status === "unavailable" || status === "unavailable" ? "error"
    : status === "loading" || !items ? "loading" : items.count + items.modelled + items.farCount + items.landmarks.length ? "ready" : "empty";
  const progress = downloads.models !== undefined ? { stage: "models", share: downloads.models } as const
    : downloads.buildings !== undefined ? { stage: "map", share: downloads.buildings } as const : undefined;
  return {
    key, phase, progress,
    count: items?.count ?? 0, estimated: items?.guessed ?? 0, reach: items?.reachM ?? 0,
    distant: items?.farCount ?? 0, surveyed: items?.modelled ?? 0,
    landmarks: items?.landmarks.map(({ id, elevationM }) => ({ id, ground: elevationM })) ?? [],
  };
}

function forestIn({ layers, terrain, forest: { status, items } }: SceneState): ForestStatus {
  const phase = !layers.forest ? "off" : terrain.status === "unavailable" || status === "unavailable" ? "error" : status;
  const height = phase === "ready" ? items?.heightM ?? null : null;
  return { phase, height, measured: height !== null && !!items?.measured };
}

const imagesIn = ({ layers, sources, survey }: SceneState): { milkyWay: ImageStatus; deepSky: ImageStatus } => ({
  milkyWay: !layers.milkyWay ? { phase: "off" } : sources.milkyWay === "unavailable"
    ? { phase: "error", message: "银河细节加载失败，请检查网络后重试预览。" } : { phase: sources.milkyWay },
  deepSky: !layers.survey ? { phase: "off" } : survey.stalled
    ? { phase: "error", message: "部分深空影像加载失败，正在自动重试。" } : { phase: survey.pending ? "loading" : "ready" },
});

function newSnowIn(state: SceneState) {
  // What is set by hand falls on top of it, and is no forecast to tell about.
  const depths = freshSnowOf({ ...state, manualWeather: null }), { snow, terrain: { ground } } = state;
  if (!depths || !snow.items || !ground) return null;
  return freshSnowIn(depths, snow.items.toMs, Math.max(...ground.levels.map(({ groundElevationM, highestM }) => groundElevationM + highestM)));
}

function snowIn({ layers, snow: { items } }: SceneState): SnowReport | null {
  if (!layers.snow || !items) return null;
  const { currentShare, pattern, toMs, source } = items;
  // Less than one percent reads as none.
  if (currentShare === null || currentShare < 0.005) return null;
  return { share: currentShare, seen: pattern.kind === "unseen" ? null : toMs, past: source.past !== null };
}

function seasonIn({ layers, season: { items }, timeMs }: SceneState): SeasonReport | null {
  if (!layers.ground || !items) return null;
  const { daysMs } = items;
  return { first: daysMs[0], last: daysMs[daysMs.length - 1], past: seasonDateAt(timeMs, Date.now()).isPast };
}

function swellIn(state: SceneState): SwellReport | null {
  const swell = swellOf(state);
  if (!swell?.heightM) return null;
  return { height: swell.heightM, period: swell.periodS, from: Math.round((swell.toward * 180) / Math.PI + 180) % 360 };
}

/** In steps of 4 %: the page is laid out again at every change. */
const inSteps = (share: number) => Math.floor(share * 25) / 25;

function loadingIn(state: SceneState): PreviewLoading {
  const { terrain, water, season, forest, sources, survey, layers, downloads } = state;
  const parts = [
    terrain.status === "loading" ? downloads.terrain ?? 0 : 1,
    sources.ground === "loading" ? 0 : downloads.imagery ?? 1,
    sources.groundDetail === "loading" ? 0 : 1,
    isSnowSettled(state) ? 1 : downloads.snow ?? 0,
    water.status === "loading" ? downloads.water ?? 0 : 1,
    downloads.roads ?? 1,
    // Waits for the terrain, so it never starts without one.
    season.status === "loading" && layers.ground && terrain.status !== "unavailable" ? downloads.season ?? 0 : 1,
  ];
  const ground = parts.reduce((sum, part) => sum + part, 0) / parts.length;
  // First the map's buildings, then the measured models where a city has them.
  const map = downloads.models === undefined ? downloads.buildings : 1;
  const buildings = map === undefined || !wantsModels(state, state.place) ? map : (map + (downloads.models ?? 0)) / 2;
  return {
    ...(ground < 1 && { ground: inSteps(ground) }),
    ...(buildings !== undefined && { buildings: inSteps(buildings) }),
    ...(layers.forest && forest.status === "loading" && terrain.status !== "unavailable"
      && { forest: downloads.forest === undefined ? null : inSteps(downloads.forest) }),
    ...(sources.stars === "loading" && { stars: null }),
    ...(sources.milkyWay === "loading" && { milkyWay: downloads.milkyWay ?? null }),
    ...(survey.pending > 0 && { deepSky: inSteps(1 - survey.pending / survey.wanted) }),
  };
}

function noticeOf({ terrain, sources, water, forest, snow, season, swell, layers, downloads }: SceneState): PreviewReport["notice"] {
  if (terrain.status === "unavailable") return { phase: "error", message: "地形数据加载失败，画面按平地显示，请重试。" };
  if (sources.stars === "unavailable") return { phase: "error", message: "星表加载失败，画面缺少恒星，请重试。" };
  if (terrain.status === "loading") return { phase: "loading", message: "正在加载地形…" };
  if (sources.ground === "loading") return { phase: "loading", message: "正在建立拍摄视角…" };
  if (water.status === "unavailable") return { phase: "error", message: "水体数据加载失败，画面可能缺少水面。" };
  if (layers.forest && forest.status === "unavailable") return { phase: "error", message: "树林加载失败，画面中没有树，实际的视野可能更窄。" };
  if (snow.status === "unavailable") return { phase: "error", message: "积雪影像加载失败，画面未计积雪。" };
  if (season.status === "unavailable") return { phase: "error", message: "当季的地表颜色加载失败，画面用 2020 年影像的颜色。" };
  if (layers.weather && swell.status === "unavailable") return { phase: "error", message: "海浪预报加载失败，海面只有当地的风浪。" };
  if (downloads.imagery !== undefined || downloads.water !== undefined) return { phase: "loading", message: "视野内地形与水体正在细化…" };
  if (downloads.forest !== undefined) return { phase: "loading", message: "正在种上四周的树林…" };
  if (downloads.snow !== undefined) return { phase: "loading", message: "正在由卫星影像判断积雪…" };
  if (downloads.season !== undefined) return { phase: "loading", message: "正在由卫星影像读取当季的地表颜色…" };
  if (sources.groundDetail === "loading") return { phase: "loading", message: "正在准备水中的倒影，山脊稍后更平滑…" };
  return null;
}

export function reportOf(state: SceneState, plan: ShootingPlan): PreviewReport {
  const { terrain } = state;
  return {
    ground: terrain.status === "ready" ? terrain.elevationM : null,
    horizon: horizonIn(state, horizonKey(plan)),
    buildings: buildingsIn(state, buildingKey(plan)),
    forest: forestIn(state),
    ...imagesIn(state),
    freshSnow: newSnowIn(state),
    snow: snowIn(state),
    season: seasonIn(state),
    swell: swellIn(state),
    loading: loadingIn(state),
    notice: noticeOf(state),
    // A short move is drawn from the new place right away.
    retained: terrain.status === "loading" && terrain.ground !== null && terrain.place !== state.place,
  };
}

/** The scene changes many times a second while loading; most changes leave the report as it was. */
export function isSameReport({ horizon, ...rest }: PreviewReport, { horizon: former, ...others }: PreviewReport) {
  return isSameHorizon(horizon, former) && JSON.stringify(rest) === JSON.stringify(others);
}
export const isSameHorizon = (a: Horizon, b: Horizon) =>
  a.key === b.key && a.phase === b.phase && a.skyline === b.skyline && a.townscape === b.townscape;
