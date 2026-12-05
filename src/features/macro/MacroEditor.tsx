import { useEffect, useMemo, useState } from "react";
import * as keyboard from "@/lib/keyboard/protocol";
import { decodeMacro, encodeMacro, splitMacroBuffer } from "@/lib/keyboard/macro";
import { Badge, Button, CardTitle, Muted, cx } from "@/components/ui";
import { Message, t, useLang } from "@/i18n";
import { ChevronIcon, Dot, RefreshIcon, SaveIcon } from "@/components/icons";
import { errorMessage } from "@/lib/format";

interface Props {
  count: number;
  onStatus: (msg: Message) => void;
}


const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="rounded-md border border-ink/30 bg-cream-200 px-1.5 py-0.5 font-mono text-xs">{children}</code>
);

export function MacroEditor({ count, onStatus }: Props) {
  const lang = useLang();
  const [macros, setMacros] = useState<string[] | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [bufferSize, setBufferSize] = useState(0);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      onStatus(() => t("macro.reading"));
      const size = await keyboard.getMacroBufferSize();
      const buffer = await keyboard.readMacroBuffer(size);
      const texts = splitMacroBuffer(buffer, count).map(decodeMacro);
      setBufferSize(size);
      setMacros(texts);
      setSaved(texts);
      onStatus(() => t("macro.read", { n: count }));
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    }
  };

  useEffect(() => {
    if (count > 0) load();
  }, [count]);

  const encoded = useMemo(
    () =>
      (macros ?? []).map((text) => {
        try {
          return { bytes: encodeMacro(text), error: "" };
        } catch (e) {
          return { bytes: [] as number[], error: errorMessage(e) };
        }
      }),
    [macros, lang],
  );
  const used = encoded.reduce((n, m) => n + m.bytes.length + 1, 0);
  const hasError = encoded.some((m) => m.error);
  const dirty = macros !== null && macros.some((m, i) => m !== saved[i]);
  const pct = bufferSize ? Math.min(100, (used / bufferSize) * 100) : 0;

  const save = async () => {
    if (!macros) return;
    setSaving(true);
    try {
      onStatus(() => t("macro.saving"));
      await keyboard.writeMacroBuffer(encoded.flatMap((m) => [...m.bytes, 0]));
      setSaved(macros);
      onStatus(() => t("macro.saved"));
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  };

  if (count === 0) return <Muted>{t("macro.none")}</Muted>;
  if (!macros) return <Muted>{t("macro.reading")}</Muted>;

  return (
    <div className="flex flex-col gap-4">
      <CardTitle
        aside={
          <div className="flex gap-2">
            <Button onClick={load} disabled={saving}>
              <RefreshIcon />
              {t("macro.reload")}
            </Button>
            <Button variant="primary" onClick={save} disabled={saving || hasError || used > bufferSize || !dirty}>
              <SaveIcon />
              {t("macro.save")}
            </Button>
          </div>
        }
      >
        {t("macro.title")}
      </CardTitle>

      <div className="flex items-center gap-3">
        <div className="h-4 flex-1 overflow-hidden rounded-full border-2 border-ink bg-cream-200">
          <div className={cx("h-full transition-all", used > bufferSize ? "bg-tomato" : "bg-mustard")} style={{ width: `${pct}%` }} />
        </div>
        <Muted className={cx("text-xs", used > bufferSize && "text-tomato")}>
          {t("macro.bytes", { used, size: bufferSize })}
        </Muted>
      </div>

      <details className="group rounded-xl border-2 border-ink bg-cream-200 px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-extrabold [&::-webkit-details-marker]:hidden">
          <ChevronIcon className="-rotate-90 transition-transform duration-150 group-open:rotate-0" />
          {t("macro.howTo")}
        </summary>
        <ul className="mt-3 flex flex-col gap-2 text-sm font-semibold">
          <li>
            <Code>{t("macro.help.textExample")}</Code> {t("macro.help.text")}
          </li>
          <li>
            <Code>{"{KC_ENT}"}</Code> {t("macro.help.tap")}
          </li>
          <li>
            <Code>{"{KC_LCTL,KC_C}"}</Code> {t("macro.help.chord")}
          </li>
          <li>
            <Code>{"{+KC_LSFT}"}</Code> {t("macro.help.hold")} <Code>{"{-KC_LSFT}"}</Code> {t("macro.help.release")}
          </li>
          <li>
            <Code>{"{500}"}</Code> {t("macro.help.delay")}
          </li>
          <li>
            <Code>\{"{"}</Code> {t("macro.help.escape")}
          </li>
        </ul>
        <Muted className="mt-3 block text-xs">{t("macro.help.assign")}</Muted>
      </details>

      <div className="grid gap-3 md:grid-cols-2">
        {macros.map((text, i) => (
          <div key={i} className="flex flex-col gap-1.5">
            <label htmlFor={`macro-${i}`} className="flex items-center gap-2">
              <Badge className="bg-mustard">M{i}</Badge>
              {text !== saved[i] && (
                <Muted className="flex items-center gap-1.5 text-xs">
                  <Dot className="text-tomato" />
                  {t("macro.unsaved")}
                </Muted>
              )}
            </label>
            <textarea
              id={`macro-${i}`}
              rows={2}
              value={text}
              spellCheck={false}
              onChange={(e) => setMacros(macros.map((m, j) => (j === i ? e.target.value : m)))}
              placeholder={t("macro.empty")}
              className={cx(
                "resize-y rounded-xl border-2 border-ink bg-white px-3 py-2 font-mono text-sm outline-none focus:ring-4 focus:ring-mustard/60",
                encoded[i]?.error && "border-tomato",
              )}
            />
            {encoded[i]?.error && <span className="text-xs font-bold text-tomato">{encoded[i].error}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
