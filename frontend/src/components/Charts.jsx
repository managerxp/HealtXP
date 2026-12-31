// The dashboard charts, drawn with Bklit UI in the website's own colours. Each fills the height of its box.
import { useState } from "react";
import { curveMonotoneX } from "d3-shape";
import { Area, Bar, BarChart, BarXAxis, BarYAxis, ChartTooltip, ComposedChart, Grid, Line, PieChart, PieSlice, SeriesBar, XAxis, YAxis } from "@bklit/ui";
import "@bklit/ui/styles.css";
import "./Charts.css";

export const CHART_COLORS = ["var(--hx-ink, #111111)", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];
const same = (v) => v;
const whole = (v) => (Number.isInteger(v) ? String(v) : ""); // counts never show "0.5 visits"

const Legend = ({ items }) => (
  <div className="hx-legend">
    {items.map((i) => <span key={i.name}><i style={{ background: i.color }} />{i.name}</span>)}
  </div>
);

// horizontal bars with the names on the left
export const HxBars = ({ data, color = CHART_COLORS[0], format = same, name = "Total" }) => (
  <BarChart data={data} orientation="horizontal" aspectRatio="auto" className="hx-chart hx-names" barWidth={14} margin={{ top: 4, right: 16, bottom: 4, left: 124 }}>
    <Bar dataKey="value" fill={color} />
    <BarYAxis />
    <ChartTooltip rows={(p) => [{ color, label: name, value: format(p.value) }]} />
  </BarChart>
);

export const HxColumns = ({ data, x = "name", y = "value", name = "Total", color = CHART_COLORS[0], barWidth = 14 }) => (
  <BarChart data={data} xDataKey={x} aspectRatio="auto" className="hx-chart" barWidth={barWidth} margin={{ top: 8, right: 8, bottom: 28, left: 34 }}>
    <Grid horizontal />
    <Bar dataKey={y} fill={color} colorKey="fill" />
    <BarXAxis maxLabels={8} />
    <YAxis formatValue={whole} />
    <ChartTooltip rows={(p) => [{ color, label: name, value: p[y] }]} />
  </BarChart>
);

export function HxDonut({ data, format = same, colors = CHART_COLORS }) {
  const [over, setOver] = useState(null);
  const slices = data.map((d, i) => ({ label: String(d.name), value: Number(d.value), color: colors[i % colors.length] }));
  const shown = slices[over];
  return (
    <div className="hx-donut">
      <div className="hx-donut-ring">
        <PieChart data={slices} innerRadius={48} padAngle={0.03} cornerRadius={4} hoverOffset={6} hoveredIndex={over} onHoverChange={setOver}>
          {slices.map((s, i) => <PieSlice key={s.label} index={i} />)}
        </PieChart>
        {shown && <div className="hx-donut-centre"><b>{format(shown.value)}</b><span>{shown.label}</span></div>}
      </div>
      <Legend items={slices.map((s) => ({ name: s.label, color: s.color }))} />
    </div>
  );
}

// anything over days: series = [{ key, name, color, type: "line" | "area" | "bar", axis, format }]
export function HxSeries({ data, series, x = "day", money, legend = true }) {
  const rows = data.map((d) => ({ ...d, // a bare day is read as local midnight, not UTC
    date: new Date(String(d[x]).length === 10 ? `${d[x]}T00:00:00` : d[x]) }));
  // one day has no line to draw, so every series becomes a bar
  const kind = (s) => (rows.length === 1 ? "bar" : s.type);
  const right = series.some((s) => s.axis === "right");
  const leftAxis = money && series.some((s) => s.axis !== "right" && s.format);
  return (
    <div className="hx-series">
      <ComposedChart data={rows} aspectRatio="" className="hx-chart" barSize={14} margin={{ top: 8, right: right ? 34 : 12, bottom: 28, left: leftAxis ? 48 : 34 }}>
        <Grid horizontal />
        {series.map((s) => (kind(s) === "bar" ? <SeriesBar key={s.key} dataKey={s.key} fill={s.color} radius={6} yAxisId={s.axis || "left"} />
          : kind(s) === "area" ? <Area key={s.key} dataKey={s.key} fill={s.fill || s.color} stroke={s.color} fillOpacity={0.3} yAxisId={s.axis || "left"} />
            : <Line key={s.key} dataKey={s.key} stroke={s.color} curve={curveMonotoneX} fadeEdges={false} yAxisId={s.axis || "left"} />))}
        <XAxis />
        <YAxis formatValue={leftAxis ? money : whole} />
        {right && <YAxis yAxisId="right" orientation="right" formatValue={whole} />}
        <ChartTooltip rows={(p) => series.map((s) => ({ color: s.color, label: s.name, value: (s.format || same)(p[s.key] ?? 0) }))} />
      </ComposedChart>
      {legend && <Legend items={series.map((s) => ({ name: s.name, color: s.color }))} />}
    </div>
  );
}
