import { useId, useLayoutEffect, useRef, useState } from "react";
import { EffectOption } from "@/lib/lighting/effects";
import { isReactive, normaliseEffect } from "@/lib/lighting/simulation";
import { t } from "@/i18n";
import { Button, Muted, cx, inputClass } from "@/components/ui";
import { CheckIcon, ChevronIcon, KeyboardIcon } from "@/components/icons";
import { Field } from "./controls";

const normalise = (s: string) => s.toLowerCase().replace(/[\s_#]+/g, "");

/**
 * Searchable effect combobox: type a name or number to filter, ↑/↓/PgUp/PgDn/
 * Home/End to move, Enter to choose, Esc to close.
 */
export function EffectSelect({
  value,
  options,
  source,
  markReactive,
  onChange,
}: {
  value: number;
  options: EffectOption[];
  source: string | null;
  /** Tag effects that only light pressed keys. */
  markReactive: boolean;
  onChange: (v: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  /** How to scroll the list after the next render: centre on open, minimal on keyboard moves. */
  const scrollMode = useRef<"center" | "nearest" | null>(null);
  const listId = useId();

  const current = options.find((o) => o.value === value);
  const currentLabel = current ? current.label : t("light.notInList", { n: value });
  const idx = options.findIndex((o) => o.value === value);
  const q = normalise(query.trim());
  const filtered = q ? options.filter((o) => normalise(o.label).includes(q) || String(o.value) === q) : options;
  const active = open ? filtered[highlight] : undefined;
  const optionId = (o: EffectOption) => `${listId}-opt-${o.value}`;

  const openList = () => {
    if (open) return;
    const rect = inputRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setDropUp(below < 280 && rect.top > below);
    }
    setQuery("");
    setHighlight(Math.max(0, idx));
    scrollMode.current = "center";
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const choose = (o: EffectOption) => {
    if (o.value !== value) onChange(o.value);
    close();
  };
  const move = (to: number) => {
    if (!filtered.length) return;
    setHighlight(Math.max(0, Math.min(filtered.length - 1, to)));
    scrollMode.current = "nearest";
  };
  const step = (dir: number) => {
    const next = options[Math.min(options.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + dir))];
    if (next && next.value !== value) onChange(next.value);
  };

  // Scroll only the list (never the page), and only when asked to.
  useLayoutEffect(() => {
    const mode = scrollMode.current;
    const list = listRef.current;
    if (!open || !mode || !list) return;
    scrollMode.current = null;
    const item = list.querySelector<HTMLElement>(`[data-index="${highlight}"]`);
    if (!item) return;
    if (mode === "center") {
      list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2;
    } else if (item.offsetTop < list.scrollTop) {
      list.scrollTop = item.offsetTop - 4;
    } else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight + 4;
    }
  }, [open, highlight, filtered.length]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => (open ? move(highlight + 1) : openList()),
      ArrowUp: () => (open ? move(highlight - 1) : openList()),
      PageDown: () => open && move(highlight + 8),
      PageUp: () => open && move(highlight - 8),
      Enter: () => (open ? active && choose(active) : openList()),
      Escape: () => close(),
    };
    if (open && !query) {
      keys.Home = () => move(0);
      keys.End = () => move(filtered.length - 1);
    }
    const handler = keys[e.key];
    if (handler) {
      e.preventDefault();
      handler();
    }
  };

  return (
    <Field label={t("light.effect")} value={`#${value}`}>
      <div className="flex items-center gap-2">
        <Button onClick={() => step(-1)} disabled={idx <= 0} title={t("light.prev")} aria-label={t("light.prev")}>
          <ChevronIcon className="rotate-90" />
        </Button>
        <div className="relative flex-1">
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active ? optionId(active) : undefined}
            aria-label={t("light.effect")}
            value={open ? query : currentLabel}
            placeholder={open ? currentLabel : undefined}
            spellCheck={false}
            onClick={openList}
            onBlur={close}
            onChange={(e) => {
              if (!open) openList();
              setQuery(e.target.value);
              setHighlight(0);
              scrollMode.current = "nearest";
            }}
            onKeyDown={onKeyDown}
            className={cx(inputClass, "w-full cursor-pointer pr-10 font-bold", open && "cursor-text")}
          />
          <button
            type="button"
            tabIndex={-1}
            aria-label={t("light.effect")}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (open) close();
              else {
                inputRef.current?.focus();
                openList();
              }
            }}
            className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-xl"
          >
            <ChevronIcon className={cx("transition-transform duration-150", open && "rotate-180")} />
          </button>
          {open && (
            <ul
              ref={listRef}
              id={listId}
              role="listbox"
              aria-label={t("light.effect")}
              className={cx(
                "absolute left-0 z-20 max-h-72 w-max max-w-[min(26rem,90vw)] min-w-full scroll-slim overflow-y-auto overscroll-contain rounded-xl border-2 border-ink bg-paper p-1 shadow-pop",
                dropUp ? "bottom-[calc(100%+6px)]" : "top-[calc(100%+6px)]",
              )}
            >
              {filtered.length === 0 && <li className="px-3 py-2 text-sm font-semibold text-ink-soft">{t("light.noMatch")}</li>}
              {filtered.map((o, i) => {
                const selected = o.value === value;
                return (
                  <li
                    key={o.value}
                    id={optionId(o)}
                    data-index={i}
                    role="option"
                    aria-selected={selected}
                    className={cx(
                      "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm",
                      i === highlight ? "bg-mustard" : selected && "bg-cream-200",
                      selected ? "font-black" : "font-bold",
                    )}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(o);
                    }}
                    onMouseMove={() => i !== highlight && setHighlight(i)}
                  >
                    <span aria-hidden className="w-4">
                      {selected && <CheckIcon className="size-3.5" />}
                    </span>
                    <span className="flex-1 truncate">{o.label}</span>
                    {markReactive && isReactive(normaliseEffect(o.label)) && (
                      <span title={t("light.reactiveTag")} className="text-ink-soft">
                        <KeyboardIcon className="size-3.5" />
                        <span className="sr-only">{t("light.reactiveTag")}</span>
                      </span>
                    )}
                    <span className="w-8 text-right font-mono text-xs text-ink-soft">#{o.value}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Button onClick={() => step(1)} disabled={idx < 0 || idx === options.length - 1} title={t("light.next")} aria-label={t("light.next")}>
          <ChevronIcon className="-rotate-90" />
        </Button>
      </div>
      {source && <Muted className="text-xs">{t("light.namesFrom", { source })}</Muted>}
    </Field>
  );
}
