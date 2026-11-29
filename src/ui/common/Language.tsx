import { useState, useSyncExternalStore } from "react";
import { getLocale, isLocale, preferredLocale, setLocale, subscribeLocale, t } from "../../domain/i18n/locale";
import type { Locale } from "../../domain/i18n/locale";

const languageKey = "tamatamatori.language";
let startupError = false;
export const useLocale = () => useSyncExternalStore(subscribeLocale, getLocale, getLocale);

export function readLanguage(storage: Pick<Storage, "getItem"> | null, languages: readonly string[]): Locale {
  try { const saved = storage?.getItem(languageKey); if (isLocale(saved)) return saved; } catch { /* Browser preference is optional. */ }
  return preferredLocale(languages);
}
export async function initializeLanguage() {
  let storage: Storage | null = null;
  try { storage = window.localStorage; } catch { /* In-memory language still works. */ }
  try { await setLocale(readLanguage(storage, navigator.languages ?? [navigator.language])); }
  catch { startupError = true; }
}

export function Language() {
  const locale = useLocale();
  const [pending, setPending] = useState(false), [error, setError] = useState(startupError);
  return <span className="language-control">
    <select aria-label={t("语言")} title={t("语言")} value={locale} disabled={pending} onChange={async event => {
      const next = event.target.value;
      if (!isLocale(next)) return;
      setPending(true); setError(false);
      try {
        if (await setLocale(next)) {
          try { window.localStorage.setItem(languageKey, next); } catch { /* Keep this session's language. */ }
        }
      } catch { setError(true); }
      finally { setPending(false); }
    }}>
      <option value="zh-CN" lang="zh-CN">简体中文</option>
      <option value="en" lang="en">English</option>
      <option value="ja" lang="ja">日本語</option>
    </select>
    {pending && <span className="sr-only" role="status">{t("正在切换语言…")}</span>}
    {error && <span className="language-error" role="alert">{t("语言切换失败，请重试。")}</span>}
  </span>;
}
