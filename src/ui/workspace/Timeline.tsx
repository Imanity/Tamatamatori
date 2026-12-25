import { t, message, generated } from "../../domain/i18n/locale";
import type { TideSeries } from "../../domain/environment/tides";
import type { KpBlock } from "../../domain/environment/aurora";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  instantFromLocal,
  instantOnDate,
  localClockTime,
  localDateTime,
  shiftDate,
  shiftInstant,
} from "../../domain/core/plan";
import type { ShootingPlan } from "../../domain/core/plan";
import { daylightPhase, solarPosition } from "../../domain/sun-moon/solar";
import {
  instantAtWindowMinute,
  lightPeriods,
  neighbourEvent,
  elevationAcross,
  timelineEvents,
  timelineMode,
  timelineWindow,
  windowMinute,
} from "../../domain/time/timeline";
import type { LightPeriod, TimelineEvent, TimelineEventKind } from "../../domain/time/timeline";

import type { CometCatalog } from "../../domain/comets/comet-catalog";
import type { OrbitSnapshot } from "../../domain/stations/orbit-data";
import type { WeatherForecast } from "../../domain/environment/weather";
import { localTimeZone } from "../../domain/time/zone-lookup";
import { zoneCity, zoneOffset } from "../../domain/time/time-zones";
import { TimeZoneField } from "./TimeZoneField";
import { currentMinute } from "../common/clock";
import { Segmented } from "../common/controls";
import { SkyTrack } from "./SkyTrack";

const periodNames: Record<LightPeriod["kind"], string> = { golden: "黄金时刻", blue: "蓝调时刻" };
type UpdatePlan = (patch: Partial<ShootingPlan>) => void;

const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const timeSteps = [
  { label: "−1时", minutes: -60, name: "提前 1 小时" },
  { label: "−10分", minutes: -10, name: "提前 10 分钟" },
  { label: "−1分", minutes: -1, name: "提前 1 分钟" },
  { label: "+1分", minutes: 1, name: "推后 1 分钟" },
  { label: "+10分", minutes: 10, name: "推后 10 分钟" },
  { label: "+1时", minutes: 60, name: "推后 1 小时" },
];
const dstMessage = "该钟点因夏令时跳过或重复，已保留原时刻，请选择其他时间。";
// Approximate width of one marker label character and the space kept between labels, px.
const LABEL_CHAR = 11;
const LABEL_SPACE = 6;
/** The Sun's own events stand under the track with their times. */
const sunKinds: readonly TimelineEventKind[] = ["sunset", "dusk", "dawn", "sunrise"];
/** Labels above the track are given out in this order while there is room; the rest stay ticks. */
const labelOrder: readonly TimelineEventKind[] = [
  "alignment", "solar-eclipse", "lunar-eclipse", "moonrise", "moonset", "core-rise", "core-set", "station-pass",
  "aurora", "radiant-rise", "radiant-set", "comet-rise", "comet-set", "tide-high", "tide-low",
];
const spans = [
  { id: "day", name: "全天", note: "时间轴为当天 0 点到 24 点" },
  { id: "night", name: "整夜", note: "时间轴为中午到次日中午，一夜不断开" },
] as const;

/**
 * Shooting time: date and zone, the clock with its light, the 24 h slider over
 * the sky's colours (a calendar day, or noon to noon) with the enabled layers'
 * events as ticks, event steps and nudges.
 */
