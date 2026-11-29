// Number, time and date wording shared by the 推算 panel, its results and the map.
import { Temporal } from "@js-temporal/polyfill";
import { localDateTime } from "../../domain/core/plan";
import { formatDate, getLocale, t } from "../../domain/i18n/locale";
import type { TargetSpec } from "../../domain/solve/composition";

/** Catalogue names are localisable; a user-entered ground label is opaque. */
export const targetLabel = (target: TargetSpec, name: string) => target.kind === "ground" && !target.landmark && target.name !== "富士山顶" ? name : t(name);

export const MINUTE = 60_000;
export const iso = (time: number) => new Date(time).toISOString().replace(".000Z", "Z");
export const clock = (time: number, timeZone: string) => localDateTime(iso(time), timeZone).slice(11, 16);
export const km = (meters: number) => (meters / 1000).toFixed(meters < 10_000 ? 2 : 1);
export const percent = (value: number) => `${Math.round(value * 100)}%`;
const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
/** "11/13 周五", with the year when it is not `year` (a search crossing into another year). */
export function dayWords(day: string, year?: number) {
  const date = Temporal.PlainDate.from(day);
  if (getLocale() !== "zh-CN") return formatDate(new Date(`${day}T12:00:00Z`), { timeZone: "UTC", month: "numeric", day: "numeric", weekday: "short", ...(year !== undefined && date.year !== year ? { year: "numeric" } : {}) });
  return `${year !== undefined && date.year !== year ? `${date.year}/` : ""}${date.month}/${date.day} ${weekdays[date.dayOfWeek - 1]}`;
}
export const localDay = (time: number, timeZone: string) => localDateTime(iso(time), timeZone).slice(0, 10);
