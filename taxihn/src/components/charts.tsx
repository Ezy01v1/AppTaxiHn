"use client";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";
import { money } from "@/lib/domain";
export function RevenueChart({
  data,
}: {
  data: { day: string; trips: number; revenue: number }[];
}) {
  if (!data.length)
    return (
      <div className="empty">
        Los ingresos aparecerán aquí cuando completes viajes.
      </div>
    );
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <AreaChart
          data={data}
          margin={{ top: 15, right: 10, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#facc15" stopOpacity={0.3} />
              <stop offset="100%" stopColor="#facc15" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 5"
            vertical={false}
            stroke="#edf0f3"
          />
          <XAxis
            dataKey="day"
            tickFormatter={(x) => x.slice(5)}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748b", fontSize: 12 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={55}
            tick={{ fill: "#64748b", fontSize: 12 }}
          />
          <Tooltip formatter={(v) => [money(Number(v)), "Ingresos"]} />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="revenue"
            stroke="#cba60b"
            strokeWidth={2.5}
            fill="url(#revenue)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function DistributionChart({
  data,
}: {
  data: { name: string; value: number }[];
}) {
  const colors = [
    "#facc15",
    "#111827",
    "#cbd5e1",
    "#16a34a",
    "#94a3b8",
    "#eab308",
  ];
  if (!data.length)
    return <div className="empty">Sin servicios registrados.</div>;
  return (
    <div className="row">
      <div style={{ width: "50%", height: 220 }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie
              isAnimationActive={false}
              data={data}
              innerRadius={55}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
              stroke="none"
            >
              {data.map((d, i) => (
                <Cell key={d.name} fill={colors[i % colors.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="stack" style={{ gap: 16, flex: 1 }}>
        {data.map((d, i) => (
          <div key={d.name} className="between" style={{ fontSize: 13 }}>
            <span className="row" style={{ gap: 8 }}>
              <i
                style={{
                  display: "inline-block",
                  width: 8,
                  height: 8,
                  borderRadius: 3,
                  background: colors[i % colors.length],
                }}
              />
              {d.name}
            </span>
            <b>{d.value}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TripsChart({
  data,
}: {
  data: { day: string; trips: number }[];
}) {
  if (!data.length)
    return <div className="empty">Sin viajes en los últimos 7 días.</div>;
  return (
    <div style={{ width: "100%", height: 260 }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <CartesianGrid
            strokeDasharray="4 5"
            vertical={false}
            stroke="#edf0f3"
          />
          <XAxis
            dataKey="day"
            tickFormatter={(x) => x.slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
          <Tooltip />
          <Bar
            dataKey="trips"
            name="Viajes"
            fill="#facc15"
            radius={[5, 5, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
