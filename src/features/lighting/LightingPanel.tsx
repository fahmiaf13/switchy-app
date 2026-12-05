/** The Lighting tab: detects the keyboard's lighting channels and shows a card for each. */
import { useEffect, useState } from "react";
import { KleKey } from "@/lib/keyboard/kle";
import { BUILTIN_EFFECTS, effectsFromMenus } from "@/lib/lighting/effects";
import { currentOf, detectOnce } from "@/lib/lighting/session";
import { Message, t, useLang } from "@/i18n";
import { CardTitle, Muted } from "@/components/ui";
import { Found, detectLighting } from "./channels";
import { ChannelCard } from "./ChannelCard";

export function LightingPanel({
  menus,
  keys,
  layer0,
  onStatus,
}: {
  menus: unknown[];
  keys: KleKey[] | null;
  layer0: number[][] | null;
  onStatus: (msg: Message) => void;
}) {
  useLang();
  const [found, setFound] = useState<Found[] | null>(null);

  useEffect(() => {
    let alive = true;
    detectOnce(() => detectLighting(onStatus)).then((result) => {
      if (!alive) return;
      // Coming back to the tab: show the latest values (incl. unsaved changes), not the first read.
      setFound(result.map((f) => ({ ...f, values: currentOf(f.ch.id) ?? f.values })));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!found) return <Muted>{t("light.detecting")}</Muted>;
  if (!found.length) {
    return <Muted>{t("light.none")}</Muted>;
  }
  return (
    <div className="flex flex-col gap-4">
      <CardTitle>{t("light.title")}</CardTitle>
      <div className="flex flex-col gap-4">
        {found.map(({ ch, values, maxEffect }) => {
          const fromDefinition = effectsFromMenus(menus, ch.id);
          const list = fromDefinition ?? BUILTIN_EFFECTS[ch.id] ?? null;
          // Drop effect numbers the firmware does not have.
          const effects = list && maxEffect !== null ? list.filter((o) => o.value <= maxEffect) : list;
          const listMax = list ? Math.max(...list.map((o) => o.value)) : null;
          let note: string | null = null;
          if (maxEffect !== null) {
            note = t("light.firmwareRange", { max: maxEffect });
            if (!fromDefinition && listMax !== null && listMax !== maxEffect) {
              note += t("light.builtinMismatch", { listMax });
            } else if (fromDefinition && listMax !== null && listMax !== maxEffect) {
              note += t("light.definitionMismatch", { listMax, max: maxEffect });
            }
          }
          return (
            <ChannelCard
              key={ch.id}
              ch={ch}
              initial={values}
              effects={effects}
              effectsSource={fromDefinition ? t("light.sourceDefinition") : list ? t("light.sourceBuiltin") : null}
              note={note}
              keys={keys}
              layer0={layer0}
              onStatus={onStatus}
            />
          );
        })}
      </div>
    </div>
  );
}
