import type { SceneState, SceneStore } from "keshiki-engine/state/scene";

/** The library takes any store with this shape; the preview needs no state library for one scene. */
export function createSceneStore(initial: SceneState): SceneStore {
  let state = initial;
  const listeners = new Set<Parameters<SceneStore["subscribe"]>[0]>();
  return {
    getState: () => state,
    setState(change) {
      const previous = state, patch = typeof change === "function" ? change(state) : change;
      if (patch === state) return;
      state = { ...state, ...patch };
      // A listener may change the state again; the ones after it get the newest.
      listeners.forEach((listener) => listener(state, previous));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
