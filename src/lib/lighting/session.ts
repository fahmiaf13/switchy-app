/**
 * Keeps lighting changes temporary until the user clicks "Save".
 *
 * Every slider move is sent to the keyboard right away. Those values stay
 * active after Switchy closes (and some vendor firmwares even write them to
 * EEPROM immediately), so we remember each channel's values from when we first
 * saw them and write them back on disconnect / app close unless saved.
 */
import * as keyboard from "@/lib/keyboard/protocol";
import { LightValue } from "@/lib/keyboard/protocol";

export interface LightValues {
  brightness: number;
  effect: number;
  speed: number;
  hue: number;
  sat: number;
}

export interface ChannelCaps {
  speed: boolean;
  color: boolean;
}

interface Entry {
  caps: ChannelCaps;
  baseline: LightValues;
  current: LightValues;
}

const entries = new Map<number, Entry>();

// ---- Send queue -----------------------------------------------------------------
// Sliders fire many events. Per channel+value we keep one command in flight and
// only the latest pending value; Revert/Save/close wait for (or drop) this queue
// so a late slider value can never land after them.

interface Queue {
  pending: number[] | null;
  running: Promise<void> | null;
}
const queues = new Map<string, Queue>();
/** Other in-flight work per channel (e.g. setting an effect and reading it back). */
const tracked = new Map<number, Set<Promise<unknown>>>();

async function pump(channel: number, valueId: number, q: Queue, onError: (e: unknown) => void) {
  while (q.pending) {
    const data = q.pending;
    q.pending = null;
    try {
      await keyboard.setCustomValue(channel, valueId, ...data);
    } catch (e) {
      onError(e);
    }
  }
  q.running = null;
}

/** Sends a lighting value, coalescing rapid updates (only the latest is sent next). */
export function sendValue(channel: number, valueId: number, data: number[], onError: (e: unknown) => void) {
  const key = `${channel}:${valueId}`;
  let q = queues.get(key);
  if (!q) queues.set(key, (q = { pending: null, running: null }));
  q.pending = data;
  if (!q.running) q.running = pump(channel, valueId, q, onError);
}

/** Registers other in-flight lighting work so settle() waits for it too. */
export function track<T>(channel: number, work: Promise<T>): Promise<T> {
  let set = tracked.get(channel);
  if (!set) tracked.set(channel, (set = new Set()));
  set.add(work);
  const done = () => set.delete(work);
  work.then(done, done);
  return work;
}

/**
 * Waits until nothing is being sent for the channel (all channels if omitted).
 * With `drop`, values still waiting to be sent are discarded instead of sent.
 */
export async function settle(channel?: number, { drop = false } = {}) {
  for (;;) {
    const waiting: Promise<unknown>[] = [];
    for (const [key, q] of queues) {
      if (channel !== undefined && !key.startsWith(`${channel}:`)) continue;
      if (drop) q.pending = null;
      if (q.running) waiting.push(q.running);
    }
    for (const [c, set] of tracked) {
      if (channel === undefined || c === channel) waiting.push(...set);
    }
    if (!waiting.length) return;
    await Promise.allSettled(waiting);
  }
}

const same = (a: LightValues, b: LightValues) =>
  a.brightness === b.brightness && a.effect === b.effect && a.speed === b.speed && a.hue === b.hue && a.sat === b.sat;

/**
 * Registers a channel and returns the values it should show. The first call
 * per connection records the baseline; later calls (e.g. after switching tabs)
 * keep it, so unsaved changes are still recognised as unsaved.
 */
export function trackChannel(channel: number, caps: ChannelCaps, read: LightValues): LightValues {
  const entry = entries.get(channel);
  if (entry) {
    entry.current = read;
    return read;
  }
  entries.set(channel, { caps, baseline: read, current: read });
  return read;
}

/** Latest values the UI set for the channel (unsaved changes included). */
export function currentOf(channel: number): LightValues | null {
  return entries.get(channel)?.current ?? null;
}

// ---- One detection per connection --------------------------------------------------
// Detecting the lighting channels probes the effect count, which briefly changes
// the keyboard's effect. Do it once per connection and share the result with
// every later mount of the Lighting tab (and with StrictMode's double effects).
let detection: Promise<unknown> | null = null;

export function detectOnce<T>(detect: () => Promise<T>): Promise<T> {
  if (!detection) {
    detection = detect().catch((e) => {
      detection = null; // allow a retry
      throw e;
    });
  }
  return detection as Promise<T>;
}

export function baselineOf(channel: number): LightValues | null {
  return entries.get(channel)?.baseline ?? null;
}

export function setCurrent(channel: number, values: LightValues) {
  const entry = entries.get(channel);
  if (entry) entry.current = values;
}

export function isDirty(channel: number): boolean {
  const entry = entries.get(channel);
  return !!entry && !same(entry.baseline, entry.current);
}

export const hasUnsavedLighting = () => [...entries.keys()].some(isDirty);

/** After "Save": the current values become the new baseline. */
export function markSaved(channel: number) {
  const entry = entries.get(channel);
  if (entry) entry.baseline = { ...entry.current };
}

async function writeValues(channel: number, caps: ChannelCaps, v: LightValues) {
  await keyboard.setCustomValue(channel, LightValue.Brightness, v.brightness);
  await keyboard.setCustomValue(channel, LightValue.Effect, v.effect);
  if (caps.speed) await keyboard.setCustomValue(channel, LightValue.EffectSpeed, v.speed);
  if (caps.color) await keyboard.setCustomValue(channel, LightValue.Color, v.hue, v.sat);
}

/** Writes the baseline back to the keyboard and returns it. */
export async function revertChannel(channel: number): Promise<LightValues | null> {
  const entry = entries.get(channel);
  if (!entry) return null;
  // Drop unsent slider values and let in-flight ones finish first, so nothing lands after the revert.
  await settle(channel, { drop: true });
  await writeValues(channel, entry.caps, entry.baseline);
  entry.current = { ...entry.baseline };
  return entry.current;
}

/** Undoes every unsaved lighting change (best effort). */
export async function revertAllLighting() {
  await settle(undefined, { drop: true });
  for (const channel of [...entries.keys()]) {
    if (isDirty(channel)) await revertChannel(channel).catch(() => undefined);
  }
}

/** Forget everything, e.g. when connecting to a (different) keyboard. */
export function resetLightingSession() {
  detection = null;
  entries.clear();
  for (const q of queues.values()) q.pending = null;
  queues.clear();
  tracked.clear();
}
