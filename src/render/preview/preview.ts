// The photographic preview: the rendering library (keshiki-engine) fed with the
// shooting plan and the application's own sky data. It reads the plan, never changes it.
import { loadCatalog } from "keshiki-engine/data/catalog";
import { SkyEngine } from "keshiki-engine/engine";
import { runBuildings } from "keshiki-engine/state/buildings";
import type { Host, MeteorStack, ShotList } from "keshiki-engine/state/host";
import { runLightPollution } from "keshiki-engine/state/light-pollution";
import { initialScene, moveTo, plainTerrain } from "keshiki-engine/state/scene";
import type { SceneState, SceneStore } from "keshiki-engine/state/scene";
import { runSnow } from "keshiki-engine/state/snow";
import { runTerrain } from "keshiki-engine/state/terrain";
import { runWater } from "keshiki-engine/state/water";
import type { LandmarkStatus } from "../../domain/buildings/buildings.ts";
import { landmarksInRange } from "../../domain/buildings/landmarks.ts";
import type { CometScene } from "../../domain/comets/comets.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { PreviewReport } from "../../domain/core/preview-report.ts";
import type { WeatherForecast } from "../../domain/environment/weather.ts";
import { t } from "../../domain/i18n/locale.ts";
import type { Locale } from "../../domain/i18n/locale.ts";
import type { ActiveShower, MeteorStreak } from "../../domain/sky/meteor-showers.ts";
import type { OrbitSnapshot } from "../../domain/stations/orbit-data.ts";
import { loadLandmark } from "../../io/landmarks.ts";
import { sceneLandmark, sceneSurfaces } from "./landmark-models.ts";
import { aimOf, cameraOf, layersOf, outlookOf, placeOf, sceneOf } from "./plan-scene.ts";
import { isSameReport, reportOf } from "./scene-report.ts";
import { createSceneStore } from "./scene-store.ts";
import { sceneComet, sceneForecast, sceneMeteors, sceneStations } from "./sky-objects.ts";

export interface PreviewInput {
  plan: ShootingPlan;
  language: Locale;
  /** Zenith brightness from light pollution, mcd/m²; undefined when it is off or unknown. */
  artificialMcd?: number;
  /** Only while it covers the shooting instant. */
  forecast?: WeatherForecast;
  comets?: CometScene;
  orbits?: OrbitSnapshot;
  meteors?: { streaks: readonly MeteorStreak[]; showers: readonly ActiveShower[] };
}
export interface PreviewEvents {
  onReport(report: PreviewReport): void;
  /** The picture is gone for good; the preview has to be built again. */
  onLost(): void;
}

/** Keep the last result until an input changes: the library redraws and reloads by identity. */
function memoize<Input extends unknown[], Output>(compute: (...input: Input) => Output) {
  let last: { input: Input; output: Output } | undefined;
  return (...input: Input) => {
    if (!last || input.some((value, index) => value !== last!.input[index])) last = { input, output: compute(...input) };
    return last.output;
  };
}
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const loaded = <T>(items: T) => ({ status: "ready" as const, items });
const services = [runTerrain, runSnow, runWater, runLightPollution];

export class Preview {
  private readonly scene: SceneStore;
  private readonly engine: SkyEngine;
  private readonly stops: (() => void)[];
  private stopBuildings: () => void;
  private readonly disposal = new AbortController();
  private landmarkLoad = new AbortController();
  private landmarks: LandmarkStatus[] = [];
  private input: PreviewInput;
  private readonly events: PreviewEvents;
  private report: PreviewReport | null = null;
  private shots: ShotList;
  private meteors: MeteorStack | null = null;

  private readonly forecast = memoize(sceneForecast);
  private readonly stations = memoize((snapshot: OrbitSnapshot) => sceneStations(snapshot.objects));
  private readonly comets = memoize((comets: CometScene, _language: Locale) => comets.views.map((view) => sceneComet(view, t(view.comet.name))));
  private readonly stack = memoize((streaks: readonly MeteorStreak[], showers: readonly ActiveShower[]): MeteorStack =>
    ({ meteors: sceneMeteors(streaks, showers), since: -Infinity, until: Infinity, alignment: "ground", traced: null }));

