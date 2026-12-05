import { useEffect, useId, useState } from "react";
import { AlertIcon, CheckIcon, LoaderIcon, UpdateIcon } from "@/components/icons";
import { Button, Muted } from "@/components/ui";
import { megabytes } from "@/lib/format";
import { hasUnsavedLighting } from "@/lib/lighting/session";
import { t } from "@/i18n";
import { UpdateState, useUpdater } from "./useUpdater";

/**
 * Header control for app updates: a quiet "check for updates" button, which
 * turns into a highlighted "Update vX.Y.Z" button when a new version exists.
 * Both open a dialog with the release notes, download progress and restart.
 */
export function UpdateControl() {
  const { state, checkNow, install, clear } = useUpdater();
  const [open, setOpen] = useState(false);

  // A manual check always ends in the dialog (new version, up to date or error).
  const [awaitingManual, setAwaitingManual] = useState(false);
  useEffect(() => {
    if (awaitingManual && state.kind !== "checking") {
      setAwaitingManual(false);
      setOpen(true);
    }
  }, [awaitingManual, state.kind]);

  const working = state.kind === "downloading" || state.kind === "installing";
  const close = () => {
    if (working) return;
    setOpen(false);
    if (state.kind === "upToDate" || state.kind === "error") clear();
  };

  const onCheck = () => {
    setAwaitingManual(true);
    void checkNow();
  };

  const update = "update" in state ? state.update : null;

  return (
    <>
      {update && state.kind !== "error" ? (
        // A new version: highlighted, with a pulsing dot so it gets noticed.
        <Button variant="primary" onClick={() => setOpen(true)} className="relative h-8 px-2.5 py-0 text-xs">
          <UpdateIcon />
          {t("update.button", { version: update.version })}
          <span aria-hidden className="absolute -top-1 -right-1 flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-tomato opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full border border-ink bg-tomato" />
          </span>
        </Button>
      ) : (
        // Same raised look and size as the language buttons beside it.
        <Button onClick={onCheck} disabled={state.kind === "checking"} className="h-8 px-2.5 py-0 text-xs">
          {state.kind === "checking" ? <LoaderIcon /> : <UpdateIcon />}
          {state.kind === "checking" ? t("update.checking") : t("update.check")}
        </Button>
      )}

      {open && state.kind !== "idle" && state.kind !== "checking" && (
        <UpdateDialog state={state} onClose={close} onInstall={() => update && void install(update)} working={working} />
      )}
    </>
  );
}

interface DialogProps {
  state: Exclude<UpdateState, { kind: "idle" } | { kind: "checking" }>;
  working: boolean;
  onClose: () => void;
  onInstall: () => void;
}

