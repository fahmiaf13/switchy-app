/** Controls for one lighting channel, with Save/Revert and the live preview. */
import * as keyboard from "@/lib/keyboard/protocol";
import { useEffect, useState } from "react";
import { LightValue } from "@/lib/keyboard/protocol";
import { KleKey } from "@/lib/keyboard/kle";
import { EffectOption } from "@/lib/lighting/effects";
import { isReactive, normaliseEffect } from "@/lib/lighting/simulation";
import { LightValues, baselineOf, markSaved, revertChannel, sendValue, setCurrent, settle, track } from "@/lib/lighting/session";
import { Message, t, useLang } from "@/i18n";
import { Button, Muted, cx, inputClass } from "@/components/ui";
import { ChevronIcon, Dot, KeyboardIcon, SaveIcon, UndoIcon } from "@/components/icons";
import { ChannelInfo } from "./channels";
import { Field, Slider } from "./controls";
import { EffectSelect } from "./EffectSelect";
import { EffectPreview } from "./EffectPreview";
import { errorMessage } from "@/lib/format";

type Values = LightValues;

const sameValues = (a: Values, b: Values) =>
  a.brightness === b.brightness && a.effect === b.effect && a.speed === b.speed && a.hue === b.hue && a.sat === b.sat;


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

export function ChannelCard({ ch, initial, effects, effectsSource, note, keys, layer0, onStatus }: CardProps) {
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
