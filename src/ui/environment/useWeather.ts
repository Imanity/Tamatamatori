import { useEffect, useMemo, useState } from "react";
import type { ShootingPlan } from "../../domain/core/plan";
import { manualSample } from "../../domain/environment/manual-weather";
import { sampleWeather, WEATHER_TTL, weatherLocationKey } from "../../domain/environment/weather";
import type { WeatherForecast } from "../../domain/environment/weather";
import { loadWeather, loadWeatherSource } from "../../io/weather";
import { bestMatchSource } from "../../domain/environment/weather-source";
import type { BestMatchSeries } from "../../domain/environment/weather-source";
import { useGroundWeather } from "./useGroundWeather";

interface WeatherState {
  key: string;
  phase: "off" | "loading" | "ready" | "error";
  forecast?: WeatherForecast;
  message?: string;
}

export function useWeather(plan: ShootingPlan) {
  const enabled = !!plan.weather, model = plan.weatherModel ?? "best_match";
  const key = `${weatherLocationKey(plan)}/${model}`;
  const [state, setState] = useState<WeatherState>({ key, phase: "off" });
  const [attempt, setAttempt] = useState(0);
  // Which model "自动匹配" uses, found by comparing hourly cloud cover.
  const [source, setSource] = useState<{ key: string; phase: "loading" | "ready" | "error"; series?: BestMatchSeries }>({ key: "", phase: "loading" });
  const manual = enabled ? plan.manualWeather : null;
  const sourceWanted = enabled && !manual && model === "best_match";
  const [clock, setClock] = useState(Date.now);
  const now = Math.max(clock, Date.now());
  const expired = !!state.forecast && (now < state.forecast.fetchedAt || now - state.forecast.fetchedAt >= WEATHER_TTL);
  const applied = enabled && state.key === key && state.phase === "ready" && !expired;
  const sourceEnabled = sourceWanted && applied;
  const ground = useGroundWeather(plan, model, { key, enabled: applied, revision: state.forecast?.fetchedAt });
  useEffect(() => {
    if (!enabled) return;
    const update = () => setClock(Date.now());
    const timer = setInterval(update, 60_000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let disposed = false;
    setState(previous => ({ key, phase: "loading", forecast: previous.key === key ? previous.forecast : undefined }));
    const timer = setTimeout(() => {
      void loadWeather(plan, controller.signal, Date.now(), model, (attempt) => {
        if (!disposed) setState(previous => ({ ...previous, message: `天气连接暂时失败，正在自动重试（${attempt}/2）` }));
      })
        .then(forecast => {
          if (!disposed) setState({ key, phase: "ready", forecast });
        })
        .catch((cause: unknown) => {
          if (!disposed) setState({ key, phase: "error", message:
            cause instanceof Error && cause.name !== "AbortError" ? cause.message : "天气数据读取超时" });
        });
    }, 250);
    return () => { disposed = true; clearTimeout(timer); controller.abort(); };
  }, [enabled, key, attempt]);
  useEffect(() => {
    if (!sourceEnabled) return;
    const controller = new AbortController();
    let disposed = false;
    setSource({ key, phase: "loading" });
    const timer = setTimeout(() => {
      void loadWeatherSource(plan, controller.signal, Date.now())
        .then((series) => { if (!disposed) setSource({ key, phase: "ready", series }); })
        .catch(() => { if (!disposed) setSource({ key, phase: "error" }); });
    }, 300);
    return () => { disposed = true; clearTimeout(timer); controller.abort(); };
  }, [sourceEnabled, key, attempt, state.forecast?.fetchedAt]);
  const sourceSeries = sourceEnabled && source.key === key ? source.series : undefined;
  const autoSource = useMemo(() => {
    if (!sourceWanted) return null;
    if (!sourceSeries) return { phase: source.key === key && source.phase === "error" ? "error" as const : "loading" as const, label: null };
    const found = bestMatchSource(sourceSeries, plan.instant);
    return { phase: "ready" as const, label: found?.label ?? null };
  }, [sourceWanted, sourceSeries, source.key, source.phase, key, plan.instant]);
  useEffect(() => {
    if (enabled && expired && state.phase === "ready") setAttempt(value => value + 1);
  }, [enabled, expired, state.phase]);
  const current = !enabled ? { key, phase: "off" as const }
    : state.key !== key || state.phase === "off" ? { key, phase: "loading" as const } : state;
  const read = current.forecast, history = ground.history;
  const forecast = useMemo(() => read?.scene && history ? { ...read, scene: { ...read.scene, ground: history } } : read, [read, history]);
  const outside = !!forecast && (Date.parse(plan.instant) < forecast.hours[0].time || Date.parse(plan.instant) > forecast.hours.at(-1)!.time);
  const sample = useMemo(() => current.phase === "ready" && !expired && forecast ? sampleWeather(forecast, plan.instant) : null,
    [current.phase, expired, forecast, plan.instant]);
  const phase = (current.phase === "ready" || current.phase === "loading") && expired ? "stale"
    : current.phase === "ready" ? outside ? "outside" : sample ? "ready" : "missing" : current.phase;
  const byHand = useMemo(() => (manual ? manualSample(manual, plan.instant) : null), [manual, plan.instant]);
  // The forecast is still read while the weather is set by hand: the snow of the past days lies either way.
  return { phase: manual ? "manual" as const : phase, forecast, sample: byHand ?? sample, forecasted: sample, message: current.message, autoSource, groundPhase: ground.phase,
    retry: () => { setClock(Date.now()); setAttempt(value => value + 1); } };
}
export type WeatherFeed = ReturnType<typeof useWeather>;
