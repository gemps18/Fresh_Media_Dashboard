import type { ReactNode } from "react";

export default function StatCard({
  icon,
  value,
  label,
  color,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-5 rounded-[20px] bg-surface p-6">
      <div
        className="grid h-16 w-16 shrink-0 place-items-center rounded-xl"
        style={{ color, backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <h3 className="text-2xl font-semibold">{value}</h3>
        <p className="truncate text-sm text-muted">{label}</p>
      </div>
    </div>
  );
}
