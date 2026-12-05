/** The lighting channels a keyboard can have, and detecting which ones it supports. */
import * as keyboard from "@/lib/keyboard/protocol";
import { Channel, LightValue } from "@/lib/keyboard/protocol";
import { SimKind } from "@/lib/lighting/simulation";
import { trackChannel, LightValues } from "@/lib/lighting/session";
import { Message, t } from "@/i18n";

export interface ChannelInfo {
  id: number;
  name: string;
  kind: SimKind;
  color: boolean;
  speed: boolean;
  /** Backlight only has on/off breathing instead of numbered effects. */
  breathing: boolean;
}

export const CHANNELS: ChannelInfo[] = [
  { id: Channel.RgbMatrix, name: "RGB Matrix", kind: "rgbMatrix", color: true, speed: true, breathing: false },
  { id: Channel.RgbLight, name: "RGB Light (underglow)", kind: "rgbLight", color: true, speed: true, breathing: false },
  { id: Channel.LedMatrix, name: "LED Matrix", kind: "ledMatrix", color: false, speed: true, breathing: false },
  { id: Channel.Backlight, name: "Backlight", kind: "backlight", color: false, speed: false, breathing: true },
];

/**
 * Finds the highest effect number the firmware accepts. QMK clamps a too-large
 * mode to its last compiled effect, so we set 255, read it back, then restore.
 */
async function probeMaxEffect(channel: number, current: number): Promise<number | null> {
  try {
    await keyboard.setCustomValue(channel, LightValue.Effect, 255);
    const [max] = await keyboard.getCustomValue(channel, LightValue.Effect);
    return max > 0 && max < 255 ? max : null;
  } catch {
    return null;
  } finally {
    await keyboard.setCustomValue(channel, LightValue.Effect, current).catch(() => undefined);
  }
}

export interface Found {
  ch: ChannelInfo;
  values: LightValues;
  maxEffect: number | null;
}

/** Reads every lighting channel the keyboard supports. Runs once per connection (see detectOnce). */
export async function detectLighting(onStatus: (msg: Message) => void): Promise<Found[]> {
  onStatus(() => t("light.detecting"));
  const result: Found[] = [];
  for (const ch of CHANNELS) {
    try {
      const [brightness] = await keyboard.getCustomValue(ch.id, LightValue.Brightness);
      const [effect] = await keyboard.getCustomValue(ch.id, LightValue.Effect);
      const [speed] = ch.speed ? await keyboard.getCustomValue(ch.id, LightValue.EffectSpeed) : [0];
      const [hue, sat] = ch.color ? await keyboard.getCustomValue(ch.id, LightValue.Color) : [0, 0];
      const maxEffect = ch.breathing ? null : await probeMaxEffect(ch.id, effect);
      const values = trackChannel(ch.id, { speed: ch.speed, color: ch.color }, { brightness, effect, speed, hue, sat });
      result.push({ ch, values, maxEffect });
    } catch {
      // channel not supported by this keyboard
    }
  }
  onStatus(() => (result.length ? t("light.detected", { list: result.map((r) => r.ch.name).join(", ") }) : t("light.noneStatus")));
  return result;
}
