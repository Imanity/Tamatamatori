import { Temporal } from "@js-temporal/polyfill";
import { Body, DefineStar, Equator, HelioVector, Horizon, MakeTime, Observer, SearchAltitude } from "astronomy-engine";
import type { ShootingPlan, TimelineMode } from "../core/plan.ts";
import { instantFromLocal } from "../core/plan.ts";
import { limbAltitude, sunMoonEvents } from "./day-events.ts";
import { celestialBodies, sunPosition } from "../core/ephemeris.ts";
import type { activeShowers } from "../sky/meteor-showers.ts";
import { eclipsesInSpan, lunarKindNames, solarKindNames } from "../sun-moon/eclipses.ts";
import { tideCovers, tideExtremes, tideHeight } from "../environment/tides.ts";
import type { TideSeries } from "../environment/tides.ts";
import { auroraChances, kpLabel } from "../environment/aurora.ts";
import type { KpBlock } from "../environment/aurora.ts";
import { cometScene } from "../comets/comets.ts";
import { cometState } from "../comets/comet-orbit.ts";
import type { CometCatalog } from "../comets/comet-catalog.ts";
import type { OrbitSnapshot } from "../stations/orbit-data.ts";
import type { visiblePasses } from "../stations/station-passes.ts";

/**
 * The time slider covers one 24-hour span of local wall-clock time: the
 * calendar day, or noon to noon so a whole night stays on one axis (early
 * morning belongs to the previous night).
 */
export type { TimelineMode };
/** Civil twilight is over: the brightest stars are out. */
const DARK_ELEVATION = -6;
export const nightLayers = ["stars", "milkyWay", "deepSky", "meteors", "comets", "aurora"] as const;

export const timelineMode = (plan: Pick<ShootingPlan, "timeSpan">): TimelineMode => plan.timeSpan ?? "day";

/** The span a plan opens on: the night when it is dark at its instant, otherwise the day. */
export function withOpeningSpan(plan: ShootingPlan): ShootingPlan {
  const dark = sunPosition(plan).elevation < DARK_ELEVATION;
  return { ...plan, timeSpan: dark ? "night" : "day" };
}

export interface TimelineWindow {
  mode: TimelineMode;
  /** Local date the span starts on. */
  date: string;
  startHour: 0 | 12;
  start: string;
  end: string;
}

export function timelineWindow(instant: string, timeZone: string, mode: TimelineMode): TimelineWindow {
  const local = Temporal.Instant.from(instant).toZonedDateTimeISO(timeZone);
  const startHour = mode === "night" ? 12 : 0;
  const date = mode === "night" && local.hour < 12 ? local.toPlainDate().subtract({ days: 1 }) : local.toPlainDate();
  const origin = date.toPlainDateTime({ hour: startHour });
  const at = (value: Temporal.PlainDateTime) =>
    value.toZonedDateTime(timeZone, { disambiguation: "compatible" }).toInstant().toString();
  return { mode, date: date.toString(), startHour, start: at(origin), end: at(origin.add({ days: 1 })) };
}

const windowOrigin = (window: TimelineWindow) =>
  Temporal.PlainDate.from(window.date).toPlainDateTime({ hour: window.startHour });

/** Wall-clock minutes from the start of the span, 0—1439. */
export function windowMinute(instant: string, window: TimelineWindow, timeZone: string) {
  const local = Temporal.Instant.from(instant).toZonedDateTimeISO(timeZone).toPlainDateTime();
  const minutes = Math.floor(local.since(windowOrigin(window), { largestUnit: "minutes" }).total({ unit: "minutes" }));
  return Math.max(0, Math.min(1439, minutes));
}

/** The instant at a slider minute; rejects wall-clock times skipped or repeated by DST. */
export function instantAtWindowMinute(window: TimelineWindow, minute: number, timeZone: string) {
  if (!Number.isInteger(minute) || minute < 0 || minute > 1439)
    throw new RangeError("时间滑杆需在 0—1439 分钟之间");
  return instantFromLocal(windowOrigin(window).add({ minutes: minute }).toString(), timeZone);
}

