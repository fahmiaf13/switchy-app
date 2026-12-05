/** Small form controls used by the lighting cards. */


export function Field({ label, value, children }: { label: string; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm font-extrabold">
        <span>{label}</span>
        {value !== undefined && <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-xs text-cream">{value}</span>}
      </div>
      {children}
    </div>
  );
}

export function Slider({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) {
  return (
    <Field label={label} value={value}>
      <input
        aria-label={label}
        className={className}
        type="range"
        min={0}
        max={255}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}
