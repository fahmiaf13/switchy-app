import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { relaunch } from "@tauri-apps/plugin-process";
import { Update, check } from "@tauri-apps/plugin-updater";
import { hasUnsavedLighting, revertAllLighting } from "@/lib/lighting/session";
import { errorMessage } from "@/lib/format";

/** Wait after start-up before the automatic check, so it doesn't slow down launch. */
const AUTO_CHECK_DELAY_MS = 4000;

export type UpdateState =
  | { kind: "idle" }
  | { kind: "checking"; manual: boolean }
  | { kind: "upToDate" }
  | { kind: "available"; update: Update }
  | { kind: "downloading"; update: Update; done: number; total: number | null }
  | { kind: "installing"; update: Update }
  | { kind: "error"; message: string; update: Update | null };

/**
 * App updates from the latest GitHub release (tauri-plugin-updater).
 * Checks once silently after start-up (release builds only); `checkNow` checks
 * on request and reports "up to date" or errors too.
 */
export function useUpdater() {
  const [state, setState] = useState<UpdateState>({ kind: "idle" });
  const busy = useRef(false);

  const runCheck = useCallback(async (manual: boolean) => {
    if (busy.current || !isTauri()) return;
    busy.current = true;
    setState({ kind: "checking", manual });
    try {
      const update = await check();
      setState(update ? { kind: "available", update } : manual ? { kind: "upToDate" } : { kind: "idle" });
    } catch (e) {
      // Automatic checks fail quietly (offline, no release yet…).
      setState(manual ? { kind: "error", message: errorMessage(e), update: null } : { kind: "idle" });
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const timer = setTimeout(() => void runCheck(false), AUTO_CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [runCheck]);

  const install = useCallback(async (update: Update) => {
    if (busy.current) return;
    busy.current = true;
    try {
      // Same as closing the app: unsaved lighting goes back to how it was.
      if (hasUnsavedLighting()) await revertAllLighting();

      let done = 0;
      let total: number | null = null;
      setState({ kind: "downloading", update, done, total });
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? null;
        else if (event.event === "Progress") done += event.data.chunkLength;
        else if (event.event === "Finished") {
          setState({ kind: "installing", update });
          return;
        }
        setState({ kind: "downloading", update, done, total });
      });
      // On Windows the installer closes the app itself; elsewhere restart it.
      setState({ kind: "installing", update });
      await relaunch();
    } catch (e) {
      setState({ kind: "error", message: errorMessage(e), update });
    } finally {
      busy.current = false;
    }
  }, []);

  /** After "up to date" or an error: back to idle, or to the update that failed to install. */
  const clear = useCallback(
    () => setState((s) => (s.kind === "error" && s.update ? { kind: "available", update: s.update } : { kind: "idle" })),
    [],
  );

  return { state, checkNow: () => runCheck(true), install, clear };
}
