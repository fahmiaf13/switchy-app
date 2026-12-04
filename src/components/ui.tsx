import { t } from "../i18n";
import { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, forwardRef } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

type Variant = "default" | "primary" | "dark" | "ghost";

// Border colour and shadow live in each variant (not in the base classes), so
// no button ever gets two conflicting utilities like border-ink + border-transparent.
const raised = "border-ink shadow-pop-sm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none";
const variants: Record<Variant, string> = {
  default: `${raised} bg-paper hover:bg-cream-200`,
  primary: `${raised} bg-mustard hover:bg-mustard-600`,
  dark: `${raised} bg-ink text-cream hover:bg-ink/85`,
  /** Quiet text button: no border or shadow until hovered. */
  ghost: "border-transparent bg-transparent text-ink-soft hover:border-ink hover:bg-cream-200 hover:text-ink",
};

export function Button({
  variant = "default",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 px-3.5 py-1.5 text-sm font-extrabold",
        "transition-all duration-100 select-none",
        "disabled:pointer-events-none disabled:opacity-40",
        variants[variant],
        className,
      )}
    />
  );
}

/** Segmented tab button: dark when active. */
export function Tab({ active, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return <Button {...props} variant={active ? "dark" : "default"} className={className} />;
}

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      {...props}
      className={cx("animate-pop-in flex flex-col gap-4 rounded-2xl border-[3px] border-ink bg-paper p-5 shadow-pop", className)}
    />
  );
}

export function CardTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-black tracking-tight">{children}</h2>
      {aside}
    </div>
  );
}

export const inputClass =
  "rounded-xl border-2 border-ink bg-white px-3 py-1.5 text-sm font-semibold outline-none transition focus:ring-4 focus:ring-mustard/60";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} {...props} className={cx(inputClass, className)} />
));

export function Muted({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...props} className={cx("text-sm font-semibold text-ink-soft", className)} />;
}

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...props}
      className={cx("inline-flex items-center rounded-full border-2 border-ink bg-cream-200 px-2.5 py-0.5 text-xs font-extrabold", className)}
    />
  );
}

/** "In development" pill for features that are visible but not usable yet. */
export function InDevelopmentBadge({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      className={cx(
        "ml-1 rounded-full border-2 border-ink bg-cream-300 py-px leading-tight font-extrabold tracking-wide whitespace-nowrap text-ink uppercase",
        size === "sm" ? "px-1.5 text-[9px]" : "px-2 text-[10px]",
      )}
    >
      {t("tab.inDevelopment")}
    </span>
  );
}
