import { useCallback, useEffect, useState } from "react";
import { call, btn, primary, field, th, td, tableWrap, fmt, Label, Msg, Empty, Chip, useDo } from "./otKit.jsx";

// Recovery room: receive the patient after surgery, score recovery (Aldrete, 0 to 2 on five things), and send out once the score is 9 or more.
const PARTS = [["activity", "Moves limbs", ["Cannot", "Two limbs", "All four"]], ["respiration", "Breathing", ["Not breathing well", "Short of breath", "Deep breath and cough"]], ["circulation", "Blood pressure", ["Off by half or more", "Off by up to a half", "Within a fifth"]], ["consciousness", "Awake", ["Not responding", "Wakes to call", "Fully awake"]], ["colour", "Skin colour or oxygen", ["Blue", "Pale", "Pink, oxygen normal"]]];
const mins = (a) => Math.max(0, Math.round((Date.now() - new Date(a)) / 60000));

function Card({ r, reload }) {
  const [s, setS] = useState({ activity: 2, respiration: 2, circulation: 2, consciousness: 2, colour: 2 }), [out, setOut] = useState({ to: "Ward" }), [m, run] = useDo(reload);
  const last = (r.scores || [])[(r.scores || []).length - 1], base = `/surgery/recovery/${r.case_id}`;
  return (
    <section style={{ border: "1px solid var(--hx-line, #d4d4d8)", borderRadius: 10, padding: 14, marginBottom: 14 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{r.patient_name} <span style={{ fontWeight: 400 }}>({r.umr_no}) {r.procedure_name}</span> {r.bay && <Chip>{r.bay}</Chip>}</h3>
      {!r.recovery_id ? <p>Finished {fmt(r.ended_at)} in {r.theatre_name}. <button style={primary} onClick={() => { const bay = window.prompt("Recovery bay (for example R1)", "") ?? ""; run(() => call(`${base}/arrive`, "POST", { bay }), "Patient received"); }}>Receive in recovery</button></p>
        : r.discharged_at ? <p>Left recovery {fmt(r.discharged_at)} to {r.discharged_to}.</p> : <>
          <p style={{ margin: "6px 0" }}>In recovery {mins(r.arrived_at)} min. {last ? <>Last score <Chip tone={last.ready ? "good" : "warn"}>{last.score} of 10</Chip> {last.ready ? "ready to leave" : "not yet ready (needs 9)"}</> : "No score yet."}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0 12px" }}>
            {PARTS.map(([k, l, o]) => <div key={k}><Label htmlFor={`${k}${r.case_id}`}>{l}</Label><select id={`${k}${r.case_id}`} style={field} value={s[k]} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })}>{o.map((t, i) => <option key={i} value={i}>{i} - {t}</option>)}</select></div>)}</div>
          <p><button style={btn} onClick={() => run(() => call(`${base}/score`, "POST", s), "Score saved")}>Save score ({Object.values(s).reduce((a, b) => a + b, 0)})</button></p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
            <div><Label htmlFor={`to${r.case_id}`}>Send to</Label><select id={`to${r.case_id}`} style={field} value={out.to} onChange={(e) => setOut({ ...out, to: e.target.value })}>{["Ward", "ICU", "Day care", "Home"].map((x) => <option key={x}>{x}</option>)}</select></div>
            {last && !last.ready && <div style={{ flex: 1, minWidth: 220 }}><Label htmlFor={`ov${r.case_id}`}>Reason for sending before score 9</Label><input id={`ov${r.case_id}`} style={field} value={out.override_reason ?? ""} onChange={(e) => setOut({ ...out, override_reason: e.target.value })} /></div>}
            <button style={primary} onClick={() => run(() => call(`${base}/discharge`, "POST", out))}>Send out of recovery</button></div></>}
      <Msg m={m} />
    </section>
  );
}

export default function OtRecovery() {
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => setRows((await call("/surgery/recovery")).data ?? []), []);
  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  return (
    <div style={{ padding: 20, maxWidth: 900 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Post-operative recovery</h1>
      <p style={{ margin: "4px 0 14px", color: "var(--hx-ink-2, #52525b)" }}>Patients whose operation was signed in the last 7 days.</p>
      {!rows ? <Empty>Loading…</Empty> : !rows.length ? <Empty>Nobody is waiting for recovery.</Empty> : rows.map((r) => <Card key={r.case_id} r={r} reload={load} />)}
    </div>
  );
}