/** Geometric elevation of the Sun or the Moon every `step` wall-clock minutes of the span; minute 1440 is its end. */
export function elevationAcross(body: "sun" | "moon", plan: Pick<ShootingPlan, "latitude" | "longitude">, window: TimelineWindow, timeZone: string, step = 10) {
  const origin = windowOrigin(window);
  const samples: { minute: number; elevation: number }[] = [];
  for (let minute = 0; minute <= 1440; minute += step) {
    const instant = origin.add({ minutes: minute }).toZonedDateTime(timeZone, { disambiguation: "compatible" }).toInstant().toString();
    const at = { latitude: plan.latitude, longitude: plan.longitude, instant };
    samples.push({ minute, elevation: (body === "sun" ? sunPosition(at) : celestialBodies(at).moon).elevation });
  }
  return samples;
}

export type TimelineEventKind =
  | "dawn" | "sunrise" | "sunset" | "dusk" | "moonrise" | "moonset"
  | "core-rise" | "core-set" | "radiant-rise" | "radiant-set" | "comet-rise" | "comet-set" | "station-pass"
  | "solar-eclipse" | "lunar-eclipse" | "tide-high" | "tide-low" | "aurora"
  /** A listed instant of the "推算" mode (the Sun or Moon on its mark). */
  | "alignment";

export interface TimelineEvent {
  key: string;
  kind: TimelineEventKind;
  /** Short marker label. */
  label: string;
  instant: string;
  /** What the event means, without its time. */
  detail: string;
}

export interface TimelineEvents {
  events: TimelineEvent[];
  /** Events expected for an enabled layer that do not happen in the span. */
  missing: string[];
}

export type EventPlan = Pick<ShootingPlan, "latitude" | "longitude" | "refraction" | "cameraHeight" | "layers">;
const horizonNote = (refraction: ShootingPlan["refraction"]) =>
  `${refraction === "standard" ? "海平面地平（标准折射）" : "几何地平（无折射）"}，不含地形遮挡`;
const round = (time: number) => Temporal.Instant.fromEpochMilliseconds(Math.round(time / 1000) * 1000).toString();

/**
 * Rise and set of a fixed J2000 direction in the span, horizon as for the
 * Sun and Moon (sea-level, chosen refraction). A star can rise twice in 24 h.
 */
export function fixedRiseSet(plan: Pick<ShootingPlan, "latitude" | "longitude" | "refraction">, window: TimelineWindow, raHours: number, decDegrees: number) {
  DefineStar(Body.Star8, raHours, decDegrees, 1000);
  const observer = new Observer(plan.latitude, plan.longitude, 0);
  const start = Date.parse(window.start), end = Date.parse(window.end), altitude = limbAltitude(0, plan.refraction);
  const found: { direction: 1 | -1; time: number }[] = [];
  for (const direction of [1, -1] as const) {
    let from = start;
    while (from < end) {
      let event = null;
      try {
        event = SearchAltitude(Body.Star8, observer, direction, MakeTime(new Date(from)), (end - from) / 86_400_000, altitude);
      } catch {
        event = null;
      }
      if (!event) break;
      const time = event.date.getTime();
      if (time >= end) break;
      found.push({ direction, time });
      from = time + 60_000;
    }
  }
  found.sort((a, b) => a.time - b.time);
  // Without a crossing the direction stays on one side of the horizon all span.
  const time = MakeTime(new Date(start)), equator = Equator(Body.Star8, time, observer, true, true);
  const aboveAtStart = Horizon(time, observer, equator.ra, equator.dec).altitude > altitude;
  return Object.assign(found, { aboveAtStart });
}

/** Galactic centre (Sgr A*), J2000: right ascension in hours, declination in degrees. */
export const galacticCentre = { ra: 17 + 45 / 60 + 40.034047 / 3600, dec: -29 - 28.21601 / 3600 } as const;

