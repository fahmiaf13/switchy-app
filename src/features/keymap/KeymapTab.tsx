import { keycodeName } from "@/lib/keyboard/keycodes";
import { choiceNames, optionTitle } from "@/lib/keyboard/definition";
import { DownloadIcon, FolderOpenIcon, TrashIcon } from "@/components/icons";
import { Badge, Button, Card, Input, Muted, Tab, cx, inputClass } from "@/components/ui";
import { t } from "@/i18n";
import { KeyboardView, MatrixView } from "./KeyboardView";
import { KeycodePicker } from "./KeycodePicker";
import { KeymapState, MATRIX_MAX, validDim } from "./useKeymap";

/** The Keymap tab: definition, layout options, layers, the keyboard and the keycode picker. */
export function KeymapTab({ km, busy }: { km: KeymapState; busy: boolean }) {
  const { definition, rows, cols, keymap, layer, selected, custom } = km;
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {definition ? (
              <span className="font-bold">
                {t("keymap.definition")} <span className="font-black">{definition.name}</span>{" "}
                <Badge>
                  {rows}×{cols}
                </Badge>{" "}
                {definition.builtin && (
                  <Badge className="bg-mustard"title={t("keymap.builtinHint")}>
                    {t("keymap.builtin")}
                  </Badge>
                )}
              </span>
            ) : (
              <>
                <MatrixInput label={t("keymap.rows")} value={rows} onChange={km.setRows} />
                <MatrixInput label={t("keymap.cols")} value={cols} onChange={km.setCols} />
                <Button onClick={km.readMatrix} disabled={busy || !km.matrixValid}>
                  <DownloadIcon />
                  {t("keymap.read")}
                </Button>
                {!km.matrixValid && (
                  <span className="text-xs font-bold text-tomato">{t("keymap.matrixInvalid", { max: MATRIX_MAX })}</span>
                )}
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
              <FolderOpenIcon /> {definition ? t("keymap.changeDefinition") : t("keymap.loadDefinition")}
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) km.loadDefinitionFile(f);
                }}
              />
            </label>
            {definition && !definition.builtin && (
              <Button variant="ghost" onClick={km.forget}>
                <TrashIcon />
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
                  value={km.choices[i] ?? 0}
                  onChange={(e) => km.changeChoice(i, Number(e.target.value))}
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
                <Tab key={i} active={i === layer} onClick={() => km.setLayer(i)}>
                  {t("keymap.layer", { n: i })}
                </Tab>
              ))}
            </div>
            {km.keys && km.keys.length > 0 ? (
              <KeyboardView keys={km.keys} layerMap={keymap[layer]} selected={selected} onSelect={km.setSelected} custom={custom} />
            ) : (
              <MatrixView layerMap={keymap[layer]} selected={selected} onSelect={km.setSelected} custom={custom} />
            )}
            <p className="text-sm font-bold">
              {selected ? (
                <>
                  {t("keymap.selected", { layer, row: selected.row, col: selected.col })}{" "}
                  <Badge className="bg-mustard">{km.selectedCode === undefined ? "?" : keycodeName(km.selectedCode, custom)}</Badge>{" "}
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
          <KeycodePicker groups={km.groups} custom={custom} disabled={busy || !selected} onPick={km.assign} />
        </Card>
      )}
    </>
  );
}

/** Rows/columns input used when no definition is loaded. */
function MatrixInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const valid = validDim(value);
  return (
    <label className="flex items-center gap-2 text-sm font-bold">
      {label}
      <Input
        type="number"
        min={1}
        max={MATRIX_MAX}
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        aria-invalid={!valid}
        className={cx("w-16", !valid && "text-tomato")}
      />
    </label>
  );
}
