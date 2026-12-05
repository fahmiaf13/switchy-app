/**
 * The app's icon set: Phosphor "bold" icons from Iconify, chosen to match the
 * chunky, rounded sticker style. The @iconify/tailwind4 plugin turns each
 * icon class below into CSS at build time, so icons work offline and
 * only the ones used here are bundled. Icons are masks filled with
 * currentColor, 16px by default; size them with Tailwind `size-*` classes.
 *
 * Class names must stay literal strings so Tailwind can find them.
 */
import { cx } from "@/components/ui";

export interface IconProps {
  className?: string;
}

const icon = (cls: string) =>
  function Icon({ className }: IconProps) {
    return <span aria-hidden className={cx(cls, "inline-block size-4 shrink-0", className)} />;
  };

export const KeyboardIcon = icon("icon-[ph--keyboard-bold]");
export const ZapIcon = icon("icon-[ph--lightning-bold]");
export const LightbulbIcon = icon("icon-[ph--lightbulb-bold]");
/** Points down; rotate for other directions. */
export const ChevronIcon = icon("icon-[ph--caret-down-bold]");
export const RefreshIcon = icon("icon-[ph--arrows-clockwise-bold]");
/** Opening a file from disk (e.g. a keyboard definition). */
export const FolderOpenIcon = icon("icon-[ph--folder-open-bold]");
export const DownloadIcon = icon("icon-[ph--download-simple-bold]");
export const TrashIcon = icon("icon-[ph--trash-bold]");
export const PlugIcon = icon("icon-[ph--plug-bold]");
export const UsbIcon = icon("icon-[ph--usb-bold]");
export const CursorClickIcon = icon("icon-[ph--cursor-click-bold]");
export const UnplugIcon = icon("icon-[ph--plugs-bold]");
export const SaveIcon = icon("icon-[ph--floppy-disk-bold]");
export const UndoIcon = icon("icon-[ph--arrow-counter-clockwise-bold]");
export const CheckIcon = icon("icon-[ph--check-bold]");
export const AlertIcon = icon("icon-[ph--warning-circle-bold]");
const Spinner = icon("icon-[ph--circle-notch-bold]");
export const LoaderIcon = ({ className }: IconProps) => <Spinner className={cx("animate-spin", className)} />;

export const BackupIcon = icon("icon-[ph--export-bold]");
export const RestoreIcon = icon("icon-[ph--clock-counter-clockwise-bold]");
export const WarningIcon = icon("icon-[ph--warning-bold]");
/** A newer version of the app is available. */
export const UpdateIcon = icon("icon-[ph--arrow-circle-up-bold]");

// Flags (Iconify Circle Flags, full colour) for the language switch.
export const FlagGbIcon = icon("icon-[circle-flags--gb]");
export const FlagIdIcon = icon("icon-[circle-flags--id]");

/** Small filled dot used for "unsaved" markers. */
export const Dot = ({ className }: IconProps) => (
  <span aria-hidden className={cx("inline-block size-2 shrink-0 rounded-full bg-current", className)} />
);
