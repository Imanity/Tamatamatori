// The library's scene state as the page's readouts need it.
import { isLookSettled } from "keshiki-engine/state/scene";
import type { SceneState } from "keshiki-engine/state/scene";
import { freshSnowOf } from "keshiki-engine/state/weather";
import { buildingKey } from "../../domain/buildings/buildings.ts";
import type { BuildingStatus, LandmarkStatus } from "../../domain/buildings/buildings.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { ImageStatus, PreviewReport } from "../../domain/core/preview-report.ts";
import { horizonKey } from "../../domain/core/visibility.ts";
import type { Horizon } from "../../domain/core/visibility.ts";
import { freshSnowIn } from "../../domain/environment/ground-weather.ts";

function horizonIn(state: SceneState, key: string): Horizon {
  const { terrain, buildings, layers } = state;
  const wanted = layers.buildings && terrain.status !== "unavailable" ? [terrain.status, buildings.status] : [terrain.status];
  const phase = wanted.includes("unavailable") ? "error" : wanted.includes("loading") || !isLookSettled(state) ? "waiting" : "ready";
  return { key, phase, skyline: terrain.skyline, townscape: layers.buildings ? buildings.items : null };
}

function buildingsIn({ layers, terrain, buildings, downloads }: SceneState, key: string, requested: LandmarkStatus[]): BuildingStatus {
  const { items, status } = buildings;
  const phase = !layers.buildings ? "off" : terrain.status === "unavailable" || status === "unavailable" ? "error"
    : status === "loading" || !items ? "loading" : items.count + items.modelled + items.farCount + items.landmarks.length ? "ready" : "empty";
  const progress = downloads.models !== undefined ? { stage: "models", share: downloads.models } as const
    : downloads.buildings !== undefined ? { stage: "map", share: downloads.buildings } as const : undefined;
  return {
    key, phase, progress,
    count: items?.count ?? 0, estimated: items?.guessed ?? 0, reach: items?.reachM ?? 0,
    distant: items?.farCount ?? 0, surveyed: items?.modelled ?? 0,
    landmarks: requested.map((landmark) => {
      const drawn = items?.landmarks.find(({ id }) => id === landmark.id);
      return drawn ? { id: landmark.id, phase: "applied", ground: drawn.elevationM } : landmark;
    }),
  };
}

const imagesIn = ({ layers, sources, survey }: SceneState): { milkyWay: ImageStatus; deepSky: ImageStatus } => ({
  milkyWay: !layers.milkyWay ? { phase: "off" } : sources.milkyWay === "unavailable"
    ? { phase: "error", message: "银河细节加载失败，请检查网络后重试预览。" } : { phase: sources.milkyWay },
  deepSky: !layers.survey ? { phase: "off" } : survey.stalled
    ? { phase: "error", message: "部分深空影像加载失败，正在自动重试。" } : { phase: survey.pending ? "loading" : "ready" },
});

function newSnowIn(state: SceneState) {
  const depths = freshSnowOf(state), { snow, terrain: { ground } } = state;
  if (!depths || !snow.items || !ground) return null;
  return freshSnowIn(depths, snow.items.toMs, Math.max(...ground.levels.map(({ groundElevationM, highestM }) => groundElevationM + highestM)));
}

function noticeOf({ terrain, sources, water, snow, downloads }: SceneState): PreviewReport["notice"] {
  if (terrain.status === "unavailable") return { phase: "error", message: "地形数据加载失败，画面按平地显示，请重试。" };
  if (sources.stars === "unavailable") return { phase: "error", message: "星表加载失败，画面缺少恒星，请重试。" };
  if (terrain.status === "loading") return { phase: "loading", message: "正在加载地形…" };
  if (sources.ground === "loading") return { phase: "loading", message: "正在建立拍摄视角…" };
  if (water.status === "unavailable") return { phase: "error", message: "水体数据加载失败，画面可能缺少水面。" };
  if (snow.status === "unavailable") return { phase: "error", message: "积雪影像加载失败，画面未计积雪。" };
  if (downloads.imagery !== undefined || downloads.water !== undefined) return { phase: "loading", message: "视野内地形与水体正在细化…" };
  if (downloads.snow !== undefined) return { phase: "loading", message: "正在由卫星影像判断积雪…" };
  return null;
}

export function reportOf(state: SceneState, plan: ShootingPlan, landmarks: LandmarkStatus[]): PreviewReport {
  const { terrain } = state;
  return {
    ground: terrain.status === "ready" ? terrain.elevationM : null,
    horizon: horizonIn(state, horizonKey(plan)),
    buildings: buildingsIn(state, buildingKey(plan), landmarks),
    ...imagesIn(state),
    freshSnow: newSnowIn(state),
    notice: noticeOf(state),
    retained: terrain.status === "loading" && terrain.ground !== null,
  };
}

/** The scene changes many times a second while loading; most changes leave the report as it was. */
export function isSameReport(a: PreviewReport, b: PreviewReport) {
  const { skyline, townscape } = a.horizon;
  const flat = ({ horizon: { key, phase }, ...report }: PreviewReport) => JSON.stringify([key, phase, report]);
  return skyline === b.horizon.skyline && townscape === b.horizon.townscape && flat(a) === flat(b);
}
