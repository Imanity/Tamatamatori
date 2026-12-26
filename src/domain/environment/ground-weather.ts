import { FRESH_SNOW, freshSnowLine, GROUND_FIELDS, parseGroundHistory, wetnessAt } from "keshiki-engine/core/weather/ground-history";
import type { GroundHistory } from "keshiki-engine/core/weather/ground-history";
import type { ForecastReply } from "keshiki-engine/core/weather/forecast";
import { localDateTime } from "../core/plan.ts";
import type { FreshSnow, SeasonReport, SnowReport } from "../core/preview-report.ts";
import { checkSeries, isHourly } from "./weather.ts";

export type { GroundHistory };

/** What wets the ground and whitens it again: the weather of the past month, in a request of its own. */
export const groundVariables = GROUND_FIELDS;
/** The satellite images of the snow are at most a month and a half old, most of them less than a month. */
export const GROUND_PAST_DAYS = 31;
const units: Record<string, string> = {
  rain: "mm", showers: "mm", snowfall: "cm", temperature_2m: "°C", freezing_level_height: "m", et0_fao_evapotranspiration: "mm",
};

export function parseGroundWeather(value: unknown): GroundHistory {
  const reply = value as (ForecastReply & { hourly_units?: Record<string, string> }) | null;
  if (!reply?.hourly || !isHourly(reply.hourly.time)) throw new Error("近来的天气时间序列无效");
  checkSeries(reply.hourly, reply.hourly_units, units);
  return parseGroundHistory(reply);
}

/** Below this share of damp ground the picture hardly darkens. */
const SLIGHT_WETNESS = 0.1;
export function wetGroundNote(ground: GroundHistory, instant: string) {
  const wetness = wetnessAt(ground, Date.parse(instant));
  return wetness < SLIGHT_WETNESS ? null : `露出的地面约 ${Math.round(wetness * 100)}% 潮湿，画得较暗；干湿由雨量与蒸发推算，是示意`;
}

/**
 * The snow since the satellite image, with the height above which it covers
 * half of the ground. Snow higher than any ground around, `highestM`, is none.
 */
export function freshSnowIn(depthsCm: number[], sinceMs: number, highestM: number): FreshSnow | null {
  const onGround = depthsCm.slice(0, Math.max(0, Math.ceil(highestM / FRESH_SNOW.stepM)) + 1);
  if (!onGround.some((depth) => depth > 0)) return null;
  const line = freshSnowLine(onGround);
  return { since: sinceMs, line: line === null || line > highestM ? null : Math.round(line / 50) * 50 };
}

export function snowNote({ share, seen, past }: SnowReport, timeZone: string) {
  const day = seen === null ? "" : localDateTime(new Date(seen).toISOString(), timeZone);
  const source = seen === null ? "近来的卫星影像都看不清地面，全由雪深推算"
    : past ? `取自 ${day.slice(0, 4)} 年同期，不是预报，其中一部分由雪深推算`
    : `卫星影像（${day.slice(5, 10)}）之后的变化由雪深推算`;
  return `四周约 ${Math.round(share * 100)}% 的地面有雪：${source}，是示意`;
}

export function seasonNote({ first, last, past }: SeasonReport, timeZone: string) {
  const [from, to] = [first, last].map((day) => localDateTime(new Date(day).toISOString(), timeZone).slice(0, 10));
  if (past) return `地表颜色取自 ${to.slice(0, 4)} 年同期的卫星影像，不是预报`;
  return `地表颜色按 ${from === to ? to.slice(5) : `${from.slice(5)}—${to.slice(5)}`} 的卫星影像修正`;
}

export function freshSnowNote({ since, line }: FreshSnow, timeZone: string) {
  const day = localDateTime(new Date(since).toISOString(), timeZone).slice(5, 10);
  const extent = line === null ? "只有薄薄一层" : line > 0 ? `约 ${line} m 以上盖住一半以上的地面` : "各处都盖住一半以上的地面";
  return `卫星影像（${day}）之后的新雪按预报补画：${extent}；是推算的示意`;
}
