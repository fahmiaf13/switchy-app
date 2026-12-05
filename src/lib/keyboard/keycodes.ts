/**
 * QMK keycodes as used by the live-configuration protocol v12 (QMK ≥ 0.19).
 * Names follow QMK; labels are the short text shown on key caps.
 */
import { t, Key } from "@/i18n";

const NAMES = new Map<number, string>();
const LABELS = new Map<number, string>();

function def(code: number, name: string, label?: string) {
  NAMES.set(code, name);
  LABELS.set(code, label ?? name.replace(/^(KC_|QK_)/, ""));
}

def(0x0000, "KC_NO", "");
def(0x0001, "KC_TRNS", "▽");
for (let i = 0; i < 26; i++) {
  const letter = String.fromCharCode(65 + i);
  def(0x04 + i, `KC_${letter}`, letter);
}
for (let i = 0; i < 10; i++) def(0x1e + i, `KC_${(i + 1) % 10}`);
for (let i = 0; i < 12; i++) def(0x3a + i, `KC_F${i + 1}`);
for (let i = 0; i < 12; i++) def(0x68 + i, `KC_F${i + 13}`);
for (let i = 0; i < 9; i++) def(0x59 + i, `KC_P${i + 1}`, `Num ${i + 1}`);
def(0x62, "KC_P0", "Num 0");

