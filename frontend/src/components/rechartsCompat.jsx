// The same chart code as before (Recharts style), drawn with Bklit UI in the website's colours.
// A screen only changes its import from recharts to this file.
import { Children, Fragment } from "react";
import { curveMonotoneX } from "d3-shape";
import { Area as BArea, Bar as BBar, BarChart as BBarChart, BarXAxis, BarYAxis, ChartTooltip, ComposedChart as BComposed, Grid, Line as BLine, SeriesBar, XAxis as BXAxis, YAxis as BYAxis } from "@bklit/ui";
import { CHART_COLORS, HxDonut } from "./Charts";
import { axisRange, num } from "./chartData";

// these only carry props; the chart around them reads them
export const Line = () => null, Area = () => null, Bar = () => null, Pie = () => null, Cell = () => null;
export const XAxis = () => null, YAxis = () => null, Tooltip = () => null, Legend = () => null;
export const CartesianGrid = () => null, ReferenceLine = () => null;
export const ResponsiveContainer = ({ width = "100%", height = "100%", children }) => <div style={{ width, height, minWidth: 0 }}>{children}</div>;

const flat = (children) => Children.toArray(children).flatMap((c) => (c?.type === Fragment ? flat(c.props.children) : c ? [c] : []));
const same = (v) => v;
const tidy = (v) => (typeof v === "number" ? v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : v ?? "-");
const formatter = (tip) => (v, name) => {
  if (v === null) return "-";
  const out = tip?.formatter ? tip.formatter(v, name) : tidy(v);
  return Array.isArray(out) ? out[0] : out;
};

const Key = ({ items }) => (
  <div className="hx-legend">{items.map((i) => <span key={i.name}><i style={{ background: i.color }} />{i.name}</span>)}</div>
);

