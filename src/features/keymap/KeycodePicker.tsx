import { useState } from "react";
import { PickerGroup, isMacroKeycode, keycodeHelp, keycodeLabel, keycodeName, parseKeycode } from "@/lib/keyboard/keycodes";
import { Button, CardTitle, InDevelopmentBadge, Input, Muted, Tab } from "@/components/ui";
import { t, useLang } from "@/i18n";
import { CheckIcon } from "@/components/icons";

interface Props {
  groups: PickerGroup[];
  custom: string[];
  disabled: boolean;
  onPick: (code: number) => void;
}

export function KeycodePicker({ groups, custom, disabled, onPick }: Props) {
  useLang();
  const [active, setActive] = useState(groups[0]?.id);
  const [expr, setExpr] = useState("");
  const [error, setError] = useState("");
  const group = groups.find((g) => g.id === active) ?? groups[0];

  const submit = () => {
    const code = parseKeycode(expr, custom);
    if (code === null) {
      setError(t("picker.unknown"));
      return;
    }
    // Macros are still in development (same as the disabled Macro category).
    if (isMacroKeycode(code)) {
      setError(t("picker.macroInDevelopment"));
      return;
    }
    setError("");
    onPick(code);
  };

  return (
    <div className="flex flex-col gap-4">
      <CardTitle aside={disabled && <Muted>{t("picker.selectKeyFirst")}</Muted>}>{t("picker.title")}</CardTitle>

      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <Tab
            key={g.id}
            active={g.id === group.id}
            onClick={() => setActive(g.id)}
            disabled={g.inDevelopment}
            className="px-3 py-1 text-xs"
          >
            {g.title}
            {g.inDevelopment && <InDevelopmentBadge size="sm" />}
          </Tab>
        ))}
      </div>

      <div className="flex max-h-64 flex-wrap gap-1.5 scroll-slim overflow-y-auto rounded-xl border-2 border-ink bg-cream-200 p-3">
        {group.codes.map((code) => {
          const help = keycodeHelp(code);
          return (
            <button
              key={code}
              disabled={disabled}
              title={help ? `${keycodeName(code, custom)} — ${help}` : keycodeName(code, custom)}
              onClick={() => onPick(code)}
              className="h-11 min-w-14 cursor-pointer rounded-lg border-2 border-b-4 border-ink bg-paper px-2 text-xs font-extrabold whitespace-pre-line transition hover:-translate-y-0.5 hover:bg-mustard active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40"
            >
              {group.id === "layer" ? keycodeName(code, custom) : keycodeLabel(code, custom) || t("picker.none")}
            </button>
          );
        })}
      </div>

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="flex flex-1 items-center gap-2 text-sm font-bold">
          {t("picker.custom")}
          <Input
            className="min-w-64 flex-1 font-mono"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="LT(1, KC_SPC) · MT(MOD_LCTL, KC_A) · LSFT(KC_1)"
          />
        </label>
        <Button type="submit" variant="primary" disabled={disabled || !expr.trim()}>
          <CheckIcon />
          {t("picker.apply")}
        </Button>
        {error && <span className="text-sm font-bold text-tomato">{error}</span>}
      </form>
    </div>
  );
}
