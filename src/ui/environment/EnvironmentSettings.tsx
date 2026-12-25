import { message, t } from "../../domain/i18n/locale";
import type { ReactNode } from "react";
import type { ShootingPlan } from "../../domain/core/plan";
import type { SunMoonElevations } from "../../domain/environment/sky-arcs";
import { weatherModels } from "../../domain/environment/weather";
import type { WeatherModel } from "../../domain/environment/weather";
import { Icon } from "../common/Icon";
import { SkyArcs } from "./SkyArcs";

/**
 * Environment switches inside the "光照与环境" group: light pollution and the
 * weather effect, each followed by its conclusion, the places of a rainbow and
 * halo, then the forecast model and the refraction model.
 */
export function EnvironmentSettings({ plan, update, children, elevations, autoSource = null }: {
  plan: ShootingPlan;
  update: (patch: Partial<ShootingPlan>) => void;
  children: { pollution: ReactNode; weather: ReactNode };
  /** Of the Sun and Moon; null when they could not be computed. */
  elevations: SunMoonElevations | null;
  /** The model "自动匹配" uses at the shooting hour, while weather is on and it is chosen. */
  autoSource?: { phase: "loading" | "ready" | "error"; label: string | null } | null;
}) {
  const autoNote = !autoSource ? ""
    : autoSource.phase === "loading" ? t("（识别来源中）")
      : autoSource.phase === "error" ? t("（来源未知）")
        : message("（{0}）", [t(autoSource.label ?? "来源未能确定")]);
  return <div className="environment-settings">
    <div className="environment-row">
      <label className="subsetting-toggle layer-toggle">
        <span><Icon name="light" size={15} />{t("光污染")}</span>
        <input type="checkbox" role="switch" aria-label={t("当地光污染")} checked={!!plan.lightPollution}
          onChange={() => update({ lightPollution: !plan.lightPollution })} />
      </label>
      {t(children.pollution)}
    </div>
    <div className="environment-row">
      <label className="subsetting-toggle layer-toggle">
        <span><Icon name="cloud" size={15} />{t("天气效果")}</span>
        <input type="checkbox" role="switch" aria-label={t("天气效果")} checked={!!plan.weather}
          onChange={() => update({ weather: !plan.weather })} />
      </label>
      {t(children.weather)}
    </div>
    <SkyArcs plan={plan} update={update} elevations={elevations} />
    <div className="environment-selects">
      <label className="environment-model"
        title={t("自动匹配由 Open-Meteo 按地区选用当地最合适的模型（如日本使用日本气象厅 JMA 模型），该模型不提供的变量（如能见度）取自其他模型；其余为单一全球模型，结果可能明显不同。")}>
        <span>{t("预测模型")}</span>
        <select aria-label={t("天气预测模型")} value={plan.weatherModel ?? "best_match"}
          onChange={event => update({ weatherModel: event.target.value as WeatherModel })}>
          {Object.entries(weatherModels).map(([id, name]) =>
            <option key={id} value={id}>{t(name)}{id === "best_match" && autoNote}</option>)}
        </select>
      </label>
      <label className="environment-model" title={t("标准折射取标准大气，按机位海拔减弱，同时抬升天体与远处的地面；无折射显示几何位置")}>
        <span>{t("大气折射")}</span>
        <select aria-label={t("大气折射模型")} value={plan.refraction}
          onChange={event => update({ refraction: event.target.value as ShootingPlan["refraction"] })}>
          <option value="standard">{t("标准折射 · 按机位海拔")}</option>
          <option value="none">{t("无折射 · 几何位置")}</option>
        </select>
      </label>
    </div>
  </div>;
}
