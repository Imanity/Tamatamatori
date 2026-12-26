// Which groups of the information panel wait for data, and how far each one is.
import type { BuildingStatus } from "../../domain/buildings/buildings";
import type { ShootingPlan } from "../../domain/core/plan";
import type { PreviewReport, Share } from "../../domain/core/preview-report";
import type { InfoGroupId } from "../common/InfoGroup";

interface Feed { phase: string }
export interface GroupFeeds {
  pollution: Feed;
  weather: Feed;
  orbits: Feed & { snapshot: unknown };
  stations: Feed;
  meteors: Feed;
  comets: Feed & { catalog: unknown };
  aurora?: Feed;
  tides?: Feed;
}

export function groupLoading({ layers, lightPollution, weather }: ShootingPlan, { loading }: PreviewReport, buildings: BuildingStatus, feeds: GroupFeeds) {
  const waits = ({ phase }: Feed) => phase === "loading";
  const ambience = [
    loading.ground ?? 1,
    ...(lightPollution ? [waits(feeds.pollution) ? 0 : 1] : []),
    ...(weather ? [waits(feeds.weather) ? 0 : 1] : []),
  ];
  const share = ambience.reduce((sum, part) => sum + part, 0) / ambience.length;
  const unknown = (loads: boolean | undefined): Share | undefined => (loads ? null : undefined);
  return {
    global: share < 1 ? share : undefined,
    buildings: layers.buildings ? loading.buildings ?? unknown(waits(buildings)) : undefined,
    forest: layers.forest ? loading.forest : undefined,
    stars: layers.stars ? loading.stars : undefined,
    milkyWay: layers.milkyWay ? loading.milkyWay : undefined,
    deepSky: layers.deepSky ? loading.deepSky : undefined,
    // A copy already at hand is only being checked for a newer one.
    stations: unknown(layers.stations && (waits(feeds.stations) || (waits(feeds.orbits) && !feeds.orbits.snapshot))),
    meteors: unknown(layers.meteors && waits(feeds.meteors)),
    comets: unknown(layers.comets && waits(feeds.comets) && !feeds.comets.catalog),
    aurora: unknown(layers.aurora && feeds.aurora && waits(feeds.aurora)),
    tides: unknown(layers.tides && feeds.tides && waits(feeds.tides)),
  } satisfies Partial<Record<InfoGroupId, Share | undefined>>;
}
