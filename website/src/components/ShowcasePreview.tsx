import { useEffect, useState } from "react";
// Straight from the app: the same component and simulation as its Lighting tab.
import { EffectPreview } from "@/features/lighting/EffectPreview";
import { titleCase } from "@/lib/lighting/effects";
import type { SimParams } from "@/lib/lighting/simulation";

/** Effects shown in turn; reactive ones get simulated typing from EffectPreview. */
const SHOWCASE = [
  "cycle_left_right",
  "rainbow_moving_chevron",
  "cycle_pinwheel",
  "splash",
  "rainbow_beacon",
  "jellybean_raindrops",
  "cycle_out_in_dual",
  "solid_reactive_multiwide",
  "flower_blooming",
];
const CYCLE_MS = 6000;

/** The hero's animated keyboard: the app's effect preview on a generic 60% layout, cycling effects. */
export default function ShowcasePreview({ hint }: { hint: string }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % SHOWCASE.length), CYCLE_MS);
    return () => clearInterval(id);
  }, []);

  const effect = SHOWCASE[index];
  const params: SimParams = { effect, value: 1, hue: 20, sat: 255, val: 255, speed: 128 };
  const label = titleCase(effect);

  return (
    <div className="flex flex-col gap-3">
      <EffectPreview bare kind="rgbMatrix" keys={null} layer0={null} params={params} effectLabel={label} />
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink-soft">
        <span className="rounded-md bg-ink px-2 py-0.5 font-extrabold text-cream">{label}</span>
        <span className="flex items-center gap-1">
          <span className="icon-[ph--hand-pointing-bold] size-4" aria-hidden="true" />
          {hint}
        </span>
      </div>
    </div>
  );
}
