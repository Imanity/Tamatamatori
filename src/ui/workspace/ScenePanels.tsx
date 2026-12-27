import { generated, t, message } from "../../domain/i18n/locale";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { createPortal } from "react-dom";
import { compassDirection, frameAspectRatio, fieldOfView } from "../../domain/core/plan";
import { hasLabels, withAllLabels, withLabel } from "../../domain/core/labels";
import type { ShootingPlan } from "../../domain/core/plan";
import { Icon } from "../common/Icon";
import { TerrainScene } from "../preview/TerrainScene";
import { InfoGroup } from "../common/InfoGroup";
import type { InfoGroupId } from "../common/InfoGroup";
import { solarPosition, daylightPhase } from "../../domain/sun-moon/solar";
import { skyAppearanceLabel } from "../../domain/sky/sky-appearance";
import {
  CelestialDirections,
  CelestialReadout,
  PathToggle,
  useCelestialScene,
} from "../sky/CelestialScene";
import { emptyReport } from "../../domain/core/preview-report";
import {
  SkyFeedback,
  StarReadout,
  useStarScene,
} from "../sky/StarScene";
import { TargetSearchResults } from "../sky/TargetSearch";
import { useOrbits } from "../sky/useOrbits";
import { StationReadout, waitingStations } from "../sky/StationScene";
import { matchingStations } from "../../domain/stations/orbit-data";
import { meteorModule, stationModule } from "../sky/layer-modules";
import { useLazyModule } from "../common/lazy-module";
import { useLightPollution } from "../environment/useLightPollution";
import { useWeather } from "../environment/useWeather";
import { WeatherActions, weatherMessage } from "../environment/WeatherReadout";
import { emptyBuildings, buildingKey } from "../../domain/buildings/buildings";
import { BuildingReadout } from "../preview/BuildingReadout";
import { ForestReadout } from "../preview/ForestReadout";
import { MeteorLabels, MeteorReadout, meteorFact, useMeteorScene } from "../sky/MeteorScene";
import { CometReadout, useCometScene } from "../sky/CometScene";
import { LunarEclipseReadout, SolarEclipseReadout, eclipseFact, moonInUmbra, useEclipses } from "../sky/EclipseReadout";
import { TideReadout, tideFact } from "../environment/TideScene";
import type { TideFeed } from "../environment/TideScene";
import { byTheSea } from "../../domain/environment/tides";
import { degrees } from "../../domain/core/ephemeris";
import { AuroraReadout, auroraFact } from "../environment/AuroraScene";
import type { AuroraFeed } from "../environment/AuroraScene";
import { useCometCatalog } from "../sky/useCometCatalog";
import { CameraBar } from "../preview/CameraBar";
import { ViewingSwitch } from "../preview/ExposureRow";
import { LandmarkLabels } from "../preview/LandmarkLabels";
import { cloudLevel, where } from "../common/readout";
import { murkNote } from "../../domain/environment/clouds";
import { Timeline } from "./Timeline";
import { layerGroups } from "../common/layers";
import type { LayerGroupId } from "../common/layers";
import type { CompositionState, SolveModule } from "../solve/useComposition";
import type { ShotSaving } from "../solve/SolveLink";
import type { ModuleLoad } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";
import type { TimelineEvent } from "../../domain/time/timeline";
import { usePreviewGestures } from "../preview/usePreviewGestures";
import { WalkHint } from "../preview/WalkHint";
import { WalkStick } from "../preview/WalkStick";
import { FrameGuides } from "../preview/FrameGuides";
import { LightingGroup } from "../environment/LightingGroup";
import { ConstellationSwitch } from "../sky/SkySettings";
import { groupLoading } from "./group-loading";

const noEvents: TimelineEvent[] = [];

