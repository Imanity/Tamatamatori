// Sight lines over the terrain, bent by the air near the ground as the preview draws it.
import { bendingOf, EARTH_RADIUS_M } from "keshiki-engine/core/terrain/skyline";
import type { Vector3 } from "./ephemeris.ts";
import { ellipsoidalRay } from "./geodesy.ts";
import type { EllipsoidalPoint } from "./geodesy.ts";
import type { Air, RefractionMode } from "./refraction.ts";

/** An eye above the terrain; heights are the terrain's own numbers. */
export type Eye = EllipsoidalPoint & { refraction: RefractionMode };

/** Metres a sight line drops towards the Earth's surface per square metre of distance, by the air alone. */
const bend = (refraction: RefractionMode) => bendingOf(refraction === "standard") / (2 * EARTH_RADIUS_M);
/** The same for the ground: how fast it falls away below a level sight line, the air's bending taken off. */
export const groundDrop = (refraction: RefractionMode) => 1 / (2 * EARTH_RADIUS_M) - bend(refraction);

/** The air an eye looks at the sky through. */
export const airAt = (eye: Eye): Air => ({ refraction: eye.refraction, eyeElevation: eye.ellipsoidalHeight });

/** Where a point on the ground is seen from an eye: distant points stand a little higher than the straight line to them. */
export function sightRay(eye: Eye, target: EllipsoidalPoint): Vector3 {
  const [east, north, up] = ellipsoidalRay(eye, target);
  return [east, north, up + bend(eye.refraction) * (east * east + north * north)];
}

/** How far a sight line bows above the straight line between its ends, at `distance` of its `length`; metres. */
export const bowHeight = (refraction: RefractionMode, distance: number, length: number) => bend(refraction) * distance * (length - distance);