const TABLE: [number, string, string][] = [
  [0x28, "KC_ENT", "Enter"],
  [0x29, "KC_ESC", "Esc"],
  [0x2a, "KC_BSPC", "Bksp"],
  [0x2b, "KC_TAB", "Tab"],
  [0x2c, "KC_SPC", "Space"],
  [0x2d, "KC_MINS", "-"],
  [0x2e, "KC_EQL", "="],
  [0x2f, "KC_LBRC", "["],
  [0x30, "KC_RBRC", "]"],
  [0x31, "KC_BSLS", "\\"],
  [0x32, "KC_NUHS", "#~"],
  [0x33, "KC_SCLN", ";"],
  [0x34, "KC_QUOT", "'"],
  [0x35, "KC_GRV", "`"],
  [0x36, "KC_COMM", ","],
  [0x37, "KC_DOT", "."],
  [0x38, "KC_SLSH", "/"],
  [0x39, "KC_CAPS", "Caps"],
  [0x46, "KC_PSCR", "PrtSc"],
  [0x47, "KC_SCRL", "ScrLk"],
  [0x48, "KC_PAUS", "Pause"],
  [0x49, "KC_INS", "Ins"],
  [0x4a, "KC_HOME", "Home"],
  [0x4b, "KC_PGUP", "PgUp"],
  [0x4c, "KC_DEL", "Del"],
  [0x4d, "KC_END", "End"],
  [0x4e, "KC_PGDN", "PgDn"],
  [0x4f, "KC_RGHT", "→"],
  [0x50, "KC_LEFT", "←"],
  [0x51, "KC_DOWN", "↓"],
  [0x52, "KC_UP", "↑"],
  [0x53, "KC_NUM", "NumLk"],
  [0x54, "KC_PSLS", "Num /"],
  [0x55, "KC_PAST", "Num *"],
  [0x56, "KC_PMNS", "Num -"],
  [0x57, "KC_PPLS", "Num +"],
  [0x58, "KC_PENT", "Num Enter"],
  [0x63, "KC_PDOT", "Num ."],
  [0x64, "KC_NUBS", "\\|"],
  [0x65, "KC_APP", "Menu"],
  // Media & system
  [0xa5, "KC_PWR", "Power"],
  [0xa6, "KC_SLEP", "Sleep"],
  [0xa7, "KC_WAKE", "Wake"],
  [0xa8, "KC_MUTE", "Mute"],
  [0xa9, "KC_VOLU", "Vol +"],
  [0xaa, "KC_VOLD", "Vol -"],
  [0xab, "KC_MNXT", "Next"],
  [0xac, "KC_MPRV", "Prev"],
  [0xad, "KC_MSTP", "Stop"],
  [0xae, "KC_MPLY", "Play"],
  [0xaf, "KC_MSEL", "Media"],
  [0xb0, "KC_EJCT", "Eject"],
  [0xb1, "KC_MAIL", "Mail"],
  [0xb2, "KC_CALC", "Calc"],
  [0xb3, "KC_MYCM", "My PC"],
  [0xb4, "KC_WSCH", "Search"],
  [0xb5, "KC_WHOM", "Web Home"],
  [0xb6, "KC_WBAK", "Web Back"],
  [0xb7, "KC_WFWD", "Web Fwd"],
  [0xb8, "KC_WSTP", "Web Stop"],
  [0xb9, "KC_WREF", "Refresh"],
  [0xba, "KC_WFAV", "Favorites"],
  [0xbb, "KC_MFFD", "FFwd"],
  [0xbc, "KC_MRWD", "Rewind"],
  [0xbd, "KC_BRIU", "Bright +"],
  [0xbe, "KC_BRID", "Bright -"],
  // Modifiers
  [0xe0, "KC_LCTL", "LCtrl"],
  [0xe1, "KC_LSFT", "LShift"],
  [0xe2, "KC_LALT", "LAlt"],
  [0xe3, "KC_LGUI", "LWin"],
  [0xe4, "KC_RCTL", "RCtrl"],
  [0xe5, "KC_RSFT", "RShift"],
  [0xe6, "KC_RALT", "RAlt"],
  [0xe7, "KC_RGUI", "RWin"],
  // Backlight
  [0x7800, "BL_ON", "BL On"],
  [0x7801, "BL_OFF", "BL Off"],
  [0x7802, "BL_TOGG", "BL Tog"],
  [0x7803, "BL_DOWN", "BL -"],
  [0x7804, "BL_UP", "BL +"],
  [0x7805, "BL_STEP", "BL Step"],
  [0x7806, "BL_BRTG", "BL Breath"],
  // RGB
  [0x7820, "RGB_TOG", "RGB Tog"],
  [0x7821, "RGB_MOD", "RGB Mode +"],
  [0x7822, "RGB_RMOD", "RGB Mode -"],
  [0x7823, "RGB_HUI", "Hue +"],
  [0x7824, "RGB_HUD", "Hue -"],
  [0x7825, "RGB_SAI", "Sat +"],
  [0x7826, "RGB_SAD", "Sat -"],
  [0x7827, "RGB_VAI", "Bright +"],
  [0x7828, "RGB_VAD", "Bright -"],
  [0x7829, "RGB_SPI", "Speed +"],
  [0x782a, "RGB_SPD", "Speed -"],
  // Special
  [0x7c00, "QK_BOOT", "Boot"],
  [0x7c01, "QK_RBT", "Reboot"],
  [0x7c02, "DB_TOGG", "Debug"],
  [0x7c03, "EE_CLR", "EE Clear"],
  [0x7c16, "QK_GESC", "Esc `"],
];
for (const [code, name, label] of TABLE) def(code, name, label);

const BY_NAME = new Map<string, number>([...NAMES].map(([code, name]) => [name, code]));
const ALIASES: Record<string, number> = {
  _______: 0x0001,
  XXXXXXX: 0x0000,
  KC_TRANSPARENT: 0x0001,
  KC_ENTER: 0x28,
  KC_ESCAPE: 0x29,
  KC_BACKSPACE: 0x2a,
  KC_SPACE: 0x2c,
  KC_DELETE: 0x4c,
  KC_RIGHT: 0x4f,
  KC_LCTRL: 0xe0,
  KC_LSHIFT: 0xe1,
  KC_RCTRL: 0xe4,
  KC_RSHIFT: 0xe5,
};

