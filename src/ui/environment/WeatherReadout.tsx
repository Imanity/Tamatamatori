import { t } from "../../domain/i18n/locale";
import type { ShootingPlan } from "../../domain/core/plan";
import type { WeatherFeed } from "./useWeather";
import { cloudLevel } from "../common/readout";
import { isFalling, lowCloudNotes } from "../../domain/environment/clouds";

export function weatherMessage(feed: WeatherFeed) {
  if (feed.phase === "off") return "天气效果已关闭";
  if (feed.phase === "loading") return feed.message ?? "正在读取天气数据";
  if (feed.phase === "stale") return feed.message ? `天气数据已过期；${feed.message}` : "天气数据已过期，正在更新";
  if (feed.phase === "outside") return "拍摄时间超出天气预报范围";
  if (feed.phase === "missing") return "拍摄时刻缺少有效天气数据";
  if (feed.phase === "error") return feed.message ?? "天气数据读取失败";
  return "天气已应用";
}
export function WeatherActions({ feed, update }: { feed: WeatherFeed; update: (patch: Partial<ShootingPlan>) => void }) {
  return <>
    {feed.phase === "error" && <button type="button" onClick={feed.retry}>{t("重试天气")}</button>}
    {feed.phase === "outside" && <button type="button" onClick={() => update({ instant: new Date().toISOString() })}>{t("使用当前时间")}</button>}
  </>;
}

export function WeatherReadout({ feed, eyeElevation, update }: {
  feed: WeatherFeed; eyeElevation?: number | null; update: (patch: Partial<ShootingPlan>) => void;
}) {
  const sample = feed.sample;
  // Conclusion first: sky cover in words and the chance of precipitation.
  const summary = feed.phase === "ready" && sample
    ? `${cloudLevel(sample.cloud)} · 降水概率 ${(sample.probability * 100).toFixed(0)}%`
    : weatherMessage(feed);
  const lowCloud = sample && lowCloudNotes(sample, eyeElevation);
  return <section className="weather-readout" aria-label={t("当地天气数据")} data-weather-phase={feed.phase}>
    <p role="status">{t(summary)}</p>
    {lowCloud?.standing && <p data-low-cloud>{t(lowCloud.standing)}</p>}
    {sample && isFalling(sample, eyeElevation) && <p data-falling>{t("雨滴与雪片的位置、大小是示意；雨丝很淡，多半看不出，天暗、曝光长时雪也会抹匀")}</p>}
    {sample && <>
      <p className="info-detail">{t("总云量 ")}{t((sample.cloud * 100).toFixed(0))}{t("% · 低 ")}{t((sample.low * 100).toFixed(0))}{t("% / 中 ")}{t((sample.mid * 100).toFixed(0))}{t("% / 高 ")}{t((sample.high * 100).toFixed(0))}%</p>
      <p className="info-detail">{t("降水 ")}{t(sample.precipitation.toFixed(1))}{t(" mm/小时 · 概率 ")}{t((sample.probability * 100).toFixed(0))}{t("% · 能见度 ")}{t(sample.visibility === null ? "模型未提供" : `${(sample.visibility / 1000).toFixed(1)} km`)}</p>
      {lowCloud?.height && <p className="info-detail" data-cloud-height>{t(lowCloud.height)}</p>}
    </>}
    {feed.phase !== "off" && <p className="weather-source">{t("天气数据来自 ")}<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      {feed.autoSource?.label && <>{t("，自动匹配此刻的云量来自")}{t(feed.autoSource.label)}</>}
    </p>}
    <WeatherActions feed={feed} update={update} />
  </section>;
}
