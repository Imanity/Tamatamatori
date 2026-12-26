// What stands in front of the sky, as the preview drew it. The horizon is a
// profile by azimuth, so any direction can be tested without asking the GPU.
import { obstacleAt } from "keshiki-engine/core/buildings/obstacles";
import type { Townscape } from "keshiki-engine/core/buildings/obstacles";
import type { Skyline } from "keshiki-engine/core/terrain/skyline";
import type { Vector3 } from "./ephemeris.ts";
import { add, degrees, scale, unit } from "./ephemeris.ts";
import type { ShootingPlan } from "./plan.ts";

export type Occlusion = "waiting" | "clear" | "partial" | "blocked" | "error";
export interface Horizon {
  /** The place, eye height and switches it was seen with (`horizonKey`). */
  key: string;
  /** "error": the terrain, or the buildings asked for, could not be loaded. */
  phase: "waiting" | "ready" | "error";
  skyline: Skyline | null;
  townscape: Townscape | null;
}
export const emptyHorizon: Horizon = { key: "", phase: "waiting", skyline: null, townscape: null };

/** Turning, zooming and time leave the horizon unchanged. */
export const horizonKey = (plan: ShootingPlan) =>
  [plan.longitude, plan.latitude, plan.cameraHeight, plan.refraction, !!plan.layers.buildings, !!plan.layers.forest].join("/");

/** Rings of a disc as shares of its radius; the last stays just inside the limb. */
const RINGS = [0.35, 0.7, 0.98], SPOKES = 24;
function discPoints(centre: Vector3, radius: number): Vector3[] {
  const east = Math.hypot(centre[0], centre[1]) > 1e-9 ? unit([centre[1], -centre[0], 0]) : [1, 0, 0] as const;
  const up: Vector3 = [east[1] * centre[2], -east[0] * centre[2], east[0] * centre[1] - east[1] * centre[0]];
  return [centre, ...RINGS.flatMap((share) => Array.from({ length: SPOKES }, (_, index) => {
    const angle = 2 * Math.PI * index / SPOKES, size = Math.tan(radius * share * degrees);
    return add(centre, add(scale(east, size * Math.cos(angle)), scale(up, size * Math.sin(angle))));
  }))];
}

const isHidden = ({ skyline, townscape }: Horizon, [east, north, up]: Vector3) => {
  const azimuth = (Math.atan2(east, north) + 2 * Math.PI) % (2 * Math.PI);
  return Math.atan2(up, Math.hypot(east, north)) < obstacleAt(skyline, townscape, azimuth).altitude;
};

/** Whether the scene hides an apparent direction, or part of a disc around it (radius in degrees). */
export function occlusionOf(horizon: Horizon, plan: ShootingPlan, apparent: Vector3, radius = 0): Occlusion {
  if (horizon.key !== horizonKey(plan) || horizon.phase === "waiting") return "waiting";
  if (horizon.phase === "error") return "error";
  const points = radius > 0 ? discPoints(apparent, radius) : [apparent];
  const hidden = points.filter((point) => isHidden(horizon, point)).length;
  return hidden === 0 ? "clear" : hidden === points.length ? "blocked" : "partial";
}

export const occlusionLabels: Record<Occlusion, string> = {
  waiting: "遮挡待测", clear: "未被地形遮挡", partial: "部分山体遮挡", blocked: "山体遮挡", error: "遮挡未知",
};

export function occlusionText(state: Occlusion, plan: ShootingPlan) {
  if (!plan.layers.buildings && !plan.layers.forest) return occlusionLabels[state];
  return ({ clear: "已载场景未遮挡", partial: "部分场景遮挡", blocked: "场景遮挡" } as Partial<Record<Occlusion, string>>)[state] ?? occlusionLabels[state];
}
