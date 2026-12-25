import type { Forecast } from "keshiki-engine/core/weather/forecast";
import { thunderNear } from "keshiki-engine/core/weather/thunder";
import { localDateTime } from "../core/plan.ts";

/** Thunder under way or within twelve hours; its date is written only when it is another day. */
export function thunderSpan({ thunder }: Pick<Forecast, "thunder">, instant: string, timeZone: string) {
  const span = thunderNear(thunder, Date.parse(instant));
  if (!span) return null;
  const today = localDateTime(instant, timeZone).slice(0, 10);
  const [from, to] = span.map((time) => {
    const local = localDateTime(new Date(time).toISOString(), timeZone);
    return local.slice(0, 10) === today ? local.slice(11, 16) : `${local.slice(5, 10)} ${local.slice(11, 16)}`;
  });
  return `预报 ${from}—${to} 可能有雷暴`;
}

/**
 * Against the reports of five airports in the summer of 2026, 39 of the 47
 * days forecast had thunder, but only 39 of the 132 days with thunder were
 * forecast (KeshikiEngine, docs/rendering.md). So the misses must be named.
 */
export const THUNDER_CAUTION = "画面不画闪电。时刻可能相差几小时，没有这条提示时也可能有雷暴；听到雷声应立即到室内或车内躲避。";
