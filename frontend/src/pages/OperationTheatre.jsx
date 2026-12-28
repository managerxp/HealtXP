import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";

// Operation theatre: day diary -> book a case -> consent, checklists, anaesthesia, operation note, implants -> sign.
const API = import.meta.env.VITE_API_URL;
const line = "var(--hx-line, #d4d4d8)";
const btn = { padding: "8px 14px", borderRadius: 8, fontWeight: 600, fontSize: 14, border: `1px solid ${line}`, background: "var(--hx-surface, #fff)", color: "inherit", cursor: "pointer" };
const primary = { ...btn, background: "#111", color: "#fff", border: "1px solid #111" };
const field = { width: "100%", padding: 9, borderRadius: 8, border: `1px solid ${line}`, font: "inherit", background: "var(--hx-surface, #fff)", color: "inherit" };
const h2 = { fontSize: 16, fontWeight: 700, margin: "22px 0 8px" };
const PREOP = [["fasting", "Fasting done"], ["allergies_checked", "Allergies checked"], ["id_band", "ID band checked"], ["site_marked", "Site marked"], ["blood_ready", "Blood arranged"], ["dentures_removed", "Jewellery and dentures removed"], ["premed_given", "Pre-medication given"]];
const WHO = [["sign_in", "Sign in", "Before anaesthesia: patient, site, consent and allergies confirmed."], ["time_out", "Time out", "Before the cut: team introduced, patient, site and procedure confirmed."], ["sign_out", "Sign out", "Before the patient leaves: counts correct, specimens labelled."]];
const SAVED = ["consent_surgery", "consent_anaesthesia", "consent_note", "preop", "anaesthesia_type", "anaesthesia_notes", "findings", "procedure_done", "blood_loss_ml", "complications", "postop_instructions", "swab_count_ok", "instrument_count_ok"];
const fmt = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "");
const hm = (d) => new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const local = (d) => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16); };
const call = async (url, method = "GET", body) => {
  const r = await fetch(API + url, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, ...d };
};
const Label = ({ children, ...p }) => <label style={{ display: "block", fontSize: 13, fontWeight: 600, margin: "10px 0 4px" }} {...p}>{children}</label>;