/** Horizontal direction of a fixed J2000 direction at an instant (geometric altitude). */
export function fixedHorizontal(plan: Pick<ShootingPlan, "latitude" | "longitude">, raHours: number, decDegrees: number, instant: string) {
  DefineStar(Body.Star8, raHours, decDegrees, 1000);
  const observer = new Observer(plan.latitude, plan.longitude, 0), time = MakeTime(new Date(instant));
  const equator = Equator(Body.Star8, time, observer, true, true);
  const horizon = Horizon(time, observer, equator.ra, equator.dec);
  return { azimuth: horizon.azimuth, altitude: horizon.altitude };
}

function raDec(vector: readonly [number, number, number]) {
  const length = Math.hypot(...vector);
  const ra = ((Math.atan2(vector[1], vector[0]) * 12) / Math.PI + 24) % 24;
  return { ra, dec: (Math.asin(vector[2] / length) * 180) / Math.PI };
}

const stationLabel = (noradId: number) => (noradId === 25544 ? "ISS" : "天宫");

/**
 * Events of the enabled layers inside the span. Rise and set use the sea-level
 * horizon and the plan's refraction like the Sun and Moon; the comet uses its
 * direction at the middle of the span.
 */
export function timelineEvents(
  plan: EventPlan,
  window: TimelineWindow,
  inputs: {
    comets?: CometCatalog | null; orbits?: OrbitSnapshot | null; tides?: TideSeries | null;
    aurora?: { kp: KpBlock[] | null; outlook: KpBlock[] | null } | null;
    /**
     * The meteor model (meteor-showers.ts) and the station passes
     * (station-passes.ts), given once their modules are read; until then the
     * layer adds no instants (docs/plan/lazy-loading.md).
     */
    showers?: typeof activeShowers | null;
    passes?: typeof visiblePasses | null;
  } = {},
): TimelineEvents {
  const events: TimelineEvent[] = [], missing: string[] = [];
  const start = Temporal.Instant.from(window.start), end = Temporal.Instant.from(window.end);
  const night = nightLayers.some((key) => plan.layers[key]);
  // Rises and sets that matter in the dark alone would only crowd a calendar day.
  const overnight = window.mode === "night";
  const horizon = horizonNote(plan.refraction);
  const allSpan = (found: { aboveAtStart: boolean }) => `（全程在地平线${found.aboveAtStart ? "上" : "下"}）`;
  if (plan.layers.sun || plan.layers.moon || night) {
    for (const event of sunMoonEvents(plan, start, end)) {
      const layerOn = event.id.startsWith("sun") ? plan.layers.sun
        : event.id.startsWith("moon") ? plan.layers.moon : night;
      if (!layerOn) continue;
      if (event.instant) events.push({ key: event.id, kind: event.id, label: event.label, instant: event.instant, detail: event.definition });
      else missing.push(event.label);
    }
  }
  const pairs = (found: readonly { direction: 1 | -1; time: number }[], key: string, names: [string, string], detail: (rise: boolean) => string) => {
    for (const { direction, time } of found) {
      const rise = direction === 1;
      events.push({
        key: `${key}-${rise ? "rise" : "set"}-${time}`,
        kind: `${key}-${rise ? "rise" : "set"}` as TimelineEventKind,
        label: rise ? names[0] : names[1],
        instant: round(time),
        detail: detail(rise),
      });
    }
    return found.length > 0;
  };
  // Eclipse contacts follow the Sun and Moon layers. Penumbral contacts are
  // marked only for a penumbral eclipse; contacts below the horizon say so.
  if (plan.layers.sun || plan.layers.moon) {
    let found: ReturnType<typeof eclipsesInSpan> = [];
    try { found = eclipsesInSpan(plan, window, { sun: plan.layers.sun, moon: plan.layers.moon }); } catch { found = []; }
    for (const eclipse of found) {
      const name = eclipse.body === "sun" ? solarKindNames[eclipse.kind as keyof typeof solarKindNames] : lunarKindNames[eclipse.kind as keyof typeof lunarKindNames];
      const body = eclipse.body === "sun" ? "太阳" : "月亮";
      for (const contact of eclipse.contacts) {
        if (eclipse.body === "moon" && eclipse.kind !== "penumbral" && (contact.id === "P1" || contact.id === "P4")) continue;
        const time = Date.parse(contact.instant);
        if (time < Date.parse(window.start) || time >= Date.parse(window.end)) continue;
        events.push({
          key: `${eclipse.body}-eclipse-${contact.id}-${time}`,
          kind: eclipse.body === "sun" ? "solar-eclipse" : "lunar-eclipse",
          label: contact.id === "P1" ? "半影始" : contact.id === "P4" ? "半影终" : contact.label,
          instant: round(time),
          detail: `${name}${contact.label}：${contact.above ? `${body}视高度 ${contact.elevation.toFixed(0)}°` : `${body}在地平线下，不可见`}（不含地形遮挡）`,
        });
      }
    }
  }
  if (plan.layers.milkyWay && overnight) {
    const found = fixedRiseSet(plan, window, galacticCentre.ra, galacticCentre.dec);
    if (!pairs(found, "core", ["银心升", "银心落"], (rise) => `银心${rise ? "升起" : "落下"}：${horizon}`)) missing.push(`银心升落${allSpan(found)}`);
  }
  const middle = new Date((Date.parse(window.start) + Date.parse(window.end)) / 2).toISOString();
  if (plan.layers.meteors && overnight && inputs.showers) {
    const strongest = inputs.showers({ latitude: plan.latitude, longitude: plan.longitude, instant: middle })
      .filter((shower) => shower.zhr !== null)
      .sort((a, b) => b.zhr! - a.zhr!)[0];
    if (!strongest) missing.push("活动流星雨");
    else {
      const found = fixedRiseSet(plan, window, strongest.radiant[0] / 15, strongest.radiant[1]);
      if (!pairs(found, "radiant", ["辐射点升", "辐射点落"], (rise) => `${strongest.shower.name}辐射点${rise ? "升起" : "落下"}：${horizon}`))
        missing.push(`${strongest.shower.name}辐射点升落${allSpan(found)}`);
    }
  }
  if (plan.layers.comets && overnight && inputs.comets) {
    const brightest = cometScene({ latitude: plan.latitude, longitude: plan.longitude, instant: middle }, inputs.comets).views[0];
    if (!brightest) missing.push("列表彗星");
    else {
      const time = MakeTime(new Date(middle)), earth = HelioVector(Body.Earth, time);
      const comet = cometState(brightest.comet.orbit, 2451545 + time.tt).r;
      const { ra, dec } = raDec([comet[0] - earth.x, comet[1] - earth.y, comet[2] - earth.z]);
      const found = fixedRiseSet(plan, window, ra, dec);
      if (!pairs(found, "comet", ["彗星升", "彗星落"], (rise) => `${brightest.comet.name}${rise ? "升起" : "落下"}（按时段中点位置近似）：${horizon}`))
        missing.push(`${brightest.comet.name}升落${allSpan(found)}`);
    }
  }
  if (plan.layers.stations && inputs.orbits && inputs.passes) {
    const { passes, covered } = inputs.passes(plan, window, inputs.orbits);
    if (!covered) missing.push("空间站过境（轨道数据不覆盖本时段）");
    else if (!passes.length) missing.push("空间站可见过境");
    for (const pass of passes)
      events.push({
        key: `pass-${pass.station.noradId}-${pass.from}`,
        kind: "station-pass",
        label: stationLabel(pass.station.noradId),
        instant: round(pass.from),
        detail: `${pass.station.name}可见过境，约 ${Math.round((pass.to - pass.from) / 60_000) + 1} 分钟，最高 ${Math.round(pass.peak)}°（高于 10°、受照且太阳低于 −6°）`,
      });
  }
  if (plan.layers.tides && inputs.tides) {
    const from = Date.parse(window.start), to = Date.parse(window.end);
    const extremes = tideExtremes(inputs.tides, from, to);
    for (const extreme of extremes)
      events.push({
        key: `tide-${extreme.kind}-${extreme.time}`,
        kind: extreme.kind === "high" ? "tide-high" : "tide-low",
        label: extreme.kind === "high" ? "高潮" : "低潮",
        instant: round(extreme.time),
        detail: `${extreme.kind === "high" ? "高潮" : "低潮"}约 ${tideHeight(extreme.height)}（相对平均海平面，按逐小时预报插值）`,
      });
    if (!extremes.length) missing.push(tideCovers(inputs.tides, from, to) ? "高低潮" : "高低潮（潮位预报不覆盖本时段）");
  }
  if (plan.layers.aurora && inputs.aurora) {
    const chances = auroraChances(plan, window, inputs.aurora.kp, inputs.aurora.outlook);
    for (const chance of chances)
      events.push({
        key: `aurora-${chance.from}`,
        kind: "aurora",
        label: "极光",
        instant: round(chance.from),
        detail: `可能看到极光约 ${Math.round((chance.to - chance.from) / 60_000)} 分钟（Kp ${kpLabel(chance.best.kp)}${chance.kind === "outlook" ? "，27 天展望" : ""}；太阳低于 −12°）`,
      });
    if (!chances.length && overnight) missing.push("极光机会");
  }
  events.sort((a, b) => Date.parse(a.instant) - Date.parse(b.instant) || a.key.localeCompare(b.key));
  return { events, missing };
}

