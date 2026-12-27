import { generated, message, t } from "../../domain/i18n/locale";
import type { ShootingPlan } from "../../domain/core/plan";
import type { FreshSnow } from "../../domain/core/preview-report";
import type { WeatherFeed } from "./useWeather";
import { cloudLevel } from "../common/readout";
import { isFalling, lowCloudNotes, murkNote, visibilityNote } from "../../domain/environment/clouds";
import { freshSnowNote, wetGroundNote } from "../../domain/environment/ground-weather";
import { THUNDER_CAUTION, thunderSpan } from "../../domain/environment/thunder";
import { airNotes } from "../../domain/environment/weather";
import { WeatherDetails } from "./WeatherDetails";

type Scene = NonNullable<NonNullable<WeatherFeed["forecast"]>["scene"]>;

export function weatherMessage(feed: WeatherFeed) {
  if (feed.phase === "off") return "天气效果已关闭";
  if (feed.phase === "loading") return feed.message ?? "正在读取天气数据";
  if (feed.phase === "stale") return feed.message ? `天气数据已过期；${feed.message}` : "天气数据已过期，正在更新";
  if (feed.phase === "outside") return "拍摄时间超出天气预报范围";
  if (feed.phase === "missing") return "拍摄时刻缺少有效天气数据";
  if (feed.phase === "error") return feed.message ?? "天气数据读取失败";
  if (feed.phase === "manual") return "天气由手动设置，不是预报";
  return "天气已应用";
}
export function WeatherActions({ feed, update }: { feed: WeatherFeed; update: (patch: Partial<ShootingPlan>) => void }) {
  return <>
    {feed.phase === "error" && <button type="button" onClick={feed.retry}>{t("重试天气")}</button>}
    {feed.phase === "outside" && <button type="button" onClick={() => update({ instant: new Date().toISOString() })}>{t("使用当前时间")}</button>}
  </>;
}

/** Thunder cannot be placed, so it is only told; a missed one is as dangerous. */
function Thunder({ scene, plan }: { scene: Scene; plan: ShootingPlan }) {
  const span = thunderSpan(scene, plan.instant, plan.timeZone);
  return span && <p data-thunder><strong>{t(span)}</strong>{t(" · ")}{t(THUNDER_CAUTION)}</p>;
}

/** What the forecast changed on the ground: none of it is seen, so each line says so. */
function GroundNotes({ scene, phase, freshSnow, plan }: {
  scene: Scene; phase: WeatherFeed["groundPhase"]; freshSnow: FreshSnow | null; plan: ShootingPlan;
}) {
  if (phase === "error") return <p data-ground="missing">{t("近来的雨雪未能读取，地面按干燥、没有新雪画")}</p>;
  const wet = scene.ground && wetGroundNote(scene.ground, plan.instant);
  return <>
    {wet && <p data-ground="wet">{t(wet)}</p>}
    {freshSnow && <p data-ground="snow">{t(freshSnowNote(freshSnow, plan.timeZone))}</p>}
  </>;
}

export function WeatherReadout({ feed, plan, freshSnow, update, detailed }: {
  feed: WeatherFeed; plan: ShootingPlan; freshSnow: FreshSnow | null; update: (patch: Partial<ShootingPlan>) => void; detailed: boolean;
}) {
  const sample = feed.sample, manual = feed.phase === "manual", scene = sample && !manual && feed.forecast?.scene, { eyeElevation } = plan;
  // Conclusion first: sky cover in words, or the fog that hides it, and the chance of precipitation.
  const sky = sample && t(murkNote(sample, eyeElevation) ?? cloudLevel(sample.cloud));
  const summary = manual ? message("手动设置 · {0}", [sky])
    : feed.phase === "ready" && sample ? message("{0} · 降水概率 {1}%", [sky, (sample.probability * 100).toFixed(0)])
      : generated(weatherMessage(feed));
  const lowCloud = sample && lowCloudNotes(sample, eyeElevation), air = sample && !manual ? airNotes(sample.air) : null;
  return <section className="weather-readout" aria-label={t("当地天气数据")} data-weather-phase={feed.phase}>
    <p role="status">{summary}</p>
    {scene && <Thunder scene={scene} plan={plan} />}
    {lowCloud?.standing && <p data-low-cloud>{t(lowCloud.standing)}</p>}
    {sample && isFalling(sample, eyeElevation) && <p data-falling>{t("雨滴与雪片的位置、大小是示意；雨丝很淡，多半看不出，天暗、曝光长时雪也会抹匀")}</p>}
    {air?.dust && <p data-dust>{t(air.dust)}</p>}
    {scene && <GroundNotes scene={scene} phase={feed.groundPhase} freshSnow={freshSnow} plan={plan} />}
    {manual && freshSnow && <p data-ground="snow">{t(freshSnowNote(freshSnow, plan.timeZone))}</p>}
    {feed.phase !== "off" && <WeatherDetails feed={feed} plan={plan} update={update} detailed={detailed}>{sample && <>
      <p>{t("总云量 ")}{t((sample.cloud * 100).toFixed(0))}{t("% · 低 ")}{t((sample.low * 100).toFixed(0))}{t("% / 中 ")}{t((sample.mid * 100).toFixed(0))}{t("% / 高 ")}{t((sample.high * 100).toFixed(0))}%</p>
      <p>{t("降水 ")}{t(sample.precipitation.toFixed(1))}{t(" mm/小时 · 概率 ")}{t((sample.probability * 100).toFixed(0))}{t("% · 能见度 ")}{t(visibilityNote(sample))}</p>
      {lowCloud?.height && <p data-cloud-height>{t(lowCloud.height)}</p>}
      {air && <p data-haze>{t(air.haze)}</p>}
    </>}</WeatherDetails>}
    {feed.phase !== "off" && (!manual || freshSnow) && <p className="weather-source">{t("天气数据来自 ")}<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      {feed.autoSource?.label && message("，自动匹配此刻的云量来自{0}", [t(feed.autoSource.label)])}
    </p>}
    <WeatherActions feed={feed} update={update} />
  </section>;
}
