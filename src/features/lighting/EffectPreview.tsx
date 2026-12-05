import { useEffect, useMemo, useRef, useState } from "react";
import { KleKey, layoutBounds } from "@/lib/keyboard/kle";
import {
  Hsv,
  Led,
  Press,
  SimKind,
  SimParams,
  hsvToRgb,
  effectRate,
  ignoredSettings,
  isReactive,
  simulateBacklight,
  simulateMatrix,
  simulateStrip,
} from "@/lib/lighting/simulation";
import { t, useLang } from "@/i18n";
import { eventCodeFor } from "@/lib/keyboard/keycodes";
import { Muted, cx } from "@/components/ui";

const PAD = 14; // px around the keys inside the plate
const MAX_UNIT = 46; // px per key unit at most
const STRIP_LEDS = 14;
export const CAP = [43, 38, 32]; // unlit keycap colour

/** KeyboardEvent.code of each key in the generic 60% layout, row by row. */
const FALLBACK_CODES = [
  "Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace",
  "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash",
  "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter",
  "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight",
  "ControlLeft MetaLeft AltLeft Space AltRight MetaRight ContextMenu ControlRight",
].flatMap((row) => row.split(" "));

/** Generic 60% ANSI layout, used when no keyboard definition is loaded. */
function fallbackKeys(): KleKey[] {
  const rows: number[][] = [
    [...Array(13).fill(1), 2],
    [1.5, ...Array(12).fill(1), 1.5],
    [1.75, ...Array(11).fill(1), 2.25],
    [2.25, ...Array(10).fill(1), 2.75],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
  ];
  return rows.flatMap((widths, row) => {
    let x = 0;
    return widths.map((w, col) => {
      const key: KleKey = { x, y: row, w, h: 1, r: 0, rx: 0, ry: 0, row, col };
      x += w;
      return key;
    });
  });
}

