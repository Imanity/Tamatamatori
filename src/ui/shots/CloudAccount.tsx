import { useEffect, useState } from "react";
import { cloudJson, CloudError } from "../../io/cloud-client";
import type { CloudUser } from "../../io/cloud-client";
import { SHOT_SESSION_KEY } from "../../domain/shots/shot-library";
import { t } from "../../domain/i18n/locale";

export function CloudAccount() {
  const [user, setUser] = useState<CloudUser | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const refresh = () => { void cloudJson<{ user: CloudUser | null }>("/api/session").then(data => {
      if (active) { setUser(data.user); setError(""); window.dispatchEvent(new CustomEvent("tamatamatori:account", { detail: data.user?.id ?? null })); }
    }).catch(cause => { if (active) { if (cause instanceof CloudError && cause.status === 401) { setUser(null); window.dispatchEvent(new CustomEvent("tamatamatori:account", { detail: null })); } setError("账号状态暂不可用"); } }).finally(() => { if (active) setLoading(false); }); };
    refresh(); window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, []);
  return <details className="cloud-account">
    <summary>{loading ? t("正在确认账号…") : user ? user.displayName : t("登录")}</summary>
    <div className="cloud-account-panel">
      {user && <><strong>{user.displayName}</strong><span>{user.email}</span><p>{t("机位保存在当前账号的云端机位库")}</p></>}
      {error && <p role="alert">{t(error)}</p>}
      <a href={user ? "/signout-with-chatgpt?return_to=%2F" : "/signin-with-chatgpt?return_to=%2F"} target="_top" onClick={() => {
        if (user) { window.dispatchEvent(new CustomEvent("tamatamatori:account", { detail: null })); try { window.localStorage.removeItem(SHOT_SESSION_KEY); } catch { /* optional working state */ } }
      }}>{t(user ? "退出登录" : "使用 ChatGPT 登录")}</a>
    </div>
  </details>;
}
