import { t, message } from "../../domain/i18n/locale";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildingOrder, CHECK_LIMIT, CHECK_RADIUS, CHECK_TILE_LIMIT, CHECK_ZOOM, checkItems, checkLabel, checkPlace, checkPoints, fitTargets, indexFeatures, obstruction, pickPlaces } from "../../domain/solve/feasibility";
import type { PlaceCheck, ResultCheck } from "../../domain/solve/feasibility";
import type { ResultItem } from "../../domain/solve/composition";
import type { LoadedSampler } from "../../domain/solve/composition-run";
import type { ShootingPlan } from "../../domain/core/plan";
import { DEFAULT_TERRAIN_URL, DEFAULT_WATER_URL, terrainTile } from "../../domain/core/terrain";

const terrainUrl = import.meta.env.VITE_TERRAIN_TILEJSON_URL?.trim() || DEFAULT_TERRAIN_URL;
const featureUrl = import.meta.env.VITE_WATER_TILEJSON_URL?.trim() || DEFAULT_WATER_URL;
const tileOf = (point: { latitude: number; longitude: number }) => {
  const tile = terrainTile(point, CHECK_ZOOM);
  return `${tile.x}/${tile.y}`;
};

interface CheckRun {
  items: readonly ResultItem[];
  cameraHeight: number;
  phase: "loading" | "done" | "error";
  /** What is being read, and how far along. */
  stage: "树林" | "水面与建筑";
  progress: readonly [number, number];
  results: Map<string, ResultCheck>;
  message: string;
}

/**
 * "检查机位": what stands between the listed cameras and the sky, read as soon
 * as a search ends (`fresh`). The results belong to those rows and the camera
 * height: when either changes they are no longer shown.
 */
export function useFeasibility(items: readonly ResultItem[], sampler: LoadedSampler | null, plan: ShootingPlan, fresh: boolean) {
  const { cameraHeight } = plan;
  const [run, setRun] = useState<CheckRun | null>(null);
  const controller = useRef<AbortController | null>(null);
  const current = run?.items === items && run.cameraHeight === cameraHeight ? run : null;
  const start = async () => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const { signal } = abort;
    const set = (patch: Partial<CheckRun>) => setRun((state) => (state && !signal.aborted ? { ...state, ...patch } : state));
    setRun({ items, cameraHeight, phase: "loading", stage: "树林", progress: [0, 0], results: new Map(), message: "" });
    try {
      const [elevation, woods, features] = await Promise.all([import("../../io/elevation"), import("../../io/woodland"), import("../../io/feasibility")]);
      const candidates = checkItems(items, plan);
      const points = candidates.flatMap(({ places }) => places.flatMap(checkPoints));
      const [ground, woodland] = await Promise.all([
        // The search read the terrain along every sight line already.
        sampler ?? elevation.elevationTiles(points, terrainUrl, signal),
        woods.loadWoodland(points, signal, (done, total) => set({ progress: [done, total] })).catch((error: unknown) => {
          if (signal.aborted) throw error;
          console.warn("林地未能读取", error);
          return null;
        }),
      ]);
      const picks = pickPlaces(candidates, woodland, ground);
      const { targets } = fitTargets(buildingOrder(picks), tileOf);
      const near = targets.flatMap(checkPoints);
      const places = new Map<string, PlaceCheck>();
      if (targets.length) {
        set({ stage: "水面与建筑", progress: [0, 0] });
        const [fine, loaded] = await Promise.all([
          elevation.elevationTiles(near, terrainUrl, signal),
          features.loadFeatures(near, featureUrl, signal, (done, total) => set({ progress: [done, total] })),
        ]);
        const index = indexFeatures(loaded.features);
        for (const target of targets) places.set(target.key, checkPlace(target, index, fine));
      }
      set({ phase: "done", results: new Map(picks.map(({ key, place, trees }) => [key, { time: place.time, trees, place: places.get(key) ?? null }])) });
    } catch (error) {
      set({ phase: "error", message: error instanceof Error ? error.message : String(error) });
    }
  };
  useEffect(() => {
    if (fresh && items.length) void start();
    return () => controller.current?.abort();
  }, [items]);
  const results = current?.phase === "done" ? current.results : null;
  return useMemo(() => ({ available: items.length > 0, run: current, start, result: (key: string) => results?.get(key) ?? null }), [items, current, results]);
}
export type Feasibility = ReturnType<typeof useFeasibility>;

/** The tag under a result row once it has been checked. */
export function CheckTag({ check }: { check: ResultCheck | null }) {
  if (!check) return null;
  return <small className={`feasibility-tag ${["is-clear", "is-unknown", "is-problem"][obstruction(check)]}`}>{t(checkLabel(check))}</small>;
}

/** The progress and the summary, with a button to check again. */
export function CheckControls({ check }: { check: Feasibility }) {
  const { run } = check;
  if (!check.available) return null;
  const results = run?.phase === "done" ? [...run.results.values()] : [];
  const count = (test: (item: ResultCheck) => unknown) => results.filter(test).length;
  const parts: [string, number][] = [
    ["未见遮挡", count((item) => obstruction(item) === 0)],
    ["可能被树挡住", count((item) => item.trees)],
    ["被建筑挡住", count((item) => item.place?.blocked)],
    ["在水面或建筑内", count((item) => item.place?.water || item.place?.inside)],
    ["水面与建筑未查", count((item) => !item.trees && !item.place)],
    ["地形数据不全", count((item) => item.place?.unknown)],
  ];
  return (
    <div className="feasibility" aria-label={t("检查机位")}>
      {run?.phase === "loading" && <p className="feasibility-summary" role="status">{message("正在检查{0} {1}/{2}", [t(run.stage), run.progress[0], run.progress[1] || "…"])}</p>}
      {run?.phase === "error" && <p className="field-error" role="status">{t("检查失败：")}{t(run.message)}</p>}
      {run?.phase === "done" && <p className="feasibility-summary" role="status">
        {parts.filter(([, number]) => number > 0).map(([label, number]) => `${t(label)} ${number}`).join(" · ")}
        <small>{t(results[0]?.trees === undefined ? "林地未能读取，没有检查树木。" : "树的位置与高度是估计：林地取自 2021 年的卫星影像，一律按 20 m 高计。")}</small>
      </p>}
      {run?.phase !== "loading" && <div className="alignment-actions">
        <button type="button" onClick={check.start}
          title={message("林地取自 ESA WorldCover 2021，水体与建筑轮廓取自 OpenFreeMap（OpenStreetMap 贡献者），只查机位本身与视线前 {0} km；一次最多为 {1} 个机位、{2} 块瓦片查建筑。建筑高度可能由层数推算，资料不一定完整，不含单棵的树、桥梁与可达性。", [CHECK_RADIUS / 1000, CHECK_LIMIT, CHECK_TILE_LIMIT])}>
          {t(run?.phase === "done" ? "重新检查机位" : run?.phase === "error" ? "重试检查" : "检查机位（树林、水面、建筑）")}
        </button>
      </div>}
    </div>
  );
}
