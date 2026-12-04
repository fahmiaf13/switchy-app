import { useEffect, useState } from "react";
import * as via from "../via";
import { Channel, LightValue } from "../via";
import { BUILTIN_EFFECTS, EffectOption, effectsFromMenus } from "../lightingEffects";
import { Button, CardTitle, Muted, cx, inputClass } from "./ui";
import { t, useLang } from "../i18n";

interface ChannelInfo {
  id: number;
  name: string;
  color: boolean;
  speed: boolean;
  /** Backlight only has on/off breathing instead of numbered effects. */
  breathing: boolean;
}

const CHANNELS: ChannelInfo[] = [
  { id: Channel.RgbMatrix, name: "RGB Matrix", color: true, speed: true, breathing: false },
  { id: Channel.RgbLight, name: "RGB Light (underglow)", color: true, speed: true, breathing: false },
  { id: Channel.LedMatrix, name: "LED Matrix", color: false, speed: true, breathing: false },
  { id: Channel.Backlight, name: "Backlight", color: false, speed: false, breathing: true },
];

interface Values {
  brightness: number;
  effect: number;
  speed: number;
  hue: number;
  sat: number;
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Finds the highest effect number the firmware accepts. QMK clamps a too-large
 * mode to its last compiled effect, so we set 255, read it back, then restore.
 */
async function probeMaxEffect(channel: number, current: number): Promise<number | null> {
  try {
    await via.setCustomValue(channel, LightValue.Effect, 255);
    const [max] = await via.getCustomValue(channel, LightValue.Effect);
    return max > 0 && max < 255 ? max : null;
  } catch {
    return null;
  } finally {
    await via.setCustomValue(channel, LightValue.Effect, current).catch(() => undefined);
  }
}

interface Found {
  ch: ChannelInfo;
  values: Values;
  maxEffect: number | null;
}

export function LightingPanel({ menus, onStatus }: { menus: unknown[]; onStatus: (msg: string) => void }) {
  useLang();
  const [found, setFound] = useState<Found[] | null>(null);

  useEffect(() => {
    (async () => {
      onStatus(t("light.detecting"));
      const result: Found[] = [];
      for (const ch of CHANNELS) {
        try {
          const [brightness] = await via.getCustomValue(ch.id, LightValue.Brightness);
          const [effect] = await via.getCustomValue(ch.id, LightValue.Effect);
          const [speed] = ch.speed ? await via.getCustomValue(ch.id, LightValue.EffectSpeed) : [0];
          const [hue, sat] = ch.color ? await via.getCustomValue(ch.id, LightValue.Color) : [0, 0];
          const maxEffect = ch.breathing ? null : await probeMaxEffect(ch.id, effect);
          result.push({ ch, values: { brightness, effect, speed, hue, sat }, maxEffect });
        } catch {
          // channel not supported by this keyboard
        }
      }
      setFound(result);
      onStatus(result.length ? t("light.detected", { list: result.map((r) => r.ch.name).join(", ") }) : t("light.noneStatus"));
    })();
  }, []);

  if (!found) return <Muted>{t("light.detecting")}</Muted>;
  if (!found.length) {
    return <Muted>{t("light.none")}</Muted>;
  }
  return (
    <div className="flex flex-col gap-4">
      <CardTitle>{t("light.title")}</CardTitle>
      <div className="grid gap-4 lg:grid-cols-2">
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
  onStatus: (msg: string) => void;
}

function ChannelCard({ ch, initial, effects, effectsSource, note, onStatus }: CardProps) {
  useLang();
  const [v, setV] = useState(initial);

  const send = (valueId: number, ...data: number[]) =>
    via.setCustomValue(ch.id, valueId, ...data).catch((e) => onStatus(`Error: ${errorMessage(e)}`));

  /** Sets the effect, then reads back what the keyboard actually uses. */
  const sendEffect = async (wanted: number) => {
    try {
      await via.setCustomValue(ch.id, LightValue.Effect, wanted);
      const [actual] = await via.getCustomValue(ch.id, LightValue.Effect);
      const name = (n: number) => effects?.find((o) => o.value === n)?.label ?? `#${n}`;
      if (actual !== wanted) {
        setV((cur) => ({ ...cur, effect: actual }));
        onStatus(t("light.rejected", { name: name(wanted), wanted, actual }));
      } else {
        onStatus(t("light.effectActive", { channel: ch.name, name: name(actual), n: actual }));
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
      await via.saveCustomValues(ch.id);
      onStatus(t("light.saved", { channel: ch.name }));
    } catch (e) {
      onStatus(`Error: ${errorMessage(e)}`);
    }
  };

  const swatch = `hsl(${Math.round((v.hue * 360) / 255)}, ${Math.round((v.sat * 100) / 255)}%, 55%)`;

  return (
    <div className="flex flex-col gap-5 rounded-2xl border-[3px] border-ink bg-white p-5 shadow-pop-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {ch.color && <span className="size-6 rounded-full border-2 border-ink" style={{ background: swatch }} />}
          <h3 className="text-base font-black">{ch.name}</h3>
        </div>
        <Button variant="primary" onClick={save}>
          {t("light.save")}
        </Button>
      </div>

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
          <EffectSelect value={v.effect} options={effects} source={effectsSource} onChange={(effect) => update({ effect })} />
          {note && <p className="-mt-3 rounded-lg bg-cream-200 px-3 py-2 text-xs font-semibold text-ink-soft">{note}</p>}
        </>
      ) : (
        <Field label={t("light.effect")}>
          <div className="flex items-center gap-2">
            <Button onClick={() => update({ effect: Math.max(0, v.effect - 1) })}>◀</Button>
            <input
              type="number"
              min={0}
              max={255}
              value={v.effect}
              onChange={(e) => update({ effect: Math.min(255, Math.max(0, Number(e.target.value) || 0)) })}
              className={cx(inputClass, "w-20")}
            />
            <Button onClick={() => update({ effect: Math.min(255, v.effect + 1) })}>▶</Button>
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

/** Searchable effect dropdown (type to filter, arrows + Enter to choose). */
function EffectSelect({
  value,
  options,
  source,
  onChange,
}: {
  value: number;
  options: EffectOption[];
  source: string | null;
  onChange: (v: number) => void;
}) {
  useLang();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);

  const current = options.find((o) => o.value === value);
  const currentLabel = current ? current.label : t("light.notInList", { n: value });
  const q = query.trim().toLowerCase().replace(/[\s_]+/g, "");
  const filtered = q ? options.filter((o) => o.label.toLowerCase().replace(/[\s_]+/g, "").includes(q)) : options;
  const idx = options.findIndex((o) => o.value === value);

  const choose = (o: EffectOption) => {
    onChange(o.value);
    setOpen(false);
    setQuery("");
  };
  const step = (dir: number) => {
    const next = options[Math.min(options.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + dir))];
    if (next) onChange(next.value);
  };

  return (
    <Field label={t("light.effect")} value={`#${value}`}>
      <div className="flex items-center gap-2">
        <Button onClick={() => step(-1)} disabled={idx === 0} title={t("light.prev")}>
          ◀
        </Button>
        <div className="relative flex-1">
          <input
            value={open ? query : currentLabel}
            placeholder={currentLabel}
            onFocus={() => {
              setOpen(true);
              setQuery("");
              setHighlight(Math.max(0, idx));
            }}
            onBlur={() => setOpen(false)}
            onChange={(e) => {
              setQuery(e.target.value);
              setHighlight(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((h) => Math.min(filtered.length - 1, h + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => Math.max(0, h - 1));
              } else if (e.key === "Enter" && filtered[highlight]) {
                choose(filtered[highlight]);
                e.currentTarget.blur();
              } else if (e.key === "Escape") e.currentTarget.blur();
            }}
            className={cx(inputClass, "w-full pr-9")}
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs font-black">▼</span>
          {open && (
            <ul className="absolute top-[calc(100%+6px)] right-0 left-0 z-20 max-h-64 overflow-y-auto rounded-xl border-2 border-ink bg-paper py-1 shadow-pop">
              {filtered.length === 0 && <li className="px-3 py-2 text-sm font-semibold text-ink-soft">{t("light.noMatch")}</li>}
              {filtered.map((o, i) => (
                <li
                  key={o.value}
                  ref={(el) => {
                    if (el && i === highlight) el.scrollIntoView({ block: "nearest" });
                  }}
                  className={cx(
                    "flex cursor-pointer items-center justify-between px-3 py-1.5 text-sm font-bold",
                    i === highlight && "bg-mustard",
                    o.value === value && "underline decoration-2 underline-offset-4",
                  )}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(o);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                >
                  {o.label}
                  <span className="font-mono text-xs text-ink-soft">#{o.value}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button onClick={() => step(1)} disabled={idx === options.length - 1} title={t("light.next")}>
          ▶
        </Button>
      </div>
      {source && <Muted className="text-xs">{t("light.namesFrom", { source })}</Muted>}
    </Field>
  );
}
