/**
 * VIA macro text format <-> QMK dynamic macro bytes.
 *
 * Text syntax (same idea as VIA):
 *   hello          types the text
 *   {KC_ENT}       tap a key
 *   {KC_LCTL,KC_C} chord: press all in order, release in reverse
 *   {+KC_LSFT}     press (hold) a key
 *   {-KC_LSFT}     release a key
 *   {250}          wait 250 ms
 *   \{  \\         literal "{" and "\"
 */
import { keycodeName, parseKeycode } from "./keycodes";
import { t } from "./i18n";

const SS_QMK_PREFIX = 1;
const SS_TAP = 1;
const SS_DOWN = 2;
const SS_UP = 3;
const SS_DELAY = 4;
const SS_TAP_EXT = 5;
const SS_UP_EXT = 7;
const DELAY_END = 0x7c; // "|"

function basicKeycode(name: string): number {
  const code = parseKeycode(name);
  if (code === null) throw new Error(t("macro.unknownKeycode", { name: name.trim() }));
  if (code > 0xff) throw new Error(t("macro.basicOnly", { name: name.trim() }));
  return code;
}

export function encodeMacro(text: string): number[] {
  const out: number[] = [];
  const pushChar = (c: string) => {
    const b = c.charCodeAt(0);
    if (c === "\n") out.push(0x0a);
    else if (b < 0x20 || b > 0x7e) throw new Error(t("macro.asciiOnly", { c }));
    else out.push(b);
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\" && i + 1 < text.length) {
      pushChar(text[i + 1]);
      i += 2;
      continue;
    }
    if (ch !== "{") {
      pushChar(ch);
      i++;
      continue;
    }
    const end = text.indexOf("}", i);
    if (end < 0) throw new Error(t("macro.unclosed", { pos: i + 1 }));
    const body = text.slice(i + 1, end).trim();
    i = end + 1;

    if (/^\d+$/.test(body)) {
      out.push(SS_QMK_PREFIX, SS_DELAY, ...[...body].map((c) => c.charCodeAt(0)), DELAY_END);
    } else if (body.startsWith("+") || body.startsWith("-")) {
      out.push(SS_QMK_PREFIX, body[0] === "+" ? SS_DOWN : SS_UP, basicKeycode(body.slice(1)));
    } else {
      const codes = body.split(",").map(basicKeycode);
      if (codes.length === 1) out.push(SS_QMK_PREFIX, SS_TAP, codes[0]);
      else {
        for (const c of codes) out.push(SS_QMK_PREFIX, SS_DOWN, c);
        for (const c of [...codes].reverse()) out.push(SS_QMK_PREFIX, SS_UP, c);
      }
    }
  }
  return out;
}

export function decodeMacro(bytes: number[]): string {
  let s = "";
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    if (b === SS_QMK_PREFIX) {
      const action = bytes[i + 1];
      if (action >= SS_TAP && action <= SS_UP) {
        const prefix = action === SS_DOWN ? "+" : action === SS_UP ? "-" : "";
        s += `{${prefix}${keycodeName(bytes[i + 2] ?? 0)}}`;
        i += 3;
      } else if (action === SS_DELAY) {
        let j = i + 2;
        let ms = "";
        while (j < bytes.length && bytes[j] !== DELAY_END) ms += String.fromCharCode(bytes[j++]);
        s += `{${ms}}`;
        i = j + 1;
      } else if (action >= SS_TAP_EXT && action <= SS_UP_EXT) {
        // 16-bit keycodes written by other tools; shown but not re-encodable.
        const prefix = action === SS_TAP_EXT ? "" : action === SS_UP_EXT ? "-" : "+";
        s += `{${prefix}${keycodeName(((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0))}}`;
        i += 4;
      } else i += 2;
      continue;
    }
    const c = String.fromCharCode(b);
    s += c === "{" || c === "\\" ? `\\${c}` : c;
    i++;
  }
  return s;
}

/** Splits the raw macro buffer into `count` null-terminated macros. */
export function splitMacroBuffer(buffer: number[], count: number): number[][] {
  const macros: number[][] = [];
  let cur: number[] = [];
  for (const b of buffer) {
    if (macros.length >= count) break;
    if (b === 0) {
      macros.push(cur);
      cur = [];
    } else cur.push(b);
  }
  while (macros.length < count) macros.push([]);
  return macros;
}
