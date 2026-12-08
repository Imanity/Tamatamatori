import { t } from "./domain/i18n/locale";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { initialPlan } from "./domain/core/plan";
import { currentMinute } from "./ui/common/clock";
import type { ShootingPlan } from "./domain/core/plan";
import { Icon } from "./ui/common/Icon";
import type { IconName } from "./ui/common/Icon";
import { PositionBar } from "./ui/map/PositionBar";
import { CameraBar } from "./ui/preview/CameraBar";
import { PreviewPanel } from "./ui/workspace/ScenePanels";
import { MapPanel } from "./ui/map/MapPanel";
import { useTides } from "./ui/environment/TideScene";
import { useAurora } from "./ui/environment/AuroraScene";
import { About } from "./ui/workspace/About";
import type { LayerGroupId } from "./ui/common/layers";
import type { MapViewport } from "./domain/core/map";
import type { InfoGroupId, InfoNavigation } from "./ui/common/InfoGroup";
import { ShotMenu, ShotToast } from "./ui/shots/ShotMenu";
import { browserStorage, readSession, writeSession } from "./domain/shots/shot-library";
import { solveModule, useComposition } from "./ui/solve/useComposition";
import { useLazyModule } from "./ui/common/lazy-module";
import { useShotLibrary } from "./ui/shots/useShotLibrary";
import { planFromShot, shotFromPlan } from "./domain/shots/shot";
import type { SolveParse2, SolveRequest2 } from "./domain/solve/solve";
import type { ChatSolve } from "./domain/solve/chat-results";
import { useNarrowLayout, usePhonePortrait, Divider, Panel } from "./ui/workspace/Layout";
import { Language, useLocale } from "./ui/common/Language";
import { CLOUD_MODE } from "./io/cloud-client";
import { CloudAccount } from "./ui/shots/CloudAccount";
// Keep the build-time condition at the import site so the Pages graph excludes the module.
const LocalChat = import.meta.env.MODE === "desktop" ? lazy(() => import("./ui/local/LocalChat")) : null;

type MobileTab = "preview" | "map" | "camera" | "layers" | "solve";
/** On a phone held upright the preview and timeline are a tab of their own, chosen first. */
const previewTab = { id: "preview" as const, title: "预览", icon: "frame" as const };
const mobileTabs: { id: MobileTab; title: string; icon: IconName }[] = [
  { id: "map", title: "地图", icon: "map" },
  { id: "camera", title: "相机", icon: "camera" },
  { id: "layers", title: "图层", icon: "layers" },
];
// The map's share of the workspace width, in percent; the preview gets the rest.
const defaultMapShare = 36;
const mapShareRange = { min: 25, max: 70 };
const detailKey = "tamatamatori.showDetails";
// A viewer preference, not part of a shot: unavailable storage just means off.
function readDetails() {
  try {
    return window.localStorage.getItem(detailKey) === "1";
  } catch {
    return false;
  }
}

