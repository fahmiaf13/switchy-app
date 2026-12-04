import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import * as keyboard from "../protocol";
import { Channel, LightValue } from "../protocol";
import { BUILTIN_EFFECTS, EffectOption, effectsFromMenus } from "../lightingEffects";
import { Button, CardTitle, Muted, cx, inputClass } from "./ui";
import { CheckIcon, ChevronIcon, Dot, KeyboardIcon, SaveIcon, UndoIcon } from "./icons";
import { Message, t, useLang } from "../i18n";
import { KleKey } from "../kle";
import { SimKind, isReactive, normaliseEffect } from "../effectSim";
import { EffectPreview } from "./EffectPreview";
import {
  LightValues,
  baselineOf,
  markSaved,
  currentOf,
  detectOnce,
  revertChannel,
  sendValue,
  setCurrent,
  settle,
  track,
  trackChannel,
} from "../lightingSession";

interface ChannelInfo {
  id: number;
  name: string;
  kind: SimKind;
  color: boolean;
  speed: boolean;
  /** Backlight only has on/off breathing instead of numbered effects. */
  breathing: boolean;
}

const CHANNELS: ChannelInfo[] = [
  { id: Channel.RgbMatrix, name: "RGB Matrix", kind: "rgbMatrix", color: true, speed: true, breathing: false },
  { id: Channel.RgbLight, name: "RGB Light (underglow)", kind: "rgbLight", color: true, speed: true, breathing: false },
  { id: Channel.LedMatrix, name: "LED Matrix", kind: "ledMatrix", color: false, speed: true, breathing: false },
  { id: Channel.Backlight, name: "Backlight", kind: "backlight", color: false, speed: false, breathing: true },
];

type Values = LightValues;

const sameValues = (a: Values, b: Values) =>
  a.brightness === b.brightness && a.effect === b.effect && a.speed === b.speed && a.hue === b.hue && a.sat === b.sat;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Finds the highest effect number the firmware accepts. QMK clamps a too-large
 * mode to its last compiled effect, so we set 255, read it back, then restore.
 */
async function probeMaxEffect(channel: number, current: number): Promise<number | null> {
  try {
    await keyboard.setCustomValue(channel, LightValue.Effect, 255);
    const [max] = await keyboard.getCustomValue(channel, LightValue.Effect);
    return max > 0 && max < 255 ? max : null;
  } catch {
    return null;
  } finally {
    await keyboard.setCustomValue(channel, LightValue.Effect, current).catch(() => undefined);
  }
}

interface Found {
  ch: ChannelInfo;
  values: Values;
  maxEffect: number | null;
}

/** Reads every lighting channel the keyboard supports. Runs once per connection (see detectOnce). */
async function detectLighting(onStatus: (msg: Message) => void): Promise<Found[]> {
  onStatus(() => t("light.detecting"));
  const result: Found[] = [];
  for (const ch of CHANNELS) {
    try {
      const [brightness] = await keyboard.getCustomValue(ch.id, LightValue.Brightness);
      const [effect] = await keyboard.getCustomValue(ch.id, LightValue.Effect);
      const [speed] = ch.speed ? await keyboard.getCustomValue(ch.id, LightValue.EffectSpeed) : [0];
      const [hue, sat] = ch.color ? await keyboard.getCustomValue(ch.id, LightValue.Color) : [0, 0];
      const maxEffect = ch.breathing ? null : await probeMaxEffect(ch.id, effect);
      const values = trackChannel(ch.id, { speed: ch.speed, color: ch.color }, { brightness, effect, speed, hue, sat });
      result.push({ ch, values, maxEffect });
    } catch {
      // channel not supported by this keyboard
    }
  }
  onStatus(() => (result.length ? t("light.detected", { list: result.map((r) => r.ch.name).join(", ") }) : t("light.noneStatus")));
  return result;
}

