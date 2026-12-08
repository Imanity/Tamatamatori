import { PUBLIC_SITE } from "../domain/core/site.ts";

export const publishedFeedPaths = { stations: "orbits/stations.json", comets: "comets/catalog.json" } as const;

/** Sites shares the snapshots published by the existing GitHub CI. */
export function publishedFeedConfiguration(sites: boolean, base = "/") {
  return { version: 1, source: sites ? PUBLIC_SITE : base, paths: publishedFeedPaths };
}

export function publishedFeedUrl(feed: keyof typeof publishedFeedPaths) {
  const env = import.meta.env ?? {};
  const config = publishedFeedConfiguration(env.MODE === "sites" || env.VITE_SITES_FEEDS === "1", env.BASE_URL ?? "/");
  return `${config.source}${config.paths[feed]}`;
}
