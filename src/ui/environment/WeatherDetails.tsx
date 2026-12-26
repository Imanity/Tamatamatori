import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { compassDirection } from "../../domain/core/plan";
import type { ShootingPlan } from "../../domain/core/plan";
import { CLOUD_STEP, isInMist, isRainFromNowhere, manualSteps, manualWeatherLimits, SOME_CLOUD, startingWeather, withCloudBase, withCloudTop } from "../../domain/environment/manual-weather";
import type { ManualWeather } from "../../domain/environment/manual-weather";
import { message, t } from "../../domain/i18n/locale";
import type { WeatherFeed } from "./useWeather";

/** The place of a value among the steps; one from the forecast may lie between two. */
const nearest = (steps: readonly number[], value: number) =>
  steps.reduce((best, step, index) => (Math.abs(step - value) < Math.abs(steps[best] - value) ? index : best), 0);
const percent = (share: number) => `${Math.round(share * 100)}%`;

function Slider({ label, value, range: [min, max], step = 1, text, disabled = false, onChange }: {
  label: string; value: number; range: readonly [number, number]; step?: number; text: string; disabled?: boolean; onChange: (value: number) => void;
}) {
  return <label className="weather-slider">
    <span>{t(label)}</span>
    <input type="range" aria-label={t(label)} aria-valuetext={text} min={min} max={max} step={step} value={value} disabled={disabled}
      onChange={(event) => onChange(Number(event.target.value))} />
    <output>{text}</output>
  </label>;
}

function ManualSettings({ weather, change }: { weather: ManualWeather; change: (weather: ManualWeather) => void }) {
  const { rain, snow, visibility, windSpeed, windDirection } = weather;
  const set = (part: Partial<ManualWeather>) => change({ ...weather, ...part });
  const stepped = (key: keyof typeof manualSteps, label: string, text: string) =>
    <Slider label={label} value={nearest(manualSteps[key], weather[key])} range={[0, manualSteps[key].length - 1]} text={text}
      onChange={(index) => set({ [key]: manualSteps[key][index] })} />;
  const limits = manualWeatherLimits, misty = isInMist(weather);
  return <div className="weather-manual" role="group" aria-label={t("手动天气")}>
    <Slider label="低云" value={weather.low} range={limits.low} step={0.05} disabled={misty} text={misty ? t("接地成雾") : percent(weather.low)} onChange={(low) => set({ low })} />
    {weather.low >= SOME_CLOUD && !misty && <Slider label="云底海拔" value={weather.cloudBase} range={limits.cloudBase} step={CLOUD_STEP}
      text={`${weather.cloudBase} m`} onChange={(base) => change(withCloudBase(weather, base))} />}
    {(weather.low >= SOME_CLOUD || misty) && <Slider label={misty ? "雾顶海拔" : "云顶海拔"} value={weather.cloudTop} range={limits.cloudTop} step={CLOUD_STEP}
      text={`${weather.cloudTop} m`} onChange={(top) => change(withCloudTop(weather, top))} />}
    <Slider label="中云" value={weather.mid} range={limits.mid} step={0.05} text={percent(weather.mid)} onChange={(mid) => set({ mid })} />
    <Slider label="高云" value={weather.high} range={limits.high} step={0.05} text={percent(weather.high)} onChange={(high) => set({ high })} />
    {stepped("rain", "降雨", rain ? message("{0} mm/小时", [rain]) : t("无"))}
    {stepped("snow", "降雪", snow ? message("{0} cm/小时", [snow]) : t("无"))}
    {stepped("visibility", "能见度", `${visibility / 1000} km`)}
    <Slider label="风速" value={windSpeed} range={limits.windSpeed} step={0.5} text={windSpeed ? `${windSpeed} m/s` : t("无")}
      onChange={(speed) => set({ windSpeed: speed })} />
    {windSpeed > 0 && <Slider label="风向" value={windDirection} range={[0, 355]} step={5}
      text={message("{0}风 {1}°", [t(compassDirection(windDirection)), windDirection])} onChange={(from) => set({ windDirection: from })} />}
  </div>;
}

/** Behind "天气详情": the numbers of the forecast, or the weather set by hand in its place. */
export function WeatherDetails({ feed, plan, update, detailed, children }: {
  feed: WeatherFeed; plan: ShootingPlan; update: (patch: Partial<ShootingPlan>) => void;
  /** "详细数值" is on: open right away. */
  detailed: boolean;
  /** The numbers of the forecast. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(detailed);
  useEffect(() => { if (detailed) setOpen(true); }, [detailed]);
  const manual = plan.manualWeather ?? null, forecasted = feed.forecasted;
  // Unticking compares with the forecast; ticking again brings back what had been set.
  const last = useRef(manual);
  if (manual) last.current = manual;
  const change = (manualWeather: ManualWeather | null) => update({ manualWeather });
  return <details className="weather-details" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{t("天气详情")}</summary>
    {!manual && children}
    <label className="subsetting-toggle layer-toggle">
      <span>{t("手动设置")}</span>
      <input type="checkbox" role="switch" aria-label={t("手动设置天气")} checked={!!manual}
        onChange={() => change(manual ? null : last.current ?? startingWeather(forecasted, plan.eyeElevation))} />
    </label>
    {manual && <>
      <ManualSettings weather={manual} change={change} />
      {isRainFromNowhere(manual) && <p data-rainless>{t("雨雪须有低云或中云才会落下，这样的画面在现实中不会出现")}</p>}
      <p className="weather-source">{t("按这里的设置画，各个时刻都一样，不是预报；地面按这样的雨雪已下了一小时画")}</p>
      {forecasted && <button type="button" onClick={() => change(startingWeather(forecasted, plan.eyeElevation))}>{t("改填此刻的预报")}</button>}
    </>}
  </details>;
}
