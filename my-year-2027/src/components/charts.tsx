"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis,
  Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { ReactNode } from "react";
import { fmtDuration } from "@/lib/dates";

const tooltipBox = "rounded-2xl border border-line bg-paper/95 px-3.5 py-2.5 text-[13px] shadow-[var(--shadow-lift)] backdrop-blur";

interface TipEntry { name?: string | number; value?: number | string; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }
function Tip({ active, payload, label, format, labelFormat }: { active?: boolean; payload?: TipEntry[]; label?: string | number; format?: (v: number) => string; labelFormat?: (l: string, p?: Record<string, unknown>) => string }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => Number(p.value) > 0);
  const total = rows.reduce((a, p) => a + Number(p.value), 0);
  return (
    <div className={tooltipBox}>
      <p className="mb-1 font-semibold text-ink">{labelFormat ? labelFormat(String(label), payload[0]?.payload) : label}</p>
      {rows.length === 0 && <p className="text-muted">Rien d’enregistré</p>}
      {rows.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2 text-cocoa">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
          <span className="flex-1">{p.name}</span>
          <span className="font-semibold tabular-nums text-ink">{format ? format(Number(p.value)) : p.value}</span>
        </p>
      ))}
      {rows.length > 1 && <p className="mt-1 border-t border-line pt-1 text-right font-semibold text-ink">{format ? format(total) : total}</p>}
    </div>
  );
}

export interface SeriesDef { key: string; name: string; color: string }
const minutesFmt = (m: number) => fmtDuration(m * 60);

/** Barres empilées du temps (minutes) par activité. */
export function StackedBars({ data, series, height = 220, labelFormat }: { data: Record<string, number | string>[]; series: SeriesDef[]; height?: number; labelFormat?: (l: string, p?: Record<string, unknown>) => string }) {
  const shown = series.filter((s) => data.some((d) => Number(d[s.key]) > 0));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke="#EFE6DC" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={6} />
          <YAxis tickLine={false} axisLine={false} width={40} tickFormatter={(v) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}m`)} allowDecimals={false} />
          <Tooltip cursor={{ fill: "rgb(244 235 221 / .5)", radius: 8 }} content={<Tip format={minutesFmt} labelFormat={labelFormat} />} />
          {shown.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} stackId="t" fill={s.color} stroke="#FFFDFA" strokeWidth={1} radius={i === shown.length - 1 ? [5, 5, 0, 0] : 0} maxBarSize={34} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, center, size = 180 }: { data: { name: string; value: number; color: string }[]; center?: ReactNode; size?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={total ? data : [{ name: "vide", value: 1, color: "#F4EBDD" }]} dataKey="value" innerRadius="70%" outerRadius="100%" paddingAngle={total && data.filter((d) => d.value).length > 1 ? 2.5 : 0} cornerRadius={6} stroke="none" isAnimationActive>
            {(total ? data : [{ color: "#F4EBDD" }]).map((d, i) => <Cell key={i} fill={d.color} />)}
          </Pie>
          {total > 0 && <Tooltip content={({ active, payload }) => active && payload?.length ? (
            <div className={tooltipBox}><p className="font-semibold text-ink">{payload[0].name}</p><p className="text-cocoa">{fmtDuration(Number(payload[0].value))} · {Math.round((Number(payload[0].value) / total) * 100)} %</p></div>
          ) : null} />}
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">{center}</div>}
    </div>
  );
}

export function Trend({ data, dataKey, color, height = 160, format = (v: number) => String(v), name, labelFormat }: { data: Record<string, number | string>[]; dataKey: string; color: string; height?: number; format?: (v: number) => string; name: string; labelFormat?: (l: string, p?: Record<string, unknown>) => string }) {
  const id = `g-${dataKey}-${color.replace("#", "")}`;
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity={0.35} />
              <stop offset="1" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#EFE6DC" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={(v) => format(v)} />
          <Tooltip cursor={{ stroke: "#D8CBBE", strokeDasharray: "3 3" }} content={<Tip format={format} labelFormat={labelFormat} />} />
          <Area type="monotone" dataKey={dataKey} name={name} stroke={color} strokeWidth={2} fill={`url(#${id})`} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "#FFFDFA" }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GradeLine({ data, color = "#C48A2A", height = 180 }: { data: { label: string; value: number; title: string }[]; color?: string; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#EFE6DC" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={8} />
          <YAxis domain={[0, 20]} ticks={[0, 5, 10, 15, 20]} tickLine={false} axisLine={false} />
          <Tooltip content={({ active, payload }) => active && payload?.length ? (
            <div className={tooltipBox}><p className="font-semibold text-ink">{String(payload[0].payload.title)}</p><p className="text-cocoa">{String(payload[0].payload.label)} · <strong className="text-ink">{String(payload[0].value).replace(".", ",")}/20</strong></p></div>
          ) : null} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={{ r: 4, fill: color, stroke: "#FFFDFA", strokeWidth: 2 }} activeDot={{ r: 6 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SkillsRadar({ data, color = "#8466C2", height = 260 }: { data: { skill: string; value: number; level: string }[]; color?: string; height?: number }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#EADFD3" />
          <PolarAngleAxis dataKey="skill" tick={{ fontSize: 12, fill: "#705D4C", fontWeight: 600 }} />
          <PolarRadiusAxis domain={[0, 6]} tick={false} axisLine={false} />
          <Tooltip content={({ active, payload }) => active && payload?.length ? <div className={tooltipBox}><p className="font-semibold text-ink">{String(payload[0].payload.skill)} · {String(payload[0].payload.level)}</p></div> : null} />
          <Radar dataKey="value" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.22} dot={{ r: 3, fill: color }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBars({ data, color, height = 180, format = (v: number) => String(v), name }: { data: { label: string; value: number }[]; color: string; height?: number; format?: (v: number) => string; name: string }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#EFE6DC" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10 }} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} width={40} tickFormatter={(v) => format(v)} />
          <Tooltip cursor={{ fill: "rgb(244 235 221 / .5)", radius: 8 }} content={<Tip format={format} />} />
          <Bar dataKey="value" name={name} fill={color} radius={[5, 5, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Legend({ items }: { items: { name: string; color: string; value?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-1.5 text-[12px] font-medium text-cocoa">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: i.color }} />
          {i.name}{i.value && <span className="font-semibold text-ink">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}
