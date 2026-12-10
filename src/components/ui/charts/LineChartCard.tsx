import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Card from "../Card";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
}

interface Props {
  title: string;
  data: Record<string, string | number>[];
  xKey: string;
  series: LineSeries[];
  formatValue: (n: number) => string;
  className?: string;
}

export default function LineChartCard({
  title,
  data,
  xKey,
  series,
  formatValue,
  className,
}: Props) {
  return (
    <Card className={className}>
      <h3 className="mb-4 text-xl font-semibold">{title}</h3>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--canvas)" vertical={false} />
            <XAxis
              dataKey={xKey}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={48}
              tick={{ fill: "var(--muted)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => formatValue(v)}
            />
            <Tooltip
              formatter={(value) => formatValue(Number(value))}
              contentStyle={{
                background: "var(--surface)",
                border: "1px solid var(--canvas)",
                borderRadius: 12,
                color: "var(--ink)",
              }}
              labelStyle={{ color: "var(--ink)" }}
            />
            <Legend iconType="circle" />
            {series.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2.5}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
