import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Card from "../Card";

interface Props {
  title: string;
  subtitle?: string;
  data: Record<string, string | number>[];
  xKey: string;
  yKey: string;
  label: string;
  highlightIndex?: number;
  formatValue: (n: number) => string;
  className?: string;
}

export default function BarChartCard({
  title,
  subtitle,
  data,
  xKey,
  yKey,
  label,
  highlightIndex = -1,
  formatValue,
  className,
}: Props) {
  return (
    <Card className={className}>
      <h3 className="text-xl font-semibold">{title}</h3>
      {subtitle && <p className="mb-4 text-sm text-muted">{subtitle}</p>}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--canvas)" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={44}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => formatValue(v)}
            />
            <Tooltip
              cursor={{ fill: "var(--canvas)" }}
              formatter={(value) => [formatValue(Number(value)), label]}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--canvas)",
                borderRadius: 12,
                color: "var(--ink)",
              }}
              labelStyle={{ color: "var(--ink)" }}
              itemStyle={{ color: "var(--ink)" }}
            />
            <Bar dataKey={yKey} radius={[6, 6, 0, 0]}>
              {data.map((_, i) => (
                <Cell
                  key={i}
                  fill={i === highlightIndex ? "var(--primary)" : "var(--primary-soft)"}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
