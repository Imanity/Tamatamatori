import { loadKpForecast } from "keshiki-engine/data/aurora";
import { parseOvation } from "../domain/environment/aurora.ts";
import type { KpSpan, Ovation } from "../domain/environment/aurora.ts";

/** NOAA SWPC nowcast; public US government data, read directly (CORS allowed). */
const OVATION_URL = "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json";

/** Keep an answer for this long, so that switching the layer does not ask again. */
function kept<T>(load: (signal: AbortSignal) => Promise<T>, forMs: number) {
  let last: { at: number; value: T } | undefined;
  return async (signal: AbortSignal, now = Date.now()) => {
    signal.throwIfAborted();
    if (!last || now - last.at >= forMs || now < last.at) last = { at: now, value: await load(signal) };
    return last.value;
  };
}

/** The Kp forecast followed by the 27-day outlook, also what the preview draws the aurora with. */
export const loadKp = kept<KpSpan[]>(loadKpForecast, 30 * 60_000);

/** OVATION nowcast (about 0.9 MB); read only when the shooting instant is near now. */
export const loadOvation = kept<Ovation>(async (signal) => {
  const response = await fetch(OVATION_URL, { signal });
  if (!response.ok) throw new Error(`极光临近预报请求失败（${response.status}）`);
  return parseOvation(await response.json());
}, 5 * 60_000);