function UpdateDialog({ state, working, onClose, onInstall }: DialogProps) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title =
    state.kind === "upToDate"
      ? t("update.upToDateTitle")
      : state.kind === "error"
        ? t("update.errorTitle")
        : t("update.availableTitle");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-pop-in flex w-full max-w-md flex-col gap-4 rounded-2xl border-[3px] border-ink bg-paper p-6 shadow-pop-lg"
      >
        <h2 id={titleId} className="flex items-center gap-2 text-lg font-black tracking-tight">
          {state.kind === "upToDate" ? (
            <CheckIcon className="size-5" />
          ) : state.kind === "error" ? (
            <AlertIcon className="size-5 text-tomato" />
          ) : (
            <UpdateIcon className="size-5" />
          )}
          {title}
        </h2>

        <div className="flex flex-col gap-3 text-sm">
          {state.kind === "upToDate" && <p>{t("update.upToDate", { version: __APP_VERSION__ })}</p>}

          {state.kind === "error" && (
            <>
              <p>{t(state.update ? "update.installFailed" : "update.checkFailed")}</p>
              <p className="rounded-lg bg-cream-200 px-3 py-2 font-mono text-xs break-words">{state.message}</p>
            </>
          )}

          {(state.kind === "available" || state.kind === "downloading" || state.kind === "installing") && (
            <>
              <p>{t("update.available", { version: state.update.version, current: __APP_VERSION__ })}</p>
              {releaseNotes(state.update.body).length > 0 && (
                <div className="max-h-48 overflow-y-auto scroll-slim rounded-lg border-2 border-ink/15 bg-white px-3 py-2">
                  <Muted className="mb-1 block text-xs font-extrabold uppercase">{t("update.notes")}</Muted>
                  <ReleaseNotes blocks={releaseNotes(state.update.body)} />
                </div>
              )}
              {state.kind === "available" && (
                <Muted className="text-xs">
                  {t("update.restartNote")}
                  {hasUnsavedLighting() && ` ${t("update.unsavedLighting")}`}
                </Muted>
              )}
              {state.kind !== "available" && <Progress state={state} />}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2">
          {state.kind === "available" ? (
            <>
              <Button onClick={onClose}>{t("update.later")}</Button>
              <Button variant="primary" onClick={onInstall} autoFocus>
                {t("update.install")}
              </Button>
            </>
          ) : (
            <Button variant={working ? "default" : "primary"} onClick={onClose} disabled={working} autoFocus={!working}>
              {t("update.close")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

type NotesBlock = { kind: "heading" | "text"; text: string } | { kind: "list"; items: string[] };

/**
 * The release description as simple blocks. Only the part above the first
 * "---" line is shown (below it are download instructions for the website);
 * "### Title" becomes a heading, "- item" a list, links and ** are dropped.
 * See scripts/release-notes.mjs for what the notes look like.
 */
export function releaseNotes(body: string | undefined): NotesBlock[] {
  const lines = (body ?? "").split(/\r?\n/);
  const end = lines.findIndex((l) => /^\s*-{3,}\s*$/.test(l));
  const blocks: NotesBlock[] = [];
  for (const raw of end < 0 ? lines : lines.slice(0, end)) {
    const line = raw.trim();
    if (!line || /^\*\*Full changelog/i.test(line)) continue;
    const clean = (s: string) => s.replace(/\*\*/g, "").replace(/`/g, "");
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const item = /^[-*]\s+(.*)$/.exec(line);
    const last = blocks[blocks.length - 1];
    if (heading) blocks.push({ kind: "heading", text: clean(heading[1]) });
    else if (item && last?.kind === "list") last.items.push(clean(item[1]));
    else if (item) blocks.push({ kind: "list", items: [clean(item[1])] });
    else blocks.push({ kind: "text", text: clean(line) });
  }
  return blocks;
}

function ReleaseNotes({ blocks }: { blocks: NotesBlock[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {blocks.map((b, i) =>
        b.kind === "heading" ? (
          <p key={i} className="mt-1 font-black first:mt-0">
            {b.text}
          </p>
        ) : b.kind === "list" ? (
          <ul key={i} className="flex list-disc flex-col gap-0.5 pl-5">
            {b.items.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}

function Progress({ state }: { state: Extract<UpdateState, { kind: "downloading" } | { kind: "installing" }> }) {
  const installing = state.kind === "installing";
  const pct = installing ? 100 : state.total ? Math.min(100, (state.done / state.total) * 100) : null;
  return (
    <div className="flex flex-col gap-1.5" role="status">
      <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-cream-200">
        <div
          className="h-full bg-mustard transition-[width] duration-200"
          style={{ width: pct === null ? "35%" : `${pct}%` }}
        />
      </div>
      <Muted className="flex items-center gap-1.5 text-xs">
        <LoaderIcon />
        {installing
          ? t("update.installing")
          : state.total
            ? t("update.downloadingOf", { done: megabytes(state.done), total: megabytes(state.total) })
            : t("update.downloading", { done: megabytes(state.done) })}
      </Muted>
    </div>
  );
}
