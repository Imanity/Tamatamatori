import { beamThroughClouds } from "keshiki-engine/core/photometry/clouds";
import { cloudsFrom, weatherAround } from "keshiki-engine/core/weather/cloud-layers";
import { downfall, isHeightUnknown } from "keshiki-engine/core/weather/forecast";
import { FOG_HUMIDITY, FOG_VISIBILITY_M, standingOf } from "keshiki-engine/core/weather/low-cloud";
import type { Vector3 } from "../core/ephemeris.ts";
import type { WeatherSample } from "./weather.ts";

/**
 * Share of the light from an apparent direction that passes the clouds, on
 * average. A point forecast gives amounts, not where the gaps are: the clouds
 * in the picture are illustrative and may be open or shut at that very spot.
 * Seen from above the low clouds, they no longer cover the sky.
 */
export function cloudTransmission(weather: WeatherSample | undefined, ray: Vector3, eyeElevation: number | null = 0) {
  if (!weather) return 1;
  const elevation = eyeElevation ?? 0;
  return beamThroughClouds(cloudsFrom(weatherAround(weather.air, elevation), elevation), ray[2]);
}

const standings = {
  above: "机位在低云之上，脚下是云海；降水与能见度是山下的",
  inside: "机位在云雾之中，四周看不远",
  below: null,
};
const rounded = (metres: number) => Math.round(metres / 10) * 10;

/**
 * How high the low clouds are, and what it means for the camera when it stands
 * in or above them. The forecast does not say; this is inferred.
 */
export function lowCloudNotes({ air }: WeatherSample, eyeElevation?: number | null): { standing: string | null; height: string | null } {
  if (isHeightUnknown(air)) return { standing: null, height: "推不出低云有多高，画面按典型高度画" };
  if (!air.lowCloud) return { standing: null, height: null };
  const { baseM, topM, fog } = air.lowCloud;
  const height = fog > 0 ? `云雾接到地面，顶部约 ${rounded(topM)} m（推算，可差数百米）`
    : `云底约 ${rounded(baseM)} m，云顶约 ${rounded(topM)} m（推算，可差数百米）`;
  // Until the terrain is there, nobody knows how high the camera stands.
  return { standing: typeof eyeElevation === "number" ? standings[standingOf(air.lowCloud, eyeElevation)] : null, height };
}

/** Kilometres, down to the 10 m that tell thick fog apart. */
const visibilityText = (metres: number) => `${(metres / 1000).toFixed(metres < 100 ? 2 : 1)} km`;
/** The forecast's visibility for the readout, and whether the picture follows it. */
export function visibilityNote({ visibility, air }: WeatherSample) {
  if (visibility === null) return "模型未提供";
  return air.visibilityM === null ? `${visibilityText(visibility)}（与湿度、雨雪和颗粒物矛盾，未采用）` : visibilityText(visibility);
}
/**
 * Less than 1 km to see at the camera, whatever the sky cover: that decides the
 * shot, so it belongs in the one-line summary. Null above the low clouds.
 */
export function murkNote({ air: { visibilityM, humidity, lowCloud } }: WeatherSample, eyeElevation: number | null = 0) {
  if (visibilityM === null || visibilityM >= FOG_VISIBILITY_M) return null;
  if (lowCloud && standingOf(lowCloud, eyeElevation ?? 0) === "above") return null;
  return `${humidity !== null && humidity >= FOG_HUMIDITY ? "雾，" : ""}能见度 ${visibilityText(visibilityM)}`;
}

/** Less than this, 0–1, and the picture hardly shows it. */
const SLIGHT = 0.05;
/** Whether rain or snow falls at the camera; above the low clouds theirs falls below. */
export const isFalling = ({ air }: WeatherSample, eyeElevation: number | null = 0) =>
  downfall(weatherAround(air, eyeElevation ?? 0)) > SLIGHT;
