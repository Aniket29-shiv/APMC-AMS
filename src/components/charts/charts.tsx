"use client";

// Dumb, data-driven chart components (§3). Categorical palette validated
// with the dataviz six-checks (CVD floor band → 2px gaps + direct labels).
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line, LabelList,
} from "recharts";
import { formatINRCompact, formatNumberIN } from "@/lib/format";

export const CATEGORICAL = ["#3B5BA5", "#E8842A", "#8455C9", "#1E8E5A", "#B84A8F", "#8A6D1C"];

export type Datum = { name: string; value: number; color?: string };

const tooltipStyle = {
  fontSize: 12,
  borderRadius: 6,
  border: "1px solid hsl(214 32% 91%)",
  boxShadow: "0 2px 8px rgba(15,23,42,0.08)",
};

export function DonutChart({ data, height = 240 }: { data: Datum[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          innerRadius="55%"
          outerRadius="85%"
          paddingAngle={2}
          stroke="#fff"
          strokeWidth={2}
        >
          {data.map((d, i) => (
            <Cell key={d.name} fill={d.color ?? CATEGORICAL[i % CATEGORICAL.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(v: unknown) => formatNumberIN(Number(v))}
        />
        <Legend
          iconSize={9}
          iconType="circle"
          wrapperStyle={{ fontSize: 11, color: "#475569" }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function HBarChart({
  data,
  height = 240,
  currency = false,
  color = "#3B5BA5",
}: {
  data: Datum[];
  height?: number;
  currency?: boolean;
  color?: string;
}) {
  const fmt = currency ? formatINRCompact : formatNumberIN;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 48, top: 4, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke="hsl(214 32% 93%)" />
        <XAxis type="number" hide />
        <YAxis
          type="category"
          dataKey="name"
          width={130}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: "#475569" }}
        />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => fmt(Number(v))} cursor={{ fill: "rgba(15,23,42,0.04)" }} />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={16}>
          {data.map((d) => (
            <Cell key={d.name} fill={d.color ?? color} />
          ))}
          <LabelList
            dataKey="value"
            position="right"
            formatter={(v: unknown) => fmt(Number(v))}
            style={{ fontSize: 10.5, fill: "#475569" }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLineChart({
  data,
  height = 240,
}: {
  data: { name: string; value: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 8, right: 12, top: 8, bottom: 4 }}>
        <CartesianGrid vertical={false} stroke="hsl(214 32% 93%)" />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 10.5, fill: "#475569" }}
          interval="preserveStartEnd"
          minTickGap={24}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={56}
          tick={{ fontSize: 10.5, fill: "#475569" }}
          tickFormatter={(v: number) => formatINRCompact(v)}
        />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => formatINRCompact(Number(v))} />
        <Line
          type="monotone"
          dataKey="value"
          stroke="#3B5BA5"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