/** Layer functions: [name, base code]; the layer number is added to the base. */
const LAYER_FNS: [string, number][] = [
  ["TO", 0x5200],
  ["MO", 0x5220],
  ["DF", 0x5240],
  ["TG", 0x5260],
  ["OSL", 0x5280],
  ["TT", 0x52c0],
];
const QK_ONE_SHOT_MOD = 0x52a0;
const QK_MACRO = 0x7700;

/** Dynamic macro keys M0–M31. */
export const isMacroKeycode = (code: number) => code >= QK_MACRO && code < QK_MACRO + 32;
const QK_KB = 0x7e00;

const MOD_BITS: Record<string, number> = {
  LCTL: 0x01,
  LSFT: 0x02,
  LALT: 0x04,
  LGUI: 0x08,
  RCTL: 0x11,
  RSFT: 0x12,
  RALT: 0x14,
  RGUI: 0x18,
};
const MOD_SHORT: Record<string, string> = { CTL: "Ctrl", SFT: "Shift", ALT: "Alt", GUI: "Win" };

function modNames(mods: number): string[] {
  const side = mods & 0x10 ? "R" : "L";
  return (["CTL", "SFT", "ALT", "GUI"] as const).filter((_, i) => mods & (1 << i)).map((m) => side + m);
}

function modShort(mods: number): string {
  return modNames(mods)
    .map((m) => (mods & 0x10 ? "R" : "") + MOD_SHORT[m.slice(1)])
    .join("+");
}

const hex4 = (code: number) => `0x${code.toString(16).padStart(4, "0").toUpperCase()}`;

/** Full QMK-style name, e.g. KC_A, LT(1, KC_SPC), MO(2). */
export function keycodeName(code: number, custom: string[] = []): string {
  const name = NAMES.get(code);
  if (name) return name;
  if (code >= 0x0100 && code <= 0x1fff) {
    return modNames((code >> 8) & 0x1f).reduceRight((acc, m) => `${m}(${acc})`, keycodeName(code & 0xff));
  }
  if (code >= 0x2000 && code <= 0x3fff) {
    const mods = modNames((code >> 8) & 0x1f).map((m) => `MOD_${m}`);
    return `MT(${mods.join("|")}, ${keycodeName(code & 0xff)})`;
  }
  if (code >= 0x4000 && code <= 0x4fff) return `LT(${(code >> 8) & 0xf}, ${keycodeName(code & 0xff)})`;
  for (const [fn, base] of LAYER_FNS) if (code >= base && code < base + 32) return `${fn}(${code - base})`;
  if (code >= QK_ONE_SHOT_MOD && code < QK_ONE_SHOT_MOD + 32) {
    return `OSM(${modNames(code & 0x1f).map((m) => `MOD_${m}`).join("|")})`;
  }
  if (code >= QK_MACRO && code < QK_MACRO + 32) return `M${code - QK_MACRO}`;
  if (code >= QK_KB && code < QK_KB + 64) return custom[code - QK_KB] ?? `CUSTOM(${code - QK_KB})`;
  return hex4(code);
}

/** Short label for a key cap (may contain a newline for tap/hold keys). */
export function keycodeLabel(code: number, custom: string[] = []): string {
  const label = LABELS.get(code);
  if (label !== undefined) return label;
  if (code >= 0x0100 && code <= 0x1fff) return `${modShort((code >> 8) & 0x1f)}+${keycodeLabel(code & 0xff)}`;
  if (code >= 0x2000 && code <= 0x3fff) return `${keycodeLabel(code & 0xff)}\n${modShort((code >> 8) & 0x1f)}`;
  if (code >= 0x4000 && code <= 0x4fff) return `${keycodeLabel(code & 0xff)}\nL${(code >> 8) & 0xf}`;
  if (code >= QK_ONE_SHOT_MOD && code < QK_ONE_SHOT_MOD + 32) return `OSM\n${modShort(code & 0x1f)}`;
  return keycodeName(code, custom);
}

function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