export function LightingPanel({
  menus,
  keys,
  layer0,
  onStatus,
}: {
  menus: unknown[];
  keys: KleKey[] | null;
  layer0: number[][] | null;
  onStatus: (msg: Message) => void;
}) {
  useLang();
  const [found, setFound] = useState<Found[] | null>(null);

  useEffect(() => {
    let alive = true;
    detectOnce(() => detectLighting(onStatus)).then((result) => {
      if (!alive) return;
      // Coming back to the tab: show the latest values (incl. unsaved changes), not the first read.
      setFound(result.map((f) => ({ ...f, values: currentOf(f.ch.id) ?? f.values })));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!found) return <Muted>{t("light.detecting")}</Muted>;
  if (!found.length) {
    return <Muted>{t("light.none")}</Muted>;
  }
  return (
    <div className="flex flex-col gap-4">
      <CardTitle>{t("light.title")}</CardTitle>
      <div className="flex flex-col gap-4">
        {found.map(({ ch, values, maxEffect }) => {
          const fromDefinition = effectsFromMenus(menus, ch.id);
          const list = fromDefinition ?? BUILTIN_EFFECTS[ch.id] ?? null;
          // Drop effect numbers the firmware does not have.
          const effects = list && maxEffect !== null ? list.filter((o) => o.value <= maxEffect) : list;
          const listMax = list ? Math.max(...list.map((o) => o.value)) : null;
          let note: string | null = null;
          if (maxEffect !== null) {
            note = t("light.firmwareRange", { max: maxEffect });
            if (!fromDefinition && listMax !== null && listMax !== maxEffect) {
              note += t("light.builtinMismatch", { listMax });
            } else if (fromDefinition && listMax !== null && listMax !== maxEffect) {
              note += t("light.definitionMismatch", { listMax, max: maxEffect });
            }
          }
          return (
            <ChannelCard
              key={ch.id}
              ch={ch}
              initial={values}
              effects={effects}
              effectsSource={fromDefinition ? t("light.sourceDefinition") : list ? t("light.sourceBuiltin") : null}
              note={note}
              keys={keys}
              layer0={layer0}
              onStatus={onStatus}
            />
          );
        })}
      </div>
    </div>
  );
}

interface CardProps {
  ch: ChannelInfo;
  initial: Values;
  effects: EffectOption[] | null;
  effectsSource: string | null;
  note: string | null;
  keys: KleKey[] | null;
  layer0: number[][] | null;
  onStatus: (msg: Message) => void;
}

function ChannelCard({ ch, initial, effects, effectsSource, note, keys, layer0, onStatus }: CardProps) {
  useLang();
  const [v, setV] = useState(initial);
  // Values last saved (or found on connect); anything else is a temporary change.
  const [baseline, setBaseline] = useState<Values>(() => baselineOf(ch.id) ?? initial);
  const dirty = !sameValues(v, baseline);
  const [reverting, setReverting] = useState(false);

  useEffect(() => setCurrent(ch.id, v), [ch.id, v]);

  // Coalesced in lightingSession, so Revert/Save/close can wait for or drop it.
  const send = (valueId: number, ...data: number[]) =>
    sendValue(ch.id, valueId, data, (e) => onStatus(`Error: ${errorMessage(e)}`));

  /** Sets the effect, then reads back what the keyboard actually uses. */
  const sendEffect = (wanted: number) => track(ch.id, setEffect(wanted));
  const setEffect = async (wanted: number) => {
    try {
      await keyboard.setCustomValue(ch.id, LightValue.Effect, wanted);
      const [actual] = await keyboard.getCustomValue(ch.id, LightValue.Effect);
      const name = (n: number) => effects?.find((o) => o.value === n)?.label ?? `#${n}`;
      if (actual !== wanted) {
        setV((cur) => ({ ...cur, effect: actual }));
        onStatus(() => t("light.rejected", { name: name(wanted), wanted, actual }));
      } else {
        onStatus(() => t("light.effectActive", { channel: ch.name, name: name(actual), n: actual }));
      }
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    }
  };

  const update = (patch: Partial<Values>) => {
    const next = { ...v, ...patch };
    setV(next);
    if (patch.brightness !== undefined) send(LightValue.Brightness, next.brightness);
    if (patch.effect !== undefined) sendEffect(next.effect);
    if (patch.speed !== undefined) send(LightValue.EffectSpeed, next.speed);
    if (patch.hue !== undefined || patch.sat !== undefined) send(LightValue.Color, next.hue, next.sat);
  };

  const save = async () => {
    try {
      // Make sure the last slider value reached the keyboard before saving it.
      await settle(ch.id);
      await keyboard.saveCustomValues(ch.id);
      setCurrent(ch.id, v);
      markSaved(ch.id);
      setBaseline({ ...v });
      onStatus(() => t("light.saved", { channel: ch.name }));
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    }
  };

  const revert = async () => {
    setReverting(true);
    try {
      const restored = await revertChannel(ch.id);
      if (restored) setV(restored);
      onStatus(() => t("light.reverted", { channel: ch.name }));
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    } finally {
      setReverting(false);
    }
  };

  const swatch = `hsl(${Math.round((v.hue * 360) / 255)}, ${Math.round((v.sat * 100) / 255)}%, 55%)`;

  const currentEffect = effects?.find((o) => o.value === v.effect);
  const effectLabel = currentEffect?.label ?? `#${v.effect}`;
  const perKey = ch.kind === "rgbMatrix" || ch.kind === "ledMatrix";
  const reactive = perKey && v.effect !== 0 && isReactive(normaliseEffect(currentEffect?.label ?? ""));

  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5 rounded-2xl border-[3px] border-ink bg-white p-5 shadow-pop-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {ch.color && <span className="size-6 rounded-full border-2 border-ink" style={{ background: swatch }} />}
            <h3 className="text-base font-black">{ch.name}</h3>
          </div>
          <div className="flex items-center gap-2">
            {dirty && (
              <Button variant="ghost" onClick={revert} disabled={reverting} title={t("light.revertHint")}>
                <UndoIcon />
                {t("light.revert")}
              </Button>
            )}
            <Button variant="primary" onClick={save} disabled={!dirty || reverting}>
              <SaveIcon />
              {t("light.save")}
            </Button>
          </div>
        </div>
        {dirty && (
          <p className="-mt-2 flex items-center gap-1.5 text-xs font-bold text-tomato">
            <Dot />
            {t("light.unsaved")}
          </p>
        )}

        <Slider label={t("light.brightness")} value={v.brightness} onChange={(brightness) => update({ brightness })} />

        {ch.breathing ? (
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold">
            <input
              type="checkbox"
              checked={v.effect !== 0}
              onChange={(e) => update({ effect: e.target.checked ? 1 : 0 })}
              className="size-5 accent-ink"
            />
            {t("light.breathing")}
          </label>
        ) : effects ? (
          <>
            <EffectSelect
              value={v.effect}
              options={effects}
              source={effectsSource}
              markReactive={perKey}
              onChange={(effect) => update({ effect })}
            />
            {reactive && (
              <p className="-mt-3 rounded-lg border-2 border-mustard bg-mustard/20 px-3 py-2 text-xs font-bold">
                <KeyboardIcon className="mr-1.5 -mt-0.5 size-3.5" />
                {t("light.reactiveNote")}
              </p>
            )}
            {note && <p className="-mt-3 rounded-lg bg-cream-200 px-3 py-2 text-xs font-semibold text-ink-soft">{note}</p>}
          </>
        ) : (
          <Field label={t("light.effect")}>
            <div className="flex items-center gap-2">
              <Button onClick={() => update({ effect: Math.max(0, v.effect - 1) })} aria-label={t("light.prev")}>
                <ChevronIcon className="rotate-90" />
              </Button>
              <input
                type="number"
                min={0}
                max={255}
                value={v.effect}
                onChange={(e) => update({ effect: Math.min(255, Math.max(0, Number(e.target.value) || 0)) })}
                className={cx(inputClass, "w-20")}
              />
              <Button onClick={() => update({ effect: Math.min(255, v.effect + 1) })} aria-label={t("light.next")}>
                <ChevronIcon className="-rotate-90" />
              </Button>
              <Muted className="text-xs">{t("light.off")}</Muted>
            </div>
          </Field>
        )}

        {ch.speed && <Slider label={t("light.speed")} value={v.speed} onChange={(speed) => update({ speed })} />}

        {ch.color && (
          <>
            <Slider label={t("light.hue")} value={v.hue} onChange={(hue) => update({ hue })} className="hue" />
            <Slider label={t("light.saturation")} value={v.sat} onChange={(sat) => update({ sat })} />
          </>
        )}
        <Muted className="text-xs">{t("light.hint")}</Muted>
      </div>
      <EffectPreview
        kind={ch.kind}
        keys={keys}
        layer0={layer0}
        effectLabel={effectLabel}
        params={{
          effect: normaliseEffect(currentEffect?.label ?? ""),
          value: v.effect,
          hue: v.hue,
          sat: v.sat,
          val: v.brightness,
          speed: v.speed,
        }}
      />
    </div>
  );
}

function Field({ label, value, children }: { label: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm font-extrabold">
        <span>{label}</span>
        {value !== undefined && <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-xs text-cream">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Slider({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  return (
    <Field label={label} value={value}>
      <input
        aria-label={label}
        className={className}
        type="range"
        min={0}
        max={255}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

const normalise = (s: string) => s.toLowerCase().replace(/[\s_#]+/g, "");

/**
 * Searchable effect combobox: type a name or number to filter, ↑/↓/PgUp/PgDn/
 * Home/End to move, Enter to choose, Esc to close.
 */
function EffectSelect({
  value,
  options,
  source,
  markReactive,
  onChange,
}: {
  value: number;
  options: EffectOption[];
  source: string | null;
  /** Tag effects that only light pressed keys. */
  markReactive: boolean;
  onChange: (v: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** How to scroll the list after the next render: centre on open, minimal on keyboard moves. */
  const scrollMode = useRef<"center" | "nearest" | null>(null);
  const listId = useId();

  const current = options.find((o) => o.value === value);
  const currentLabel = current ? current.label : t("light.notInList", { n: value });
  const idx = options.findIndex((o) => o.value === value);
  const q = normalise(query.trim());
  const filtered = q ? options.filter((o) => normalise(o.label).includes(q) || String(o.value) === q) : options;
  const active = open ? filtered[highlight] : undefined;
  const optionId = (o: EffectOption) => `${listId}-opt-${o.value}`;

  const openList = () => {
    if (open) return;
    const rect = inputRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setDropUp(below < 280 && rect.top > below);
    }
    setQuery("");
    setHighlight(Math.max(0, idx));
    scrollMode.current = "center";
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const choose = (o: EffectOption) => {
    if (o.value !== value) onChange(o.value);
    close();
  };
  const move = (to: number) => {
    if (!filtered.length) return;
    setHighlight(Math.max(0, Math.min(filtered.length - 1, to)));
    scrollMode.current = "nearest";
  };
  const step = (dir: number) => {
    const next = options[Math.min(options.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + dir))];
    if (next && next.value !== value) onChange(next.value);
  };

  // Scroll only the list (never the page), and only when asked to.
  useLayoutEffect(() => {
    const mode = scrollMode.current;
    const list = listRef.current;
    if (!open || !mode || !list) return;
    scrollMode.current = null;
    const item = list.querySelector<HTMLElement>(`[data-index="${highlight}"]`);
    if (!item) return;
    if (mode === "center") {
      list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2;
    } else if (item.offsetTop < list.scrollTop) {
      list.scrollTop = item.offsetTop - 4;
    } else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight + 4;
    }
  }, [open, highlight, filtered.length]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => (open ? move(highlight + 1) : openList()),
      ArrowUp: () => (open ? move(highlight - 1) : openList()),
      PageDown: () => open && move(highlight + 8),
      PageUp: () => open && move(highlight - 8),
      Enter: () => (open ? active && choose(active) : openList()),
      Escape: () => close(),
    };
    if (open && !query) {
      keys.Home = () => move(0);
      keys.End = () => move(filtered.length - 1);
    }
    const handler = keys[e.key];
    if (handler) {
      e.preventDefault();
      handler();
    }
  };

  return (
    <Field label={t("light.effect")} value={`#${value}`}>
      <div className="flex items-center gap-2">
        <Button onClick={() => step(-1)} disabled={idx <= 0} title={t("light.prev")} aria-label={t("light.prev")}>
          <ChevronIcon className="rotate-90" />
        </Button>
        <div className="relative flex-1">
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active ? optionId(active) : undefined}
            aria-label={t("light.effect")}
            value={open ? query : currentLabel}
            placeholder={open ? currentLabel : undefined}
            spellCheck={false}
            onClick={openList}
            onBlur={close}
            onChange={(e) => {
              if (!open) openList();
              setQuery(e.target.value);
              setHighlight(0);
              scrollMode.current = "nearest";
            }}
            onKeyDown={onKeyDown}
            className={cx(inputClass, "w-full cursor-pointer pr-10 font-bold", open && "cursor-text")}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={t("light.effect")}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open) close();
              else {
                inputRef.current?.focus();
                openList();
              }
            }}
            className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-xl"
          >
            <ChevronIcon className={cx("transition-transform duration-150", open && "rotate-180")} />
          </button>
          {open && (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={t("light.effect")}
              className={cx(
                "absolute left-0 z-20 max-h-72 w-max max-w-[min(26rem,90vw)] min-w-full scroll-slim overflow-y-auto overscroll-contain rounded-xl border-2 border-ink bg-paper p-1 shadow-pop",
                dropUp ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
              )}
            >
              {filtered.length === 0 && <li className="px-3 py-2 text-sm font-semibold text-ink-soft">{t("light.noMatch")}</li>}
              {filtered.map((o, i) => {
                const selected = o.value === value;
                return (
                  <li
                    key={o.value}
                    id={optionId(o)}
                    data-index={i}
                    role="option"
                    aria-selected={selected}
                    className={cx(
                      "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm",
                      i === highlight ? "bg-mustard" : selected && "bg-cream-200",
                      selected ? "font-black" : "font-bold",
                    )}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(o);
                    }}
                    onMouseMove={() => i !== highlight && setHighlight(i)}
                  >
                    <span aria-hidden className="w-4">
                      {selected && <CheckIcon className="size-3.5" />}
                    </span>
                    <span className="flex-1 truncate">{o.label}</span>
                    {markReactive && isReactive(normaliseEffect(o.label)) && (
                      <span title={t("light.reactiveTag")} className="text-ink-soft">
                        <KeyboardIcon className="size-3.5" />
                        <span className="sr-only">{t("light.reactiveTag")}</span>
                      </span>
                    )}
                    <span className="w-8 text-right font-mono text-xs text-ink-soft">#{o.value}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Button onClick={() => step(1)} disabled={idx < 0 || idx === options.length - 1} title={t("light.next")} aria-label={t("light.next")}>
          <ChevronIcon className="-rotate-90" />
        </Button>
      </div>
      {source && <Muted className="text-xs">{t("light.namesFrom", { source })}</Muted>}
    </Field>
  );
}
