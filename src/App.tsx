import { useEffect, useMemo, useState } from "react";
import * as via from "./via";
import { keycodeName, pickerGroups } from "./keycodes";
import { arrangeKeys, parseKle } from "./kle";
import {
  ViaDefinition,
  choiceNames,
  forgetDefinition,
  loadStoredDefinition,
  optionTitle,
  packLayoutOptions,
  parseDefinition,
  storeDefinition,
  unpackLayoutOptions,
} from "./definition";
import { KeyboardView, MatrixView, Pos } from "./components/KeyboardView";
import { KeycodePicker } from "./components/KeycodePicker";
import { MacroEditor } from "./components/MacroEditor";
import { LightingPanel } from "./components/LightingPanel";
import { Badge, Button, Card, CardTitle, Input, Muted, Tab, cx, inputClass } from "./components/ui";
import logo from "./assets/logo.png";
import { LANGS, Key, setLang, t, useLang } from "./i18n";

type Tab = "keymap" | "macro" | "lighting";

interface KeyboardInfo {
  protocol: number;
  layerCount: number;
  macroCount: number;
}

const TABS: { id: Tab; label: Key; icon: string }[] = [
  { id: "keymap", label: "tab.keymap", icon: "⌨" },
  { id: "macro", label: "tab.macro", icon: "⚡" },
  { id: "lighting", label: "tab.lighting", icon: "✦" },
];

const hex = (n: number) => n.toString(16).padStart(4, "0").toUpperCase();
const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

