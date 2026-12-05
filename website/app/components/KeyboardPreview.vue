<script setup lang="ts">
/**
 * Animated 60% keyboard for the hero, drawn like the app's lighting preview
 * (src/features/lighting/EffectPreview.tsx) and driven by the app's own QMK
 * effect simulation, so what visitors see is what the app shows.
 */
import { effectRate, hsvToRgb, isReactive, simulateMatrix, titleCaseEffect } from "~/utils/sim";
import type { Hsv, Led, Press, SimParams } from "~/utils/sim";

const props = withDefaults(defineProps<{ cycleMs?: number }>(), { cycleMs: 6000 });

/** Effects shown in turn; reactive ones get simulated typing. */
const SHOWCASE = [
  "cycle_left_right",
  "rainbow_moving_chevron",
  "cycle_pinwheel",
  "splash",
  "rainbow_beacon",
  "jellybean_raindrops",
  "cycle_out_in_dual",
  "solid_reactive_multiwide",
  "flower_blooming",
];

const PAD = 14;
const MAX_UNIT = 46;
const CAP = [43, 38, 32];

const CODES = [
  "Escape Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace",
  "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash",
  "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter",
  "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight",
  "ControlLeft MetaLeft AltLeft Space AltRight MetaRight ContextMenu ControlRight",
].flatMap((row) => row.split(" "));

interface Key {
  x: number;
  y: number;
  w: number;
}

const WIDTHS: number[][] = [
  [...Array(13).fill(1), 2],
  [1.5, ...Array(12).fill(1), 1.5],
  [1.75, ...Array(11).fill(1), 2.25],
  [2.25, ...Array(10).fill(1), 2.75],
  [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
];
const KEYS: Key[] = WIDTHS.flatMap((widths, y) => {
  let x = 0;
  return widths.map((w) => {
    const k = { x, y, w };
    x += w;
    return k;
  });
});
const BW = 15;
const BH = 5;
const LEDS: Led[] = KEYS.map((k) => ({ x: ((k.x + k.w / 2) / BW) * 224, y: ((k.y + 0.5) / BH) * 64 }));
const TYPING_KEY = /^(Key[A-Z]|Digit\d|Space|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash)$/;
const MODIFIERS = CODES.map((c) => !TYPING_KEY.test(c));

const wrap = ref<HTMLDivElement | null>(null);
const canvas = ref<HTMLCanvasElement | null>(null);
const effectIndex = ref(0);
const effectLabel = computed(() => titleCaseEffect(SHOWCASE[effectIndex.value]!));

let presses: Press[] = [];
let lastManual = -Infinity;
let clock = 0;
let unit = 0;
let offsetX = 0;
let frame = 0;
let ro: ResizeObserver | null = null;

const rgb = (c: number[], a = 1) => `rgba(${c[0]! | 0}, ${c[1]! | 0}, ${c[2]! | 0}, ${a})`;

function press(led: number) {
  presses.push({ led, at: clock });
  lastManual = clock;
}

function onKey(e: KeyboardEvent) {
  if (e.repeat) return;
  const i = CODES.indexOf(e.code);
  if (i >= 0) press(i);
}

function onClick(e: MouseEvent) {
  if (!unit || !canvas.value) return;
  const rect = canvas.value.getBoundingClientRect();
  const px = (e.clientX - rect.left - offsetX) / unit;
  const py = (e.clientY - rect.top - PAD) / unit;
  const i = KEYS.findIndex((k) => px >= k.x && px < k.x + k.w && py >= k.y && py < k.y + 1);
  if (i >= 0) press(i);
}

onMounted(() => {
  const el = canvas.value!;
  const ctx = el.getContext("2d")!;
  let cssW = 0;
  let cssH = 0;
  const dpr = window.devicePixelRatio || 1;

  const resize = (width: number) => {
    cssW = width;
    unit = Math.min(MAX_UNIT, (width - PAD * 2) / BW);
    cssH = BH * unit + PAD * 2;
    offsetX = (cssW - BW * unit) / 2;
    el.width = Math.round(cssW * dpr);
    el.height = Math.round(cssH * dpr);
    el.style.width = `${cssW}px`;
    el.style.height = `${cssH}px`;
  };
  ro = new ResizeObserver(([entry]) => resize(entry!.contentRect.width));
  ro.observe(wrap.value!);
  resize(wrap.value!.clientWidth);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  let effectStart = 0;
  let nextAuto = 0;

  const draw = (now: number) => {
    const ms = now - start;
    clock = ms;
    if (!reduceMotion && ms - effectStart > props.cycleMs) {
      effectStart = ms;
      effectIndex.value = (effectIndex.value + 1) % SHOWCASE.length;
    }
    const effect = SHOWCASE[effectIndex.value]!;
    const params: SimParams = { effect, value: 1, hue: 20, sat: 255, val: 255, speed: 128 };

    presses = presses.filter((p) => ms - p.at < 5000);
    if (isReactive(effect) && ms - lastManual > 3000 && ms >= nextAuto) {
      nextAuto = ms + 160 + Math.random() * 340;
      presses.push({ led: Math.floor(Math.random() * LEDS.length), at: ms });
    }

    const rate = effectRate(effect, params.speed);
    // Each effect starts from its own beginning; speed-less effects use the real clock.
    const simMs = rate === null ? ms : ms - effectStart;
    const colors: Hsv[] = simulateMatrix(LEDS, params, reduceMotion ? 2000 : simMs, presses, false, { modifiers: MODIFIERS });

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "#1e1a14";
    ctx.beginPath();
    ctx.roundRect(0, 0, cssW, cssH, 14);
    ctx.fill();

    const gap = Math.max(2, unit * 0.08);
    KEYS.forEach((k, i) => {
      const led = hsvToRgb(colors[i] ?? [0, 0, 0]);
      const lit = CAP.map((c, j) => Math.min(255, c + led[j]!));
      const x = offsetX + k.x * unit + gap / 2;
      const y = PAD + k.y * unit + gap / 2;
      const w = k.w * unit - gap;
      const h = unit - gap;
      const strength = Math.max(...led) / 255;
      if (strength > 0.05) {
        ctx.shadowColor = rgb(led, Math.min(1, strength));
        ctx.shadowBlur = unit * 0.35;
      }
      ctx.fillStyle = rgb(lit);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, unit * 0.14);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
      ctx.beginPath();
      ctx.roundRect(x + w * 0.1, y + h * 0.08, w * 0.8, h * 0.68, unit * 0.1);
      ctx.fill();
    });

    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  window.addEventListener("keydown", onKey);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  ro?.disconnect();
  window.removeEventListener("keydown", onKey);
});

defineExpose({ effectLabel });
</script>

<template>
  <div class="flex flex-col gap-3">
    <div ref="wrap" class="w-full">
      <canvas ref="canvas" class="block cursor-pointer" role="img" :aria-label="`RGB keyboard preview: ${effectLabel}`" @click="onClick" />
    </div>
    <div class="flex items-center justify-between gap-2 text-xs font-bold text-ink-soft">
      <span class="rounded-md bg-ink px-2 py-0.5 font-extrabold text-cream">{{ effectLabel }}</span>
      <slot name="hint" />
    </div>
  </div>
</template>
