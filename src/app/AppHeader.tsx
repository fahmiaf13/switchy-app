import logo from "@/assets/logo.png";
import { AlertIcon, FlagGbIcon, FlagIdIcon, IconProps, LoaderIcon } from "@/components/icons";
import { Muted, Tab, cx } from "@/components/ui";
import { LANGS, Lang, setLang, t, useLang } from "@/i18n";
import { UpdateControl } from "@/features/update/UpdateControl";

const FLAGS: Record<Lang, (p: IconProps) => React.ReactNode> = { en: FlagGbIcon, id: FlagIdIcon };

interface Props {
  statusText: string;
  busy: boolean;
  isError: boolean;
}

/** Logo and name, the current status message, app updates and the language switch. */
export function AppHeader({ statusText, busy, isError }: Props) {
  const lang = useLang();
  return (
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
        {statusText && (
          <div
            role="status"
            className={cx(
              "flex max-w-md items-center gap-2 rounded-xl border-2 border-ink px-3 py-1.5 text-sm font-bold shadow-pop-sm",
              isError ? "bg-tomato text-paper" : busy ? "bg-mustard" : "bg-paper",
            )}
          >
            {busy ? <LoaderIcon /> : isError && <AlertIcon />}
            <span>{statusText}</span>
          </div>
        )}
        <UpdateControl />
        <div role="group" aria-label={t("app.language")} className="flex gap-1.5">
          {LANGS.map((l) => (
            <LangButton key={l.id} lang={l.id} label={l.label} name={l.name} active={lang === l.id} />
          ))}
        </div>
      </div>
    </header>
  );
}

/** One language button: flag + short code, with the full language name as its accessible name. */
function LangButton({ lang, label, name, active }: { lang: Lang; label: string; name: string; active: boolean }) {
  const Flag = FLAGS[lang];
  return (
    <Tab active={active} onClick={() => setLang(lang)} title={name} aria-label={name} aria-pressed={active} className="px-2.5 py-1 text-xs">
      <Flag className="rounded-full ring-1 ring-ink/30" />
      {label}
    </Tab>
  );
}
