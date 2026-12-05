import { KleKey, layoutBounds } from "@/lib/keyboard/kle";
import { keycodeLabel, keycodeName } from "@/lib/keyboard/keycodes";
import { cx } from "@/components/ui";
import { t, useLang } from "@/i18n";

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

/** Dark keycaps like the lighting preview; the selected key glows like a lit LED. */
function keyClass(selected: boolean, code: number | undefined) {
  return cx(
    "group cursor-pointer overflow-hidden rounded-[8px] p-0.5 text-[11px] leading-tight font-extrabold whitespace-pre-line break-words outline-none",
    "transition-[transform,background-color,box-shadow] duration-100 hover:-translate-y-0.5 active:translate-y-0.5",
    "focus-visible:ring-2 focus-visible:ring-cream",
    selected
      ? "z-10 bg-mustard text-ink shadow-[0_0_18px_4px_rgba(251,192,78,0.55)]"
      : code === 0x0001
        ? "bg-[#2b2620] text-cream/35 hover:bg-[#3a332b]"
        : "bg-[#2b2620] text-cream hover:bg-[#3a332b]",
  );
}

/** Keycap face: the slightly lighter top surface plus the legend. */
function KeyFace({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden className="pointer-events-none absolute inset-x-[10%] top-[8%] h-[68%] rounded-[6px] bg-white/[0.07]" />
      <span className="relative">{label}</span>
    </>
  );
}

/** The keyboard plate, same as the lighting preview. */
function Plate({ children }: { children: React.ReactNode }) {
  return <div className="overflow-auto rounded-2xl border-[3px] border-ink bg-[#1e1a14] p-4 shadow-pop">{children}</div>;
}

/** Physical layout from a keyboard definition. */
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
              <KeyFace label={code === undefined ? "?" : keycodeLabel(code, custom)} />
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
              className={cx("relative h-[52px]", keyClass(isSelected(selected, row, col), code))}
              title={`[${row},${col}] ${keycodeName(code, custom)}`}
              onClick={() => onSelect({ row, col })}
            >
              <KeyFace label={keycodeLabel(code, custom)} />
            </button>
          )),
        )}
      </div>
    </Plate>
  );
}