export function PreviewPanel({
  plan,
  update,
  infoHost,
  infoQuery = "",
  detailed = false,
  timeHost,
  timeInline = false,
  onSwap,
  generation = 0,
  onGroundChange,
  showCameraBar = true,
  onToggleLayer,
  tides,
  aurora,
  alignment,
  solveActive = false,
  solveLoad,
  solveHost,
  shotSaving,
}: {
  plan: ShootingPlan;
  update: (patch: Partial<ShootingPlan>) => void;
  /**
   * The "推算" mode state (owned by the workspace, shared with the map; null
   * until its module is read), whether the mode is on, the module's read and
   * where its panel goes.
   */
  alignment: CompositionState | null;
  solveActive?: boolean;
  solveLoad?: ModuleLoad<SolveModule>;
  solveHost?: HTMLElement | null;
  /** "存为机位" from the 推算 panel: saves the current plan under a name and binds it. */
  shotSaving?: ShotSaving;
  infoHost?: HTMLElement | null;
  infoQuery?: string;
  /** "详细数值" is on. */
  detailed?: boolean;
  /** Where the timeline goes, below the map; with `timeInline` it stays under the frame. */
  timeHost?: HTMLElement | null;
  timeInline?: boolean;
  /** Exchanges the two columns. */
  onSwap?: () => void;
  /** Changes when a whole plan replaces the current one; resets typed drafts. */
  generation?: number;
  /** DEM elevation under the camera for the position bar below the map. */
  onGroundChange?: (ground: number | null) => void;
  /** Narrow screens show the lens controls in their own tab instead. */
  showCameraBar?: boolean;
  /** Switches a layer from its group heading (with the panel follow-up). */
  onToggleLayer?: (id: LayerGroupId) => void;
  /** Sea level and aurora feeds, shared with the map. */
  tides?: TideFeed;
  aurora?: AuroraFeed;
}) {
  const viewfinder = useRef<HTMLDivElement>(null);
  const latestPlan = useRef(plan);
  latestPlan.current = plan;
  const [report, setReport] = useState(emptyReport);
  const { ground, horizon } = report;
  useEffect(() => {
    onGroundChange?.(ground);
  }, [ground, onGroundChange]);
  // Every group starts folded; its summary and switches stay in reach on the heading.
  const [expanded, setExpanded] = useState<Partial<Record<InfoGroupId, boolean>>>({});
  const toggleGroup = (id: InfoGroupId) =>
    setExpanded((current) => ({ ...current, [id]: !current[id] }));
  const group = (id: InfoGroupId, title: string, children: ReactNode) => {
    const layer = layerGroups.find((entry) => entry.id === id);
    const key = layer ? layer.id : "compass", names = layer ? layer.names : "方位";
    return (
      <InfoGroup
        id={id}
        title={t(title)}
        icon={layer?.icon ?? "light"}
        open={!!expanded[id]}
        toggle={() => toggleGroup(id)}
        summary={summaries[id]}
        loading={loading[id]}
        label={names && key !== "forest" && key !== "aurora" && key !== "tides" ? {
          name: names,
          checked: plan.labels[key] && (!layer || !!plan.layers[layer.id]),
          disabled: !!layer && !plan.layers[layer.id],
          onToggle: () => update(withLabel(plan, key, !plan.labels[key])),
        } : undefined}
        layer={layer && onToggleLayer ? {
          name: layer.name,
          checked: !!plan.layers[layer.id],
          onToggle: () => onToggleLayer(layer.id),
        } : undefined}
      >
        {children}
      </InfoGroup>
    );
  };
  const [grid, setGrid] = useState(false);
  const composite = plan.viewing === "camera" && plan.cameraResponse === "narrowband";
  const labelled = hasLabels(plan);
  const { dragging, stride, lead, handlers: gestureHandlers } = usePreviewGestures(plan, update, latestPlan, viewfinder);
  const [buildingAttempt,setBuildingAttempt] = useState(0);
  const buildings = report.buildings;
  const buildingStatus = !plan.layers.buildings ? {...emptyBuildings,key:buildingKey(plan)} : buildings.key===buildingKey(plan)&&buildings.phase!=="off"
    ? buildings : {...emptyBuildings,key:buildingKey(plan),phase:"loading" as const};
  const stationMatches = matchingStations(infoQuery);
  const orbits = useOrbits(!!plan.layers.stations || stationMatches.length > 0);
  // SGP4 and the meteor model are read when their layer is first turned on (docs/plan/lazy-loading.md).
  const stationLoad = useLazyModule(stationModule, !!plan.layers.stations || stationMatches.length > 0);
  const meteorLoad = useLazyModule(meteorModule, !!plan.layers.meteors);
  const observerAltitude = ground === null ? undefined : Math.round((ground + plan.cameraHeight) * 1000) / 1000;
  // The plan as the eye sees it: how high it stands decides how much the air bends the sky.
  const view = useMemo(() => ({ ...plan, eyeElevation: observerAltitude }), [plan, observerAltitude]);
  const stations = useMemo(
    () => (stationLoad.module ? stationLoad.module.stationScene(plan, orbits.snapshot, observerAltitude) : waitingStations),
    [
      plan.latitude,
      plan.longitude,
      plan.instant,
      plan.cameraHeight,
      orbits.snapshot,
      observerAltitude,
      stationLoad.module,
    ],
  );
  const fov = fieldOfView(plan);
  const sun = solarPosition(plan);
  const celestialScene = useCelestialScene(view, horizon);
  const [sunView, moonView] = celestialScene.views;
  const elevations = sunView && moonView ? { sun: sunView.visualElevation, moon: moonView.visualElevation } : null;
  // The try-out's first body (the Sun or the Moon has an occlusion reading).
  const triedBody = alignment?.run?.basis.bodies.find((body) => body === "sun" || body === "moon") ?? null;
  const alignedBody = triedBody ? celestialScene.views.find((entry) => entry.body.id === triedBody) : undefined;
  const eclipses = useEclipses(view);
  const obscuration = celestialScene.bodies?.sun.obscuration ?? 0;
  const moonLight = celestialScene.bodies?.moon.brightness ?? 1;
  const umbral = celestialScene.bodies ? moonInUmbra(celestialScene.bodies.moon) : false;
  const eclipseNote = eclipseFact(obscuration, moonLight, umbral);
  const activity = plan.layers.aurora && aurora?.phase === "ready" ? aurora.kp : undefined;
  const tideNote = plan.layers.tides && tides ? tideFact(tides, plan.instant) : "";
  const auroraNote = plan.layers.aurora && aurora ? auroraFact(plan, aurora) : "";
  const pollution = useLightPollution(plan);
  const artificialMcd =
    pollution.phase === "ready" ? pollution.sample?.artificialMcd : undefined;
  const weatherFeed = useWeather(plan);
  const weather = weatherFeed.sample ?? undefined;
  const starScene = useStarScene(view, report, artificialMcd, weather);
  const meteorScene = useMeteorScene(view, {
    artificialMcd: artificialMcd ?? 0,
    note: !plan.lightPollution ? "光污染未开启，按自然天空"
      : pollution.phase === "ready" ? `已计光污染 ${artificialMcd!.toFixed(2)} mcd/m²`
      : pollution.phase === "loading" ? "光污染读取中，暂按自然天空" : "光污染不可用，按自然天空",
  }, meteorLoad);
  const meteorNote = meteorFact(meteorScene);
  const cometFeed = useCometCatalog(!!plan.layers.comets);
  const comets = useCometScene(view, cometFeed, artificialMcd ?? 0);
  // The sky note repeats the lighting phase in daylight ("白昼 · 白昼 · …"); keep its remainder.
  const phase = daylightPhase(sun.elevation);
  const skyLabel = starScene.appearance ? skyAppearanceLabel(starScene.appearance) : "";
  const skyNote = skyLabel.startsWith(phase) ? skyLabel.slice(phase.length).replace(/^ · /, "") : skyLabel;
  // One line per group, so that the answer is there without unfolding it.
  const bodySummary = (view: typeof sunView | undefined) =>
    !view?.enabled ? "" : view.visualElevation <= 0 ? "地平线下" : where(view.body.azimuth, view.visualElevation);
  const landmarks = buildingStatus.landmarks.length;
  const shower = meteorScene.actives[0]?.shower.name;
  const core = plan.layers.milkyWay ? starScene.targets.find(({ point }) => point.id === "galactic-center") : undefined;
  const coreRay = core?.ray, inFrame = starScene.deep.filter(({ state }) => state === "画面内").length;
  const comet = plan.layers.comets ? comets.scene?.views[0] : undefined;
  const summaries: Partial<Record<InfoGroupId, string>> = {
    global: [phase, weather && (murkNote(weather, observerAltitude) ?? cloudLevel(weather.cloud))].filter(Boolean).map((part) => t(part!)).join(" · "),
    buildings: buildingStatus.phase === "loading" ? "读取中…" : landmarks ? `${landmarks} 座精细地标` : buildingStatus.phase === "ready" ? `${buildingStatus.count} 栋` : "",
    forest: report.forest.height === null ? "" : message("约 {0} m 高", [Math.round(report.forest.height)]),
    sun: bodySummary(sunView),
    moon: bodySummary(moonView),
    stars: plan.layers.stars ? skyNote : "",
    milkyWay: !coreRay ? "" : coreRay[2] <= 0 ? "银心在地平线下"
      : message("银心 {0}", [where(Math.atan2(coreRay[0], coreRay[1]) / degrees, Math.asin(coreRay[2]) / degrees)]),
    deepSky: inFrame ? `画面内 ${inFrame} 个` : "",
    comets: comet ? `${t(comet.comet.name)} ${comet.magnitude.toFixed(1)}` : "",
    meteors: shower ?? "",
    aurora: auroraNote,
    tides: tideNote,
  };
  const loading: Partial<Record<InfoGroupId, number | null>> = groupLoading(plan, report, buildingStatus, {
    pollution, weather: weatherFeed, orbits, stations: stationLoad, meteors: meteorLoad, comets: cometFeed, aurora, tides,
  });
  const timeline = (
    <Timeline
      key={`time-${generation}`}
      plan={plan}
      update={update}
      forecast={plan.weather && !plan.manualWeather ? weatherFeed.forecast ?? null : null}
      tides={plan.layers.tides && tides?.phase === "ready" && tides.series && byTheSea(tides.series) ? tides.series : null}
      extraEvents={alignment?.events ?? noEvents}
    />
  );
  return (
    <div className="preview-content">
      <div className="preview-meta">
        <ViewingSwitch plan={plan} update={update} />
        <div className="preview-facts">
          <span className="preview-tag" title={t("按地形、星表与预报计算，不是照片")}>{t("模拟画面")}</span>
          <span className="aim-fact">
            {message("{0} {1}° · 俯仰 {2}° · 视场 {3}°×{4}°", [t(compassDirection(plan.azimuth)), plan.azimuth.toFixed(1), plan.pitch.toFixed(1), fov.horizontal.toFixed(0), fov.vertical.toFixed(0)])}
          </span>
          {composite && <span className="camera-response-fact">{t("窄带效果须后期合成")}</span>}
          {eclipseNote && <span className="eclipse-fact" data-eclipse-fact title={generated(eclipseNote)}>{generated(eclipseNote)}</span>}
          {meteorNote && <span className="meteor-fact" data-meteor-fact title={generated(meteorNote)}>{generated(meteorNote)}</span>}
          {weatherFeed.phase === "manual" && <span data-weather-fact title={generated(weatherMessage(weatherFeed))}>{t("手动天气")}</span>}
          {["outside", "missing"].includes(weatherFeed.phase) && (
            <span className="weather-fact" data-weather-fact title={generated(weatherMessage(weatherFeed))}>{t("天气未应用 · ")}{generated(weatherMessage(weatherFeed))}</span>
          )}
        </div>
        <div className="preview-tools" role="group" aria-label={t("预览显示设置")}>
          <button
            type="button"
            className={`icon-button ${labelled ? "is-active" : ""}`}
            aria-label={t("显示全部标注")}
            aria-pressed={labelled}
            title={t(labelled ? "隐藏全部标注，只看画面" : "显示全部标注；也可在右栏逐类开关")}
            onClick={() => update(withAllLabels(plan, !labelled))}
          >
            <Icon name="tag" size={16} />
          </button>
          <button
            type="button"
            className={`icon-button ${grid ? "is-active" : ""}`}
            aria-label={t("显示构图线")}
            aria-pressed={grid}
            title={t("构图线")}
            onClick={() => setGrid(!grid)}
          >
            <Icon name="grid" size={16} />
          </button>
          {onSwap && (
            <button
              type="button"
              className="icon-button panel-swap"
              aria-label={t("对调地图与预览位置")}
              title={t("对调地图与预览位置")}
              onClick={onSwap}
            >
              <Icon name="swap" size={16} />
            </button>
          )}
        </div>
      </div>
      <div
        className="viewfinder-wrap"
        style={{ "--frame-ratio": frameAspectRatio(plan) } as CSSProperties}
      >
        {/* Data alerts float over the frame so they never resize it. */}
        <div className="preview-alerts">
        {plan.lightPollution &&
          (pollution.phase === "error" || pollution.phase === "unavailable") && (
            <div
              className={`pollution-status pollution-${pollution.phase}`}
              role="status"
            >
              {message("光污染未应用 · {0}", [t(pollution.message)])}
              {pollution.phase === "error" && (
                <button type="button" onClick={pollution.retry}>{t("重试光污染")}</button>
              )}
            </div>
          )}
        {["error", "stale"].includes(weatherFeed.phase) && (
          <div className="weather-status" role="status">{t("天气未应用 · ")}{generated(weatherMessage(weatherFeed))}
            <WeatherActions feed={weatherFeed} update={update} />
          </div>
        )}
        </div>
        <div
          className={`viewfinder ${dragging ? "is-dragging" : ""}`}
          ref={viewfinder}
          role="group"
          aria-label={t("拍摄预览，拖动调整拍摄视角，滚轮或双指捏合调整焦距；方向键转动视角，W A S D 在机位附近行走，Shift 加速；触屏上按住左下角的圆钮拖动来行走")}
          tabIndex={0}
          {...gestureHandlers}
          style={
            {
              aspectRatio: frameAspectRatio(plan),
              "--frame-ratio": frameAspectRatio(plan),
            } as CSSProperties
          }
        >
          <TerrainScene
            plan={plan}
            artificialMcd={artificialMcd}
            forecast={weather && weatherFeed.forecast}
            orbits={plan.layers.stations ? orbits.snapshot ?? undefined : undefined}
            comets={comets.scene ?? undefined}
            meteors={meteorScene.drawn}
            aurora={activity}
            onReport={setReport}
            buildingAttempt={buildingAttempt}
            stride={stride}
            onWalked={update}
          />
          <WalkHint stride={stride} />
          <WalkStick lead={lead} />
          <CelestialDirections scene={celestialScene} labels={plan.labels} />
          <SkyFeedback milkyWay={report.milkyWay} deepSky={report.deepSky} />
          {plan.labels.meteors && <MeteorLabels plan={view} scene={meteorScene} horizon={horizon} />}
          {plan.labels.buildings && plan.layers.buildings && (
            <LandmarkLabels plan={view} status={buildingStatus} cameraGround={ground} horizon={horizon} />
          )}
          {alignment && <alignment.module.CompositionMarks state={alignment} view={view} frame={viewfinder} />}
          {grid && <FrameGuides fov={fov} />}
        </div>
      </div>
      {showCameraBar && <CameraBar key={`camera-${generation}`} plan={plan} update={update} />}
      {timeInline ? timeline : timeHost && createPortal(timeline, timeHost)}
      {t(solveHost && solveActive &&
        createPortal(
          alignment ? (
            <alignment.module.CompositionPanel
              state={alignment}
              plan={plan}
              saving={shotSaving}
              occlusion={alignedBody && triedBody && plan.layers[triedBody]
                ? { state: alignedBody.state, occlusion: alignedBody.occlusion }
                : null}
            />
          ) : (
            <section className="alignment-panel" aria-label={t("推算")}>
              {solveLoad && <ModuleStatus load={solveLoad} name={t("推算模块")} />}
            </section>
          ),
          solveHost,
        ))}
      {t(infoHost &&
        createPortal(
          <>
            {infoQuery.trim() && (
              <TargetSearchResults
                plan={view}
                query={infoQuery}
                additionalCount={stationMatches.length}
                artificialMcd={artificialMcd}
                weather={weather}
                horizon={horizon}
                update={update}
              />
            )}
            {infoQuery.trim() && stationMatches.length > 0 && (
              <StationReadout
                load={stationLoad}
                plan={view}
                scene={stations}
                horizon={horizon}
                feed={orbits}
                query={infoQuery}
                update={update}
              />
            )}
            {/* Groups stay mounted under a search, keeping their switches and expansion. */}
            <div className="info-groups" hidden={!!infoQuery.trim()}>
                <div className="info-columns" aria-hidden="true"><span>{t("标注")}</span><span>{t("显示")}</span></div>
                {t(group(
                  "global",
                  "光照与环境",
                  <LightingGroup
                    key={`lighting-${generation}`}
                    detailed={detailed}
                    plan={view}
                    update={update}
                    phase={phase}
                    skyNote={skyNote}
                    sunElevation={sun.elevation}
                    moon={celestialScene.bodies?.moon ?? null}
                    elevations={elevations}
                    pollution={pollution}
                    weatherFeed={weatherFeed}
                    freshSnow={report.freshSnow}
                    snow={report.snow}
                    season={report.season}
                    swell={report.swell}
                    fov={fov}
                  />,
                ))}
                {t(group("buildings","建筑",<BuildingReadout status={buildingStatus} retry={()=>setBuildingAttempt(v=>v+1)}
                  plan={plan} update={update} cameraGround={ground} />))}
                {t(group("forest", "树林", <ForestReadout forest={plan.layers.forest ? report.forest : { ...report.forest, phase: "off" }} />))}
                {t(group(
                  "sun",
                  "太阳",
                  <>
                    <PathToggle
                      scene={celestialScene}
                      plan={plan}
                      update={update}
                      bodyId="sun"
                    />
                    <CelestialReadout
                      scene={celestialScene}
                      plan={view}
                      update={update}
                      bodyId="sun"
                      weather={weather}
                    />
                    <SolarEclipseReadout info={eclipses} plan={plan} update={update} obscuration={obscuration} />
                  </>,
                ))}
                {t(group(
                  "moon",
                  "月亮",
                  <>
                    <PathToggle
                      scene={celestialScene}
                      plan={plan}
                      update={update}
                      bodyId="moon"
                    />
                    <CelestialReadout
                      scene={celestialScene}
                      plan={view}
                      update={update}
                      bodyId="moon"
                      weather={weather}
                    />
                    <LunarEclipseReadout info={eclipses} plan={plan} update={update} brightness={moonLight} umbral={umbral} />
                  </>,
                ))}
                {t(group(
                  "stars",
                  "星空",
                  <>
                    <ConstellationSwitch plan={plan} update={update} />
                    {!plan.layers.stars ? (
                      <p className="info-empty">{t("星空已关闭")}</p>
                    ) : (
                      <StarReadout
                        scene={starScene}
                        plan={view}
                        update={update}
                        section="stars"
                      />
                    )}
                  </>,
                ))}
                {t(group(
                  "milkyWay",
                  "银河",
                  <>
                    {!plan.layers.milkyWay ? (
                      <p className="info-empty">{t("银河已关闭")}</p>
                    ) : (
                      <StarReadout
                        scene={starScene}
                        plan={view}
                        update={update}
                        section="milkyWay"
                      />
                    )}
                  </>,
                ))}
                {t(group(
                  "deepSky",
                  "深空天体",
                  <>
                    {!plan.layers.deepSky ? (
                      <p className="info-empty">{t("深空天体已关闭")}</p>
                    ) : (
                      <StarReadout
                        scene={starScene}
                        plan={view}
                        update={update}
                        section="deepSky"
                      />
                    )}
                  </>,
                ))}
                {t(group(
                  "stations",
                  "空间站",
                  !plan.layers.stations ? (
                    <p className="info-empty">{t("空间站已关闭")}</p>
                  ) : (
                    <StationReadout
                load={stationLoad}
                      plan={view}
                      scene={stations}
                      horizon={horizon}
                      feed={orbits}
                      query=""
                      update={update}
                    />
                  ),
                ))}
                {t(group(
                  "meteors",
                  "流星雨",
                  <MeteorReadout plan={view} scene={meteorScene} horizon={horizon} update={update} />,
                ))}
                {t(group(
                  "comets",
                  "彗星",
                  <CometReadout plan={view} comets={comets} horizon={horizon} update={update} />,
                ))}
                {t(group("aurora", "极光", aurora ? <AuroraReadout plan={plan} feed={aurora} /> : null))}
                {t(group("tides", "潮汐", tides ? <TideReadout plan={plan} feed={tides} /> : null))}
            </div>
          </>,
          infoHost,
        ))}
    </div>
  );
}
