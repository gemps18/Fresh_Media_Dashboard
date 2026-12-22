import clsx from "clsx";

export interface Chip {
  value: string;
  label: string;
  count?: number;
}

export default function FilterChips({
  label,
  chips,
  value,
  onChange,
}: {
  label: string;
  chips: Chip[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="w-full shrink-0 text-xs font-medium text-muted sm:w-24">{label}</span>
      {chips.map((c) => (
        <button
          key={c.value}
          type="button"
          aria-pressed={value === c.value}
          onClick={() => onChange(c.value)}
          className={clsx(
            "flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
            value === c.value ? "bg-primary text-white" : "bg-surface text-ink hover:bg-surface/70",
          )}
        >
          {c.label}
          {c.count !== undefined && <span className="opacity-70">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}
