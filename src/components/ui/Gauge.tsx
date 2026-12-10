export default function Gauge({
  percent,
  center,
  caption,
}: {
  percent: number;
  center: string;
  caption: string;
}) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, percent));

  return (
    <div className="relative mx-auto h-40 w-40">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--canvas)" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={p >= 100 ? "var(--success)" : "var(--primary)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - p / 100)}
          className="transition-[stroke-dashoffset] duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-3xl font-semibold">{center}</span>
        <span className="max-w-[6.5rem] text-xs leading-tight text-muted">{caption}</span>
      </div>
    </div>
  );
}