  /** Throws when the browser has no WebGL 2. */
  constructor(container: HTMLElement, input: PreviewInput, events: PreviewEvents) {
    this.input = input;
    this.events = events;
    const { plan } = input, outlook = outlookOf(plan);
    this.shots = { group: "preview", camera: cameraOf(plan), aims: [aimOf(plan)], selected: 0, colors: [""], labels: [""], route: false, movable: false };
    const blank = initialScene(placeOf(plan));
    this.scene = createSceneStore({
      ...blank, outlook, terrain: plainTerrain("loading", outlook), viewfinder: true, finderFill: 1,
      ...this.change(blank),
    });
    // The application handles dragging and pinching itself, so the host is never asked to change anything.
    const host: Host = {
      shots: () => this.shots, meteors: () => this.meteors,
      selectShot: () => {}, changeAim: () => {}, changeCamera: () => {},
    };
    this.engine = new SkyEngine(container, this.scene, host, events.onLost, { interactive: false });
    this.stops = services.map((run) => run(this.scene));
    this.stopBuildings = runBuildings(this.scene);
    this.stops.push(this.scene.subscribe(() => this.publish()));
    void this.loadNames();
    void this.loadLandmarks();
    this.publish();
  }

  update(input: PreviewInput) {
    const { plan } = input, former = this.input.plan;
    this.input = input;
    if (plan.latitude !== former.latitude || plan.longitude !== former.longitude) {
      moveTo(this.scene, placeOf(plan));
      void this.loadLandmarks();
    }
    const camera = cameraOf(plan), aim = aimOf(plan), [shown] = this.shots.aims;
    if (!equal(camera, this.shots.camera)) this.shots = { ...this.shots, camera };
    if (!equal(aim, shown)) this.shots = { ...this.shots, aims: [aim] };
    // After the move: loading another place resets what was set by hand.
    this.scene.setState((state) => this.change(state));
    this.publish();
  }

  reloadBuildings() {
    this.stopBuildings();
    this.scene.setState({ buildings: { status: "loading", items: null } });
    this.stopBuildings = runBuildings(this.scene);
    void this.loadLandmarks(true);
  }

  dispose() {
    this.disposal.abort();
    this.landmarkLoad.abort();
    this.stopBuildings();
    for (const stop of this.stops) stop();
    this.engine.dispose();
  }

  /** What the current input asks of the scene, apart from the place. */
  private change(state: SceneState): Partial<SceneState> {
    const { plan, language, artificialMcd, forecast, comets, orbits, meteors } = this.input;
    const outlook = outlookOf(plan);
    this.meteors = meteors ? this.stack(meteors.streaks, meteors.showers) : null;
    return {
      ...sceneOf(plan, language, artificialMcd),
      // The library waits for the horizon whenever this is another object.
      outlook: equal(outlook, state.outlook) ? state.outlook : outlook,
      layers: { ...state.layers, ...layersOf(plan, { weather: !!forecast, lightPollution: artificialMcd !== undefined }) },
      forecast: loaded(forecast ? this.forecast(forecast) : null),
      stations: loaded(orbits ? this.stations(orbits) : []),
      comets: loaded(comets ? this.comets(comets, language) : []),
    };
  }

  /** Star and deep-sky names; without them the picture is complete but unlabelled. */
  private async loadNames() {
    try {
      const items = await loadCatalog();
      if (!this.disposal.signal.aborted) this.scene.setState({ catalog: loaded(items) });
    } catch (error) {
      console.warn("星名未能载入", error);
      if (!this.disposal.signal.aborted) this.scene.setState({ catalog: { status: "unavailable", items: [] } });
    }
  }

  /** The models within range; they replace the same buildings of the map once all have arrived. */
  private async loadLandmarks(again = false) {
    const targets = landmarksInRange(this.input.plan).map(({ target }) => target);
    const ids = targets.map(({ id }) => id);
    if (!again && equal(ids, this.landmarks.map(({ id }) => id))) return;
    this.landmarkLoad.abort();
    this.landmarkLoad = new AbortController();
    const { signal } = this.landmarkLoad;
    this.landmarks = ids.map((id) => ({ id, phase: "loading" }));
    const models = await Promise.all(targets.map(async (target) => {
      try {
        const model = sceneLandmark(target, await loadLandmark(target, signal), t(target.name));
        return sceneSurfaces(target, model);
      }
      catch (error) {
        if (!signal.aborted) console.warn(`${target.name}的模型未能载入，画出地图上的同一座`, error);
        return null;
      }
    }));
    if (signal.aborted) return;
    this.landmarks = ids.map((id, index) => ({ id, phase: models[index] ? "loading" : "failed" }));
    this.scene.setState({ landmarks: models.flatMap(parts => parts ?? []) });
  }

  private publish() {
    const report = reportOf(this.scene.getState(), this.input.plan, this.landmarks);
    if (this.report && isSameReport(report, this.report)) return;
    this.report = report;
    this.events.onReport(report);
  }
}
