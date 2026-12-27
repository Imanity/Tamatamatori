import { t } from "../../domain/i18n/locale";
import { useRef, useState } from "react";
import { Icon } from "../common/Icon";
import { lazyModule, useLazyModule } from "../common/lazy-module";
import { ModuleStatus } from "../common/ModuleStatus";

// The sources list is read when the dialog is first opened.
const aboutSources = lazyModule(() => import("./AboutSources"));

export function About() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const sources = useLazyModule(aboutSources, opened);

  return (
    <>
      <button
        className="about-button"
        type="button"
        aria-label={t("关于 Tamatamatori")}
        aria-haspopup="dialog"
        aria-controls="about-dialog"
        title={t("版权、许可与数据来源")}
        onClick={() => {
          setOpened(true);
          dialog.current?.showModal();
        }}
      >
        <Icon name="info" size={16} />
        About
      </button>
      <dialog
        id="about-dialog"
        className="about-dialog"
        aria-labelledby="about-title"
        aria-describedby="about-description"
        ref={dialog}
      >
        <header className="about-header">
          <div>
            <span className="eyebrow">ABOUT TAMATAMATORI</span>
            <h2 id="about-title">{t("关于与版权")}</h2>
          </div>
          <button
            className="reset-button"
            type="button"
            autoFocus
            onClick={() => dialog.current?.close()}
          >{t("关闭")}</button>
        </header>
        <div className="about-body">
          <p id="about-description">{t("Tamatamatori 是基于地理与天文数据的摄影构图模拟工具。以下汇集应用使用的数据、影像与开源软件来源。")}</p>
          <p id="about-licence">
            <a href="https://github.com/Imanity/Tamatamatori" target="_blank" rel="noreferrer">© 2026 Imanity · {t("源代码")}</a>
            {" · "}
            <a href="https://github.com/Imanity/Tamatamatori/blob/main/LICENSE" target="_blank" rel="noreferrer">PolyForm Noncommercial 1.0.0</a>
            {" · "}
            {t("仅限非商业使用，须署名；不附带任何担保。数据各依原许可证。")}
          </p>
          {/* The notice KeshikiEngine's licence requires, word for word (its NOTICE). */}
          <p id="about-engine" lang="en">
            Powered by <a href="https://github.com/Imanity/KeshikiEngine" target="_blank" rel="noreferrer">KeshikiEngine</a>, Copyright (C) 2026 Imanity,{" "}
            <a href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noreferrer">PolyForm Noncommercial 1.0.0</a>
          </p>
          <p id="about-sponsor">
            <a href="https://github.com/sponsors/Imanity" target="_blank" rel="noreferrer">{t("在 GitHub 上赞助本项目")}</a>
            {" · "}
            {t("自愿赞助，不附带回报，也不改变许可证。")}
          </p>
          {opened && (sources.module ? <sources.module.AboutSources /> : <ModuleStatus load={sources} name={t("来源列表")} />)}
        </div>
      </dialog>
    </>
  );
}