function App() {
  const lang = useLang();
  const [devices, setDevices] = useState<via.DeviceInfo[]>([]);
  const [connected, setConnected] = useState<via.DeviceInfo | null>(null);
  const [info, setInfo] = useState<KeyboardInfo | null>(null);
  const [definition, setDefinition] = useState<ViaDefinition | null>(null);
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(15);
  const [keymap, setKeymap] = useState<number[][][] | null>(null);
  const [layer, setLayer] = useState(0);
  const [selected, setSelected] = useState<Pos | null>(null);
  const [choices, setChoices] = useState<number[]>([]);
  const [tab, setTab] = useState<Tab>("keymap");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const custom = definition?.customKeycodes ?? [];
  const isError = status.startsWith("Error");

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(true);
    setStatus(label);
    try {
      await fn();
    } catch (e) {
      setStatus(`Error: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const keys = useMemo(
    () => (definition && definition.keymap.length ? arrangeKeys(parseKle(definition.keymap), choices) : null),
    [definition, choices],
  );

  /** Key order used to jump to the next key after assigning one. */
  const order: Pos[] = useMemo(() => {
    if (keys) return [...keys].sort((a, b) => a.y - b.y || a.x - b.x).map((k) => ({ row: k.row, col: k.col }));
    return Array.from({ length: rows * cols }, (_, i) => ({ row: Math.floor(i / cols), col: i % cols }));
  }, [keys, rows, cols]);

  const groups = useMemo(() => pickerGroups(info?.layerCount ?? 1, info?.macroCount ?? 0, custom), [info, custom, lang]);

  const refresh = () =>
    run(t("status.scanning"), async () => {
      const list = await via.listDevices();
      setDevices(list);
      setStatus(list.length ? t("status.found", { n: list.length }) : t("status.noneFound"));
    });

  useEffect(() => {
    refresh();
  }, []);

  async function loadKeymap(def: ViaDefinition | null, layerCount: number, r: number, c: number) {
    setKeymap(await via.readKeymap(layerCount, r, c));
    setLayer(0);
    setSelected(null);
    if (def && def.labels.length) {
      try {
        setChoices(unpackLayoutOptions(await via.getLayoutOptions(), def.labels));
      } catch {
        setChoices([]);
      }
    } else setChoices([]);
  }

  const handleConnect = (d: via.DeviceInfo) =>
    run(t("status.connecting", { name: d.productName }), async () => {
      await via.connect(d.path);
      const protocol = await via.getProtocolVersion();
      const layerCount = await via.getLayerCount();
      let macroCount = 0;
      try {
        macroCount = await via.getMacroCount();
      } catch {
        // keyboard without dynamic macros
      }
      const def = loadStoredDefinition(d.vendorId, d.productId);
      setConnected(d);
      setInfo({ protocol, layerCount, macroCount });
      setDefinition(def);
      setKeymap(null);
      setTab("keymap");
      if (def) {
        setRows(def.matrix.rows);
        setCols(def.matrix.cols);
        await loadKeymap(def, layerCount, def.matrix.rows, def.matrix.cols);
      }
      const warn = protocol < 12 ? t("status.oldProtocol") : "";
      setStatus(t("status.connected", { name: d.productName }) + (def ? "" : t("status.needDefinition")) + warn);
    });

  const handleDisconnect = () =>
    run(t("status.disconnecting"), async () => {
      await via.disconnect();
      setConnected(null);
      setInfo(null);
      setDefinition(null);
      setKeymap(null);
      setSelected(null);
      setStatus(t("status.disconnected"));
    });

  const loadDefinitionFile = (file: File) =>
    run(t("status.readingDefinition"), async () => {
      if (!connected || !info) return;
      const raw = JSON.parse(await file.text());
      const def = parseDefinition(raw);
      if (def.vendorId !== connected.vendorId || def.productId !== connected.productId) {
        throw new Error(
          t("status.definitionMismatch", {
            def: `${hex(def.vendorId)}:${hex(def.productId)}`,
            kb: `${hex(connected.vendorId)}:${hex(connected.productId)}`,
          }),
        );
      }
      storeDefinition(raw, def);
      setDefinition(def);
      setRows(def.matrix.rows);
      setCols(def.matrix.cols);
      await loadKeymap(def, info.layerCount, def.matrix.rows, def.matrix.cols);
      setStatus(t("status.definitionLoaded", { name: def.name }));
    });

  const handleForgetDefinition = () => {
    if (!connected) return;
    forgetDefinition(connected.vendorId, connected.productId);
    setDefinition(null);
    setChoices([]);
    setStatus(t("status.definitionForgotten"));
  };

  const readMatrixKeymap = () =>
    run(t("status.readingKeymap"), async () => {
      if (!info) return;
      await loadKeymap(null, info.layerCount, rows, cols);
      setStatus(t("status.keymapRead", { layers: info.layerCount, rows, cols }));
    });

  const assign = (code: number) => {
    if (!selected || !keymap) {
      setStatus(t("status.selectKeyFirst"));
      return;
    }
    const { row, col } = selected;
    run(t("status.saving"), async () => {
      await via.setKeycode(layer, row, col, code);
      setKeymap((prev) =>
        prev ? prev.map((l, li) => (li !== layer ? l : l.map((r, ri) => (ri !== row ? r : r.map((c, ci) => (ci === col ? code : c)))))) : prev,
      );
      const idx = order.findIndex((p) => p.row === row && p.col === col);
      setSelected(order[idx + 1] ?? null);
      setStatus(t("status.assigned", { layer, row, col, code: keycodeName(code, custom) }));
    });
  };

  const changeChoice = (index: number, value: number) => {
    if (!definition) return;
    const next = definition.labels.map((_, i) => (i === index ? value : choices[i] ?? 0));
    setChoices(next);
    setSelected(null);
    run(t("status.savingLayout"), async () => {
      await via.setLayoutOptions(packLayoutOptions(next, definition.labels));
      setStatus(t("status.layoutSaved"));
    });
  };

  const selectedCode = selected && keymap ? keymap[layer]?.[selected.row]?.[selected.col] : undefined;

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-5 p-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src={logo} alt="" className="size-14 rounded-full border-[3px] border-ink shadow-pop-sm" />
          <div>
            <h1 className="text-2xl leading-none font-black tracking-tight">
              <span className="inline-block -rotate-2 rounded-lg border-2 border-ink bg-mustard px-2.5 py-0.5 shadow-pop-sm">
                Switchy
              </span>
            </h1>
            <Muted className="mt-1 block text-xs">{t("app.subtitle")}</Muted>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
        {status && (
          <div
            role="status"
            className={cx(
              "max-w-md rounded-xl border-2 border-ink px-3 py-1.5 text-sm font-bold shadow-pop-sm",
              isError ? "bg-tomato text-paper" : busy ? "bg-mustard" : "bg-paper",
            )}
          >
            {busy && <span className="mr-1.5 inline-block animate-spin">◐</span>}
            {status}
          </div>
        )}
        <div role="group" aria-label={t("app.language")} className="flex gap-1.5">
          {LANGS.map((l) => (
            <Tab key={l.id} active={lang === l.id} onClick={() => setLang(l.id)} className="px-2.5 py-1 text-xs">
              {l.label}
            </Tab>
          ))}
        </div>
        </div>
      </header>

      {/* Devices */}
      <Card>
        <CardTitle
          aside={
            <Button onClick={refresh} disabled={busy}>
              {t("devices.rescan")}
            </Button>
          }
        >
          {t("devices.title")}
        </CardTitle>
        {devices.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-ink/40 p-6 text-center">
            <Muted>{t("devices.empty")}</Muted>
          </div>
        )}
        <ul className="flex flex-col gap-2.5">
          {devices.map((d) => {
            const isOn = connected?.path === d.path;
            return (
              <li
                key={d.path}
                className={cx(
                  "flex items-center justify-between gap-3 rounded-xl border-2 border-ink px-4 py-3 transition",
                  isOn ? "bg-mustard/50 shadow-pop-sm" : "bg-white",
                )}
              >
                <div className="flex items-center gap-3">
                  <span className={cx("size-3 rounded-full border-2 border-ink", isOn ? "bg-[#4ade80]" : "bg-cream-300")} />
                  <div className="flex flex-col">
                    <strong className="font-black">{d.productName}</strong>
                    <Muted className="text-xs">
                      {d.manufacturer} · {hex(d.vendorId)}:{hex(d.productId)}
                    </Muted>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isOn && info && (
                    <div className="hidden gap-1.5 sm:flex">
                      <Badge>VIA v{info.protocol}</Badge>
                      <Badge>{t("devices.layers", { n: info.layerCount })}</Badge>
                      <Badge>{t("devices.macros", { n: info.macroCount })}</Badge>
                    </div>
                  )}
                  {isOn ? (
                    <Button onClick={handleDisconnect} disabled={busy}>
                      {t("devices.disconnect")}
                    </Button>
                  ) : (
                    <Button variant="primary" onClick={() => handleConnect(d)} disabled={busy || connected !== null}>
                      {t("devices.connect")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {connected && info && (
        <>
          <nav className="flex gap-2.5">
            {TABS.map((tb) => (
              <Tab key={tb.id} active={tab === tb.id} onClick={() => setTab(tb.id)} className="px-5 py-2 text-base">
                <span aria-hidden>{tb.icon}</span> {t(tb.label)}
              </Tab>
            ))}
          </nav>

          {tab === "keymap" && (
            <>
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    {definition ? (
                      <span className="font-bold">
                        {t("keymap.definition")} <span className="font-black">{definition.name}</span>{" "}
                        <Badge>
                          {rows}×{cols}
                        </Badge>
                      </span>
                    ) : (
                      <>
                        <label className="flex items-center gap-2 text-sm font-bold">
                          {t("keymap.rows")}
                          <Input type="number" min={1} max={32} value={rows} onChange={(e) => setRows(+e.target.value)} className="w-16" />
                        </label>
                        <label className="flex items-center gap-2 text-sm font-bold">
                          {t("keymap.cols")}
                          <Input type="number" min={1} max={32} value={cols} onChange={(e) => setCols(+e.target.value)} className="w-16" />
                        </label>
                        <Button onClick={readMatrixKeymap} disabled={busy}>
                          {t("keymap.read")}
                        </Button>
                      </>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      className={cx(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-ink bg-mustard px-3.5 py-1.5 text-sm font-extrabold shadow-pop-sm",
                        "transition-all hover:bg-mustard-600 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
                      )}
                    >
                      ⇪ {definition ? t("keymap.changeDefinition") : t("keymap.loadDefinition")}
                      <input
                        type="file"
                        accept=".json,application/json"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) loadDefinitionFile(f);
                        }}
                      />
                    </label>
                    {definition && (
                      <Button variant="ghost" onClick={handleForgetDefinition}>
                        {t("keymap.forgetDefinition")}
                      </Button>
                    )}
                  </div>
                </div>

                {definition && definition.labels.length > 0 && (
                  <div className="flex flex-wrap gap-4 rounded-xl border-2 border-ink bg-cream-200 p-3">
                    {definition.labels.map((label, i) => (
                      <label key={i} className="flex items-center gap-2 text-sm font-bold">
                        {optionTitle(label)}
                        <select
                          value={choices[i] ?? 0}
                          onChange={(e) => changeChoice(i, Number(e.target.value))}
                          disabled={busy}
                          className={inputClass}
                        >
                          {choiceNames(label).map((name, ci) => (
                            <option key={ci} value={ci}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                )}

                {keymap && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {keymap.map((_, i) => (
                        <Tab key={i} active={i === layer} onClick={() => setLayer(i)}>
                          {t("keymap.layer", { n: i })}
                        </Tab>
                      ))}
                    </div>
                    {keys && keys.length > 0 ? (
                      <KeyboardView keys={keys} layerMap={keymap[layer]} selected={selected} onSelect={setSelected} custom={custom} />
                    ) : (
                      <MatrixView layerMap={keymap[layer]} selected={selected} onSelect={setSelected} custom={custom} />
                    )}
                    <p className="text-sm font-bold">
                      {selected ? (
                        <>
                          {t("keymap.selected", { layer, row: selected.row, col: selected.col })}{" "}
                          <Badge className="bg-mustard">{selectedCode === undefined ? "?" : keycodeName(selectedCode, custom)}</Badge>{" "}
                          <Muted>{t("keymap.pickBelow")}</Muted>
                        </>
                      ) : (
                        <Muted>{t("keymap.clickKey")}</Muted>
                      )}
                    </p>
                  </>
                )}
              </Card>

              {keymap && (
                <Card>
                  <KeycodePicker groups={groups} custom={custom} disabled={busy || !selected} onPick={assign} />
                </Card>
              )}
            </>
          )}

          {tab === "macro" && (
            <Card>
              <MacroEditor count={info.macroCount} onStatus={setStatus} />
            </Card>
          )}

          {tab === "lighting" && (
            <Card>
              <LightingPanel menus={definition?.menus ?? []} onStatus={setStatus} />
            </Card>
          )}
        </>
      )}
    </main>
  );
}

export default App;
