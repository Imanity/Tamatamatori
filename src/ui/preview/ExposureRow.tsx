import { t } from "../../domain/i18n/locale";
import { apertures, isos, shutterSpeeds, shutterText, usualExposure, whiteBalances, exposureLimits, initialExposure } from "../../domain/core/exposure";
import type { Exposure } from "../../domain/core/exposure";
import type { ShootingPlan } from "../../domain/core/plan";
import { solarPosition } from "../../domain/sun-moon/solar";
import { Choice, Segmented } from "../common/controls";

type Update = (patch: Partial<ShootingPlan>) => void;

const viewings = [
  { id: "eye", name: "肉眼", note: "模拟站在机位、经镜头取景看到的样子" },
  { id: "camera", name: "相机", note: "模拟按下快门得到的照片" },
] as const;
/** What the preview imitates. */
export const ViewingSwitch = ({ plan, update }: { plan: ShootingPlan; update: Update }) =>
  <Segmented className="viewing-switch" label="观看方式" options={viewings} value={plan.viewing} onChange={(viewing) => update({ viewing })} />;

const bodies = [
  { id: "stock", name: "普通", note: "未改装的相机挡掉了大部分 Hα 红光，红色星云很暗。" },
  { id: "ha-modified", name: "改机", note: "换掉红外截止滤镜，红色星云约亮一倍半。" },
  { id: "narrowband", name: "窄带", note: "改机照片叠加 7 nm Hα 滤镜的照片，须后期合成。" },
] as const;
const modes = [{ id: "auto", name: "自动曝光" }, { id: "manual", name: "手动" }] as const;
const AUTO = 0;
/** The Sun low enough for the eye to turn to the dark. */
const DARK_ELEVATION = -6;
const stops = (value: number) => `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(1)} EV`;

/** Below the lens: what only a camera has, or a word on what the eye sees. */
export function ExposureRow({ plan, update }: { plan: ShootingPlan; update: Update }) {
  const { exposure } = plan;
  const change = (part: Partial<Exposure>) => update({ exposure: { ...exposure, ...part } });
  // Settings nobody has touched start from what the light calls for.
  const untouched = (["shutter", "aperture", "iso"] as const).every((key) => exposure[key] === initialExposure[key]);
  const byHand = () => change({ manual: true, ...(untouched ? usualExposure(solarPosition(plan).elevation) : {}) });
  if (plan.viewing === "eye")
    return (
      <p className="exposure-row viewing-note">
        {t(solarPosition(plan).elevation > DARK_ELEVATION ? "模拟双眼看到的景象，明暗随环境自动适应。" : "模拟暗适应后的双眼：只显示看得见的星，暗处几乎没有颜色，星光闪烁为示意。")}{" "}
        {t("曝光、白平衡与相机类型在「相机」下调整。")}
      </p>
    );
  const [lowest, highest] = exposureLimits.compensation;
  return (
    <div className="exposure-row" role="group" aria-label={t("曝光与相机")}>
      <Segmented label="曝光方式" options={modes} value={exposure.manual ? "manual" : "auto"}
        onChange={(mode) => (mode === "manual" ? byHand() : change({ manual: false }))} />
      {exposure.manual ? <>
        <Choice label="快门" options={shutterSpeeds} value={exposure.shutter} format={shutterText} onChange={(shutter) => change({ shutter })} />
        <Choice label="光圈" options={apertures} value={exposure.aperture} format={(value) => `f/${value}`} onChange={(aperture) => change({ aperture })} />
        <Choice label="ISO" options={isos} value={exposure.iso} format={String} onChange={(iso) => change({ iso })} />
      </> : (
        <label className="compensation">
          <span>{t("曝光补偿")}</span>
          <input type="range" aria-label={t("曝光补偿")} min={lowest} max={highest} step={0.1} value={exposure.compensation}
            aria-valuetext={stops(exposure.compensation)} onChange={(event) => change({ compensation: Number(event.target.value) })}
            onDoubleClick={() => change({ compensation: 0 })} title={t("双击归零")} />
          <output>{stops(exposure.compensation)}</output>
        </label>
      )}
      <Choice label="白平衡" options={[AUTO, ...whiteBalances]} value={plan.whiteBalance ?? AUTO}
        format={(value) => (value === AUTO ? "自动" : `${value} K`)} onChange={(value) => update({ whiteBalance: value === AUTO ? null : value })} />
      <Segmented className="camera-body" label="相机类型" options={bodies} value={plan.cameraResponse} onChange={(cameraResponse) => update({ cameraResponse })} />
    </div>
  );
}
