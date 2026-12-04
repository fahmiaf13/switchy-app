import { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, forwardRef } from "react";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

type Variant = "default" | "primary" | "dark" | "ghost";

const variants: Record<Variant, string> = {
  default: "bg-paper hover:bg-cream-200",
  primary: "bg-mustard hover:bg-mustard-600",
  dark: "bg-ink text-cream hover:bg-ink/85",
  ghost: "border-transparent shadow-none bg-transparent hover:bg-cream-200",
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
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-3.5 py-1.5 text-sm font-extrabold",
        "shadow-pop-sm transition-all duration-100 select-none",
        "active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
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
