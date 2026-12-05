import { useMemo, useState } from "react";
import * as keyboard from "@/lib/keyboard/protocol";
import { keycodeName, pickerGroups } from "@/lib/keyboard/keycodes";
import { arrangeKeys, parseKle } from "@/lib/keyboard/kle";
import {
  KeyboardDefinition,
  forgetDefinition,
  loadBuiltinDefinition,
  packLayoutOptions,
  parseDefinition,
  storeDefinition,
  unpackLayoutOptions,
} from "@/lib/keyboard/definition";
import { hex4 } from "@/lib/format";
import { t, useLang } from "@/i18n";
import type { Run, SetStatus } from "@/app/useStatus";
import type { Pos } from "./KeyboardView";

/** Largest matrix the protocol supports (and the rows/cols inputs accept). */
export const MATRIX_MAX = 32;
export const validDim = (n: number) => Number.isInteger(n) && n >= 1 && n <= MATRIX_MAX;

interface Options {
  connected: keyboard.DeviceInfo | null;
  info: keyboard.KeyboardInfo | null;
  run: Run;
  setStatus: SetStatus;
}

/** Keymap state of the connected keyboard (definition, layers, selection) and the actions on it. */
export function useKeymap({ connected, info, run, setStatus }: Options) {
  const lang = useLang();
  const [definition, setDefinition] = useState<KeyboardDefinition | null>(null);
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(15);
  const [keymap, setKeymap] = useState<number[][][] | null>(null);
  const [layer, setLayer] = useState(0);
  const [selected, setSelected] = useState<Pos | null>(null);
  const [choices, setChoices] = useState<number[]>([]);

  const custom = definition?.customKeycodes ?? [];
  const matrixValid = validDim(rows) && validDim(cols);

  /** Physical layout from the definition, with the chosen layout options applied. */
  const keys = useMemo(
    () => (definition && definition.keymap.length ? arrangeKeys(parseKle(definition.keymap), choices) : null),
    [definition, choices],
  );

  /** Key order used to jump to the next key after assigning one. */
  const order: Pos[] = useMemo(() => {
    if (keys) return [...keys].sort((a, b) => a.y - b.y || a.x - b.x).map((k) => ({ row: k.row, col: k.col }));
    if (!matrixValid) return [];
    return Array.from({ length: rows * cols }, (_, i) => ({ row: Math.floor(i / cols), col: i % cols }));
  }, [keys, rows, cols, matrixValid]);

  const groups = useMemo(() => pickerGroups(info?.layerCount ?? 1, info?.macroCount ?? 0, custom), [info, custom, lang]);

  const selectedCode = selected && keymap ? keymap[layer]?.[selected.row]?.[selected.col] : undefined;

  async function loadKeymap(def: KeyboardDefinition | null, layerCount: number, r: number, c: number) {
    setKeymap(await keyboard.readKeymap(layerCount, r, c));
    setLayer(0);
    setSelected(null);
    if (def && def.labels.length) {
      try {
        setChoices(unpackLayoutOptions(await keyboard.getLayoutOptions(), def.labels));
      } catch {
        setChoices([]);
      }
    } else setChoices([]);
  }

  /** After connecting: use the saved definition (if any) and read the keymap. */
  async function open(def: KeyboardDefinition | null, layerCount: number) {
    setDefinition(def);
    setKeymap(null);
    if (def) {
      setRows(def.matrix.rows);
      setCols(def.matrix.cols);
      await loadKeymap(def, layerCount, def.matrix.rows, def.matrix.cols);
    }
  }

  /**
   * Re-reads the keymap from the keyboard (e.g. after a restore). Without a
   * definition, `matrix` gives the size to read.
   */
  async function reload(layerCount: number, matrix?: { rows: number; cols: number }) {
    if (definition) {
      await loadKeymap(definition, layerCount, definition.matrix.rows, definition.matrix.cols);
      return;
    }
    const r = matrix?.rows ?? rows;
    const c = matrix?.cols ?? cols;
    setRows(r);
    setCols(c);
    if (validDim(r) && validDim(c)) await loadKeymap(null, layerCount, r, c);
  }

  /** The matrix size a backup can be read with: from the definition, or from a keymap already read. */
  const backupMatrix = definition ? definition.matrix : keymap && matrixValid ? { rows, cols } : null;

  /** After disconnecting. */
  function reset() {
    setDefinition(null);
    setKeymap(null);
    setSelected(null);
  }

  const loadDefinitionFile = (file: File) =>
    run(() => t("status.readingDefinition"), async () => {
      if (!connected || !info) return;
      const raw = JSON.parse(await file.text());
      const def = parseDefinition(raw);
      if (def.vendorId !== connected.vendorId || def.productId !== connected.productId) {
        throw new Error(
          t("status.definitionMismatch", {
            def: `${hex4(def.vendorId)}:${hex4(def.productId)}`,
            kb: `${hex4(connected.vendorId)}:${hex4(connected.productId)}`,
          }),
        );
      }
      await storeDefinition(raw, def);
      setDefinition(def);
      setRows(def.matrix.rows);
      setCols(def.matrix.cols);
      await loadKeymap(def, info.layerCount, def.matrix.rows, def.matrix.cols);
      setStatus(() => t("status.definitionLoaded", { name: def.name }));
    });

  /** Removes the definition the user loaded; the bundled one (if any) takes its place. */
  const forget = () =>
    run(() => t("status.saving"), async () => {
      if (!connected || !info) return;
      await forgetDefinition(connected.vendorId, connected.productId);
      const builtin = await loadBuiltinDefinition(connected.vendorId, connected.productId);
      if (builtin) {
        await open(builtin, info.layerCount);
        setStatus(() => t("status.definitionForgottenBuiltin", { name: builtin.name }));
        return;
      }
      setDefinition(null);
      setChoices([]);
      setStatus(() => t("status.definitionForgotten"));
    });

  /** Without a definition: read the keymap as a plain rows × columns matrix. */
  const readMatrix = () =>
    run(() => t("status.readingKeymap"), async () => {
      if (!info || !matrixValid) return;
      await loadKeymap(null, info.layerCount, rows, cols);
      setStatus(() => t("status.keymapRead", { layers: info.layerCount, rows, cols }));
    });

  /** Puts a keycode on the selected key, then selects the next key. */
  const assign = (code: number) => {
    if (!selected || !keymap) {
      setStatus(() => t("status.selectKeyFirst"));
      return;
    }
    const { row, col } = selected;
    run(() => t("status.saving"), async () => {
      await keyboard.setKeycode(layer, row, col, code);
      setKeymap((prev) =>
        prev ? prev.map((l, li) => (li !== layer ? l : l.map((r, ri) => (ri !== row ? r : r.map((c, ci) => (ci === col ? code : c)))))) : prev,
      );
      const idx = order.findIndex((p) => p.row === row && p.col === col);
      setSelected(order[idx + 1] ?? null);
      setStatus(() => t("status.assigned", { layer, row, col, code: keycodeName(code, custom) }));
    });
  };

  const changeChoice = (index: number, value: number) => {
    if (!definition) return;
    const next = definition.labels.map((_, i) => (i === index ? value : choices[i] ?? 0));
    setChoices(next);
    setSelected(null);
    run(() => t("status.savingLayout"), async () => {
      await keyboard.setLayoutOptions(packLayoutOptions(next, definition.labels));
      setStatus(() => t("status.layoutSaved"));
    });
  };

  return {
    definition,
    rows,
    cols,
    keymap,
    layer,
    selected,
    choices,
    custom,
    keys,
    groups,
    selectedCode,
    matrixValid,
    setRows,
    setCols,
    setLayer,
    setSelected,
    open,
    reset,
    reload,
    backupMatrix,
    loadDefinitionFile,
    forget,
    readMatrix,
    assign,
    changeChoice,
  };
}

export type KeymapState = ReturnType<typeof useKeymap>;
