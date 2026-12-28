import { useCallback, useEffect, useState } from "react";
import { call, btn, primary, field, h2, th, td, tableWrap, line, fmt, local, Label, Msg, Empty, Chip, useDo } from "./otKit.jsx";

// Surgery orders: the surgeon orders, anaesthesia checks fitness, vitals are taken, consent is printed, then the case is booked in the theatre diary.
const TONE = { Ordered: "info", Cleared: "good", Scheduled: "warn", Done: "", Cancelled: "bad" };
const STAGES = ["Ordered", "Cleared", "Scheduled", "Done"];
const q = (o) => Object.entries(o).filter(([, v]) => v !== "").map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");

function NewOrder({ onDone, onCancel }) {
  const [f, setF] = useState({ priority: "Elective" }), [s, setS] = useState(""), [hits, setHits] = useState([]), [pt, setPt] = useState(null), [m, run] = useDo();
  useEffect(() => { if (s.length < 2) return setHits([]); const t = setTimeout(async () => setHits((await call(`/ot/patients?q=${encodeURIComponent(s)}`)).data ?? []), 250); return () => clearTimeout(t); }, [s]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => { e.preventDefault(); const r = await run(() => call("/surgery/orders", "POST", { ...f, patient_id: pt?.patient_id }), "Order saved"); if (r.ok) onDone(r.data.order_id); };
  return (
    <form onSubmit={save} style={{ maxWidth: 720, borderTop: `1px solid ${line}`, marginTop: 16 }}>
      <h2 style={h2}>New surgery order</h2>
      <Label htmlFor="so-p">Patient</Label>
      {pt ? <div><b>{pt.name}</b> ({pt.umr_no}) <button type="button" style={{ ...btn, padding: "2px 8px" }} onClick={() => setPt(null)}>Change</button></div> : <>
        <input id="so-p" style={field} placeholder="Type the name or UMR number" value={s} onChange={(e) => setS(e.target.value)} />
        {hits.map((p) => <button type="button" key={p.patient_id} style={{ ...btn, display: "block", width: "100%", textAlign: "left", marginTop: 4 }} onClick={() => setPt(p)}>{p.name} - {p.umr_no} - {p.age ?? "?"} y</button>)}</>}
      <Label htmlFor="so-n">Operation</Label><input id="so-n" style={field} value={f.procedure_name ?? ""} onChange={set("procedure_name")} placeholder="For example: Laparoscopic cholecystectomy" />
      <Label htmlFor="so-d">Diagnosis</Label><input id="so-d" style={field} value={f.diagnosis ?? ""} onChange={set("diagnosis")} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "0 14px" }}>
        <div><Label htmlFor="so-s">Site and side</Label><input id="so-s" style={field} value={f.site_side ?? ""} onChange={set("site_side")} /></div>
        <div><Label htmlFor="so-pr">Priority</Label><select id="so-pr" style={field} value={f.priority} onChange={set("priority")}>{["Elective", "Urgent", "Emergency"].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><Label htmlFor="so-dt">Planned date</Label><input id="so-dt" type="date" style={field} value={f.planned_date ?? ""} onChange={set("planned_date")} /></div>
        <div><Label htmlFor="so-m">Expected minutes</Label><input id="so-m" type="number" style={field} value={f.est_duration_min ?? ""} onChange={set("est_duration_min")} /></div>
      </div>
      <Label htmlFor="so-nd">What will be needed (blood, implants, ICU bed, special equipment)</Label><textarea id="so-nd" rows={2} style={field} value={f.needs ?? ""} onChange={set("needs")} />
      <Msg m={m} />
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}><button style={primary}>Save order</button><button type="button" style={btn} onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Detail({ id, back, reload }) {
  const [o, setO] = useState(null), [res, setRes] = useState({ theatres: [], staff: [] }), [fit, setFit] = useState({}), [v, setV] = useState({}), [risks, setRisks] = useState(""), [slot, setSlot] = useState(null), [m, run] = useDo(async () => { await load(); reload(); });
  const load = useCallback(async () => {
    const r = await call(`/surgery/orders/${id}`); if (!r.ok) return;
    setO(r.data); setFit(r.data.fitness ? { ...r.data.fitness, fasting_from: r.data.fitness.fasting_from ? local(new Date(r.data.fitness.fasting_from)) : "" } : { asa_grade: 2 }); setRisks(r.data.consent_risks ?? "");
  }, [id]);
  useEffect(() => { load(); (async () => { const [t, s] = await Promise.all([call("/surgery/resources"), call("/ot/staff")]); setRes({ theatres: t.data?.theatres ?? [], staff: s.data ?? [] }); })(); }, [load]);
  if (!o) return <Empty>Loading…</Empty>;
  const open = !["Done", "Cancelled"].includes(o.status), set = (k) => (e) => setFit({ ...fit, [k]: e.target.value }), sv = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const start = slot ?? { theatre_id: "", surgeon_id: "", scheduled_start: local(new Date((o.planned_date || new Date().toISOString().slice(0, 10)) + "T09:00")), scheduled_end: local(new Date((o.planned_date || new Date().toISOString().slice(0, 10)) + "T10:30")) };
  const sl = (k) => (e) => setSlot({ ...start, [k]: e.target.value });
  return (
    <div style={{ maxWidth: 820 }}>
      <button style={btn} onClick={back}>Back to the list</button>
      <h2 style={{ ...h2, fontSize: 20 }}>{o.procedure_name} <Chip tone={TONE[o.status]}>{o.status}</Chip> {o.priority !== "Elective" && <Chip tone="bad">{o.priority}</Chip>}</h2>
      <p style={{ margin: 0 }}><b>{o.patient_name}</b> ({o.umr_no}) {o.age ?? ""} {o.gender ?? ""}{o.diagnosis ? ` · ${o.diagnosis}` : ""}{o.site_side ? ` · ${o.site_side}` : ""}</p>
      {o.needs && <p style={{ margin: "6px 0" }}>Needs: {o.needs}</p>}
      <p style={{ margin: "10px 0" }}>{STAGES.map((s, i) => <span key={s} style={{ fontWeight: s === o.status ? 800 : 400, opacity: STAGES.indexOf(o.status) >= i || s === o.status ? 1 : 0.45 }}>{i ? "  →  " : ""}{s}</span>)}</p>
      <Msg m={m} />
      {o.status === "Cancelled" && <p>Cancelled: {o.cancel_reason}</p>}

      <h2 style={h2}>1. Fitness for anaesthesia</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0 14px" }}>
        <div><Label htmlFor="f-asa">ASA grade (1 healthy, 6 brain dead)</Label><select id="f-asa" style={field} disabled={!open} value={fit.asa_grade ?? 2} onChange={set("asa_grade")}>{[1, 2, 3, 4, 5, 6].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><Label htmlFor="f-mp">Airway (Mallampati 1 to 4)</Label><select id="f-mp" style={field} disabled={!open} value={fit.mallampati ?? ""} onChange={set("mallampati")}><option value="">Not checked</option>{[1, 2, 3, 4].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><Label htmlFor="f-fs">Nil by mouth since</Label><input id="f-fs" type="datetime-local" style={field} disabled={!open} value={fit.fasting_from ?? ""} onChange={set("fasting_from")} /></div>
      </div>
      <Label htmlFor="f-c">Other illnesses (sugar, pressure, heart, lungs)</Label><input id="f-c" style={field} disabled={!open} value={fit.comorbidities ?? ""} onChange={set("comorbidities")} />
      <Label htmlFor="f-m">Medicines taken (blood thinners, insulin)</Label><input id="f-m" style={field} disabled={!open} value={fit.medications ?? ""} onChange={set("medications")} />
      <Label htmlFor="f-d">Decision</Label>
      <select id="f-d" style={field} disabled={!open} value={fit.decision ?? ""} onChange={set("decision")}><option value="">Choose</option>{["Fit", "Fit with conditions", "Unfit, defer"].map((x) => <option key={x}>{x}</option>)}</select>
      {fit.decision && fit.decision !== "Fit" && <><Label htmlFor="f-cd">{fit.decision === "Unfit, defer" ? "Why unfit, and what is needed" : "Conditions"}</Label><textarea id="f-cd" rows={2} style={field} disabled={!open} value={fit.conditions ?? ""} onChange={set("conditions")} /></>}
      {open && <p><button style={primary} onClick={() => run(() => call(`/surgery/orders/${id}/fitness`, "PUT", { ...fit, fasting_from: fit.fasting_from ? new Date(fit.fasting_from).toISOString() : "" }))}>Save fitness</button></p>}

      <h2 style={h2}>2. Vitals before surgery</h2>
      {o.vitals.length ? <div style={tableWrap}><table style={{ borderCollapse: "collapse", width: "100%" }}><thead><tr>{["Time", "BP", "Pulse", "SpO2", "Temp", "Weight", "Breathing"].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
        {o.vitals.map((x) => <tr key={x.vital_id}><td style={td}>{fmt(x.created_at)}</td><td style={td}>{x.bp_sys ? `${x.bp_sys}/${x.bp_dia ?? "?"}` : ""}</td><td style={td}>{x.pulse}</td><td style={td}>{x.spo2}</td><td style={td}>{x.temp}</td><td style={td}>{x.weight}</td><td style={td}>{x.resp_rate}</td></tr>)}</tbody></table></div> : <Empty>No vitals taken yet.</Empty>}
      {open && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10, alignItems: "end" }}>
        {[["bp_sys", "BP top"], ["bp_dia", "BP bottom"], ["pulse", "Pulse"], ["spo2", "SpO2 %"], ["temp", "Temp °C"], ["weight", "Weight kg"], ["resp_rate", "Breaths/min"]].map(([k, l]) => <div key={k}><Label htmlFor={`v-${k}`}>{l}</Label><input id={`v-${k}`} type="number" step="any" style={field} value={v[k] ?? ""} onChange={sv(k)} /></div>)}
        <button style={btn} onClick={async () => { const r = await run(() => call(`/surgery/orders/${id}/vitals`, "POST", v)); if (r.ok) setV({}); }}>Add reading</button></div>}

      <h2 style={h2}>3. Consent</h2>
      <Label htmlFor="c-r">Risks explained to the patient (as written for this operation)</Label>
      <textarea id="c-r" rows={3} style={field} disabled={!open} value={risks} onChange={(e) => setRisks(e.target.value)} />
      <p style={{ display: "flex", gap: 10 }}>{open && <button style={btn} onClick={() => run(() => call(`/surgery/orders/${id}`, "PUT", { consent_risks: risks }), "Saved")}>Save risks</button>}
        <button style={btn} onClick={() => window.print()}>Print consent form</button></p>
      <div className="print-only" style={{ display: "none" }}>
        <h1>{o.hospital_name}: consent for surgery and anaesthesia</h1>
        <p>Patient: {o.patient_name} ({o.umr_no}). Operation: {o.procedure_name}{o.site_side ? `, ${o.site_side}` : ""}. Anaesthesia: ASA {o.fitness?.asa_grade ?? "-"}.</p>
        <p>Risks explained: {risks || "________________________________"}</p>
        <p>I have understood the operation, its risks and the other options, and I agree to it and to the anaesthesia.</p>
        <p style={{ marginTop: 40 }}>Patient or relative: ____________________ Date: ________</p><p>Surgeon: ____________________ Witness: ____________________</p>
      </div>
      <style>{`@media print { body * { visibility: hidden } .print-only, .print-only * { visibility: visible } .print-only { display: block !important; position: absolute; left: 0; top: 0; width: 100% } }`}</style>

      {open && o.status !== "Scheduled" && <>
        <h2 style={h2}>4. Book the theatre</h2>
        {o.status === "Ordered" && o.priority !== "Emergency" ? <Empty>Save a fit decision above to unlock booking. An emergency can be booked straight away.</Empty> : <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 14px" }}>
            <div><Label htmlFor="b-t">Theatre</Label><select id="b-t" style={field} value={start.theatre_id} onChange={sl("theatre_id")}><option value="">Choose</option>{res.theatres.map((t) => <option key={t.theatre_id} value={t.theatre_id}>{t.name}</option>)}</select></div>
            <div><Label htmlFor="b-s">Surgeon</Label><select id="b-s" style={field} value={start.surgeon_id} onChange={sl("surgeon_id")}><option value="">Choose</option>{res.staff.map((s) => <option key={s.employee_id} value={s.employee_id}>{s.name}</option>)}</select></div>
            <div><Label htmlFor="b-a">Anaesthetist</Label><select id="b-a" style={field} value={start.anaesthetist_id ?? ""} onChange={sl("anaesthetist_id")}><option value="">None yet</option>{res.staff.map((s) => <option key={s.employee_id} value={s.employee_id}>{s.name}</option>)}</select></div>
            <div><Label htmlFor="b-st">Start</Label><input id="b-st" type="datetime-local" style={field} value={start.scheduled_start} onChange={sl("scheduled_start")} /></div>
            <div><Label htmlFor="b-en">End</Label><input id="b-en" type="datetime-local" style={field} value={start.scheduled_end} onChange={sl("scheduled_end")} /></div>
          </div>
          <p><button style={primary} onClick={() => run(() => call(`/surgery/orders/${id}/schedule`, "POST", { ...start, scheduled_start: new Date(start.scheduled_start).toISOString(), scheduled_end: new Date(start.scheduled_end).toISOString() }), "Booked in the theatre diary")}>Book it</button></p></>}
      </>}
      {o.status === "Scheduled" && <p><b>Booked:</b> {o.theatre_name}, {fmt(o.scheduled_start)}, {o.surgeon_name}. Finish the checklists and operation note on the Operation Theatre page.</p>}
      {open && <p style={{ marginTop: 24 }}><button style={{ ...btn, color: "#b91c1c" }} onClick={() => { const reason = window.prompt("Why is this surgery cancelled?"); if (reason) run(() => call(`/surgery/orders/${id}/cancel`, "POST", { reason }), "Cancelled"); }}>Cancel this surgery</button></p>}
    </div>
  );
}

export default function SurgeryOrders() {
  const [rows, setRows] = useState(null), [f, setF] = useState({ q: "", status: "" }), [view, setView] = useState(null);
  const load = useCallback(async () => setRows((await call(`/surgery/orders?${q(f)}`)).data ?? []), [f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  return (
    <div style={{ padding: 20 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Surgery orders</h1>
      <p style={{ margin: "4px 0 14px", color: "var(--hx-ink-2, #52525b)" }}>Order, check fitness, take vitals, print consent, then book the theatre.</p>
      {view === "new" ? <NewOrder onCancel={() => setView(null)} onDone={(id) => { load(); setView(id); }} /> : view ? <Detail id={view} back={() => setView(null)} reload={load} /> : <>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
          <input aria-label="Search" style={{ ...field, maxWidth: 280 }} placeholder="Patient, UMR or operation" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <select aria-label="Status" style={{ ...field, maxWidth: 170 }} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{[...STAGES, "Cancelled"].map((x) => <option key={x}>{x}</option>)}</select>
          <button style={primary} onClick={() => setView("new")}>New surgery order</button></div>
        {!rows ? <Empty>Loading…</Empty> : !rows.length ? <Empty>No surgery orders yet. Press "New surgery order".</Empty> : <div style={tableWrap}><table style={{ borderCollapse: "collapse", width: "100%" }}><thead><tr>{["Patient", "Operation", "Planned", "Priority", "Fitness", "Status", ""].map((x) => <th key={x} style={th}>{x}</th>)}</tr></thead><tbody>
          {rows.map((r) => <tr key={r.order_id}><td style={td}><b>{r.patient_name}</b><br />{r.umr_no}</td><td style={td}>{r.procedure_name}</td><td style={td}>{r.planned_date || ""}</td><td style={td}>{r.priority === "Elective" ? "Elective" : <Chip tone="bad">{r.priority}</Chip>}</td><td style={td}>{r.decision ?? "Not checked"}</td><td style={td}><Chip tone={TONE[r.status]}>{r.status}</Chip></td><td style={td}><button style={btn} onClick={() => setView(r.order_id)}>Open</button></td></tr>)}</tbody></table></div>}</>}
    </div>
  );
}
