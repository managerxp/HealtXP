import { useCallback, useEffect, useState } from "react";
import { call, field, th, td, tableWrap, Empty } from "./otKit.jsx";

// OT dashboard (today) and analytics (over a chosen period): counts, delays, theatre use, surgeons, cancellations, order pipeline.
const RANGES = [["today", "Today"], ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["month", "This month"], ["year", "This year"]];
const Tile = ({ label, value, note }) => <div style={{ border: "1px solid var(--hx-line, #d4d4d8)", borderRadius: 10, padding: "12px 14px" }}><div style={{ fontSize: 26, fontWeight: 800 }}>{value ?? "-"}</div><div style={{ fontSize: 13 }}>{label}</div>{note && <div style={{ fontSize: 12, color: "var(--hx-ink-2, #52525b)" }}>{note}</div>}</div>;
function Bars({ rows, unit }) {
  if (!rows?.length) return <Empty>Nothing in this period.</Empty>;
  const max = Math.max(...rows.map((r) => r.n));
  return <div>{rows.map((r) => <div key={r.name} style={{ display: "grid", gridTemplateColumns: "minmax(110px, 190px) 1fr 70px", gap: 10, alignItems: "center", margin: "5px 0", fontSize: 14 }}><span style={{ overflowWrap: "anywhere" }}>{r.name}</span><div style={{ background: "var(--hx-line, #e4e4e7)", borderRadius: 6, height: 12 }}><div style={{ width: `${(r.n / max) * 100}%`, background: "#0f766e", height: 12, borderRadius: 6 }} /></div><span>{r.n}{unit ? ` ${unit}` : ""}{r.hours != null ? ` · ${r.hours} h` : ""}</span></div>)}</div>;
}
export default function OtDashboard() {
  const [range, setRange] = useState("30"), [d, setD] = useState(null);
  const load = useCallback(async () => setD((await call(`/surgery/analytics?range=${range}`)).data), [range]);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  if (!d) return <Empty>Loading…</Empty>;
  const { today: t, totals: s } = d, h2 = { fontSize: 16, fontWeight: 700, margin: "22px 0 6px" }, grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 };
  return (
    <div style={{ padding: 20, maxWidth: 1000 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 12px" }}>OT dashboard</h1>
      <div style={grid}>
        <Tile label="Operations today" value={t.cases_today} note={`${t.done_today} done`} /><Tile label="In theatre now" value={t.in_theatre} /><Tile label="In recovery" value={t.in_recovery} />
        <Tile label="Orders awaiting fitness check" value={t.awaiting_fitness} /><Tile label="Equipment service due" value={t.equipment_due} /></div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 26, flexWrap: "wrap", gap: 8 }}><h2 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>Analytics</h2>
        <select aria-label="Period" style={{ ...field, width: 160 }} value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div style={{ ...grid, marginTop: 12 }}>
        <Tile label="Operations booked" value={s.cases} note={`${s.completed} done, ${s.cancelled} cancelled`} /><Tile label="Emergencies" value={s.emergency} />
        <Tile label="Average operation time" value={s.avg_duration_min != null ? `${s.avg_duration_min} min` : null} /><Tile label="Average late start" value={s.avg_start_delay_min != null ? `${s.avg_start_delay_min} min` : null} note="negative means early" /><Tile label="Average recovery stay" value={s.avg_recovery_min != null ? `${s.avg_recovery_min} min` : null} /></div>
      <h2 style={h2}>By theatre</h2><Bars rows={d.byTheatre} />
      <h2 style={h2}>By surgeon</h2><Bars rows={d.bySurgeon} />
      <h2 style={h2}>Cancellation reasons</h2><Bars rows={d.cancelReasons} />
      <h2 style={h2}>Surgery orders now</h2><Bars rows={d.pipeline.map((p) => ({ name: p.status, n: p.n }))} />
      <h2 style={h2}>Operations per day</h2><div style={tableWrap}><table style={{ borderCollapse: "collapse" }}><tbody>{d.byDay.length ? d.byDay.map((r) => <tr key={r.name}><td style={td}>{r.name}</td><td style={td}>{r.n}</td></tr>) : <tr><td style={td}>Nothing in this period.</td></tr>}</tbody></table></div>
    </div>
  );
}
