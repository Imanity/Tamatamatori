import { COVER_FIELDS, HEIGHT_FIELDS, parseForecast, weatherAt, WIND_LEVELS } from "keshiki-engine/core/weather/forecast";
import type { Forecast, ForecastReply, Weather } from "keshiki-engine/core/weather/forecast";
import type { MapPoint } from "../core/map.ts";

export const WEATHER_TTL = 30 * 60_000;
export const weatherModels = {
  best_match: "自动匹配",
  gfs_seamless: "NOAA GFS",
  icon_seamless: "DWD ICON",
  // ECMWF IFS HRES, also the fallback of best_match in much of the world; it
  // replaced the 0.25° open-data grid, which lacks visibility.
  ecmwf_ifs: "ECMWF IFS 9 km",
} as const;
/** Models no longer offered, read as their replacement so saved shots still load. */
export const retiredWeatherModels: Record<string, WeatherModel> = { ecmwf_ifs025: "ecmwf_ifs" };
export type WeatherModel = keyof typeof weatherModels;
export const weatherVariables = {
  cloud: "cloud_cover",
  low: "cloud_cover_low",
  mid: "cloud_cover_mid",
  high: "cloud_cover_high",
  precipitation: "precipitation",
  probability: "precipitation_probability",
  rain: "rain",
  showers: "showers",
  snow: "snowfall",
  visibility: "visibility",
  windSpeed: "wind_speed_10m",
  windDirection: "wind_direction_10m",
} as const;
type WeatherField = keyof typeof weatherVariables;
/**
 * Only the picture needs these: the wind aloft moves the clouds, and the
 * pressure levels tell how high the low ones are. A model may lack them.
 */
const aloftUnits: Record<string, string> = Object.fromEntries([
  ...WIND_LEVELS.flatMap((level) => [[`wind_speed_${level}`, "m/s"], [`wind_direction_${level}`, "°"]]),
  ...HEIGHT_FIELDS.map((variable) => [variable, variable.startsWith("geopotential_height") ? "m" : "%"]),
]);
export const requestedVariables = [...Object.values(weatherVariables), ...Object.keys(aloftUnits)];
type WeatherValues = Record<WeatherField, number>;
export type WeatherHour = { time: number } & Record<WeatherField, number | null>;
export interface WeatherForecast {
  latitude: number;
  longitude: number;
  fetchedAt: number;
  hours: WeatherHour[];
  /** The same reply as the picture draws it; null when it starts without clouds. */
  scene: Forecast | null;
}
/** `air` is what the picture shows at that instant, so the readouts can follow it. */
export type WeatherSample = Omit<WeatherValues, "visibility"> & { time: number; visibility: number | null; air: Weather };
const fractionFields = new Set<WeatherField>(["cloud", "low", "mid", "high", "probability"]);
const continuousFields: WeatherField[] = ["cloud", "low", "mid", "high", "visibility", "windSpeed"];
const intervalFields: WeatherField[] = ["precipitation", "probability", "rain", "showers", "snow"];

export function weatherLocationKey(point: MapPoint) {
  if (!Number.isFinite(point.latitude) || Math.abs(point.latitude) > 90 ||
      !Number.isFinite(point.longitude) || Math.abs(point.longitude) > 180)
    throw new RangeError("天气需要有效的机位经纬度");
  return `${point.latitude}/${point.longitude}`;
}

type Series = (number | null)[];
/**
 * The reply as the rendering library reads it. Without wind aloft (ECMWF IFS
 * 9 km) every layer of clouds drifts with the wind at the ground instead.
 */
function sceneForecast({ elevation, hourly }: ForecastReply, fetchedAt: number): Forecast | null {
  // The library interpolates between two hours at least.
  if (COVER_FIELDS.some((variable) => hourly[variable][0] === null || hourly[variable][1] === null)) return null;
  const filled = { ...hourly };
  for (const level of WIND_LEVELS) {
    const names = [`wind_speed_${level}`, `wind_direction_${level}`];
    if (names.every((name) => hourly[name].every((entry) => entry === null)))
      [filled[names[0]], filled[names[1]]] = [hourly.wind_speed_10m, hourly.wind_direction_10m];
  }
  return parseForecast({ elevation, hourly: filled }, null, fetchedAt);
}

