// The photographic preview: the rendering library (keshiki-engine) fed with the
// shooting plan and the application's own sky data. It reads the plan, never changes it;
// where a walk ends is for the page to take over.
import { loadCatalog } from "keshiki-engine/data/catalog";
import { SkyEngine } from "keshiki-engine/engine";
import { runBuildings } from "keshiki-engine/state/buildings";
import { runForest } from "keshiki-engine/state/forest";
import type { Host, MeteorStack, ShotList } from "keshiki-engine/state/host";
import { runLightPollution } from "keshiki-engine/state/light-pollution";
import { initialScene, moveTo, plainTerrain } from "keshiki-engine/state/scene";
import type { SceneState, SceneStore } from "keshiki-engine/state/scene";
import { runSeason } from "keshiki-engine/state/season";
import { runSnow } from "keshiki-engine/state/snow";
import { runSolarFlux } from "keshiki-engine/state/solar-flux";
import { runSwell } from "keshiki-engine/state/swell";
import { runTerrain } from "keshiki-engine/state/terrain";
import { runWater } from "keshiki-engine/state/water";
import { runRoads } from "keshiki-engine/state/roads";
import type { CometScene } from "../../domain/comets/comets.ts";
import { normalizeLongitude } from "../../domain/core/plan.ts";
import type { ShootingPlan } from "../../domain/core/plan.ts";
import type { PreviewReport } from "../../domain/core/preview-report.ts";
import type { Stride } from "../../domain/core/walk.ts";
import type { KpSpan } from "../../domain/environment/aurora.ts";
import { airFrom } from "../../domain/environment/manual-weather.ts";
import type { WeatherForecast } from "../../domain/environment/weather.ts";
import { t } from "../../domain/i18n/locale.ts";
import type { Locale } from "../../domain/i18n/locale.ts";
import type { ActiveShower, MeteorStreak } from "../../domain/sky/meteor-showers.ts";
import type { OrbitSnapshot } from "../../domain/stations/orbit-data.ts";
import { aimOf, cameraOf, layersOf, outlookOf, placeOf, sceneOf } from "./plan-scene.ts";
import { isSameHorizon, isSameReport, reportOf } from "./scene-report.ts";
import { createSceneStore } from "./scene-store.ts";
import { sceneComet, sceneMeteors, sceneStations } from "./sky-objects.ts";
import { Stroll } from "./stroll.ts";

export interface PreviewInput {
  plan: ShootingPlan;
  language: Locale;
  /** Zenith brightness from light pollution, mcd/m²; undefined when it is off or unknown. */
  artificialMcd?: number;
  /** Only while it covers the shooting instant. Weather set by hand is in the plan and comes first. */
  forecast?: WeatherForecast;
  comets?: CometScene;
  orbits?: OrbitSnapshot;
  meteors?: { streaks: readonly MeteorStreak[]; showers: readonly ActiveShower[] };
  /** Geomagnetic activity while the layer is on. */
  aurora?: KpSpan[];
}
export type Position = Pick<ShootingPlan, "latitude" | "longitude">;
export interface PreviewEvents {
  onReport(report: PreviewReport): void;
  /** The photographer has walked here and stands still. */
  onWalked(position: Position): void;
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
const isSamePosition = (a: Position, b: Position) => a.latitude === b.latitude && a.longitude === b.longitude;
/** Six decimals are 0.1 m. */
const rounded = (degrees: number) => Math.round(degrees * 1e6) / 1e6;
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const loaded = <T>(items: T) => ({ status: "ready" as const, items });
/** The library asks for the swell once for each forecast, so the same one has to stay the same object. */
const forecastFor = (items: SceneState["forecast"]["items"], current: SceneState["forecast"]): SceneState["forecast"] =>
  items === current.items ? current : items ? loaded(items) : { status: "loading", items: null };
const services = [runTerrain, runRoads, runForest, runSnow, runSeason, runWater, runSwell, runSolarFlux, runLightPollution];

export class Preview {
  private readonly scene: SceneStore;
  private readonly engine: SkyEngine;
  private readonly stops: (() => void)[];
  private stopBuildings: () => void;
  private readonly disposal = new AbortController();
  private input: PreviewInput;
  private readonly events: PreviewEvents;
  private report: PreviewReport | null = null;
  private shots: ShotList;
  private meteors: MeteorStack | null = null;
  /** Where the scene stands; ahead of the plan at the end of a walk. */
  private standing: Position;
  private readonly stroll: Stroll;

