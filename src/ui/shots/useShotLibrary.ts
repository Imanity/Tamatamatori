import { useEffect, useRef, useState } from "react";
import {
  browserStorage,
  newShotId,
  readLibrary,
  writeLibrary,
  SHOT_LIBRARY_KEY,
  SHOT_LIBRARY_LIMIT,
} from "../../domain/shots/shot-library";
import type { SavedShot, ShotLibrary } from "../../domain/shots/shot-library";
import type { Shot } from "../../domain/shots/shot";
import { LOCAL_MODE, localJson } from "../../io/local-client";
import { CLOUD_MODE, CloudError, cloudJson } from "../../io/cloud-client";
const REMOTE_MODE = LOCAL_MODE || CLOUD_MODE;
const backendJson = CLOUD_MODE ? cloudJson : localJson;

// Same-page instances (the shot menu and the 推算 panel's save) re-read after a write; `storage` only fires in other tabs.
const LOCAL_CHANGE = "tamatamatori:shots";

export function useShotLibrary() {
  const [storage] = useState(browserStorage);
  const [library, setLibrary] = useState<ShotLibrary>(() => REMOTE_MODE ? { phase: "unavailable", shots: [], broken: [] } : readLibrary(storage));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(REMOTE_MODE);
  const [busy, setBusy] = useState(false);
  const revision = useRef<number | null>(null);
  const owner = useRef<string | null>(null);
  const alive = useRef(true);
  const pending = useRef(false);
  const latest = useRef(library);
  latest.current = library;
  useEffect(() => {
    alive.current = true;
    let serial = 0;
    const refresh = async () => {
      if (!REMOTE_MODE) { setLibrary(readLibrary(storage)); return; }
      const id = ++serial;
      try {
        const data = await backendJson<{ version: number; revision: number; shots: unknown[]; user?: { id: string } }>("/api/shots");
        if (!alive.current || id !== serial) return;
        if (pending.current) return;
        if (CLOUD_MODE && owner.current !== data.user?.id) { revision.current = null; owner.current = data.user?.id ?? null; }
        if (CLOUD_MODE && !owner.current) throw new CloudError("请先登录后使用云端机位库", 401);
        if (revision.current !== null && data.revision < revision.current) return;
        revision.current = data.revision;
        const next = readLibrary({ getItem: () => JSON.stringify(data) });
        latest.current = next;
        setLibrary(next);
        setError("");
      } catch (cause) {
        if (alive.current && id === serial) {
          if (CLOUD_MODE) {
            revision.current = null;
            if (cause instanceof CloudError && cause.status === 401) { owner.current = null; setLibrary({ phase: "unavailable", shots: [], broken: [] }); }
          }
          setError(`${CLOUD_MODE ? "云端" : "本地"}机位库无法读取：${(cause as Error).message}`);
        }
      } finally { if (alive.current && id === serial) setLoading(false); }
    };
    // Another tab saved or deleted shots.
    const changed = (event: StorageEvent) => {
      if (REMOTE_MODE) return;
      if (event.key === null || event.key === SHOT_LIBRARY_KEY) setLibrary(readLibrary(storage));
    };
    const local = () => { void refresh(); };
    const accountChanged = (event: Event) => {
      if (!CLOUD_MODE || !owner.current || owner.current === (event as CustomEvent<string | null>).detail) return;
      owner.current = null; revision.current = null;
      setLibrary({ phase: "unavailable", shots: [], broken: [] });
      void refresh();
    };
    if (REMOTE_MODE) void refresh();
    const timer = REMOTE_MODE ? window.setInterval(local, 5000) : undefined;
    window.addEventListener("focus", local);
    window.addEventListener("storage", changed);
    window.addEventListener(LOCAL_CHANGE, local);
    window.addEventListener("tamatamatori:account", accountChanged);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", local);
      window.removeEventListener("storage", changed);
      window.removeEventListener(LOCAL_CHANGE, local);
      window.removeEventListener("tamatamatori:account", accountChanged);
    };
  }, [storage]);
  const commit = async (next: ShotLibrary) => {
    if (pending.current) return false;
    if (REMOTE_MODE && revision.current === null) { setError(CLOUD_MODE ? "云端机位库尚未就绪，请重新读取" : "本地机位库尚未就绪，请重试"); return false; }
    pending.current = true;
    const startedOwner = owner.current;
    setBusy(true);
    try {
      if (REMOTE_MODE) {
        const result = await backendJson<{ revision: number }>("/api/shots", {
          method: "PUT",
          ...(CLOUD_MODE ? { headers: { "X-Tamatamatori-Account": owner.current ?? "" } } : {}),
          body: JSON.stringify({ version: 1, revision: revision.current, shots: [...next.shots, ...next.broken.map((entry) => entry.raw)] }),
        });
        if (CLOUD_MODE && owner.current !== startedOwner) throw new CloudError("登录账号已变化，请重新读取机位库后保存", 409);
        revision.current = result.revision;
      } else writeLibrary(storage, next);
    } catch (cause) {
      if (CLOUD_MODE) revision.current = null;
      setError((cause as Error).message);
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
    latest.current = next;
    setLibrary(next);
    setError("");
    window.dispatchEvent(new Event(LOCAL_CHANGE));
    return true;
  };
  const now = () => new Date().toISOString();
  return {
    library,
    error,
    loading,
    busy,
    writable: !loading && !busy && library.phase === "ready" && (!REMOTE_MODE || revision.current !== null),
    local: LOCAL_MODE,
    cloud: CLOUD_MODE,
    remote: REMOTE_MODE,
    refresh: () => { setError(""); window.dispatchEvent(new Event(LOCAL_CHANGE)); },
    clearError: () => setError(""),
    async saveMany(shots: Shot[]): Promise<SavedShot[] | null> {
      const current = latest.current;
      if (!shots.length || current.shots.length + shots.length > SHOT_LIBRARY_LIMIT) {
        setError(`最多保存 ${SHOT_LIBRARY_LIMIT} 个机位，请先整理机位库`); return null;
      }
      const entries = shots.map(shot => ({ id: newShotId(), createdAt: now(), updatedAt: now(), shot }));
      return await commit({ ...current, shots: [...entries, ...current.shots] }) ? entries : null;
    },
    async importLibrary(text: string) {
      try {
        const value = JSON.parse(text);
        if (value.format !== "tamatamatori.library" || value.version !== 1 || !Array.isArray(value.shots)) throw new Error("不是机位库备份");
        const incoming = readLibrary({ getItem: () => text });
        if (incoming.phase !== "ready") throw new Error("机位库无法读取");
        const current = latest.current;
        const ids = new Set([...current.shots, ...current.broken].map((entry) => entry.id));
        const unseen = (entry: { id: string }) => {
          if (ids.has(entry.id)) return false;
          ids.add(entry.id); return true;
        };
        const shots = incoming.shots.filter(unseen);
        const broken = incoming.broken.filter(unseen);
        if (current.shots.length + shots.length > SHOT_LIBRARY_LIMIT) throw new Error(`最多保存 ${SHOT_LIBRARY_LIMIT} 个机位，请分批整理后导入`);
        return commit({ ...current, shots: [...shots, ...current.shots], broken: [...current.broken, ...broken] });
      } catch (cause) { setError((cause as Error).message); return false; }
    },
    async saveNew(shot: Shot): Promise<SavedShot | null> {
      const current = latest.current;
      if (current.shots.length >= SHOT_LIBRARY_LIMIT) {
        setError(`最多保存 ${SHOT_LIBRARY_LIMIT} 个机位，请先删除不用的机位`);
        return null;
      }
      const entry = { id: newShotId(), createdAt: now(), updatedAt: now(), shot };
      return await commit({ ...current, shots: [entry, ...current.shots] }) ? entry : null;
    },
    /** Replaces the shot and moves it to the top of the list. */
    async update(id: string, shot: Shot) {
      const current = latest.current, entry = current.shots.find((item) => item.id === id);
      if (!entry) return false;
      return commit({
        ...current,
        shots: [{ ...entry, shot, updatedAt: now() }, ...current.shots.filter((item) => item.id !== id)],
      });
    },
    rename(id: string, name: string) {
      const current = latest.current;
      return commit({
        ...current,
        shots: current.shots.map((item) => (item.id === id ? { ...item, shot: { ...item.shot, name } } : item)),
      });
    },
    async remove(id: string) {
      const current = latest.current, index = current.shots.findIndex((item) => item.id === id);
      if (index < 0) return null;
      const entry = current.shots[index];
      return await commit({ ...current, shots: current.shots.filter((item) => item.id !== id) }) ? { entry, index } : null;
    },
    restore(entry: SavedShot, index: number) {
      const current = latest.current, shots = [...current.shots];
      shots.splice(Math.min(index, shots.length), 0, entry);
      return commit({ ...current, shots });
    },
    removeBroken(id: string) {
      const current = latest.current;
      return commit({ ...current, broken: current.broken.filter((item) => item.id !== id) });
    },
    /** Only offered when the stored data cannot be read at all. */
    reset() {
      return commit({ phase: "ready", shots: [], broken: [] });
    },
  };
}