export default function App() {
  const locale = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t("Tamatamatori · 摄影规划");
    document.querySelector('meta[name="description"]')?.setAttribute("content", t("Tamatamatori 摄影规划工作区：选择机位，调整镜头，探索构图。"));
    document.querySelector('link[href$="shot-format.md"]')?.setAttribute("title", t("机位格式"));
    document.querySelector('link[href$="solve-format.md"]')?.setAttribute("title", t("推算请求格式"));
  }, [locale]);
  // The last working state is restored after a reload (see shot-library).
  const [restored] = useState(() => readSession(browserStorage()));
  // A new session starts at the current minute (docs/plan/review.md §6).
  const [plan, setPlan] = useState<ShootingPlan>(() => restored?.plan ?? { ...initialPlan, instant: currentMinute() });
  const [activeShotId, setActiveShotId] = useState<string | null>(
    restored?.activeId ?? null,
  );
  // Bumped whenever a whole plan replaces the current one, so the parameter
  // inputs drop any half-typed drafts.
  const [planGeneration, setPlanGeneration] = useState(0);
  const [shotNotice, setShotNotice] = useState<{
    text: string;
    /** `solveMode` is restored too when a loaded 推算 request is undone. */
    undo?: { plan: ShootingPlan; activeId: string | null; solveMode?: boolean };
  } | null>(null);
  // `#shot=` and `#solve=` links open a preview; nothing changes until it is confirmed.
  const [shotLink, setShotLink] = useState<{ text: string; serial: number } | null>(null);
  // A #solve= link waits for the 推算 module, which reads it.
  const [solveLink, setSolveLink] = useState<{ text: string; serial: number } | null>(null);
  const planRef = useRef(plan);
  planRef.current = plan;
  useEffect(() => {
    const read = () => {
      const hash = window.location.hash;
      if (hash.startsWith("#shot="))
        setShotLink((current) => ({ text: hash, serial: (current?.serial ?? 0) + 1 }));
      else if (hash.startsWith("#solve="))
        setSolveLink((current) => ({ text: hash, serial: (current?.serial ?? 0) + 1 }));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  // A handled link leaves the address bar, so a reload does not ask again.
  const clearLinkHash = () => {
    if (/^#(shot|solve)=/.test(window.location.hash))
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  };
  const [previewFirst, setPreviewFirst] = useState(false);
  const [mapShare, setMapShare] = useState(defaultMapShare);
  const [resizing, setResizing] = useState(false);
  const phone = usePhonePortrait();
  const [mobileTab, setMobileTab] = useState<MobileTab>(phone ? "preview" : "map");
  // Turned sideways (or wider), the preview is beside the tabs again.
  useEffect(() => {
    if (!phone && mobileTab === "preview") setMobileTab("map");
  }, [phone]);
  const homeTab: MobileTab = phone ? "preview" : "map";
  // On a portrait phone the page scrolls when the frame and the section do not
  // both fit: a chosen tab brings its section into view.
  const [revealTab, setRevealTab] = useState(0);
  const chooseMobileTab = (id: MobileTab) => {
    setMobileTab(id);
    setRevealTab((value) => value + 1);
  };
  const [infoCollapsed, setInfoCollapsed] = useState(false);
  // DEM elevation under the camera, reported by the preview for the position bar.
  const [ground, setGround] = useState<number | null>(null);
  const narrow = useNarrowLayout();
  useEffect(() => {
    if (!revealTab || !narrow) return;
    // After the commit the section is laid out; "nearest" leaves a section already in view where it is.
    const section = mobileTab === "preview" ? ".panel-preview" : mobileTab === "map" ? ".panel-map" : mobileTab === "camera" ? ".mobile-camera" : ".info-sidebar";
    document.querySelector<HTMLElement>(`.app-layout ${section}`)?.scrollIntoView?.({ block: "nearest" });
  }, [revealTab]);
  const [showDetails, setShowDetails] = useState(readDetails);
  const toggleDetails = () =>
    setShowDetails((current) => {
      try {
        window.localStorage.setItem(detailKey, current ? "0" : "1");
      } catch {
        // Kept for this page only.
      }
      return !current;
    });
  const [infoHost, setInfoHost] = useState<HTMLDivElement | null>(null);
  // "推算" mode: its panel replaces the information rail until "信息" is chosen.
  const [solveMode, setSolveMode] = useState(false);
  const [railView, setRailView] = useState<"solve" | "info">("solve");
  const [solveHost, setSolveHost] = useState<HTMLDivElement | null>(null);
  const toggleSolve = () => {
    const entering = !solveMode;
    setSolveMode(entering);
    if (entering) {
      setRailView("solve");
      setInfoCollapsed(false);
      if (narrow) chooseMobileTab("solve");
    } else if (mobileTab === "solve") setMobileTab(homeTab);
    setAnnouncement(entering ? "已进入推算模式" : "已退出推算模式");
  };
  // The 推算 module is read when the mode is first entered or a #solve= link opened (docs/plan/lazy-loading.md).
  const solveLoad = useLazyModule(solveModule, solveMode || !!solveLink);
  const solve = solveLoad.module;
  // A version 1 request is read with the opener's lens (its tolerance becomes a share of that frame).
  const solveParse = useMemo<{ parse: SolveParse2; serial: number } | null>(
    () => (solveLink && solve ? { parse: solve.parseSolveText2(solveLink.text, solve.lensOf(planRef.current)), serial: solveLink.serial } : null),
    [solveLink, solve],
  );
  // A link that cannot be read is dropped with a notice; a new link after a failed read reads again.
  const pendingLink = useRef(solveLink);
  pendingLink.current = solveLink;
  useEffect(() => {
    if (!pendingLink.current || solveLoad.phase !== "failed") return;
    setShotNotice({ text: `无法打开推算链接：推算模块读取失败（${solveLoad.message || "未知原因"}）` });
    setSolveLink(null);
    clearLinkHash();
  }, [solveLoad.phase]);
  useEffect(() => {
    if (solveLink && solveLoad.phase === "failed") solveLoad.retry();
  }, [solveLink?.serial]);
  // Narrow screens pick the rail's content with the bottom tabs instead.
  const showSolve = solveMode && (narrow ? mobileTab === "solve" : railView === "solve");
  const [infoQuery, setInfoQuery] = useState("");
  const [infoNavigation, setInfoNavigation] = useState<InfoNavigation | null>(
    null,
  );
  const navigateInfo = (id: InfoGroupId, open: boolean) =>
    setInfoNavigation((current) => ({
      id,
      open,
      request: (current?.request ?? 0) + 1,
    }));
  const [announcement, setAnnouncement] = useState("");
  const workspaceRef = useRef<HTMLDivElement>(null);
  const mapViewport = useRef<MapViewport>({
    longitude: plan.longitude,
    latitude: plan.latitude,
    zoom: 11,
    bearing: 0,
  });
  const updatePlan = useCallback(
    (patch: Partial<ShootingPlan>) =>
      setPlan((current) => ({ ...current, ...patch })),
    [],
  );
  const session = useRef({ plan, activeShotId });
  session.current = { plan, activeShotId };
  useEffect(() => {
    const timer = setTimeout(
      () => writeSession(browserStorage(), plan, activeShotId),
      300,
    );
    return () => clearTimeout(timer);
  }, [plan, activeShotId]);
  useEffect(() => {
    const flush = () =>
      writeSession(
        browserStorage(),
        session.current.plan,
        session.current.activeShotId,
      );
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);
  const replacePlan = (next: ShootingPlan, id: string | null) => {
    setPlan(next);
    setActiveShotId(id);
    setPlanGeneration((value) => value + 1);
    setInfoQuery("");
    // Information groups follow the new layer switches.
    setInfoNavigation((current) => ({
      sync: true,
      request: (current?.request ?? 0) + 1,
    }));
  };
  const applyShot = (next: ShootingPlan, id: string | null, name: string) => {
    setShotNotice({
      text: `已应用「${name}」`,
      undo: { plan, activeId: activeShotId },
    });
    replacePlan(next, id);
  };
  // The 推算 mode is shared by its panel, the preview marks, the timeline and the map.
  const alignment = useComposition(plan, updatePlan, solveMode, planGeneration, solve);
  const [chatResult, setChatResult] = useState<ChatSolve | null>(null);
  useEffect(() => {
    if (!chatResult || !alignment) return;
    const opened = planFromShot(chatResult.base);
    setShotNotice({ text: "已载入聊天推算结果", undo: { plan, activeId: activeShotId } });
    replacePlan(opened, null);
    alignment.loadResults(chatResult, opened);
    setChatResult(null);
  }, [chatResult, solve]);
  // "存为机位" from the 推算 panel; the shot menu re-reads after a successful write.
  const shotLibrary = useShotLibrary();
  const saveShot = async (name: string) => {
    const entry = await shotLibrary.saveNew(shotFromPlan(plan, name));
    if (!entry) return false;
    setActiveShotId(entry.id);
    setShotNotice({ text: `已存为机位「${name}」` });
    return true;
  };
  // Called from the link dialog, which is part of the module.
  const loadSolve = (request: SolveRequest2) => {
    if (!solve) return;
    const next = solve.solvePlan2(request, plan);
    setShotNotice({
      text: `已载入推算请求${request.name ? `「${request.name}」` : ""}`,
      undo: { plan, activeId: activeShotId, solveMode },
    });
    replacePlan(next, activeShotId);
    alignment?.load(request, next);
    if (!solveMode) {
      setSolveMode(true);
      setAnnouncement("已进入推算模式");
    }
    setRailView("solve");
    setInfoCollapsed(false);
    if (narrow) setMobileTab("solve");
  };
  // Shared by the panel, the timeline and the map.
  const tides = useTides(plan);
  const aurora = useAurora(plan);
  const toggleLayer = (id: LayerGroupId) => {
    // The information group follows its layer: enabling expands and reveals
    // it in place without moving focus or scrolling (the switch sits in the
    // group's heading),
    // disabling collapses it.
    const enabling = !plan.layers[id];
    if (enabling) {
      setInfoCollapsed(false);
      setInfoQuery("");
    }
    navigateInfo(id, enabling);
    setPlan((current) => ({
      ...current,
      layers: {
        ...current.layers,
        [id]: !current.layers[id],
        ...(id === "stars" && current.layers.stars
          ? { constellations: false }
          : {}),
        // A path belongs to its body, like the constellation figures to the stars.
        ...(id === "sun" && current.layers.sun ? { sunPath: false } : {}),
        ...(id === "moon" && current.layers.moon ? { moonPath: false } : {}),
        ...(id === "meteors" && current.layers.meteors ? { meteorDensity: false } : {}),
      },
    }));
  };
  const swapPanels = () => {
    // Only the CSS order changes, so neither the map nor the preview remounts.
    setPreviewFirst((current) => !current);
    setAnnouncement(
      `${previewFirst ? "地图" : "拍摄预览"}已移至左侧，拍摄参数保持不变。`,
    );
  };
  // The divider measures the first column; the map share is stored either way.
  const firstShare = previewFirst ? 100 - mapShare : mapShare;
  const firstRange = previewFirst
    ? { min: 100 - mapShareRange.max, max: 100 - mapShareRange.min }
    : mapShareRange;
  return (
    <div className="app-shell">
      <header className="topbar" data-local-mode={!!LocalChat} data-cloud-mode={CLOUD_MODE}>
        <a className="brand" href="./" aria-label={t("Tamatamatori 首页")}>
          <span className="brand-mark">
            <Icon name="camera" size={23} />
          </span>
          <span>Tamatamatori</span>
        </a>
        <div className="topbar-end">
          <Language />
          {CLOUD_MODE && <CloudAccount />}
          {LocalChat && <Suspense fallback={<span role="status">{t("本地功能读取中…")}</span>}><LocalChat
            plan={plan}
            onApply={(shot) => applyShot(planFromShot(shot), null, shot.name || "对话机位")}
            onSave={async (shot) => {
              const entry = await shotLibrary.saveNew(shot);
              if (!entry) return false;
              setShotNotice({ text: `已保存「${shot.name}」` });
              return true;
            }}
            onSaveMany={async shots => {
              const entries = await shotLibrary.saveMany(shots);
              if (!entries) return false;
              setShotNotice({ text: `已保存 ${entries.length} 个机位` }); return true;
            }}
            onOpen={result => {
              setChatResult(result); setSolveMode(true); setRailView("solve"); setInfoCollapsed(false);
              if (narrow) setMobileTab("solve");
            }}
          /></Suspense>}
          <button
            type="button"
            className={`solve-button ${solveMode ? "is-active" : ""}`}
            aria-pressed={solveMode}
            title={t(solveMode ? "退出推算" : "推算：找拍摄时间或机位")}
            onClick={toggleSolve}
          >
            <Icon name="compass" size={15} />
            <span>{t("推算")}</span>
          </button>
          <ShotMenu
            plan={plan}
            activeId={activeShotId}
            onActiveChange={setActiveShotId}
            onApply={applyShot}
            link={shotLink}
            onLinkDone={() => {
              setShotLink(null);
              clearLinkHash();
            }}
          />
          <About />
        </div>
      </header>
      {solve && (
        <solve.SolveLinkDialog
          link={solveParse}
          plan={plan}
          onLoad={loadSolve}
          onClose={() => {
            setSolveLink(null);
            clearLinkHash();
          }}
        />
      )}
      {shotNotice && (
        <ShotToast
          text={t(shotNotice.text)}
          onUndo={shotNotice.undo && (() => {
            const undo = shotNotice.undo!;
            replacePlan(undo.plan, undo.activeId);
            if (undo.solveMode === false) {
              setSolveMode(false);
              if (mobileTab === "solve") setMobileTab(homeTab);
              setAnnouncement("已退出推算模式");
            }
            setShotNotice(null);
          })}
          onClose={() => setShotNotice(null)}
        />
      )}
      <main
        className={`app-layout ${resizing ? "is-resizing" : ""}`}
        data-mobile-tab={mobileTab}
      >
        <div
          className="workgrid"
          ref={workspaceRef}
          data-order={previewFirst ? "preview-first" : "map-first"}
          style={
            {
              "--first-track": `${firstShare}fr`,
              "--second-track": `${100 - firstShare}fr`,
            } as CSSProperties
          }
        >
          <Panel id="map" onSwap={swapPanels}>
            <div className="map-stack">
              <MapPanel
                plan={plan}
                update={updatePlan}
                viewport={mapViewport}
                tides={tides}
                aurora={aurora}
                alignment={alignment}
                shots={{
                  entries: shotLibrary.library.shots,
                  activeId: activeShotId,
                  apply: (entry) => applyShot(planFromShot(entry.shot), entry.id, entry.shot.name),
                }}
              />
              <PositionBar
                key={planGeneration}
                plan={plan}
                update={updatePlan}
                ground={ground}
              />
            </div>
          </Panel>
          <Divider
            axis="x"
            value={firstShare}
            min={firstRange.min}
            max={firstRange.max}
            container={workspaceRef}
            onChange={(value) =>
              setMapShare(previewFirst ? 100 - value : value)
            }
            onResize={setResizing}
          />
          <Panel id="preview" onSwap={swapPanels}>
            <PreviewPanel
              plan={plan}
              update={updatePlan}
              infoHost={infoHost}
              infoQuery={infoQuery}
              infoNavigation={infoNavigation}
              generation={planGeneration}
              onGroundChange={setGround}
              showCameraBar={!narrow}
              onToggleLayer={toggleLayer}
              tides={tides}
              aurora={aurora}
              alignment={alignment}
              solveActive={solveMode}
              solveLoad={solveLoad}
              solveHost={solveHost}
              shotSaving={{ save: saveShot, error: shotLibrary.error, writable: shotLibrary.writable }}
            />
          </Panel>
        </div>
        {narrow && (
          <section className="mobile-camera" aria-label={t("相机与镜头")}>
            <CameraBar key={planGeneration} plan={plan} update={updatePlan} />
          </section>
        )}
        <div className="mobile-tabs" role="tablist" aria-label={t("工作区分区")}>
          {[...(phone ? [previewTab] : []), ...mobileTabs, ...(solveMode ? [{ id: "solve" as const, title: "推算", icon: "compass" as const }] : [])].map(({ id, title, icon }) => (
            <button
              type="button"
              role="tab"
              key={id}
              aria-selected={mobileTab === id}
              onClick={() => chooseMobileTab(id)}
            >
              <Icon name={icon} size={15} />
              {t(title)}
            </button>
          ))}
        </div>
        {infoCollapsed && (
          <button
            className="info-reopen icon-button"
            aria-label={t("展开图层与信息")}
            onClick={() => setInfoCollapsed(false)}
          >
            <Icon name="info" size={17} />
          </button>
        )}
        <aside
          className={`info-sidebar ${infoCollapsed ? "is-collapsed" : ""}`}
          aria-label={t(showSolve ? "推算" : "图层与信息")}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !showSolve) setInfoCollapsed(true);
          }}
        >
          {solveMode && !narrow && (
            <div className="rail-tabs" role="tablist" aria-label={t("右栏内容")}>
              {(["solve", "info"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={railView === id}
                  onClick={() => setRailView(id)}
                >
                  {t(id === "solve" ? "推算" : "信息")}
                </button>
              ))}
              <button
                className="icon-button info-close-desktop"
                aria-label={t("收起右栏")}
                onClick={() => setInfoCollapsed(true)}
              >
                <Icon name="arrow" size={17} />
              </button>
            </div>
          )}
          {/* Both stay mounted: the information groups keep their state under the panel. */}
          <div className="solve-body" ref={setSolveHost} hidden={!showSolve} />
          <div className="info-search" role="search" aria-label={t("拍摄目标搜索")} hidden={showSolve}>
            <div className="info-search-tools">
              <label htmlFor="target-search">{t("搜索目标")}</label>
              <label className="detail-toggle layer-toggle">
                <span>{t("详细数值")}</span>
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={t("显示详细数值")}
                  checked={showDetails}
                  onChange={toggleDetails}
                />
              </label>
              <button
                className="icon-button info-close-desktop"
                aria-label={t("收起图层与信息")}
                onClick={() => setInfoCollapsed(true)}
              >
                <Icon name="arrow" size={17} />
              </button>
            </div>
            <div>
              <input
                id="target-search"
                type="search"
                aria-label={t("搜索拍摄目标")}
                placeholder={t("日月、星空、深空或空间站")}
                maxLength={80}
                value={infoQuery}
                onChange={(event) => setInfoQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && infoQuery) {
                    event.stopPropagation();
                    setInfoQuery("");
                  }
                }}
              />
              {infoQuery && (
                <button
                  aria-label={t("清除目标搜索")}
                  onClick={() => setInfoQuery("")}
                >{t("清除")}</button>
              )}
            </div>
          </div>
          <div
            className={`info-body ${showDetails ? "show-details" : ""}`}
            ref={setInfoHost}
            hidden={showSolve}
          />
        </aside>
      </main>
      <div className="sr-only" aria-live="polite">
        {t(announcement)}
      </div>
    </div>
  );
}
