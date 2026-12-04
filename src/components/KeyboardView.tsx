import { KleKey, layoutBounds } from "../kle";
import { keycodeLabel, keycodeName } from "../keycodes";
import { cx } from "./ui";
import { t, useLang } from "../i18n";

const U = 56; // pixels per key unit

export interface Pos {
  row: number;
  col: number;
}

interface Props {
  layerMap: number[][];
  selected: Pos | null;
  onSelect: (pos: Pos) => void;
  custom: string[];
}

const isSelected = (sel: Pos | null, row: number, col: number) => sel?.row === row && sel?.col === col;

function keyClass(selected: boolean, code: number | undefined) {
  return cx(
    "cursor-pointer overflow-hidden rounded-lg border-2 border-b-[5px] border-ink p-0.5 text-[11px] leading-tight font-extrabold whitespace-pre-line break-words",
    "transition-[transform,background-color] duration-100 hover:-translate-y-0.5 active:translate-y-0.5",
    selected ? "z-10 bg-mustard ring-4 ring-mustard/50" : code === 0x0001 ? "bg-cream-300 text-ink-soft" : "bg-paper hover:bg-cream-200",
  );
}

/** The keyboard "plate": dark rounded base like the logo's switch body. */
function Plate({ children }: { children: React.ReactNode }) {
  return <div className="overflow-auto rounded-2xl border-[3px] border-ink bg-ink p-4 shadow-pop">{children}</div>;
}

/** Physical layout from a VIA definition. */
export function KeyboardView({ keys, layerMap, selected, onSelect, custom }: Props & { keys: KleKey[] }) {
  useLang();
  const b = layoutBounds(keys);
  return (
    <Plate>
      <div className="relative mx-auto" style={{ width: (b.maxX - b.minX) * U, height: (b.maxY - b.minY) * U }}>
        {keys.map((k, i) => {
          const code = layerMap[k.row]?.[k.col];
          return (
            <button
              key={i}
              className={cx("absolute", keyClass(isSelected(selected, k.row, k.col), code))}
              title={`[${k.row},${k.col}] ${code === undefined ? t("keymap.outsideMatrix") : keycodeName(code, custom)}`}
              onClick={() => onSelect({ row: k.row, col: k.col })}
              style={{
                left: (k.x - b.minX) * U,
                top: (k.y - b.minY) * U,
                width: k.w * U - 4,
                height: k.h * U - 4,
                rotate: k.r ? `${k.r}deg` : undefined,
                transformOrigin: `${(k.rx - k.x) * U}px ${(k.ry - k.y) * U}px`,
              }}
            >
              {code === undefined ? "?" : keycodeLabel(code, custom)}
            </button>
          );
        })}
      </div>
    </Plate>
  );
}

/** Fallback when no definition is loaded: plain row × column grid. */
export function MatrixView({ layerMap, selected, onSelect, custom }: Props) {
  const cols = layerMap[0]?.length ?? 0;
  return (
    <Plate>
      <div className="mx-auto grid w-max gap-1" style={{ gridTemplateColumns: `repeat(${cols}, ${U - 4}px)` }}>
        {layerMap.flatMap((r, row) =>
          r.map((code, col) => (
            <button
              key={`${row}-${col}`}
              className={cx("h-[52px]", keyClass(isSelected(selected, row, col), code))}
              title={`[${row},${col}] ${keycodeName(code, custom)}`}
              onClick={() => onSelect({ row, col })}
            >
              {keycodeLabel(code, custom)}
            </button>
          )),
        )}
      </div>
    </Plate>
  );
}
