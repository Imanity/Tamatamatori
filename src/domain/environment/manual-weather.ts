import { SNOW_CM_PER_MM, totalCover } from "keshiki-engine/core/weather/forecast";
import type { Weather } from "keshiki-engine/core/weather/forecast";
import { visibilityThrough } from "keshiki-engine/core/photometry/atmosphere";
import { isMisty, weatherFrom } from "keshiki-engine/core/weather/manual-weather";
import type { WeatherSample } from "./weather.ts";

/** Weather set by hand in place of the forecast: the same at every instant, and good for any date. */
export interface ManualWeather {
  /** Cover of the low, middle and high clouds, 0—1. */
  low: number;
  mid: number;
  high: number;
  /** Elevation of the low clouds' base and top, metres; mist reaches from the ground to the top. */
  cloudBase: number;
  cloudTop: number;
  /** mm/h of rain and cm/h of new snow. */
  rain: number;
  snow: number;
  /** Metres. Below 5 km there is mist or fog; beyond, it is the haze of the whole sky. */
  visibility: number;
  /** m/s, 10 m above the ground, and where it blows from, degrees. */
  windSpeed: number;
  windDirection: number;
}

export const manualWeatherLimits = {
  low: [0, 1], mid: [0, 1], high: [0, 1],
  cloudBase: [0, 8000], cloudTop: [0, 8000],
  rain: [0, 50], snow: [0, 10],
  visibility: [50, 200_000],
  windSpeed: [0, 30], windDirection: [0, 360],
} as const satisfies Record<keyof ManualWeather, readonly [number, number]>;
export const manualWeatherKeys = Object.keys(manualWeatherLimits) as (keyof ManualWeather)[];

/** Slider positions for what spans a wide range: fine where a little shows, coarse beyond. */
export const manualSteps = {
  rain: [0, 0.2, 0.5, 1, 2, 3, 5, 8, 12, 20, 30, 50],
  snow: [0, 0.2, 0.5, 1, 1.5, 2, 3, 5, 7, 10],
  visibility: [50, 100, 200, 300, 500, 800, 1000, 1500, 2000, 3000, 5000, 7000, 10_000, 15_000, 20_000, 30_000, 40_000, 60_000, 100_000, 150_000, 200_000],
};
export const CLOUD_STEP = 50;
/** Below this share of low clouds the picture has none, so their height means nothing. */
export const SOME_CLOUD = 0.05;
const THINNEST = 100;

const clamp = (value: number, [low, high]: readonly [number, number]) => Math.max(low, Math.min(high, value));
const inSteps = (value: number, step: number) => Math.round(value / step) * step;
/** Free of the noise of binary fractions, which would show in links. */
const tidy = (value: number, digits: number) => Number(value.toFixed(digits));

/** Where the low clouds are while nobody has said: well over the camera, so that they cover its sky. */
function usualHeights(eyeElevation: number) {
  const base = clamp(inSteps(Math.max(1500, eyeElevation + 800), CLOUD_STEP), [0, manualWeatherLimits.cloudBase[1] - 500]);
  return { cloudBase: base, cloudTop: base + 500 };
}

const roundedVisibility = (metres: number) => inSteps(metres, metres < 1000 ? 50 : metres < 10_000 ? 100 : 1000);
/** The library takes 20 km and more in a forecast as no limit; the haze then says how far one sees, farther from higher up. */
const NO_LIMIT = 20_000;
function visibilityIn({ visibilityM, aerosolDepth, groundM }: Weather, eyeElevation: number) {
  if (visibilityM !== null && visibilityM < NO_LIMIT) return visibilityM;
  return aerosolDepth === null ? visibilityThrough(undefined, eyeElevation) : visibilityThrough(aerosolDepth, eyeElevation - (groundM ?? eyeElevation));
}

/** Setting by hand starts from the weather in the picture, so that ticking it changes little; without any, from a clear sky. */
export function startingWeather(sample: WeatherSample | null, eyeElevation?: number | null): ManualWeather {
  const eye = eyeElevation ?? 0, limited = (key: keyof ManualWeather, value: number) => clamp(value, manualWeatherLimits[key]);
  const clear = {
    low: 0, mid: 0, high: 0, ...usualHeights(eye), rain: 0, snow: 0,
    visibility: limited("visibility", roundedVisibility(visibilityThrough(undefined, eye))), windSpeed: 0, windDirection: 0,
  };
  if (!sample) return clear;
  const { air } = sample, [low, mid, high] = air.cover.map((cover) => tidy(cover, 2));
  const heights = air.lowCloud ? withCloudBase({ ...clear, cloudTop: limited("cloudTop", inSteps(air.lowCloud.topM, CLOUD_STEP)) },
    limited("cloudBase", inSteps(air.lowCloud.baseM, CLOUD_STEP))) : clear;
  return {
    low, mid, high, cloudBase: heights.cloudBase, cloudTop: heights.cloudTop,
    rain: limited("rain", tidy(air.rainMmH ?? 0, 1)), snow: limited("snow", tidy(air.snowCmH ?? 0, 1)),
    visibility: limited("visibility", roundedVisibility(visibilityIn(air, eye))),
    windSpeed: limited("windSpeed", inSteps(sample.windSpeed, 0.5)), windDirection: inSteps(sample.windDirection, 5) % 360,
  };
}

/** The base pushes the top ahead of it, and the top the base, so that some cloud always remains. */
export function withCloudBase(weather: ManualWeather, base: number): ManualWeather {
  const cloudBase = Math.min(base, manualWeatherLimits.cloudTop[1] - THINNEST);
  return { ...weather, cloudBase, cloudTop: Math.max(weather.cloudTop, cloudBase + THINNEST) };
}
export function withCloudTop(weather: ManualWeather, top: number): ManualWeather {
  const cloudTop = Math.max(top, manualWeatherLimits.cloudBase[0] + THINNEST);
  return { ...weather, cloudTop, cloudBase: Math.min(weather.cloudBase, cloudTop - THINNEST) };
}

/** As the rendering library draws it. */
export const airFrom = ({ low, mid, high, cloudBase, cloudTop, rain, snow, visibility, windSpeed, windDirection }: ManualWeather): Weather =>
  weatherFrom({
    cover: [low, mid, high], lowCloudM: [cloudBase, cloudTop], rainMmH: rain, snowCmH: snow,
    visibilityM: visibility, windMps: windSpeed, windFromDeg: windDirection,
  });

/** What the readouts would have got from a forecast. */
export function manualSample(weather: ManualWeather, instant: string): WeatherSample {
  const { rain, snow, visibility, windSpeed, windDirection } = weather, air = airFrom(weather), [low, mid, high] = air.cover;
  return {
    time: Date.parse(instant), air, cloud: totalCover(air.cover), low, mid, high,
    precipitation: rain + snow / SNOW_CM_PER_MM, probability: rain || snow ? 1 : 0, rain, showers: 0, snow,
    visibility, windSpeed, windDirection,
  };
}

export const isInMist = ({ visibility }: ManualWeather) => isMisty({ visibilityM: visibility });
/** Rain needs clouds: without low or middle ones the picture shows something that does not happen. */
export const isRainFromNowhere = ({ rain, snow, low, mid }: ManualWeather) => (rain > 0 || snow > 0) && Math.max(low, mid) < SOME_CLOUD;
