import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { DeviceInfo, KeyboardInfo } from "@/lib/keyboard/protocol";
import { Backup, backupFileName, checkRestore, createBackup, parseBackup, restoreBackup, serializeBackup } from "@/lib/keyboard/backup";
import { resetLightingSession, settle } from "@/lib/lighting/session";
import { t } from "@/i18n";
import type { Run, SetStatus } from "@/app/useStatus";
import type { KeymapState } from "@/features/keymap/useKeymap";

interface Options {
  connected: DeviceInfo | null;
  info: KeyboardInfo | null;
  km: KeymapState;
  run: Run;
  setStatus: SetStatus;
  /** Called after a restore so screens showing keyboard state can reload it. */
  onRestored: () => void;
}

export interface PendingRestore {
  backup: Backup;
  warnings: string[];
}

/** Backup to a file, and restore from one after the user confirms. */
export function useBackup({ connected, info, km, run, setStatus, onRestored }: Options) {
  const [pending, setPending] = useState<PendingRestore | null>(null);

  const backup = () =>
    run(() => t("backup.creating"), async () => {
      if (!connected || !info) return;
      const matrix = km.backupMatrix;
      if (!matrix) throw new Error(t("backup.needKeymap"));
      const data = await createBackup({ device: connected, info, ...matrix });
      // The native Save dialog runs in Rust; it returns the file name, or null if cancelled.
      const file = await invoke<string | null>("backup_save", { json: serializeBackup(data), fileName: backupFileName(data) });
      setStatus(() => (file ? t("backup.saved", { file }) : t("backup.cancelled")));
    });

  /** Picks a file and checks it; the restore itself waits for confirmRestore(). */
  const openRestore = () =>
    run(() => t("backup.opening"), async () => {
      if (!connected || !info) return;
      const text = await invoke<string | null>("backup_open");
      if (text === null) {
        setStatus(() => t("backup.cancelled"));
        return;
      }
      const data = parseBackup(text);
      const { errors, warnings } = checkRestore(data, { device: connected, info, matrix: km.definition?.matrix ?? null });
      if (errors.length) throw new Error(errors.join(" "));
      setStatus(() => t("backup.confirmTitle"));
      setPending({ backup: data, warnings });
    });

  const confirmRestore = () => {
    const job = pending;
    setPending(null);
    if (!job || !info) return;
    run(() => t("backup.restoring", { percent: 0 }), async () => {
      // Unsaved lighting changes would race with the restore: drop them first.
      await settle(undefined, { drop: true });
      const result = await restoreBackup(job.backup, info, (done, total) =>
        setStatus(() => t("backup.restoring", { percent: Math.round((done / total) * 100) })),
      );
      // The keyboard changed underneath us: forget cached lighting and re-read the keymap.
      resetLightingSession();
      await km.reload(info.layerCount, job.backup.matrix);
      onRestored();
      const yesNo = (b: boolean) => (b ? t("backup.yes") : t("backup.no"));
      setStatus(() =>
        result.skipped.length
          ? t("backup.restoredSkipped", { parts: result.skipped.join(", ") })
          : t("backup.restored", { layers: result.layers, lighting: yesNo(result.lightingChannels > 0), macros: yesNo(result.macros) }),
      );
    });
  };

  const cancelRestore = () => {
    setPending(null);
    setStatus(() => t("backup.cancelled"));
  };

  return { backup, openRestore, pending, confirmRestore, cancelRestore };
}
