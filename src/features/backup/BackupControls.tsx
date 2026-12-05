import type { KeyboardInfo } from "@/lib/keyboard/protocol";
import { BackupIcon, RestoreIcon, WarningIcon } from "@/components/icons";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui";
import { getLang, t, useLang } from "@/i18n";
import type { PendingRestore } from "./useBackup";

interface Props {
  busy: boolean;
  info: KeyboardInfo;
  pending: PendingRestore | null;
  onBackup: () => void;
  onRestore: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/** The Backup / Restore buttons, and the confirmation shown before a restore. */
export function BackupControls({ busy, info, pending, onBackup, onRestore, onConfirm, onCancel }: Props) {
  useLang();
  return (
    <>
      <div className="flex gap-2">
        <Button onClick={onBackup} disabled={busy} title={t("backup.backupHint")}>
          <BackupIcon />
          {t("backup.backup")}
        </Button>
        <Button onClick={onRestore} disabled={busy} title={t("backup.restoreHint")}>
          <RestoreIcon />
          {t("backup.restore")}
        </Button>
      </div>
      {pending && <RestoreDialog pending={pending} info={info} onConfirm={onConfirm} onCancel={onCancel} />}
    </>
  );
}

function RestoreDialog({ pending, info, onConfirm, onCancel }: { pending: PendingRestore; info: KeyboardInfo; onConfirm: () => void; onCancel: () => void }) {
  const { backup, warnings } = pending;
  const created = backup.createdAt ? new Date(backup.createdAt) : null;
  const date =
    created && !Number.isNaN(created.getTime())
      ? created.toLocaleString(getLang() === "id" ? "id-ID" : "en-GB", { dateStyle: "medium", timeStyle: "short" })
      : "?";
  const items = [
    t("backup.confirmKeymap", { n: Math.min(backup.keymap.length, info.layerCount) }),
    backup.layoutOptions !== null && t("backup.confirmLayout"),
    backup.lighting.length > 0 && t("backup.confirmLighting", { n: backup.lighting.length }),
    backup.macros && info.macroCount > 0 && t("backup.confirmMacros"),
  ].filter(Boolean) as string[];

  return (
    <ConfirmDialog
      title={t("backup.confirmTitle")}
      confirmLabel={t("backup.confirm")}
      cancelLabel={t("backup.cancel")}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>{t("backup.confirmIntro", { name: backup.keyboard.name, date })}</p>
      <ul className="list-disc pl-5 font-bold">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {warnings.map((w) => (
        <p key={w} className="rounded-lg border-2 border-mustard bg-mustard/20 px-3 py-2 text-xs font-bold">
          {w}
        </p>
      ))}
      <p className="flex gap-2 text-xs font-semibold text-ink-soft">
        <WarningIcon className="mt-px" />
        {t("backup.confirmWarning")}
      </p>
    </ConfirmDialog>
  );
}