function parseMods(s: string): number | null {
  let bits = 0;
  for (const part of s.split("|")) {
    const b = MOD_BITS[part.replace(/^MOD_/, "")];
    if (b === undefined) return null;
    bits |= b;
  }
  return bits & 0x1f;
}

function toInt(s: string | undefined): number | null {
  return s !== undefined && /^\d+$/.test(s) ? Number(s) : null;
}

/**
 * Parses a keycode: a name (KC_A, A, MO(1), LT(1,KC_SPC), MT(MOD_LCTL,KC_A),
 * LSFT(KC_1), OSM(MOD_LSFT), M0) or hex (0x0004). Returns null if invalid.
 */
export function parseKeycode(input: string, custom: string[] = []): number | null {
  const s = input.trim().toUpperCase().replace(/\s+/g, "");
  if (!s) return null;
  if (/^0X[0-9A-F]{1,4}$/.test(s)) return parseInt(s, 16);
  const direct = BY_NAME.get(s) ?? BY_NAME.get(`KC_${s}`) ?? ALIASES[s];
  if (direct !== undefined) return direct;
  const customIdx = custom.findIndex((c) => c.toUpperCase() === s);
  if (customIdx >= 0 && customIdx < 64) return QK_KB + customIdx;
  const macro = /^M(\d+)$/.exec(s);
  if (macro && Number(macro[1]) < 32) return QK_MACRO + Number(macro[1]);

  const call = /^([A-Z_]+)\((.*)\)$/.exec(s);
  if (!call) return null;
  const [, fn, argStr] = call;
  const args = splitArgs(argStr);

  const layerFn = LAYER_FNS.find(([name]) => name === fn);
  if (layerFn) {
    const n = toInt(args[0]);
    return args.length === 1 && n !== null && n < 32 ? layerFn[1] + n : null;
  }
  if (fn in MOD_BITS && args.length === 1) {
    const inner = parseKeycode(args[0], custom);
    return inner !== null && inner <= 0x1fff ? inner | (MOD_BITS[fn] << 8) : null;
  }
  if (fn === "LT" && args.length === 2) {
    const l = toInt(args[0]);
    const kc = parseKeycode(args[1], custom);
    return l !== null && l < 16 && kc !== null && kc <= 0xff ? 0x4000 | (l << 8) | kc : null;
  }
  if (fn === "MT" && args.length === 2) {
    const mods = parseMods(args[0]);
    const kc = parseKeycode(args[1], custom);
    return mods && kc !== null && kc <= 0xff ? 0x2000 | (mods << 8) | kc : null;
  }
  if (fn === "OSM" && args.length === 1) {
    const mods = parseMods(args[0]);
    return mods ? QK_ONE_SHOT_MOD | mods : null;
  }
  if ((fn === "CUSTOM" || fn === "USER") && args.length === 1) {
    const n = toInt(args[0]);
    return n !== null && n < 64 ? QK_KB + n : null;
  }
  return null;
}

export function keycodeHelp(code: number): string | undefined {
  for (const [fn, base] of LAYER_FNS) if (code >= base && code < base + 32) return t(`layerHelp.${fn}` as Key);
  return undefined;
}

