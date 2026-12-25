import { useEffect, useState } from "react";
import type { MapPoint } from "../../domain/core/map";
import type { GroundHistory } from "../../domain/environment/ground-weather";
import type { WeatherModel } from "../../domain/environment/weather";
import { loadGroundWeather } from "../../io/weather";

interface GroundState { key: string; phase: "loading" | "ready" | "error"; history?: GroundHistory }

/**
 * The past month's weather, read once the forecast is there and again with it.
 * Without it the ground is drawn dry and free of new snow. What was read for
 * this place and model stays until the next has arrived.
 */
export function useGroundWeather(point: MapPoint, model: WeatherModel, { key, enabled, revision }: {
  key: string; enabled: boolean;
  /** Changes with every forecast read. */
  revision: number | undefined;
}) {
  const [state, setState] = useState<GroundState>({ key: "", phase: "loading" });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    setState((previous) => ({ key, phase: "loading", history: previous.key === key ? previous.history : undefined }));
    loadGroundWeather(point, controller.signal, Date.now(), model)
      .then((history) => { if (!controller.signal.aborted) setState({ key, phase: "ready", history }); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        console.warn("近来的天气未能读取", cause);
        setState({ key, phase: "error" });
      });
    return () => controller.abort();
  }, [enabled, key, revision]);
  return state.key === key ? state : { key, phase: "loading" as const, history: undefined };
}
