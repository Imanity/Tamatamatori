import { t } from "../../domain/i18n/locale";
import { useRef, useState } from "react";
import { readLibrary, browserStorage, SHOT_LIBRARY_KEY } from "../../domain/shots/shot-library";
import type { useShotLibrary } from "./useShotLibrary";

export function LibraryTransfer({ store }: { store: ReturnType<typeof useShotLibrary> }) {
  const file = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");
  const exportLibrary = () => {
    const data = { format: "tamatamatori.library", version: 1, shots: [...store.library.shots, ...store.library.broken.map((entry) => entry.raw)] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "tamatamatori-library.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const showImport = (value: string) => {
        const parsed = JSON.parse(value);
        if (parsed.format !== "tamatamatori.library" || parsed.version !== 1 || !Array.isArray(parsed.shots)) throw new Error("不是机位库备份");
        const library = readLibrary({ getItem: () => value });
        if (library.phase !== "ready") throw new Error("机位库无法读取");
        const ids = new Set(store.library.shots.map((entry) => entry.id));
        const duplicates = library.shots.filter((entry) => ids.has(entry.id)).length;
        setText(value); setError("");
        setSummary(`${library.shots.length} 个可读机位，其中 ${duplicates} 个已有相同 id，将保留现有条目；${library.broken.length} 个无法读取的条目将保留以便恢复。`);
        dialog.current?.showModal();
  };
  const browserLibrary = store.cloud ? readLibrary(browserStorage()) : null;
  return <>
    {browserLibrary && browserLibrary.phase === "ready" && (browserLibrary.shots.length + browserLibrary.broken.length > 0) && <button type="button" disabled={!store.writable} onClick={() => {
      try { const raw = JSON.parse(browserStorage()?.getItem(SHOT_LIBRARY_KEY) ?? "null"); showImport(JSON.stringify({ ...raw, format: "tamatamatori.library" })); }
      catch (cause) { setError((cause as Error).message); }
    }}>{t("合并此浏览器的机位")}</button>}
    <button type="button" disabled={!store.writable} onClick={exportLibrary}>{t("导出机位库")}</button>
    <button type="button" disabled={!store.writable} onClick={() => file.current?.click()}>{t("导入机位库")}</button>
    <input ref={file} type="file" accept="application/json,.json" hidden aria-label={t("机位库文件")} onChange={async (event) => {
      const selected = event.target.files?.[0]; event.target.value = "";
      if (!selected) return;
      try {
        if (selected.size > 8_000_000) throw new Error("文件超过 8 MB");
        showImport(await selected.text());
      } catch (cause) { setError((cause as Error).message); }
    }} />
    {error && <p role="alert">{t(error)}</p>}
    <dialog ref={dialog} className="shot-dialog" aria-label={t("导入机位库")}>
      <header className="about-header"><h2>{t("导入机位库")}</h2><button type="button" onClick={() => dialog.current?.close()}>{t("关闭")}</button></header>
      <div className="about-body"><p>{t(summary)}</p><p>{t("导入会合并到当前机位库，不覆盖已有的相同 id。")}</p>{store.error && <p role="alert">{t(store.error)}</p>}</div>
      <footer className="shot-dialog-footer"><button type="button" disabled={!store.writable} onClick={async () => { if (await store.importLibrary(text)) dialog.current?.close(); }}>{t("合并导入")}</button></footer>
    </dialog>
  </>;
}