export function Timeline({
  plan,
  update,
  comets = null,
  orbits = null,
  forecast = null,
  tides = null,
  aurora = null,
  showers = null,
  passes = null,
  extraEvents,
}: {
  plan: ShootingPlan;
  update: UpdatePlan;
  /** Instants from outside the layers (the "推算" results); only those inside the span are marked. */
  extraEvents?: TimelineEvent[];
  comets?: CometCatalog | null;
  orbits?: OrbitSnapshot | null;
  /** Weather forecast while the weather effect is on; drawn as hourly cloud cover. */
  forecast?: WeatherForecast | null;
  /** Sea level while the tide layer is on; highs and lows become markers. */
  tides?: TideSeries | null;
  /** Kp forecast and outlook while the aurora layer is on. */
  aurora?: { kp: KpBlock[] | null; outlook: KpBlock[] | null } | null;
  /** The meteor model and the station passes, once their modules are read (timelineEvents). */
  showers?: NonNullable<Parameters<typeof timelineEvents>[2]>["showers"];
  passes?: NonNullable<Parameters<typeof timelineEvents>[2]>["passes"];
}) {
  const dateId = useId();
  const [date, setDate] = useState(
    localDateTime(plan.instant, plan.timeZone).slice(0, 10),
  );
  const [time, setTime] = useState(localClockTime(plan.instant, plan.timeZone));
  const [error, setError] = useState("");
  useEffect(() => {
    setDate(localDateTime(plan.instant, plan.timeZone).slice(0, 10));
    setTime(localClockTime(plan.instant, plan.timeZone));
    setError("");
  }, [plan.instant, plan.timeZone]);
  const { latitude, longitude, timeZone, refraction, cameraHeight, layers } = plan;

  // "Local time zone": the display zone follows the position. The instant is
  // kept, so the local clock changes; say so once.
  const localZone = useMemo(() => localTimeZone(latitude, longitude), [latitude, longitude]);
  const [zoneNotice, setZoneNotice] = useState("");
  // Track width decides which marker labels fit; dots always remain.
  const markerRow = useRef<HTMLDivElement>(null);
  const [trackWidth, setTrackWidth] = useState(480);
  useEffect(() => {
    const element = markerRow.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) setTrackWidth(element.clientWidth);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const followed = useRef(timeZone);
  useEffect(() => {
    if (!plan.followLocalZone || !localZone || localZone === timeZone) return;
    update({ timeZone: localZone });
    if (followed.current !== localZone)
      setZoneNotice(`时区随机位改为${zoneCity(localZone)}（${zoneOffset(localZone, plan.instant)}），拍摄时刻不变`);
    followed.current = localZone;
  }, [plan.followLocalZone, localZone, timeZone]);
  useEffect(() => {
    if (!zoneNotice) return;
    const timer = setTimeout(() => setZoneNotice(""), 8000);
    return () => clearTimeout(timer);
  }, [zoneNotice]);

  const mode = timelineMode(plan);
  const axis = timelineWindow(plan.instant, timeZone, mode);
  const layerKey = JSON.stringify(layers);
  // Recomputed only when the axis, place, refraction, layers or feeds change.
  const across = (body: "sun" | "moon", step: number) => {
    try {
      return elevationAcross(body, { latitude, longitude }, axis, timeZone, step);
    } catch {
      return [];
    }
  };
  const sunAcross = useMemo(() => across("sun", 15), [axis.start, axis.mode, latitude, longitude, timeZone]);
  const moonAcross = useMemo(() => (layers.moon ? across("moon", 20) : []), [axis.start, axis.mode, latitude, longitude, timeZone, layers.moon]);
  const layerEvents = useMemo(() => {
    try {
      return timelineEvents({ latitude, longitude, refraction, cameraHeight, layers }, axis, { comets, orbits, tides, aurora, showers, passes });
    } catch {
      return { events: [] as TimelineEvent[], missing: [] as string[] };
    }
  }, [axis.start, axis.mode, latitude, longitude, refraction, cameraHeight, layerKey, comets, orbits, tides, aurora, showers, passes]);
  const { events, missing } = useMemo(() => {
    const start = Date.parse(axis.start), end = Date.parse(axis.end);
    const inside = (extraEvents ?? []).filter((event) => Date.parse(event.instant) >= start && Date.parse(event.instant) < end);
    if (!inside.length) return layerEvents;
    return {
      events: [...layerEvents.events, ...inside].sort((a, b) => Date.parse(a.instant) - Date.parse(b.instant) || a.key.localeCompare(b.key)),
      missing: layerEvents.missing,
    };
  }, [layerEvents, extraEvents, axis.start, axis.end]);
  // Golden and blue hour belong to the Sun layer, like its rise and set.
  const periods = useMemo(() => {
    if (!layers.sun) return [] as LightPeriod[];
    try {
      return lightPeriods({ latitude, longitude }, axis);
    } catch {
      return [] as LightPeriod[];
    }
  }, [axis.start, axis.mode, latitude, longitude, layers.sun]);
  const allMissing = layers.sun && !periods.length ? [...missing, "黄金时刻与蓝调时刻"] : missing;
  const clouds = useMemo(() => {
    const start = Date.parse(axis.start), end = Date.parse(axis.end);
    return (forecast?.hours ?? []).filter((hour) => hour.cloud !== null && hour.time >= start && hour.time < end)
      .map((hour) => ({ minute: windowMinute(new Date(hour.time).toISOString(), axis, timeZone), cover: hour.cloud! / 100 }));
  }, [forecast, axis.start, axis.mode, timeZone]);

  const elevation = useMemo(() => {
    try {
      return solarPosition({ latitude, longitude, instant: plan.instant }).elevation;
    } catch {
      return null;
    }
  }, [latitude, longitude, plan.instant]);
  const attempt = (next: () => string, message = dstMessage) => {
    try {
      update({ instant: next() });
      setError("");
    } catch (reason) {
      setError(reason instanceof RangeError && /1900/.test(reason.message) ? "请保持在 1900—2100 年内。" : message);
    }
  };
  const clock = (instant: string) => localClockTime(instant, timeZone).slice(0, 5);
  let weekday = "";
  try {
    weekday = t(weekdays[Temporal.PlainDate.from(date).dayOfWeek - 1]);
  } catch {
    weekday = "";
  }
  const describedBy = error ? "time-error" : undefined;
  const minute = windowMinute(plan.instant, axis, timeZone);
  const position = (instant: string) => windowMinute(instant, axis, timeZone) / 1439;
  // Hours inside the track; the night axis names the date its midnight starts.
  const nextDate = Temporal.PlainDate.from(axis.date).add({ days: 1 });
  const hours = Array.from({ length: 7 }, (_, index) => {
    const hour = (axis.startHour + (index + 1) * 3) % 24;
    return hour ? { minute: (index + 1) * 180, label: `${hour}` } : { minute: (index + 1) * 180, label: `${nextDate.month}/${nextDate.day}`, date: true };
  });
  const sunEvents = events.filter(({ kind }) => sunKinds.includes(kind)), others = events.filter(({ kind }) => !sunKinds.includes(kind));
  const labelled = new Set<string>(), taken: { from: number; to: number }[] = [];
  for (const event of [...others].sort((a, b) => labelOrder.indexOf(a.kind) - labelOrder.indexOf(b.kind))) {
    const width = [...t(event.label)].length * LABEL_CHAR, x = position(event.instant) * trackWidth;
    const from = x - width / 2, to = x + width / 2;
    if (from < -LABEL_SPACE || to > trackWidth + LABEL_SPACE || taken.some((other) => from < other.to + LABEL_SPACE && to > other.from - LABEL_SPACE)) continue;
    taken.push({ from, to });
    labelled.add(event.key);
  }
  const previous = neighbourEvent(events, plan.instant, -1), next = neighbourEvent(events, plan.instant, 1);
  const describe = (event: TimelineEvent) => `${t(event.label)} ${clock(event.instant)}`;
  const eventDetail = (event: TimelineEvent) => ["sunrise", "sunset", "moonrise", "moonset"].includes(event.kind)
    ? message("{0}上缘{1}{2}，不含地形遮挡", [t(event.kind.startsWith("sun") ? "太阳" : "月亮"), t(event.kind.endsWith("rise") ? "升至" : "降至"), t(refraction === "standard" ? "海平面地平（标准折射）" : "几何地平（无折射）")])
    : generated(event.detail);
  const stepButton = (item: (typeof timeSteps)[number]) => (
    <button
      key={item.label}
      type="button"
      aria-label={t(item.name)}
      title={t(item.name)}
      onClick={() => attempt(() => shiftInstant(plan.instant, timeZone, item.minutes))}
    >
      {t(item.label)}
    </button>
  );
  const localDate = localDateTime(plan.instant, timeZone).slice(5, 10).replace("-", "/");
  const marker = (event: TimelineEvent, className: string, text: string) => (
    <button
      key={event.key}
      type="button"
      data-event={event.kind}
      className={`${className} ${event.instant === plan.instant ? "is-current" : ""}`}
      style={{ "--at": `${position(event.instant) * 100}%` } as CSSProperties}
      aria-label={message("跳到{0}", [t(describe(event))])}
      title={message("{0} · {1}", [describe(event), eventDetail(event)])}
      onClick={() => attempt(() => event.instant)}
    >
      {text && <span>{text}</span>}
    </button>
  );
  return (
    <div className="timeline" role="group" aria-label={t("拍摄时间")} data-mode={mode}>
      <div className="time-row">
        <div className="date-field">
          <span className="date-stepper">
            <button type="button" aria-label={t("前一天")} title={t("前一天")} onClick={() => attempt(() => shiftDate(plan.instant, timeZone, -1))}>
              ‹
            </button>
            <input
              id={dateId}
              type="date"
              aria-label={t("当地日期")}
              min="1900-01-01"
              max="2100-12-31"
              value={date}
              aria-invalid={!!error}
              aria-describedby={describedBy}
              onChange={(event) => {
                setDate(event.target.value);
                attempt(
                  () => instantOnDate(plan.instant, timeZone, event.target.value),
                  "请输入 1900—2100 年内的有效日期，夏令时重复或跳过的时刻需改选。",
                );
              }}
            />
            <button type="button" aria-label={t("后一天")} title={t("后一天")} onClick={() => attempt(() => shiftDate(plan.instant, timeZone, 1))}>
              ›
            </button>
          </span>
          <small className="weekday">{t(weekday)}</small>
        </div>
        <TimeZoneField
          zone={timeZone}
          instant={plan.instant}
          follow={!!plan.followLocalZone}
          localZone={localZone}
          onChange={(zone) => {
            // A zone chosen by hand makes the "followed the position" note obsolete.
            setZoneNotice("");
            update({ timeZone: zone, followLocalZone: false });
          }}
          onFollow={() => {
            if (!localZone) return;
            followed.current = localZone;
            setZoneNotice("");
            update({ timeZone: localZone, followLocalZone: true });
          }}
        />
      </div>
      <div className="clock-row">
        <input
          id="shooting-clock"
          className="clock"
          type="time"
          step="1"
          aria-label={t("当地时间")}
          value={time}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          onChange={(event) => {
            setTime(event.target.value);
            attempt(() => instantFromLocal(`${date}T${event.target.value}`, timeZone));
          }}
        />
        {elevation !== null && (
          <p className="light-now">
            <strong>{t(daylightPhase(elevation))}</strong>
            <small>{message("太阳 {0}°", [elevation.toFixed(1).replace("-", "−")])}</small>
          </p>
        )}
        <button type="button" className="time-now" title={t("设为此刻（精确到分钟）")} onClick={() => attempt(currentMinute)}>{t("现在")}</button>
      </div>
      <div className="time-slider-field">
        <div className="time-markers" role="group" aria-label={t("时间轴事件")} ref={markerRow}>
          {others.map((event) => marker(event, `time-marker ${labelled.has(event.key) ? "" : "is-dot"}`, labelled.has(event.key) ? t(event.label) : ""))}
        </div>
        {/* Rows below keep their height whether or not they have content, so the
            preview above never resizes when data arrives or a layer changes. */}
        <div className="light-periods" role="group" aria-label={t("黄金时刻与蓝调时刻")} aria-hidden={!periods.length || undefined}>
            {periods.map((period) => {
              const from = position(period.from), to = Date.parse(period.to) >= Date.parse(axis.end) ? 1 : position(period.to);
              const range = `${clock(period.from)}–${clock(period.to)}`;
              return (
                <button
                  key={`${period.kind}-${period.from}`}
                  type="button"
                  className={`light-period light-period-${period.kind}`}
                  data-period={period.kind}
                  style={{ left: `${from * 100}%`, width: `${Math.max(0.4, (to - from) * 100)}%` }}
                  aria-label={message("跳到{0}开始 {1}", [t(periodNames[period.kind]), t(range)])}
                  title={message("{0} {1}：太阳中心几何高度 {2}，不含地形与天气", [t(periodNames[period.kind]), t(range), t(period.kind === "golden" ? "−4°—6°" : "−6°—−4°")])}
                  onClick={() => attempt(() => period.from)}
                />
              );
            })}
        </div>
        <span className="time-track">
          <SkyTrack sun={sunAcross} moon={moonAcross} clouds={clouds} hours={hours} />
          <input
            className="time-slider"
            type="range"
            title={t("底色为太阳高度，淡线为月亮高度，底部细条越亮云越多（预报）")}
            aria-label={t(mode === "night" ? "夜间时间滑杆（中午到次日中午）" : "24 小时时间滑杆")}
            min={0}
            max={1439}
            step={1}
            value={minute}
            aria-valuetext={message("{0}{1} {2}{3}", [t(mode === "night" ? `${localDate} ` : ""), t(time), t(timeZone), t(elevation === null ? "" : ` · ${daylightPhase(elevation)}`)])}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            onChange={(event) =>
              attempt(() => instantAtWindowMinute(axis, Number(event.target.value), timeZone))
            }
          />
          <span className="time-cursor" aria-hidden="true" style={{ left: `${(minute / 1439) * 100}%` }} />
        </span>
        <div className="sun-events" role="group" aria-label={t("日出日落与天黑天亮")}>
          {sunEvents.map((event) => marker(event, "sun-event", describe(event)))}
        </div>
      </div>
      <div className="event-steps">
        <button
          type="button"
          className="time-event-step"
          disabled={!previous}
          aria-label={t(previous ? `跳到上一事件：${describe(previous)}` : "没有上一事件")}
          title={t(previous ? `上一事件：${describe(previous)}` : "本时段没有更早的事件")}
          onClick={() => previous && attempt(() => previous.instant)}
        >‹ {previous ? describe(previous) : t("无更早事件")}</button>
        <Segmented className="span-switch" label="时间轴范围" options={spans} value={mode} onChange={(timeSpan) => update({ timeSpan })} />
        <button
          type="button"
          className="time-event-step"
          disabled={!next}
          aria-label={t(next ? `跳到下一事件：${describe(next)}` : "没有下一事件")}
          title={t(next ? `下一事件：${describe(next)}` : "本时段没有更晚的事件")}
          onClick={() => next && attempt(() => next.instant)}
        >{next ? describe(next) : t("无更晚事件")} ›</button>
      </div>
      <div className="time-steps" role="group" aria-label={t("微调拍摄时刻")}>
        {t(timeSteps.map(stepButton))}
      </div>
      {/* One line for the input error, the zone change and missing events, in
          that order, so none of them pushes the layout. */}
      <div className="time-status">
        {t(error ? (
          <p className="field-error" id="time-error" role="status" title={t(error)}>
            {t(error)}
          </p>
        ) : zoneNotice ? (
          <p className="time-zone-notice" role="status" title={t(zoneNotice)}>
            {t(zoneNotice)}
          </p>
        ) : allMissing.length > 0 ? (
          <p className="time-missing" title={message("本时段无：{0}", [t(allMissing.join("、"))])}>{t("本时段无：")}{t(allMissing.join("、"))}
          </p>
        ) : null)}
      </div>
    </div>
  );
}
