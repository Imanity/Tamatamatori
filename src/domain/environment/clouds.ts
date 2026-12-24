import { beamThroughClouds } from "keshiki-engine/core/photometry/clouds";
import type { Vector3 } from "../core/ephemeris.ts";
import type { WeatherSample } from "./weather.ts";

/**
 * Share of the light from an apparent direction that passes the clouds, on
 * average. A point forecast gives amounts, not where the gaps are: the clouds
 * in the picture are illustrative and may be open or shut at that very spot.
 */
export const cloudTransmission = (weather: WeatherSample | undefined, ray: Vector3) =>
  weather ? beamThroughClouds([weather.low, weather.mid, weather.high], ray[2]) : 1;
