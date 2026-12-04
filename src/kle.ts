/**
 * Minimal parser for the KLE (keyboard-layout-editor.com) layouts used in
 * keyboard definitions. Definitions put "row,col" in the top-left legend (label 0) and
 * "optionGroup,choice" in the bottom-right legend (label 8).
 */

export interface KleKey {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Rotation in degrees around (rx, ry), in key units. */
  r: number;
  rx: number;
  ry: number;
  row: number;
  col: number;
  option?: [number, number];
}

interface KleProps {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  r?: number;
  rx?: number;
  ry?: number;
  d?: boolean;
}

const PAIR = /^\s*(\d+)\s*,\s*(\d+)\s*$/;

export function parseKle(rows: unknown[]): KleKey[] {
  const keys: KleKey[] = [];
  let x = 0;
  let y = 0;
  let w = 1;
  let h = 1;
  let r = 0;
  let rx = 0;
  let ry = 0;
  let decal = false;

  for (const row of rows) {
    if (!Array.isArray(row)) continue; // keyboard metadata object
    for (const item of row) {
      if (typeof item === "string") {
        const labels = item.split("\n");
        const pos = PAIR.exec(labels[0] ?? "");
        const opt = PAIR.exec(labels[8] ?? "");
        if (pos && !decal) {
          keys.push({
            x,
            y,
            w,
            h,
            r,
            rx,
            ry,
            row: Number(pos[1]),
            col: Number(pos[2]),
            option: opt ? [Number(opt[1]), Number(opt[2])] : undefined,
          });
        }
        x += w;
        w = 1;
        h = 1;
        decal = false;
      } else if (item && typeof item === "object") {
        const p = item as KleProps;
        if (p.r !== undefined) r = p.r;
        if (p.rx !== undefined) {
          rx = p.rx;
          x = rx;
          y = ry;
        }
        if (p.ry !== undefined) {
          ry = p.ry;
          x = rx;
          y = ry;
        }
        if (p.x) x += p.x;
        if (p.y) y += p.y;
        if (p.w) w = p.w;
        if (p.h) h = p.h;
        if (p.d) decal = true;
      }
    }
    y += 1;
    x = rx;
  }
  return keys;
}

/**
 * Keeps only the keys for the chosen layout options and moves alternative
 * choices onto the position of choice 0, as the layout intends.
 */
export function arrangeKeys(keys: KleKey[], choices: number[]): KleKey[] {
  const origin = (group: number, choice: number) => {
    const ks = keys.filter((k) => k.option?.[0] === group && k.option[1] === choice);
    if (!ks.length) return null;
    return { x: Math.min(...ks.map((k) => k.x)), y: Math.min(...ks.map((k) => k.y)) };
  };

  const out: KleKey[] = [];
  for (const k of keys) {
    if (!k.option) {
      out.push(k);
      continue;
    }
    const [group, choice] = k.option;
    if ((choices[group] ?? 0) !== choice) continue;
    const base = choice === 0 ? null : origin(group, 0);
    const cur = choice === 0 ? null : origin(group, choice);
    if (base && cur) {
      const dx = base.x - cur.x;
      const dy = base.y - cur.y;
      out.push({ ...k, x: k.x + dx, y: k.y + dy, rx: k.rx + dx, ry: k.ry + dy });
    } else out.push(k);
  }
  return out;
}

export function layoutBounds(keys: KleKey[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const k of keys) {
    const rad = (k.r * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    for (const [px, py] of [
      [k.x, k.y],
      [k.x + k.w, k.y],
      [k.x, k.y + k.h],
      [k.x + k.w, k.y + k.h],
    ]) {
      const dx = px - k.rx;
      const dy = py - k.ry;
      const X = k.rx + dx * cos - dy * sin;
      const Y = k.ry + dx * sin + dy * cos;
      minX = Math.min(minX, X);
      minY = Math.min(minY, Y);
      maxX = Math.max(maxX, X);
      maxY = Math.max(maxY, Y);
    }
  }
  return { minX, minY, maxX, maxY };
}