export interface PickerGroup {
  id: string;
  title: string;
  codes: number[];
  /** Shown but not selectable yet (feature still in development). */
  inDevelopment?: boolean;
}

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function pickerGroups(layerCount: number, macroCount: number, custom: string[]): PickerGroup[] {
  const groups: PickerGroup[] = [
    { id: "basic", title: t("group.basic"), codes: [...range(0x04, 0x1d), ...range(0x1e, 0x27), ...range(0x28, 0x38), 0x64, 0x01, 0x00] },
    { id: "mods", title: t("group.mods"), codes: [...range(0xe0, 0xe7), 0x39, 0x65, 0x7c16, ...range(0x46, 0x52)] },
    { id: "fn", title: t("group.fn"), codes: [...range(0x3a, 0x45), ...range(0x68, 0x73), ...range(0x53, 0x63)] },
    { id: "media", title: t("group.media"), codes: range(0xa5, 0xbe) },
    {
      id: "layer",
      title: t("group.layer"),
      codes: ["MO", "TG", "TO", "OSL", "TT", "DF"].flatMap((fn) => {
        const base = LAYER_FNS.find(([name]) => name === fn)![1];
        return range(0, Math.max(layerCount, 1) - 1).map((l) => base + l);
      }),
    },
    { id: "lighting", title: t("group.lighting"), codes: [...range(0x7820, 0x782a), ...range(0x7800, 0x7806)] },
  ];
  groups.push({
    id: "special",
    title: t("group.special"),
    codes: [...range(0x7c00, 0x7c03), ...custom.slice(0, 64).map((_, i) => QK_KB + i)],
  });
  // Macros are still in development: listed last and disabled, like the Macro tab.
  if (macroCount > 0) {
    groups.push({ id: "macro", title: t("group.macro"), codes: range(QK_MACRO, QK_MACRO + macroCount - 1), inDevelopment: true });
  }
  return groups;
}

// ---- Physical keys ------------------------------------------------------------

const EVENT_CODES: Record<number, string> = {
  0x28: "Enter",
  0x29: "Escape",
  0x2a: "Backspace",
  0x2b: "Tab",
  0x2c: "Space",
  0x2d: "Minus",
  0x2e: "Equal",
  0x2f: "BracketLeft",
  0x30: "BracketRight",
  0x31: "Backslash",
  0x33: "Semicolon",
  0x34: "Quote",
  0x35: "Backquote",
  0x36: "Comma",
  0x37: "Period",
  0x38: "Slash",
  0x39: "CapsLock",
  0x46: "PrintScreen",
  0x47: "ScrollLock",
  0x48: "Pause",
  0x49: "Insert",
  0x4a: "Home",
  0x4b: "PageUp",
  0x4c: "Delete",
  0x4d: "End",
  0x4e: "PageDown",
  0x4f: "ArrowRight",
  0x50: "ArrowLeft",
  0x51: "ArrowDown",
  0x52: "ArrowUp",
  0x53: "NumLock",
  0x54: "NumpadDivide",
  0x55: "NumpadMultiply",
  0x56: "NumpadSubtract",
  0x57: "NumpadAdd",
  0x58: "NumpadEnter",
  0x62: "Numpad0",
  0x63: "NumpadDecimal",
  0x64: "IntlBackslash",
  0x65: "ContextMenu",
  0xe0: "ControlLeft",
  0xe1: "ShiftLeft",
  0xe2: "AltLeft",
  0xe3: "MetaLeft",
  0xe4: "ControlRight",
  0xe5: "ShiftRight",
  0xe6: "AltRight",
  0xe7: "MetaRight",
  0x7c16: "Escape", // QK_GESC
};

/**
 * The browser KeyboardEvent.code a keycode produces, so key presses on the
 * real keyboard can be matched to matrix positions. Mod-tap / layer-tap keys
 * count as their tap key. Returns null for keys with no such code (layers…).
 */
export function eventCodeFor(code: number): string | null {
  if (code >= 0x2000 && code <= 0x4fff) code &= 0xff; // MT(), LT()
  if (code >= 0x04 && code <= 0x1d) return `Key${String.fromCharCode(65 + code - 0x04)}`;
  if (code >= 0x1e && code <= 0x27) return `Digit${(code - 0x1e + 1) % 10}`;
  if (code >= 0x3a && code <= 0x45) return `F${code - 0x3a + 1}`;
  if (code >= 0x68 && code <= 0x73) return `F${code - 0x68 + 13}`;
  if (code >= 0x59 && code <= 0x61) return `Numpad${code - 0x59 + 1}`;
  return EVENT_CODES[code] ?? null;
}