export function parseWeather(value: unknown, fetchedAt: number): WeatherForecast {
  const data = value as {
    latitude: number; longitude: number; elevation?: number; utc_offset_seconds: number;
    hourly?: Record<string, unknown[]>; hourly_units?: Record<string, string>;
  } | null;
  const times = data?.hourly?.time;
  if (!data || !Number.isFinite(data.latitude) || Math.abs(data.latitude) > 90 ||
      !Number.isFinite(data?.longitude) || Math.abs(data.longitude) > 180 ||
      data.utc_offset_seconds !== 0 || !Number.isFinite(fetchedAt) ||
      !Array.isArray(times) || times.length < 2 || times.length > 384)
    throw new Error("天气数据的坐标或时间格式无效");
  for (const [field, variable] of Object.entries(weatherVariables)) {
    const values = data.hourly![variable];
    const expected = fractionFields.has(field as WeatherField) ? "%"
      : field === "windSpeed" ? "m/s" : field === "windDirection" ? "°"
        : field === "visibility" ? "m" : field === "snow" ? "cm" : "mm";
    const unavailableVisibility = field === "visibility" && Array.isArray(values) && values.every(value => value === null);
    if (!Array.isArray(values) || values.length !== times.length ||
        (!unavailableVisibility && data.hourly_units?.[variable] !== expected))
      throw new Error("天气数据字段或单位不完整");
  }
  for (const [variable, unit] of Object.entries(aloftUnits)) {
    const values = data.hourly![variable];
    if (!Array.isArray(values) || values.length !== times.length ||
        values.some((entry) => entry !== null && !Number.isFinite(entry)) ||
        (data.hourly_units?.[variable] !== unit && values.some((entry) => entry !== null)))
      throw new Error("天气数据字段或单位不完整");
  }
  const hours = times.map((time: unknown, index: number) => {
    if (typeof time !== "number" || !Number.isSafeInteger(time) || Math.abs(time) > 8.64e12 ||
        (index > 0 && time - (times[index - 1] as number) !== 3600))
      throw new Error("天气时间序列无效");
    const hour = { time: time * 1000 } as WeatherHour;
    for (const [field, variable] of Object.entries(weatherVariables)) {
      const raw = data.hourly![variable][index];
      if (raw !== null && (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 ||
          (fractionFields.has(field as WeatherField) && raw > 100) || (field === "windDirection" && raw > 360)))
        throw new Error("天气数据含无效数值");
      hour[field as WeatherField] = raw === null ? null : fractionFields.has(field as WeatherField) ? (raw as number) / 100 : raw as number;
    }
    return hour;
  });
  const scene = sceneForecast({ elevation: data.elevation, hourly: data.hourly as { time: number[] } & Record<string, Series> }, fetchedAt);
  return { latitude: data.latitude, longitude: data.longitude, fetchedAt, hours, scene };
}

export function sampleWeather(forecast: WeatherForecast, instant: string): WeatherSample | null {
  const time = Date.parse(instant), hours = forecast.hours;
  if (!Number.isFinite(time) || time < hours[0].time || time > hours.at(-1)!.time) return null;
  const air = forecast.scene && weatherAt(forecast.scene, time);
  if (!air) return null;
  const position = (time - hours[0].time) / 3_600_000;
  const a = hours[Math.floor(position)], b = hours[Math.ceil(position)], weight = position % 1;
  const result = { time, air } as WeatherSample;
  for (const field of continuousFields) {
    if (a[field] === null || b[field] === null) {
      if (field !== "visibility") return null;
      result.visibility = null;
    } else result[field] = a[field]! + (b[field]! - a[field]!) * weight;
  }
  for (const field of intervalFields) {
    if (b[field] === null) return null;
    result[field] = b[field]!;
  }
  if (a.windDirection === null || b.windDirection === null) return null;
  const turn = ((b.windDirection - a.windDirection + 540) % 360) - 180;
  result.windDirection = (a.windDirection + turn * weight + 360) % 360;
  return result;
}
