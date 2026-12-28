import { Fragment, useCallback, useEffect, useState } from "react";
import { call, btn, primary, field, h2, th, td, tableWrap, fmt, inr, Label, Msg, Empty, Chip, useDo } from "./otKit.jsx";

// OT billing reconciliation: each finished case, what it should cost (theatre hours + equipment), and whether it has been billed.
const TONE = { "Not billed": "warn", Billed: "good", Differs: "bad", "No rate set": "info" };
function Case({ c, equipment, reload }) {
  const [k, setK] = useState(null), [eq, setEq] = useState({ equipment_id: "", hours: "1" }), [m, run] = useDo(async () => { await load(); reload(); });
  const load = useCallback(async () => setK((await call(`/surgery/cases/${c.case_id}/charges`)).data), [c.case_id]);
  useEffect(() => { load(); }, [load]);
  if (!k) return <Empty>Loading…</Empty>;
  return (
    <div style={{ padding: "6px 0 14px" }}>
      <p style={{ margin: 0 }}>Theatre {k.hours} h × {inr(k.rate)} = <b>{inr(k.theatre)}</b>{!k.rate && <> <Chip tone="info">No rate set</Chip></>}</p>
      {k.lines.map((l) => <p key={l.name} style={{ margin: "2px 0" }}>{l.name}: {l.hours} h = {inr(l.total)}</p>)}
      <p style={{ margin: "4px 0 8px" }}>Total <b>{inr(k.total)}</b></p>
      {!k.invoice_id && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <div><Label htmlFor={`q${c.case_id}`}>Equipment used</Label><select id={`q${c.case_id}`} style={{ ...field, width: 220 }} value={eq.equipment_id} onChange={(e) => setEq({ ...eq, equipment_id: e.target.value })}><option value="">Choose</option>{equipment.filter((x) => x.status !== "Retired").map((x) => <option key={x.equipment_id} value={x.equipment_id}>{x.name} ({inr(x.rate_per_hour)}/h)</option>)}</select></div>
        <div><Label htmlFor={`h${c.case_id}`}>Hours</Label><input id={`h${c.case_id}`} type="number" step="0.25" min="0" style={{ ...field, width: 90 }} value={eq.hours} onChange={(e) => setEq({ ...eq, hours: e.target.value })} /></div>
        <button style={btn} onClick={() => run(() => call(`/surgery/cases/${c.case_id}/equipment`, "POST", eq), "Added")}>Add</button>
        <button style={primary} onClick={() => run(() => call(`/surgery/cases/${c.case_id}/invoice`, "POST"), "Invoice created")}>Create invoice</button></div>}
      {k.use.map((u) => !k.invoice_id && <button key={u.use_id} style={{ ...btn, padding: "2px 8px", marginTop: 6, marginRight: 6 }} onClick={() => run(() => call(`/surgery/equipment-use/${u.use_id}`, "DELETE"), "Removed")}>Remove {u.name}</button>)}
      <Msg m={m} />
    </div>
  );
}

export default function OtBilling() {
  const [d, setD] = useState(null), [eq, setEq] = useState([]), [open, setOpen] = useState(null), [f, setF] = useState({ from: "", to: "" });
  const load = useCallback(async () => { const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v)); setD(await call(`/surgery/reconciliation?${p}`)); }, [f]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { call("/surgery/resources").then((r) => setEq(r.data?.equipment ?? [])); }, []);
  return (
    <div style={{ padding: 20, maxWidth: 1000 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>OT billing reconciliation</h1>
      <p style={{ margin: "4px 0 12px", color: "var(--hx-ink-2, #52525b)" }}>Finished operations, what they should cost, and what has been billed. Set the rates on the OT rates and equipment page.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
        <div><Label htmlFor="rb-f">From</Label><input id="rb-f" type="date" style={field} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
        <div><Label htmlFor="rb-t">To</Label><input id="rb-t" type="date" style={field} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div></div>
      {d?.totals && <p style={{ margin: "12px 0" }}>Still to bill: <b>{inr(d.totals.not_billed)}</b> · Billed: <b>{inr(d.totals.billed)}</b></p>}
      {!d ? <Empty>Loading…</Empty> : !d.data?.length ? <Empty>No finished operations in this period.</Empty> : <div style={tableWrap}><table style={{ borderCollapse: "collapse", width: "100%" }}><thead><tr>{["Finished", "Patient", "Operation", "Should bill", "Billed", "Status", ""].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
        {d.data.map((r) => <Fragment key={r.case_id}>
          <tr><td style={td}>{fmt(r.ended_at)}</td><td style={td}><b>{r.patient_name}</b><br />{r.umr_no}</td><td style={td}>{r.procedure_name}<br />{r.theatre_name}</td><td style={td}>{inr(r.should_bill)}</td><td style={td}>{r.invoice_number ? `${r.invoice_number} · ${inr(r.billed)}${r.is_paid ? " (paid)" : ""}` : ""}</td><td style={td}><Chip tone={TONE[r.state]}>{r.state}</Chip></td><td style={td}><button style={btn} onClick={() => setOpen(open === r.case_id ? null : r.case_id)}>{open === r.case_id ? "Close" : "Details"}</button></td></tr>
          {open === r.case_id && <tr><td colSpan={7} style={td}><Case c={r} equipment={eq} reload={load} /></td></tr>}</Fragment>)}</tbody></table></div>}
    </div>
  );
}