  private readonly air = memoize(airFrom);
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
    this.standing = plan;
    this.stroll = new Stroll(this.scene, () => this.shots.aims[0].azimuth, (position) => this.rest(position));
    this.stops = services.map((run) => run(this.scene));
    this.stopBuildings = runBuildings(this.scene);
    this.stops.push(this.scene.subscribe(() => this.publish()));
    void this.loadNames();
    this.publish();
  }

  update(input: PreviewInput) {
    const { plan } = input, former = this.input.plan;
    this.input = input;
    if (!isSamePosition(plan, former) && !isSamePosition(plan, this.standing)) this.stand(plan);
    const camera = cameraOf(plan), aim = aimOf(plan), [shown] = this.shots.aims;
    if (!equal(camera, this.shots.camera)) this.shots = { ...this.shots, camera };
    if (!equal(aim, shown)) this.shots = { ...this.shots, aims: [aim] };
    // After the move: loading another place resets what was set by hand.
    this.scene.setState((state) => this.change(state));
    this.publish();
  }

  /** Walk on in this direction until told otherwise. */
  walk(stride: Stride | null) {
    this.stroll.head(stride);
  }

  private stand(position: Position) {
    this.standing = position;
    moveTo(this.scene, placeOf(position));
  }

  private rest({ latitude, longitude }: Position) {
    this.stand({ latitude: rounded(latitude), longitude: rounded(normalizeLongitude(longitude)) });
    this.events.onWalked(this.standing);
  }

  reloadBuildings() {
    this.stopBuildings();
    this.scene.setState({ buildings: { status: "loading", items: null } });
    this.stopBuildings = runBuildings(this.scene);
  }

  dispose() {
    this.disposal.abort();
    this.stroll.stop();
    this.stopBuildings();
    for (const stop of this.stops) stop();
    this.engine.dispose();
  }

  /** What the current input asks of the scene, apart from the place. */
  private change(state: SceneState): Partial<SceneState> {
    const { plan, language, artificialMcd, forecast, comets, orbits, meteors, aurora } = this.input;
    const outlook = outlookOf(plan), manualWeather = plan.weather && plan.manualWeather ? this.air(plan.manualWeather) : null;
    this.meteors = meteors ? this.stack(meteors.streaks, meteors.showers) : null;
    return {
      ...sceneOf(plan, language, artificialMcd),
      // The library waits for the horizon whenever this is another object.
      outlook: equal(outlook, state.outlook) ? state.outlook : outlook,
      layers: { ...state.layers, ...layersOf(plan, { weather: !!forecast || !!manualWeather, lightPollution: artificialMcd !== undefined }) },
      forecast: forecastFor(forecast?.scene ?? null, state.forecast),
      manualWeather,
      kpForecast: loaded(aurora ?? []),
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

  private publish() {
    const state = this.scene.getState();
    // The page's overlays and tables belong to the plan, which stays behind during a walk.
    if (state.strolling) return;
    const report = reportOf(state, this.input.plan);
    if (this.report && isSameReport(report, this.report)) return;
    // What hides behind the skyline is worked out again only for another skyline.
    if (this.report && isSameHorizon(report.horizon, this.report.horizon)) report.horizon = this.report.horizon;
    this.report = report;
    this.events.onReport(report);
  }
}
