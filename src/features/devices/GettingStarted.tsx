import { ReactNode } from "react";
import { Key, t, useLang } from "@/i18n";
import { EffectPreview } from "@/features/lighting/EffectPreview";
import { CursorClickIcon, FolderOpenIcon, IconProps, UsbIcon } from "@/components/icons";
import { Card, Muted } from "@/components/ui";

/** A slow rainbow wave on the idle keyboard illustration. */
const IDLE_EFFECT = { effect: "cycle_left_right", value: 1, hue: 0, sat: 230, val: 210, speed: 60 };

const STEPS: { icon: (p: IconProps) => ReactNode; title: Key; text: Key }[] = [
  { icon: UsbIcon, title: "start.step1.title", text: "start.step1.text" },
  { icon: CursorClickIcon, title: "start.step2.title", text: "start.step2.text" },
  { icon: FolderOpenIcon, title: "start.step3.title", text: "start.step3.text" },
];

/** Shown while no keyboard is connected: an animated keyboard and how to start. */
export function GettingStarted() {
  useLang();
  return (
    <Card className="flex-1">
      <div className="flex flex-1 flex-col items-center justify-center gap-5 py-1">
        {/* Smaller on short windows (e.g. 1366×768 laptops) so the panel still fits without scrolling. */}
        <div className="w-full max-w-[26rem] [@media(max-height:720px)]:max-w-[17rem]">
          <EffectPreview bare kind="rgbMatrix" keys={null} layer0={null} params={IDLE_EFFECT} effectLabel="" />
        </div>

        <div className="flex flex-col items-center gap-1.5 text-center">
          <h2 className="text-xl font-black tracking-tight">{t("start.title")}</h2>
          <Muted className="max-w-2xl">{t("start.subtitle")}</Muted>
        </div>

        <ol className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-xl border-2 border-ink bg-white p-3.5 shadow-pop-sm">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-mustard">
                <s.icon className="size-[18px]" />
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-black">
                  {i + 1}. {t(s.title)}
                </span>
                <Muted className="text-xs">{t(s.text)}</Muted>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Card>
  );
}