function Cartesian({ data = [], layout, children }) {
  const parts = flat(children);
  const of = (type) => parts.filter((c) => c.type === type).map((c) => c.props);
  const series = parts.filter((c) => c.type === Line || c.type === Area || c.type === Bar);
  const refs = of(ReferenceLine), xAxis = of(XAxis)[0] || {}, yAxes = of(YAxis), tip = of(Tooltip)[0];
  const horizontal = layout === "vertical"; // Recharts calls bars that run sideways "vertical"
  const category = (horizontal ? yAxes[0] : xAxis) || {};
  const format = formatter(tip);
  const seen = {};
  const list = series.map((s, i) => ({
    kind: s.type === Line ? "line" : s.type === Area ? "area" : "bar",
    key: s.props.dataKey,
    name: s.props.name || s.props.dataKey,
    cells: flat(s.props.children).filter((c) => c.type === Cell).map((c) => c.props.fill),
    axis: s.props.yAxisId === "right" ? "right" : "left",
    stack: s.props.stackId,
    dot: s.props.dot,
    gaps: !s.props.connectNulls,
  }));
  // one colour per figure, so a line over its own bars matches them
  const keys = [...new Set(list.map((s) => s.key))];
  for (const s of list) s.color = CHART_COLORS[keys.indexOf(s.key) % CHART_COLORS.length];
  const rows = data.map((d, i) => {
    let label = String(category.tickFormatter ? category.tickFormatter(d[category.dataKey]) : d[category.dataKey] ?? i + 1);
    seen[label] = (seen[label] || 0) + 1;
    label += "\u200B".repeat(seen[label] - 1); // two equal names stay two bars
    const row = { label, date: new Date(2000, 0, i + 1) };
    for (const s of list) {
      row[s.key] = num(d[s.key]);
      if (s.cells[i]) row[`fill:${s.key}`] = s.cells[i];
    }
    return row;
  });
  if (!rows.length) return null;

  const tooltip = (p) => list.map((s) => ({ color: p[`fill:${s.key}`] || s.color, label: s.name, value: format(p[s.key], s.name) }));
  // a line drawn over bars of the same figure repeats it: the legend and tooltip name it once
  const named = list.filter((s, i) => list.findIndex((o) => o.key === s.key) === i);
  const legend = (parts.some((c) => c.type === Legend) || named.length > 1) && <Key items={named.map((s) => ({ name: s.name, color: s.color }))} />;
  const barsOnly = list.every((s) => s.kind === "bar") && !refs.length && !list.some((s) => s.axis === "right");

  if (barsOnly) {
    // long names do not fit under upright bars, so those run sideways
    const sideways = horizontal || (list.length === 1 && rows.length <= 15 && rows.some((r) => r.label.length > 10));
    const whole = yAxes[0]?.tickFormatter || same;
    return (
      <div className="hx-series">
        <BBarChart data={rows} xDataKey="label" orientation={sideways ? "horizontal" : "vertical"} stacked={list.some((s) => s.stack)} aspectRatio="auto" className={`hx-chart${sideways ? " hx-names" : ""}`}
          barWidth={list.length === 1 ? 16 : undefined} margin={sideways ? { top: 4, right: 16, bottom: 4, left: 124 } : { top: 8, right: 8, bottom: 28, left: 46 }}>
          {!sideways && <Grid horizontal />}
          {list.map((s) => <BBar key={s.key} dataKey={s.key} fill={s.color} colorKey={`fill:${s.key}`} />)}
          {sideways ? <BarYAxis /> : <BarXAxis maxLabels={8} />}
          {!sideways && <BYAxis formatValue={(v) => String(whole(v))} />}
          <ChartTooltip rows={(p) => named.map((s) => tooltip(p)[list.indexOf(s)])} />
        </BBarChart>
        {legend}
      </div>
    );
  }

  const specOf = (axis) => yAxes.find((y) => (y.yAxisId || "left") === axis) || yAxes.find((y) => !y.yAxisId) || {};
  const sides = [...new Set(list.map((s) => s.axis))];
  const domains = Object.fromEntries(sides.map((side) => {
    const values = rows.flatMap((r) => list.filter((s) => s.axis === side).map((s) => r[s.key]));
    return [side, axisRange(side === "left" ? values.concat(refs.map((r) => Number(r.y))) : values, specOf(side).domain)];
  }));
  const tick = (side) => (v) => String(specOf(side).tickFormatter ? specOf(side).tickFormatter(v) : Number.isInteger(v) ? v : specOf(side).allowDecimals === false ? "" : +v.toFixed(1));
  const labels = rows.map((r) => r.label);
  const colours = [...new Set(refs.map((r) => r.stroke || "#94a3b8"))];
  return (
    <div className="hx-series">
      <BComposed data={rows} aspectRatio="" className="hx-chart" yDomains={domains} barSize={14} stacked={list.some((s) => s.stack)} margin={{ top: 8, right: sides.includes("right") ? 36 : 12, bottom: 28, left: 46 }}>
        <Grid horizontal />
        {colours.map((c) => (
          <Grid key={c} horizontal rowTickValues={[]} highlightRowValues={refs.filter((r) => (r.stroke || "#94a3b8") === c).map((r) => Number(r.y))}
            highlightRowStroke={c === "#cbd5e1" ? "#94a3b8" : c} highlightRowStrokeDasharray="5 4" />
        ))}
        {list.map((s, i) => {
          // one reading has no line to draw, and stacked areas are drawn as stacked bars
          const dots = s.dot !== false && rows.length <= 31;
          if (s.kind === "bar" || s.stack) return <SeriesBar key={i} dataKey={s.key} fill={s.color} radius={5} yAxisId={s.axis} />;
          // a shaded area only makes sense when the axis starts at zero
          if (s.kind === "area" && domains[s.axis][0] <= 0) return <BArea key={i} dataKey={s.key} fill={s.color} stroke={s.color} fillOpacity={0.2} yAxisId={s.axis} showMarkers={dots} connectNulls={!s.gaps} />;
          return <BLine key={i} dataKey={s.key} stroke={s.color} curve={curveMonotoneX} fadeEdges={false} yAxisId={s.axis} showMarkers={dots} connectNulls={!s.gaps} />;
        })}
        <BXAxis labels={labels} numTicks={Math.min(rows.length, labels.some((l) => l.length > 8) ? 3 : 6)} />
        <BYAxis formatValue={tick("left")} />
        {sides.includes("right") && <BYAxis yAxisId="right" orientation="right" formatValue={tick("right")} />}
        {/* the x positions are stand-in dates: show the screen's own label, never the date */}
        <ChartTooltip showDatePill={false} content={({ point }) => (
          <div className="hx-tip">
            <b>{point.label}</b>
            {named.map((s) => <span key={s.key}><i style={{ background: s.color }} />{s.name}<em>{format(point[s.key], s.name)}</em></span>)}
          </div>
        )} />
      </BComposed>
      {refs.length > 0 && <div className="hx-note">Dashed lines: {refs.map((r) => r.label?.value || r.y).join(", ")}</div>}
      {legend}
    </div>
  );
}

export const LineChart = Cartesian, AreaChart = Cartesian, BarChart = Cartesian, ComposedChart = Cartesian;

export function PieChart({ children }) {
  const parts = flat(children);
  const pie = parts.find((c) => c.type === Pie)?.props;
  if (!pie) return null;
  const tip = parts.find((c) => c.type === Tooltip)?.props, legend = parts.find((c) => c.type === Legend)?.props;
  const format = formatter(tip);
  const cells = flat(pie.children).filter((c) => c.type === Cell).map((c) => c.props.fill);
  const all = (pie.data || []).map((d, i) => ({ name: String(d[pie.nameKey || "name"] ?? i + 1), value: num(d[pie.dataKey || "value"]) || 0, color: cells[i] || CHART_COLORS[i % CHART_COLORS.length] }));
  const total = all.reduce((sum, d) => sum + d.value, 0);
  const data = all.filter((d) => d.value > 0).map((d) => {
    const name = legend?.formatter ? legend.formatter(d.name) : d.name.replace(/_/g, " ");
    // screens that labelled their slices keep the figure in the key
    return { ...d, name: pie.label ? `${name}: ${format(d.value, name)} (${Math.round((d.value / total) * 100)}%)` : name };
  });
  if (!data.length) return null;
  return <HxDonut data={data} colors={data.map((d) => d.color)} format={(v) => format(v, "")} />;
}
