import logo from "@/assets/logo.png";
import { AlertIcon, FlagGbIcon, FlagIdIcon, IconProps, LoaderIcon } from "@/components/icons";
import { Muted, cx } from "@/components/ui";
import { LANGS, Lang, setLang, t, useLang } from "@/i18n";
import { UpdateControl } from "@/features/update/UpdateControl";

const FLAGS: Record<Lang, (p: IconProps) => React.ReactNode> = { en: FlagGbIcon, id: FlagIdIcon };

interface Props {
  statusText: string;
  busy: boolean;
  isError: boolean;
}

/**
 * Logo and name on the left; on the right the status message (takes the free
 * space, cut off with "…" when long) and the app controls: updates and language.
 * Everything on the right shares one height (h-8) so it lines up.
 */
export function AppHeader({ statusText, busy, isError }: Props) {
  return (
    <header className="flex items-center gap-6">
      <div className="flex shrink-0 items-center gap-3">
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

      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
        {statusText && (
          <div
            role="status"
            title={statusText}
            className={cx(
              "flex h-8 min-w-0 items-center gap-2 rounded-xl border-2 border-ink px-3 text-xs font-bold shadow-pop-sm",
              isError ? "bg-tomato text-paper" : busy ? "bg-mustard" : "bg-paper",
            )}
          >
            {busy ? <LoaderIcon /> : isError && <AlertIcon />}
            <span className="truncate">{statusText}</span>
          </div>
        )}
        <div className="flex shrink-0 items-center gap-2">
          <UpdateControl />
          <LanguageSwitch />
        </div>
      </div>
    </header>
  );
}

/** EN | ID as one segmented control: flag + short code, full language name as the accessible name. */
function LanguageSwitch() {
  const lang = useLang();
  return (
    <div
      role="group"
      aria-label={t("app.language")}
      className="flex h-8 items-center gap-0.5 rounded-xl border-2 border-ink bg-paper p-0.5 shadow-pop-sm"
    >
      {LANGS.map((l) => {
        const Flag = FLAGS[l.id];
        const active = lang === l.id;
        return (
          <button
            key={l.id}
            type="button"
            onClick={() => setLang(l.id)}
            title={l.name}
            aria-label={l.name}
            aria-pressed={active}
            className={cx(
              "flex h-full cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-extrabold transition-colors",
              active ? "bg-ink text-cream" : "text-ink-soft hover:bg-cream-200 hover:text-ink",
            )}
          >
            <Flag className="rounded-full ring-1 ring-ink/30" />
            {l.label}
          </button>
        );
      })}
    </div>
  );
}
