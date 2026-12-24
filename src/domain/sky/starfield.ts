// The bright-star catalogue (HYG, data/bright-stars.json) with Venus and
// Jupiter, on the sky frame of sky-frame.ts. Read with the star layers or the
// target search (docs/plan/lazy-loading.md); the frame, the point types and
// skyPointView are re-exported here for the modules that need the stars too.
import {
  Equator,
  Horizon,
  Illumination,
  Body,
} from "astronomy-engine";
import catalog from "../../data/bright-stars.json" with { type: "json" };
import type { ShootingPlan } from "../core/plan.ts";
import { direction } from "../core/ephemeris.ts";
import { skyFrame } from "./sky-frame.ts";
import type { Row } from "./sky-frame.ts";

export { skyFrame, skyPointView } from "./sky-frame.ts";
export type { Row, SkyPoint } from "./sky-frame.ts";

export const primarySkyNames = ["北极星", "牛郎星", "织女星", "金星", "木星"];
export const starCount = catalog.stars.length;
type Input = Pick<ShootingPlan, "latitude" | "longitude" | "instant">;
const names: Record<string, string> = catalog.names;

let cached: ReturnType<typeof computeSky> | undefined,
  cachedKey = "";
function computeSky(plan: Input) {
  const frame = skyFrame(plan),
    { time, observer } = frame;
  const star = (row: Row) => frame.star(row, names[`hyg-${row[0]}`]);
  const points = (catalog.stars as Row[]).map(star);
  for (const [body, id, name, color] of [
    [Body.Venus, "venus", "金星", [1, 0.96, 0.86]],
    [Body.Jupiter, "jupiter", "木星", [1, 0.87, 0.69]],
  ] as const) {
    const eq = Equator(body, time, observer, true, true),
      hor = Horizon(time, observer, eq.ra, eq.dec);
    points.push({
      id,
      name,
      color,
      magnitude: Illumination(body, time).mag,
      azimuth: hor.azimuth,
      elevation: hor.altitude,
      direction: direction(hor.azimuth, hor.altitude),
    });
  }
  return {
    points,
    core: frame.core,
    horizontal: frame.horizontal,
    time,
    sunElevation: frame.sunElevation,
    moon: frame.moon,
    star,
  };
}
export function skyReference(plan: Input) {
  const key = [plan.latitude, plan.longitude, plan.instant].join("/");
  if (key !== cachedKey || !cached) {
    cached = computeSky(plan);
    cachedKey = key;
  }
  return cached;
}