/** Rotates a point around (rx, ry) by r degrees, like KLE. */
function rotate(px: number, py: number, k: KleKey): [number, number] {
  if (!k.r) return [px, py];
  const rad = (k.r * Math.PI) / 180;
  const dx = px - k.rx;
  const dy = py - k.ry;
  return [k.rx + dx * Math.cos(rad) - dy * Math.sin(rad), k.ry + dx * Math.sin(rad) + dy * Math.cos(rad)];
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

const rgb = (c: number[], a = 1) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;

export interface PreviewLayout {
  keys: KleKey[];
  bounds: ReturnType<typeof layoutBounds>;
  /** Layout size in key units. */
  bw: number;
  bh: number;
  /** LED positions in QMK coordinates. */
  leds: Led[];
  /** KeyboardEvent.code per key (for mirroring real typing). */
  codes: (string | null)[];
  /** Whether each key counts as a modifier (for Alphas Mods). */
  modifiers: boolean[];
  /** True when showing the generic 60% layout. */
  generic: boolean;
}

/** Key geometry and LED positions for the preview (and the effect gallery). */
/** Keys QMK typically flags as LED_FLAG_MODIFIER: everything except letters, digits, space and punctuation. */
const TYPING_KEY = /^(Key[A-Z]|Digit\d|Numpad\d|Space|Minus|Equal|BracketLeft|BracketRight|Backslash|IntlBackslash|Semicolon|Quote|Backquote|Comma|Period|Slash)$/;

export function buildLayout(keys: KleKey[] | null, layer0: number[][] | null): PreviewLayout {
  const generic = !(keys && keys.length);
  const ks = generic ? fallbackKeys() : keys;
  const b = layoutBounds(ks);
  const bw = Math.max(b.maxX - b.minX, 1);
  const bh = Math.max(b.maxY - b.minY, 1);
  const leds: Led[] = ks.map((k) => {
    const [cx, cy] = rotate(k.x + k.w / 2, k.y + k.h / 2, k);
    return { x: ((cx - b.minX) / bw) * 224, y: ((cy - b.minY) / bh) * 64 };
  });
  const codes = generic
    ? FALLBACK_CODES
    : ks.map((k) => {
        const code = layer0?.[k.row]?.[k.col];
        return code === undefined ? null : eventCodeFor(code);
      });
  const modifiers = codes.map((c) => !c || !TYPING_KEY.test(c));
  return { keys: ks, bounds: b, bw, bh, leds, codes, modifiers, generic };
}

interface Props {
  kind: SimKind;
  keys: KleKey[] | null;
  params: SimParams;
  effectLabel: string;
  /** Keycodes of layer 0 as [row][col], to light keys typed on the real keyboard. */
  layer0: number[][] | null;
  /** Only the animated keyboard, without the card, title and notes (decorative use). */
  bare?: boolean;
}

export function EffectPreview({ kind, keys, params, effectLabel, layer0, bare = false }: Props) {
  useLang();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);

  // Latest params for the animation loop without restarting it.
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const pressesRef = useRef<Press[]>([]);
  const lastManualRef = useRef(-Infinity);
  /** Animation clock in ms, shared with the click handler. */
  const clockRef = useRef(0);

  const layout = useMemo(() => buildLayout(keys, layer0), [keys, layer0]);

  // Typing on the real keyboard lights the same keys in the preview.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      // Typing into a text field is not "typing on the keyboard" for the preview.
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const hits = layout.codes.flatMap((c, i) => (c === e.code ? [i] : []));
      if (!hits.length) return;
      const at = clockRef.current;
      pressesRef.current = [...pressesRef.current, ...hits.map((led) => ({ led, at }))];
      lastManualRef.current = at;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [layout]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(el.clientWidth); // right away, not only when the observer first reports
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const unit = width ? Math.min(MAX_UNIT, (width - PAD * 2) / layout.bw) : 0;
  const stripSpace = kind === "rgbLight" ? 26 : 0;
  const cssW = width;
  const cssH = unit ? layout.bh * unit + PAD * 2 + stripSpace : 0;
  const offsetX = unit ? (cssW - layout.bw * unit) / 2 : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !unit) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { keys: ks, bounds: b, leds, modifiers } = layout;
    const start = performance.now();
    let nextAuto = 0;
    pressesRef.current = [];
    lastManualRef.current = -Infinity;
    let frame = 0;
    // Animation clock that keeps its phase when the speed changes: QMK derives
    // the effect time from timer × rate, so changing the rate there jumps the
    // animation; here ms × rate is accumulated frame by frame instead.
    let phase = 0;
    let animMs = 0;
    let lastNow = start;
    let lastEffect: string | null = null;

    const draw = (now: number) => {
      const ms = now - start;
      clockRef.current = ms;
      const p = paramsRef.current;

      const perKey = kind === "rgbMatrix" || kind === "ledMatrix";
      const rate = perKey ? effectRate(p.effect, p.speed) : null;
      if (p.effect !== lastEffect) {
        lastEffect = p.effect;
        phase = ms * (rate ?? 1); // a new effect starts in step with the timer
      } else if (rate !== null) {
        phase += (now - lastNow) * rate;
      }
      lastNow = now;
      if (rate) animMs = phase / rate; // at rate 0 the effect is frozen: keep the last time
      // Effects that follow key presses or ignore speed run on the real clock.
      const simMs = rate === null ? ms : animMs;

      // Simulated typing for reactive effects, unless the user clicked recently.
      const presses = pressesRef.current.filter((pr) => ms - pr.at < 5000);
      if (kind !== "rgbLight" && kind !== "backlight" && isReactive(p.effect) && ms - lastManualRef.current > 3000 && ms >= nextAuto) {
        // Irregular gaps, like someone typing.
        nextAuto = ms + 160 + Math.random() * 340;
        presses.push({ led: Math.floor(Math.random() * leds.length), at: ms });
      }
      pressesRef.current = presses;

      let keyColors: Hsv[];
      let strip: Hsv[] = [];
      if (kind === "rgbMatrix") keyColors = simulateMatrix(leds, p, simMs, presses, false, { modifiers });
      else if (kind === "ledMatrix") keyColors = simulateMatrix(leds, p, simMs, presses, true, { modifiers });
      else if (kind === "backlight") keyColors = simulateBacklight(leds.length, p, ms);
      else {
        keyColors = leds.map(() => [0, 0, 0]);
        strip = simulateStrip(STRIP_LEDS, p, ms);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // Underglow: soft light spilling around the bottom of the plate.
      if (strip.length) {
        const y = cssH - stripSpace / 2 - 4;
        strip.forEach((c, i) => {
          const x = offsetX + ((i + 0.5) / strip.length) * layout.bw * unit;
          const col = hsvToRgb(c);
          const g = ctx.createRadialGradient(x, y, 0, x, y, 34);
          g.addColorStop(0, rgb(col, 0.85));
          g.addColorStop(1, rgb(col, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - 34, y - 34, 68, 68);
        });
      }

      // Plate
      ctx.fillStyle = "#1e1a14";
      roundRect(ctx, 0, 0, cssW, cssH - stripSpace, 14);
      ctx.fill();

      // Underglow LEDs themselves
      if (strip.length) {
        const y = cssH - stripSpace / 2 - 4;
        strip.forEach((c, i) => {
          const x = offsetX + ((i + 0.5) / strip.length) * layout.bw * unit;
          ctx.fillStyle = rgb(hsvToRgb(c).map((v, j) => Math.max(v, [60, 54, 46][j])));
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      const gap = Math.max(2, unit * 0.08);
      ks.forEach((k, i) => {
        const led = hsvToRgb(keyColors[i] ?? [0, 0, 0]);
        const lit = CAP.map((c, j) => Math.min(255, c + led[j]));
        ctx.save();
        ctx.translate(offsetX + (k.rx - b.minX) * unit, PAD + (k.ry - b.minY) * unit);
        if (k.r) ctx.rotate((k.r * Math.PI) / 180);
        const x = (k.x - k.rx) * unit + gap / 2;
        const y = (k.y - k.ry) * unit + gap / 2;
        const w = k.w * unit - gap;
        const h = k.h * unit - gap;
        // Glow under the key
        const strength = Math.max(...led) / 255;
        if (strength > 0.05) {
          ctx.shadowColor = rgb(led, Math.min(1, strength));
          ctx.shadowBlur = unit * 0.35;
        }
        ctx.fillStyle = rgb(lit);
        roundRect(ctx, x, y, w, h, unit * 0.14);
        ctx.fill();
        ctx.shadowBlur = 0;
        // Keycap top surface
        ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
        roundRect(ctx, x + w * 0.1, y + h * 0.08, w * 0.8, h * 0.68, unit * 0.1);
        ctx.fill();
        ctx.restore();
      });

      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [layout, unit, cssW, cssH, offsetX, kind, stripSpace]);

  /** Clicking a key "presses" it for reactive effects. */
  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!unit) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left - offsetX) / unit + layout.bounds.minX;
    const py = (e.clientY - rect.top - PAD) / unit + layout.bounds.minY;
    let best = -1;
    let bestD = Infinity;
    layout.keys.forEach((k, i) => {
      const [cx, cy] = rotate(k.x + k.w / 2, k.y + k.h / 2, k);
      const d = Math.hypot(cx - px, cy - py);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0 || bestD > 1.5) return;
    pressesRef.current = [...pressesRef.current, { led: best, at: clockRef.current }];
    lastManualRef.current = clockRef.current;
  };

  const ignored = ignoredSettings(kind, params.effect, params.value);
  const reactive = kind !== "rgbLight" && kind !== "backlight" && isReactive(params.effect);

  if (bare) {
    return (
      <div ref={wrapRef} className="w-full">
        <canvas ref={canvasRef} onClick={onClick} style={{ width: cssW, height: cssH }} className="block" aria-hidden />
      </div>
    );
  }

  return (
    <div className="flex h-full min-w-0 flex-col gap-3 rounded-2xl border-[3px] border-ink bg-white p-5 shadow-pop-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-black">{t("preview.title")}</h3>
        <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-extrabold text-cream">
          {params.value === 0 ? t("preview.off") : effectLabel}
        </span>
      </div>
      {/* Stage: grows to the height of the controls card, keyboard centred in it. */}
      <div className="flex flex-1 items-center rounded-xl bg-cream-200 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.7),transparent_70%)] px-4 py-6">
        <div ref={wrapRef} className="w-full">
          <canvas
            ref={canvasRef}
            onClick={onClick}
            style={{ width: cssW, height: cssH }}
            className={cx("block", reactive && "cursor-pointer")}
            aria-label={t("preview.title")}
            role="img"
          />
        </div>
      </div>
      {(ignored.hue || ignored.speed) && (
        <p className="rounded-lg bg-cream-200 px-3 py-2 text-xs font-semibold text-ink-soft">
          {[ignored.hue && t("preview.ignoresHue"), ignored.speed && t("preview.ignoresSpeed")].filter(Boolean).join(" ")}
        </p>
      )}
      <Muted className="text-xs">
        {t("preview.note")}
        {reactive && ` ${t("preview.reactive")}`}
        {layout.generic && ` ${t("preview.generic")}`}
      </Muted>
    </div>
  );
}