function Book({ day, theatres, staff, onDone, onCancel }) {
  const start = new Date(`${day}T09:00`);
  const [f, setF] = useState({ priority: "Elective", scheduled_start: local(start), scheduled_end: local(new Date(start.getTime() + 3600000)) });
  const [q, setQ] = useState(""), [hits, setHits] = useState([]), [patient, setPatient] = useState(null), [err, setErr] = useState("");
  useEffect(() => { if (q.length < 2) return setHits([]); const t = setTimeout(async () => setHits((await call(`/ot/patients?q=${encodeURIComponent(q)}`)).data ?? []), 250); return () => clearTimeout(t); }, [q]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const staffSelect = (k, label, req) => <div><Label htmlFor={k}>{label}</Label><select id={k} style={field} value={f[k] ?? ""} onChange={set(k)}><option value="">{req ? "Choose" : "None"}</option>{staff.map((s) => <option key={s.employee_id} value={s.employee_id}>{s.name}{s.designation ? ` (${s.designation})` : ""}</option>)}</select></div>;
  const submit = async (e) => {
    e.preventDefault(); setErr("");
    const r = await call("/ot/cases", "POST", { ...f, patient_id: patient?.patient_id, scheduled_start: new Date(f.scheduled_start).toISOString(), scheduled_end: new Date(f.scheduled_end).toISOString() });
    r.ok ? onDone(r.data.case_id) : setErr(r.message || "Could not book");
  };
  return (
    <form onSubmit={submit} style={{ borderTop: `1px solid ${line}`, marginTop: 16, paddingTop: 8, maxWidth: 760 }}>
      <h2 style={h2}>Book a surgery</h2>
      <Label htmlFor="pq">Patient</Label>
      {patient ? <div><b>{patient.name}</b> ({patient.umr_no}) <button type="button" style={{ ...btn, padding: "2px 8px" }} onClick={() => setPatient(null)}>Change</button></div> : <>
        <input id="pq" style={field} placeholder="Type the name or UMR number" value={q} onChange={(e) => setQ(e.target.value)} />
        {hits.map((p) => <button type="button" key={p.patient_id} style={{ ...btn, display: "block", width: "100%", textAlign: "left", marginTop: 4 }} onClick={() => setPatient(p)}>{p.name} - {p.umr_no} - {p.age ?? "?"} y</button>)}</>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "0 14px" }}>
        <div><Label htmlFor="theatre_id">Theatre</Label><select id="theatre_id" style={field} value={f.theatre_id ?? ""} onChange={set("theatre_id")}><option value="">Choose</option>{theatres.map((t) => <option key={t.theatre_id} value={t.theatre_id}>{t.name}</option>)}</select></div>
        <div><Label htmlFor="priority">Priority</Label><select id="priority" style={field} value={f.priority} onChange={set("priority")}>{["Elective", "Urgent", "Emergency"].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><Label htmlFor="scheduled_start">Start</Label><input id="scheduled_start" type="datetime-local" style={field} value={f.scheduled_start} onChange={set("scheduled_start")} /></div>
        <div><Label htmlFor="scheduled_end">End</Label><input id="scheduled_end" type="datetime-local" style={field} value={f.scheduled_end} onChange={set("scheduled_end")} /></div>
        {staffSelect("surgeon_id", "Surgeon", true)}{staffSelect("assistant_id", "Assistant")}{staffSelect("anaesthetist_id", "Anaesthetist")}{staffSelect("scrub_nurse_id", "Scrub nurse")}
      </div>
      <Label htmlFor="procedure_name">Operation</Label><input id="procedure_name" style={field} value={f.procedure_name ?? ""} onChange={set("procedure_name")} placeholder="For example: Laparoscopic appendectomy" />
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14 }}>
        <div><Label htmlFor="diagnosis">Diagnosis</Label><input id="diagnosis" style={field} value={f.diagnosis ?? ""} onChange={set("diagnosis")} /></div>
        <div><Label htmlFor="site_side">Site and side</Label><input id="site_side" style={field} value={f.site_side ?? ""} onChange={set("site_side")} placeholder="Right knee" /></div>
      </div>
      {err && <p role="alert" style={{ color: "#b91c1c", fontWeight: 600 }}>{err}</p>}
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}><button type="submit" style={primary}>Book surgery</button><button type="button" style={btn} onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Case({ id, onBack, onChanged }) {
  const { user } = useAuth();
  const [c, setC] = useState(null), [f, setF] = useState({}), [msg, setMsg] = useState(""), [imp, setImp] = useState({});
  const load = useCallback(async () => {
    const d = (await call(`/ot/cases/${id}`)).data;
    setC(d);
    // the form is filled once; later reloads (checklist step, implant) must not wipe what is typed but not saved
    setF((cur) => (Object.keys(cur).length ? cur : Object.fromEntries(SAVED.map((k) => [k, d[k] ?? (k === "preop" ? {} : "")]))));
  }, [id]);
  useEffect(() => { load(); }, [load]);
  if (!c) return <p style={{ padding: 24 }}>Loading...</p>;
  const closed = c.status === "Completed" || c.status === "Cancelled";
  const set = (k, v) => setF({ ...f, [k]: v });
  const run = async (fn, ok) => { setMsg(""); const r = await fn(); if (!r.ok) return setMsg(r.message || "Something went wrong"); setMsg(ok ?? r.message ?? ""); await load(); onChanged(); return r; };
  const body = () => ({ ...f, blood_loss_ml: f.blood_loss_ml === "" ? null : Number(f.blood_loss_ml), swab_count_ok: f.swab_count_ok === "" ? null : f.swab_count_ok, instrument_count_ok: f.instrument_count_ok === "" ? null : f.instrument_count_ok });
  const save = () => run(() => call(`/ot/cases/${id}`, "PUT", body()), "Saved");
  const step = async (path, ok, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const s = await call(`/ot/cases/${id}`, "PUT", body());
    if (!s.ok) return setMsg(s.message || "Could not save");
    run(() => call(`/ot/cases/${id}${path}`, "POST"), ok);
  };
  const tri = (k) => <select style={field} value={f[k] === "" || f[k] == null ? "" : String(f[k])} disabled={closed} onChange={(e) => set(k, e.target.value === "" ? "" : e.target.value === "true")}><option value="">Not recorded</option><option value="true">Correct</option><option value="false">Not correct</option></select>;
  const text = (k, label, rows = 3) => <><Label htmlFor={k}>{label}</Label><textarea id={k} rows={rows} style={field} disabled={closed} value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} /></>;
  const addImplant = async (e) => { e.preventDefault(); const r = await run(() => call(`/ot/cases/${id}/implants`, "POST", imp), "Implant recorded"); if (r) setImp({}); };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "20px 16px" }}>
      <div className="no-print">
        <button style={btn} onClick={onBack}>Back to diary</button>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "14px 0 2px" }}>{c.procedure_name}</h1>
        <p style={{ margin: 0 }}>{c.patient_name}, {c.age ?? "?"} y, {c.gender ?? ""} - UMR {c.umr_no} - <b>{c.status}</b> - {c.priority}{c.site_side ? ` - ${c.site_side}` : ""}</p>
        <p style={{ margin: "2px 0 0", color: "var(--hx-ink-2)", fontSize: 14 }}>{c.theatre_name}, {fmt(c.scheduled_start)} to {hm(c.scheduled_end)}. Surgeon {c.surgeon_name}{c.assistant_name ? `, assistant ${c.assistant_name}` : ""}{c.anaesthetist_name ? `, anaesthetist ${c.anaesthetist_name}` : ""}{c.scrub_nurse_name ? `, scrub nurse ${c.scrub_nurse_name}` : ""}.{c.diagnosis ? ` Diagnosis: ${c.diagnosis}.` : ""}</p>

        <h2 style={h2}>Consent</h2>
        <label style={{ display: "block" }}><input type="checkbox" disabled={closed} checked={!!f.consent_surgery} onChange={(e) => set("consent_surgery", e.target.checked)} /> Surgical consent taken from the patient or relative</label>
        <label style={{ display: "block", marginTop: 6 }}><input type="checkbox" disabled={closed} checked={!!f.consent_anaesthesia} onChange={(e) => set("consent_anaesthesia", e.target.checked)} /> Anaesthesia consent taken</label>
        {text("consent_note", "Who gave consent, and notes", 2)}

        <h2 style={h2}>Pre-operative checklist</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 6 }}>
          {PREOP.map(([k, label]) => <label key={k}><input type="checkbox" disabled={closed} checked={!!f.preop?.[k]} onChange={(e) => set("preop", { ...f.preop, [k]: e.target.checked })} /> {label}</label>)}
        </div>

        <h2 style={h2}>WHO surgical safety checklist</h2>
        {WHO.map(([k, label, help]) => (
          <div key={k} style={{ display: "flex", gap: 12, alignItems: "center", padding: "6px 0", borderBottom: `1px solid ${line}`, flexWrap: "wrap" }}>
            <button style={c.who?.[k] ? btn : primary} disabled={closed || !!c.who?.[k]} onClick={() => run(() => call(`/ot/cases/${id}/who/${k}`, "POST"), `${label} recorded`)}>{label}</button>
            <span style={{ fontSize: 14 }}>{c.who?.[k] ? `Done ${fmt(c.who[k].at)}` : help}</span>
          </div>))}

        <h2 style={h2}>Anaesthesia</h2>
        <Label htmlFor="anaesthesia_type">Type</Label>
        <select id="anaesthesia_type" style={{ ...field, maxWidth: 320 }} disabled={closed} value={f.anaesthesia_type ?? ""} onChange={(e) => set("anaesthesia_type", e.target.value)}>
          <option value="">Not decided</option>{["General", "Spinal", "Epidural", "Regional block", "Local", "Sedation", "None"].map((x) => <option key={x}>{x}</option>)}
        </select>
        {text("anaesthesia_notes", "Anaesthesia notes: drugs and doses, airway, vitals during the case, recovery", 5)}

        <h2 style={h2}>Operation note</h2>
        {text("procedure_done", "Procedure done (steps taken)", 4)}
        {text("findings", "Findings", 3)}
        <Label htmlFor="blood_loss_ml">Blood loss (ml)</Label><input id="blood_loss_ml" type="number" min="0" style={{ ...field, maxWidth: 160 }} disabled={closed} value={f.blood_loss_ml ?? ""} onChange={(e) => set("blood_loss_ml", e.target.value)} />
        {text("complications", "Complications", 2)}
        {text("postop_instructions", "Post-operative instructions", 3)}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div><Label>Swab count</Label>{tri("swab_count_ok")}</div><div><Label>Instrument count</Label>{tri("instrument_count_ok")}</div>
        </div>

        <h2 style={h2}>Implants</h2>
        {c.implants.length > 0 && <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead><tr style={{ textAlign: "left", borderBottom: `2px solid ${line}` }}>{["Implant", "Maker", "Size", "Batch", "Serial", "Qty", ""].map((h) => <th key={h} style={{ padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>{c.implants.map((i) => <tr key={i.implant_id} style={{ borderBottom: `1px solid ${line}` }}><td style={{ padding: 6 }}>{i.name}</td><td>{i.manufacturer}</td><td>{i.size}</td><td>{i.batch_no}</td><td>{i.serial_no}</td><td>{i.quantity}</td>
            <td>{!closed && <button style={{ ...btn, padding: "2px 8px" }} onClick={() => run(() => call(`/ot/implants/${i.implant_id}`, "DELETE"), "Removed")}>Remove</button>}</td></tr>)}</tbody></table>}
        {!c.implants.length && <p style={{ color: "var(--hx-ink-2)", fontSize: 14, margin: 0 }}>No implants recorded.</p>}
        {!closed && <form onSubmit={addImplant} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, marginTop: 10, alignItems: "end" }}>
          {[["name", "Implant"], ["manufacturer", "Maker"], ["size", "Size"], ["batch_no", "Batch no"], ["serial_no", "Serial no"]].map(([k, l]) => <div key={k}><Label htmlFor={`i-${k}`}>{l}</Label><input id={`i-${k}`} style={field} value={imp[k] ?? ""} onChange={(e) => setImp({ ...imp, [k]: e.target.value })} /></div>)}
          <button type="submit" style={btn}>Add implant</button></form>}

        <div style={{ display: "flex", gap: 10, marginTop: 24, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${line}`, paddingTop: 14 }}>
          {!closed && <button style={btn} onClick={save}>Save</button>}
          {c.status === "Scheduled" && <button style={primary} onClick={() => step("/start", "Case started")}>Start surgery</button>}
          {c.status === "In theatre" && <button style={primary} onClick={() => step("/complete", "Operation note signed", "Sign the operation note? It cannot be changed after signing.")}>Sign and finish</button>}
          {c.status === "Scheduled" && <button style={btn} onClick={() => window.confirm("Cancel this surgery?") && run(() => call(`/ot/cases/${id}/cancel`, "POST", { reason: window.prompt("Reason (optional)") || undefined }), "Cancelled")}>Cancel surgery</button>}
          {c.status === "Completed" && <button style={primary} onClick={() => window.print()}>Print operation note</button>}
          <span role="status" style={{ fontSize: 14 }}>{msg}</span>
        </div>
      </div>

      <div id="receipt-print-area" style={{ display: "none" }} className="ot-print">
        <h2 style={{ margin: 0 }}>{user?.hospital_name}</h2>
        <h3 style={{ margin: "4px 0 12px" }}>Operation note</h3>
        <p><b>{c.patient_name}</b>, {c.age ?? "?"} y, {c.gender ?? ""} - UMR {c.umr_no}<br />Operation: <b>{c.procedure_name}</b> {c.site_side ? `(${c.site_side})` : ""} - {c.theatre_name}<br />Date: {fmt(c.started_at ?? c.scheduled_start)} to {c.ended_at ? hm(c.ended_at) : ""}<br />
          Surgeon: {c.surgeon_name}{c.assistant_name ? `, assistant: ${c.assistant_name}` : ""}{c.anaesthetist_name ? `, anaesthetist: ${c.anaesthetist_name}` : ""}{c.scrub_nurse_name ? `, scrub nurse: ${c.scrub_nurse_name}` : ""}</p>
        {c.diagnosis && <p>Diagnosis: {c.diagnosis}</p>}
        <p>Anaesthesia: {c.anaesthesia_type || "not recorded"}</p>
        <h4>Procedure</h4><p style={{ whiteSpace: "pre-wrap" }}>{c.procedure_done}</p>
        {c.findings && <><h4>Findings</h4><p style={{ whiteSpace: "pre-wrap" }}>{c.findings}</p></>}
        <p>Blood loss: {c.blood_loss_ml ?? "not recorded"} ml. Swab count {c.swab_count_ok ? "correct" : "not correct"}, instrument count {c.instrument_count_ok ? "correct" : "not correct"}.</p>
        {c.complications && <p>Complications: {c.complications}</p>}
        {c.implants.length > 0 && <><h4>Implants</h4><ul>{c.implants.map((i) => <li key={i.implant_id}>{i.name} {i.size} - {i.manufacturer} - batch {i.batch_no} serial {i.serial_no} x{i.quantity}</li>)}</ul></>}
        {c.postop_instructions && <><h4>Post-operative instructions</h4><p style={{ whiteSpace: "pre-wrap" }}>{c.postop_instructions}</p></>}
        <p style={{ marginTop: 30 }}>Signed by {c.signed_by_name}{c.signed_at ? `, ${fmt(c.signed_at)}` : ""}</p>
      </div>
      <style>{`@media print { .ot-print { display: block !important; position: static !important; width: auto !important; color: #111; font-size: 14px; } }`}</style>
    </div>
  );
}

const CHIP = { Scheduled: "#1d4ed8", "In theatre": "#b45309", Completed: "#15803d", Cancelled: "#71717a" };

export default function OperationTheatre() {
  const [day, setDay] = useState(() => local(new Date()).slice(0, 10)), [cases, setCases] = useState(null), [theatres, setTheatres] = useState([]), [staff, setStaff] = useState([]);
  const [open, setOpen] = useState(null), [booking, setBooking] = useState(false), [newTheatre, setNewTheatre] = useState(""), [err, setErr] = useState("");
  const load = useCallback(async () => { setCases((await call(`/ot/cases?date=${day}`)).data ?? []); }, [day]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { (async () => { setTheatres((await call("/ot/theatres")).data ?? []); setStaff((await call("/ot/staff")).data ?? []); })(); }, []);
  const addTheatre = async (e) => { e.preventDefault(); const r = await call("/ot/theatres", "POST", { name: newTheatre }); if (!r.ok) return setErr(r.message); setNewTheatre(""); setErr(""); setTheatres((await call("/ot/theatres")).data); };
  if (open) return <Case id={open} onBack={() => setOpen(null)} onChanged={load} />;
  const byTheatre = theatres.map((t) => [t, (cases ?? []).filter((c) => c.theatre_id === t.theatre_id)]);
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 16px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Operation theatre</h1>
      <p style={{ margin: "0 0 16px", color: "var(--hx-ink-2)" }}>The day's surgeries by theatre. A theatre or surgeon cannot be booked twice at the same time.</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <label>Day <input type="date" style={{ ...field, width: "auto" }} value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <button style={primary} disabled={!theatres.length} onClick={() => setBooking(true)}>Book surgery</button>
        <form onSubmit={addTheatre} style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <input style={{ ...field, width: 180 }} placeholder="New theatre name" aria-label="New theatre name" value={newTheatre} onChange={(e) => setNewTheatre(e.target.value)} /><button style={btn} type="submit">Add theatre</button></form>
      </div>
      {err && <p role="alert" style={{ color: "#b91c1c" }}>{err}</p>}
      {!theatres.length && <p style={{ marginTop: 16 }}>Add your first theatre (for example "OT 1") to start booking.</p>}
      {booking && <Book day={day} theatres={theatres} staff={staff} onCancel={() => setBooking(false)} onDone={(id) => { setBooking(false); load(); setOpen(id); }} />}
      {cases && byTheatre.map(([t, list]) => (
        <section key={t.theatre_id} style={{ marginTop: 22 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 6px" }}>{t.name}</h2>
          {!list.length ? <p style={{ margin: 0, color: "var(--hx-ink-2)", fontSize: 14 }}>No surgeries on this day.</p> : list.map((c) => (
            <button key={c.case_id} onClick={() => setOpen(c.case_id)} style={{ ...btn, display: "flex", gap: 14, width: "100%", textAlign: "left", marginBottom: 6, alignItems: "center", flexWrap: "wrap" }}>
              <b style={{ minWidth: 110 }}>{hm(c.scheduled_start)} - {hm(c.scheduled_end)}</b>
              <span style={{ flex: 1 }}>{c.procedure_name} - {c.patient_name}</span>
              <span style={{ fontSize: 13 }}>{c.surgeon_name}</span>
              {c.priority !== "Elective" && <b style={{ color: "#b91c1c", fontSize: 13 }}>{c.priority}</b>}
              <b style={{ color: CHIP[c.status], fontSize: 13 }}>{c.status}</b>
            </button>))}
        </section>))}
    </div>
  );
}
