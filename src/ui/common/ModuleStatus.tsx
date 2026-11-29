import { t, message } from "../../domain/i18n/locale";
import type { ModuleLoad } from "./lazy-module";

/** Where a part read on first use is still loading, or failed and can be tried again. */
export function ModuleStatus({ load, name }: { load: ModuleLoad<unknown>; name: string }) {
  if (load.phase === "failed")
    return (
      <p className="module-status is-error" role="alert">
        {message("{0}读取失败：{1}", [t(name), t(load.message || "未知原因")])}
        <button type="button" onClick={load.retry}>{t("重试")}</button>
      </p>
    );
  return <p className="module-status" role="status">{message("{0}读取中…", [t(name)])}</p>;
}