/** The nearest event strictly before or after the instant (one second of tolerance). */
export function neighbourEvent(events: TimelineEvent[], instant: string, direction: 1 | -1) {
  const time = Date.parse(instant);
  const candidates = events.filter((event) => direction * (Date.parse(event.instant) - time) > 1000);
  return direction === 1 ? candidates[0] ?? null : candidates.at(-1) ?? null;
}

export type LightPeriodKind = "golden" | "blue";
export interface LightPeriod {
  kind: LightPeriodKind;
  from: string;
  to: string;
}
/** Photographers' convention on the Sun centre's geometric elevation, degrees. */
export const lightPeriodBounds: Record<LightPeriodKind, readonly [number, number]> = {
  golden: [-4, 6],
  blue: [-6, -4],
};

/**
 * Golden hour (Sun centre −4° to 6°) and blue hour (−6° to −4°) inside the
 * span: crossings of the three bounding elevations split the span, and each
 * piece is classified by the elevation at its middle. Terrain and weather are
 * not considered.
 */
export function lightPeriods(plan: Pick<ShootingPlan, "latitude" | "longitude">, window: TimelineWindow): LightPeriod[] {
  const observer = new Observer(plan.latitude, plan.longitude, 0);
  const start = Date.parse(window.start), end = Date.parse(window.end);
  const cuts = new Set<number>([start, end]);
  for (const altitude of [-6, -4, 6])
    for (const direction of [1, -1] as const) {
      let from = start;
      while (from < end) {
        let event = null;
        try {
          event = SearchAltitude(Body.Sun, observer, direction, MakeTime(new Date(from)), (end - from) / 86_400_000, altitude);
        } catch {
          event = null;
        }
        if (!event || event.date.getTime() >= end) break;
        cuts.add(Math.round(event.date.getTime() / 1000) * 1000);
        from = event.date.getTime() + 60_000;
      }
    }
  const edges = [...cuts].sort((a, b) => a - b);
  const periods: LightPeriod[] = [];
  for (let index = 0; index < edges.length - 1; index++) {
    const from = edges[index], to = edges[index + 1];
    if (to - from < 1000) continue;
    const elevation = sunPosition({ latitude: plan.latitude, longitude: plan.longitude, instant: new Date((from + to) / 2).toISOString() }).elevation;
    const kind = (Object.keys(lightPeriodBounds) as LightPeriodKind[])
      .find((key) => elevation >= lightPeriodBounds[key][0] && elevation < lightPeriodBounds[key][1]);
    if (!kind) continue;
    const last = periods.at(-1);
    if (last && last.kind === kind && Date.parse(last.to) === from) last.to = new Date(to).toISOString();
    else periods.push({ kind, from: new Date(from).toISOString(), to: new Date(to).toISOString() });
  }
  return periods;
}
