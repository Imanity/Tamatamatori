import { message, t } from "../../domain/i18n/locale";
// The "光照与环境" group: lighting phase and moonlight, the light pollution and
// weather settings with their readouts, and the framing values.
import { compassDirection } from "../../domain/core/plan";
import type { ShootingPlan } from "../../domain/core/plan";
import type { FreshSnow, SeasonReport, SnowReport, SwellReport } from "../../domain/core/preview-report";
import { seasonNote, snowNote } from "../../domain/environment/ground-weather";
import type { SunMoonElevations } from "../../domain/environment/sky-arcs";
import { Detail, pollutionLevel } from "../common/readout";
import { EnvironmentSettings } from "./EnvironmentSettings";
import { WeatherReadout } from "./WeatherReadout";
import { OpenMeteoUsage } from "./ApiUsage";
import type { useLightPollution } from "./useLightPollution";
import type { useWeather } from "./useWeather";

export function LightingGroup({ plan, update, phase, skyNote, sunElevation, moon, elevations, pollution, weatherFeed, freshSnow, snow, season, swell, fov, detailed }: {
  plan: ShootingPlan;
  update: (patch: Partial<ShootingPlan>) => void;
  phase: string;
  skyNote: string;
  sunElevation: number;
  moon: { elevation: number; illuminatedFraction: number } | null;
  /** Apparent, as the picture shows them. */
  elevations: SunMoonElevations | null;
  pollution: ReturnType<typeof useLightPollution>;
  weatherFeed: ReturnType<typeof useWeather>;
  freshSnow: FreshSnow | null;
  snow: SnowReport | null;
  season: SeasonReport | null;
  swell: SwellReport | null;
  fov: { horizontal: number; vertical: number };
  /** "详细数值" is on. */
  detailed: boolean;
}) {
  const artificialMcd = pollution.phase === "ready" ? pollution.sample?.artificialMcd : undefined;
  return (
    <>
      <section className="info-section">
        <p className="preview-lighting" aria-label={t("预览光照状态")}>
          <strong>{t(phase)}</strong>
          {skyNote && (
            <span className="sky-appearance" role="status">
              {t(" · ")}{t(skyNote)}
            </span>
          )}
          <Detail>{t("太阳高度 ")}{t(sunElevation.toFixed(1))}°</Detail>
          {sunElevation < -6 && moon && (
            <span className="preview-moonlight">
              {t(moon.elevation > 0
                ? `月亮在地平线上，亮面 ${(moon.illuminatedFraction * 100).toFixed(0)}%`
                : "月亮在地平线下，无月光")}
              <Detail>{t("月亮亮面 ")}{t((moon.illuminatedFraction * 100).toFixed(0))}{t("% · 高度")}{t(" ")}
                {t(moon.elevation.toFixed(1))}°
              </Detail>
            </span>
          )}
        </p>
      </section>
      <section className="info-section environment-section">
        <EnvironmentSettings plan={plan} update={update} elevations={elevations} autoSource={weatherFeed.autoSource}>
          {t({
            pollution: (
              <div className="pollution-readout" aria-label={t("当地光污染数据")}>
                <p>
                  {t(pollution.phase === "off"
                    ? "当地光污染已关闭"
                    : pollution.phase === "ready"
                      ? <>
                          {t(pollutionLevel(artificialMcd!))}
                          <Detail>{t(pollution.year)}{t(" 天顶人工亮度 ≈ ")}{t(artificialMcd!.toFixed(3))} mcd/m²</Detail>
                        </>
                      : pollution.phase === "loading"
                        ? "正在读取当地光污染，效果待应用"
                        : pollution.message)}
                </p>
                {pollution.phase === "error" && (
                  <button type="button" onClick={pollution.retry}>{t("重试光污染数据")}</button>
                )}
              </div>
            ),
            weather: <WeatherReadout feed={weatherFeed} plan={plan} freshSnow={freshSnow} update={update} detailed={detailed} />,
          })}
        </EnvironmentSettings>
        {snow && <p className="weather-source" data-snow>{t(snowNote(snow, plan.timeZone))}{t("；雪深来自")}{" "}<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></p>}
        {season && <p className="weather-source" data-season>{t(seasonNote(season, plan.timeZone))}</p>}
        {swell && <p className="weather-source" data-swell>{message("涌浪高 {0} m，周期 {1} 秒，从{2}方传来，取自外海的预报，港湾之内会小得多；波浪与白沫的形状是示意，不可据此判断岸边是否安全", [swell.height.toFixed(1), swell.period, t(compassDirection(swell.from))])}{t("；数据来自 ")}<a href="https://open-meteo.com/en/docs/marine-weather-api" target="_blank" rel="noreferrer">Open-Meteo · E.U. Copernicus Marine Service</a></p>}
        <OpenMeteoUsage active={!!plan.weather || !!plan.layers.tides} />
      </section>
      <section className="info-section info-detail-section">
        <h3>{t("取景参数")}</h3>
        <div className="preview-readout info-detail">
          <span>{t("方位 ")}<strong>{t(plan.azimuth.toFixed(1))}°</strong>
          </span>
          <span>{t("俯仰 ")}<strong>{t(plan.pitch.toFixed(1))}°</strong>
          </span>
          <span>{t("水平视场 ")}<strong>{t(fov.horizontal.toFixed(1))}°</strong>
          </span>
          <span>{t("垂直视场 ")}<strong>{t(fov.vertical.toFixed(1))}°</strong>
          </span>
        </div>
      </section>
    </>
  );
}
