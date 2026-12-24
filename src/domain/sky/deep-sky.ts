import catalog from "../../data/deep-sky.json" with { type: "json" };
import type { ShootingPlan } from "../core/plan.ts";
import type { Vector3 } from "../core/ephemeris.ts";
import { degrees, unit } from "../core/ephemeris.ts";
import { skyReference, skyPointView } from "./starfield.ts";
import type { SkyPoint } from "./starfield.ts";
import { airKey, refractDirection } from "../core/refraction.ts";
import { projectDirection } from "../core/celestial-projection.ts";

export interface DeepSkyEntry {
  id: string;
  catalogId: string;
  name: string;
  aliases: string[];
  model: "galaxy" | "mixed" | "reflection" | "emission" | "dark";
  catalogType: string;
  ra: number;
  dec: number;
  majorArcmin: number;
  minorArcmin: number;
  positionAngle: number | null;
  magnitude: number | null;
  bounds: number[];
}
export const deepSkyCatalog = catalog.objects as DeepSkyEntry[];
export const deepSkyCount = deepSkyCatalog.length;
export const deepSkyKinds = {
  galaxy: "星系",
  mixed: "混合星云",
  reflection: "星团与反射云",
  emission: "发射星云",
  dark: "暗云与发射背景",
};
export type DeepSkyTarget = SkyPoint & {
  entry: DeepSkyEntry;
  /** Directions around the edge of the object's extent. */
  boundary: Vector3[];
};
/** Longest step along the edge, radians. */
const EDGE_STEP = 0.25 * degrees;
/** Points around the rectangle `bounds` of the tangent plane at the object. */
function edgeOf([x0, y0, x1, y1]: number[]) {
  const corners = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return corners.flatMap(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % 4];
    const steps = Math.max(4, Math.min(128, Math.ceil(Math.hypot(nextX - x, nextY - y) / EDGE_STEP)));
    return Array.from({ length: steps }, (_, step) => [x + ((nextX - x) * step) / steps, y + ((nextY - y) * step) / steps]);
  });
}
let cachedKey = "",
  cached: { objects: DeepSkyTarget[] } | undefined;
export function deepSkyScene(plan: ShootingPlan) {
  const key = [
    plan.latitude,
    plan.longitude,
    plan.instant,
    airKey(plan),
  ].join("/");
  if (cached && cachedKey === key) return cached;
  const sky = skyReference(plan);
  const objects = deepSkyCatalog.map((entry): DeepSkyTarget => {
    const a = entry.ra * degrees,
      d = entry.dec * degrees;
    const center: Vector3 = [
      Math.cos(d) * Math.cos(a),
      Math.cos(d) * Math.sin(a),
      Math.sin(d),
    ];
    const east: Vector3 = [-Math.sin(a), Math.cos(a), 0];
    const north: Vector3 = [
      -Math.sin(d) * Math.cos(a),
      -Math.sin(d) * Math.sin(a),
      Math.cos(d),
    ];
    const direction = sky.horizontal(center);
    const boundary = edgeOf(entry.bounds).map(([x, y]) =>
      refractDirection(sky.horizontal(unit(center.map((c, i) => c + x * east[i] + y * north[i]) as unknown as Vector3)), plan));
    return {
      id: entry.id,
      name: entry.name,
      entry,
      boundary,
      direction,
      azimuth: (Math.atan2(direction[0], direction[1]) / degrees + 360) % 360,
      elevation: Math.asin(direction[2]) / degrees,
      magnitude: entry.magnitude ?? 99,
      color: entry.model === "galaxy" ? [1, 0.86, 0.68] : entry.model === "reflection" ? [0.36, 0.64, 1] : [0.65, 0.76, 1],
    };
  });
  cached = { objects };
  cachedKey = key;
  return cached;
}
/** Extended targets may intersect the frame while their centres are outside. */
export function deepSkyView(plan: ShootingPlan, target: DeepSkyTarget) {
  const center = skyPointView(plan, target);
  const rays = [...target.boundary, center.ray];
  const visible = rays
    .filter((ray) => ray[2] > 0)
    .map((ray) => projectDirection(plan, ray))
    .filter((point) => point !== null);
  const overlap =
    visible.length > 0 &&
    Math.min(...visible.map((p) => p.x)) <= 1 &&
    Math.max(...visible.map((p) => p.x)) >= -1 &&
    Math.min(...visible.map((p) => p.y)) <= 1 &&
    Math.max(...visible.map((p) => p.y)) >= -1;
  const state = rays.every((ray) => ray[2] <= 0)
    ? "地平线下"
    : overlap
      ? "画面内"
      : "视场外";
  return {
    ...center,
    state,
    partialFrame: state === "画面内" && center.state !== "画面内",
  };
}
