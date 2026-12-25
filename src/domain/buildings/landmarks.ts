// The rendering library's landmark models in degrees, the unit of a plan.
import { landmarksAround, LANDMARK_REACH_M, LANDMARKS } from "keshiki-engine/core/buildings/landmark";
import type { Landmark as SceneLandmark } from "keshiki-engine/core/buildings/landmark";
import { RAD } from "keshiki-engine/core/math/vec3";
import { distanceBetween } from "keshiki-engine/core/terrain/geodesy";
import type { Vector3 } from "../core/ephemeris.ts";
import { ellipsoidalRay } from "../core/geodesy.ts";
import type { ShootingPlan } from "../core/plan.ts";

export interface Landmark {
  id: string;
  /** Chinese; `t(name)` for the other languages. */
  name: string;
  latitude: number;
  longitude: number;
  /** m, above the ground it stands on */
  height: number;
}
type Place = Pick<Landmark, "latitude" | "longitude">;

/** To about 1 mm, which hides the rounding of the conversion. */
const degrees = (radians: number) => Number((radians / RAD).toFixed(8));
const radians = ({ latitude, longitude }: Place) => ({ latitude: latitude * RAD, longitude: longitude * RAD });
const inDegrees = ({ id, name, latitude, longitude, heightM }: SceneLandmark): Landmark =>
  ({ id, name, latitude: degrees(latitude), longitude: degrees(longitude), height: heightM });

export const landmarks: readonly Landmark[] = LANDMARKS.map(inDegrees);
/** The library draws the models within this distance, m. */
export const LANDMARK_RADIUS = LANDMARK_REACH_M;

export const landmarkDistance = (point: Place, target: Place) => distanceBetween(radians(point), radians(target));
/** The models the library draws from here, nearest first. */
export const landmarksInRange = (point: Place) =>
  landmarksAround(radians(point)).map(({ landmark, distanceM }) => ({ target: inDegrees(landmark), distance: distanceM }));
/**
 * Towards a landmark from the camera, `share` of its height up. `ground` is what
 * it stands on and `cameraGround` what the camera stands on; unknown, both are level.
 */
export function landmarkRay(plan: Pick<ShootingPlan, "latitude" | "longitude" | "cameraHeight">, target: Landmark, cameraGround: number | null, ground: number | undefined, share: number): Vector3 {
  const base = ground ?? cameraGround ?? 0;
  return ellipsoidalRay(
    { longitude: plan.longitude, latitude: plan.latitude, ellipsoidalHeight: (cameraGround ?? base) + plan.cameraHeight },
    { longitude: target.longitude, latitude: target.latitude, ellipsoidalHeight: base + target.height * share },
  );
}
