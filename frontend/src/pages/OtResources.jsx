import { useCallback, useEffect, useState } from "react";
import { call, btn, primary, field, th, td, tableWrap, inr, Label, Msg, Empty, Chip, useDo } from "./otKit.jsx";

// Theatre rates (per hour) and OT equipment: rate, status, service dates. The rates feed OT billing.
const blank = { name: "", category: "", status: "Available", rate_per_hour: "", theatre_id: "", last_service: "", next_service: "" };
export default function OtResources() {
  const [d, setD] = useState(null), [rates, setRates] = useState({}), [e, setE] = useState(null);
  const load = useCallback(async () => { const r = await call("/surgery/resources"); setD(r.data ?? { theatres: [], equipment: [] }); setRates(Object.fromEntries((r.data?.theatres ?? []).map((t) => [t.theatre_id, t.rate_per_hour ?? 0]))); }, []);
  const [m, run] = useDo(load);
  useEffect(() => { load(); }, [load]);
  if (!d) return <Empty>Loading…</Empty>;
  const set = (k) => (ev) => setE({ ...e, [k]: ev.target.value });
  const save = async (ev) => { ev.preventDefault(); const r = await run(() => (e.equipment_id ? call(`/surgery/equipment/${e.equipment_id}`, "PUT", e) : call("/surgery/equipment", "POST", e)), "Saved"); if (r.ok) setE(null); };
  return (
    <div style={{ padding: 20, maxWidth: 960 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>OT rates and equipment</h1>
      <Msg m={m} />
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "18px 0 8px" }}>Theatre rental per hour</h2>
      {!d.theatres.length ? <Empty>Add a theatre first on the Operation Theatre page.</Empty> : <div style={tableWrap}><table style={{ borderCollapse: "collapse", width: "100%" }}><tbody>
        {d.theatres.map((t) => <tr key={t.theatre_id}><td style={td}><b>{t.name}</b></td><td style={td}><label>Rate (₹ per hour) <input type="number" min="0" style={{ ...field, width: 140, display: "inline-block" }} value={rates[t.theatre_id] ?? 0} onChange={(ev) => setRates({ ...rates, [t.theatre_id]: ev.target.value })} /></label></td>
          <td style={td}><button style={btn} onClick={() => run(() => call(`/surgery/theatres/${t.theatre_id}/rate`, "PUT", { rate_per_hour: rates[t.theatre_id] }))}>Save rate</button></td></tr>)}</tbody></table></div>}
      <p style={{ color: "var(--hx-ink-2, #52525b)", fontSize: 13 }}>Billed by quarter hour, at least one hour per operation.</p>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22 }}><h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Equipment</h2><button style={primary} onClick={() => setE({ ...blank })}>Add equipment</button></div>
      {e && <form onSubmit={save} style={{ border: "1px solid var(--hx-line, #d4d4d8)", borderRadius: 10, padding: 14, margin: "12px 0" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0 14px" }}>
          <div><Label htmlFor="e-n">Name</Label><input id="e-n" style={field} value={e.name} onChange={set("name")} /></div>
          <div><Label htmlFor="e-c">Type (for example imaging, monitor)</Label><input id="e-c" style={field} value={e.category ?? ""} onChange={set("category")} /></div>
          <div><Label htmlFor="e-t">Kept in</Label><select id="e-t" style={field} value={e.theatre_id ?? ""} onChange={set("theatre_id")}><option value="">Not fixed</option>{d.theatres.map((t) => <option key={t.theatre_id} value={t.theatre_id}>{t.name}</option>)}</select></div>
          <div><Label htmlFor="e-s">Status</Label><select id="e-s" style={field} value={e.status} onChange={set("status")}>{["Available", "In use", "Maintenance", "Retired"].map((x) => <option key={x}>{x}</option>)}</select></div>
          <div><Label htmlFor="e-r">Rate (₹ per hour, 0 if free)</Label><input id="e-r" type="number" min="0" style={field} value={e.rate_per_hour ?? ""} onChange={set("rate_per_hour")} /></div>
          <div><Label htmlFor="e-l">Last serviced</Label><input id="e-l" type="date" style={field} value={e.last_service ?? ""} onChange={set("last_service")} /></div>
          <div><Label htmlFor="e-x">Next service due</Label><input id="e-x" type="date" style={field} value={e.next_service ?? ""} onChange={set("next_service")} /></div></div>
        <p style={{ display: "flex", gap: 10 }}><button style={primary}>Save</button><button type="button" style={btn} onClick={() => setE(null)}>Cancel</button></p></form>}
      {!d.equipment.length ? <Empty>No equipment added yet.</Empty> : <div style={tableWrap}><table style={{ borderCollapse: "collapse", width: "100%" }}><thead><tr>{["Equipment", "Kept in", "Status", "Rate/hour", "Next service", ""].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
        {d.equipment.map((q) => <tr key={q.equipment_id}><td style={td}><b>{q.name}</b><br />{q.category}</td><td style={td}>{q.theatre_name ?? ""}</td><td style={td}><Chip tone={q.status === "Available" ? "good" : q.status === "Retired" ? "" : "warn"}>{q.status}</Chip></td><td style={td}>{inr(q.rate_per_hour)}</td>
          <td style={td}>{q.next_service ?? ""} {q.overdue ? <Chip tone="bad">Overdue</Chip> : q.service_due ? <Chip tone="warn">Due soon</Chip> : null}</td><td style={td}><button style={btn} onClick={() => setE({ ...q, theatre_id: q.theatre_id ?? "" })}>Edit</button></td></tr>)}</tbody></table></div>}
    </div>
  );
}
