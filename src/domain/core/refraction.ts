import { airDensityRatio, refraction } from "keshiki-engine/core/astro/refraction";
import type { Vector3 } from "./ephemeris.ts";
import { degrees, direction } from "./ephemeris.ts";

export type RefractionMode = "standard" | "none";
/** What bends the light of a body on its way to an eye. A shooting plan is one. */
export interface Air {
  /** Absent like "none": light runs straight. */
  refraction?: RefractionMode;
  /** Elevation of the eye, metres: thinner air bends less. Sea level while it is not known. */
  eyeElevation?: number | null;
}

/** The library's refraction (Sæmundsson 1986, scaled by the air's density), so readouts and searches agree with the picture. */
export function apparentElevation(elevation: number, air: Air = {}) {
  if (!Number.isFinite(elevation) || Math.abs(elevation) > 90)
    throw new RangeError("折射需要 −90° 至 +90° 的几何高度");
  if (air.refraction !== "standard") return elevation;
  const lift = refraction(elevation * degrees, airDensityRatio(air.eyeElevation ?? 0)) / degrees;
  return Math.min(90, elevation + Math.max(0, lift));
}

/** Geometric elevation whose apparent elevation is `apparent`. */
export function geometricElevation(apparent: number, air: Air = {}) {
  let elevation = apparent;
  for (let pass = 0; pass < 12; pass++) elevation = apparent - (apparentElevation(elevation, air) - elevation);
  return elevation;
}

export function refractDirection(ray: Vector3, air: Air = {}): Vector3 {
  if (air.refraction !== "standard") return ray;
  const elevation = Math.asin(Math.max(-1, Math.min(1, ray[2] / Math.hypot(...ray)))) / degrees;
  const azimuth = Math.atan2(ray[0], ray[1]) / degrees;
  return direction(azimuth, apparentElevation(elevation, air));
}

/** Key of the air for caches of apparent positions. */
export const airKey = ({ refraction, eyeElevation }: Air) => `${refraction}/${eyeElevation ?? 0}`;
