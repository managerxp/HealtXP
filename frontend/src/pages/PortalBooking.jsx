// Signed-in patient: book or move a time, see bills, add a family member.
import { useCallback, useEffect, useState } from "react";
import SlotPicker from "../components/SlotPicker";
import DoctorCards from "../components/DoctorCards";

const day = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const msg = (e) => e.response?.data?.message || "Something went wrong. Please try again.";

export function BookTab({ http, hospital, moving, onDone }) {
  const [info, setInfo] = useState(null);
  const [doctor, setDoctor] = useState(moving?.emp_id || "");
  const [slots, setSlots] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // a time tapped on the clinic's public page before signing in waits here to be confirmed
  const [wanted, setWanted] = useState(() => { try { const w = JSON.parse(sessionStorage.getItem("patientWants")); return w?.hospital === hospital && !moving ? w : null; } catch { return null; } });

  useEffect(() => { http("/portal/booking").then((r) => setInfo(r.data.data)).catch(() => setInfo({ enabled: false, doctors: [] })); }, [http]);
  const load = useCallback(() => {
    if (!doctor) return;
    setSlots(null);
    http(`/portal/slots?doctor=${doctor}`).then((r) => setSlots(r.data.data)).catch(() => setSlots([]));
  }, [doctor, http]);
  useEffect(() => { load(); }, [load]);

  const forget = () => { sessionStorage.removeItem("patientWants"); setWanted(null); };
  const take = async (slot) => {
    setBusy(true); setError("");
    try {
      const { data } = moving
        ? await http(`/portal/bookings/${moving.appointment_id}/reschedule`, { method: "POST", data: { slot_id: slot.slot_id } })
        : await http("/portal/bookings", { method: "POST", data: { slot_id: slot.slot_id } });
      forget();
      onDone(moving ? `Moved to ${day(data.data.date)} at ${slot.time}.` : `Booked for ${day(data.data.date)} at ${slot.time}. Your token number is ${data.data.token}.`);
    } catch (e) { setError(msg(e)); forget(); load(); } finally { setBusy(false); }
  };

  if (!info) return <p className="pp-empty">Loading…</p>;
  if (!info.enabled) return (
    <div style={{ display: "grid", gap: 14 }}>
      <DoctorCards doctors={info.doctors} />
      <p className="pp-empty">This clinic does not take online bookings yet. Please call the front desk.</p>
    </div>
  );
  const chosen = info.doctors.find((d) => String(d.id) === String(doctor));
  return (
    <div style={{ display: "grid", gap: 14 }}>
      {moving && <p style={{ margin: 0, fontSize: 14 }}>Choose a new time with Dr {moving.doctor}.</p>}
      {wanted && (
        <div className="pp-item">
          <div><strong>Confirm your time</strong><span>Dr {info.doctors.find((d) => d.id === wanted.doctor)?.name} on {day(wanted.date)} at {wanted.time}</span></div>
          <div style={{ display: "flex", gap: 8 }}><button className="pp-open" disabled={busy} onClick={() => take(wanted)}>Book it</button><button className="pp-link" onClick={forget}>Not now</button></div>
        </div>
      )}
      {!moving && <DoctorCards doctors={info.doctors} onPick={(id) => setDoctor(String(id))} />}
      {!moving && (
        <select className="pp-select" aria-label="Doctor" value={doctor} onChange={(e) => setDoctor(e.target.value)}>
          <option value="">Choose a doctor</option>
          {info.doctors.map((d) => <option key={d.id} value={d.id}>Dr {d.name}{d.specialization ? `, ${d.specialization}` : ""}{d.fee != null ? ` (₹${d.fee})` : ""}</option>)}
        </select>
      )}
      {error && <div className="pp-error" role="alert">{error}</div>}
      {chosen?.fee != null && <p style={{ margin: 0, fontSize: 14 }}>Consultation fee ₹{chosen.fee}. Pay at the clinic, or online after booking.</p>}
      {doctor ? <SlotPicker slots={slots} onPick={take} busy={busy} /> : <p className="pp-empty">Choose a doctor to see open times.</p>}
      {info.phone && <a className="pp-open" style={{ justifySelf: "start" }} href={`tel:${String(info.phone).replace(/[^\d+]/g, "")}`}>Call the clinic</a>}
    </div>
  );
}

// the patient's first screen: who is online and each doctor's timings
export function DoctorsNow({ http, onPick }) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    const load = () => http("/portal/booking").then((r) => setInfo(r.data.data)).catch(() => {});
    load(); const t = setInterval(load, 60000); return () => clearInterval(t);
  }, [http]);
  if (!info?.doctors.length) return null;
  return (
    <div style={{ marginBottom: 16 }}>
      <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Our doctors</h3>
      <DoctorCards doctors={info.doctors} onPick={info.enabled ? onPick : undefined} pickLabel="Book a visit" />
    </div>
  );
}

export function BillsTab({ http }) {
  const [bills, setBills] = useState(null);
  useEffect(() => { http("/portal/bills").then((r) => setBills(r.data.data)).catch(() => setBills([])); }, [http]);
  if (bills === null) return <p className="pp-empty">Loading…</p>;
  if (!bills.length) return <p className="pp-empty">No bills yet.</p>;
  return (
    <ul className="pp-list">
      {bills.map((b) => (
        <li key={b.id} className="pp-item">
          <div><strong>{b.items || b.invoice_number}</strong><span>{day(b.invoice_date)} · {b.invoice_number}{b.modes ? ` · paid by ${b.modes}` : ""}</span></div>
          <div style={{ textAlign: "right" }}><strong>₹{b.amount}</strong><span>{b.refunded ? "Refunded" : b.is_paid ? "Paid" : `Due ₹${Math.max(b.amount - b.paid, 0)}`}</span></div>
        </li>
      ))}
    </ul>
  );
}

export function VitalsTab({ http }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { http("/portal/vitals").then((r) => setRows(r.data.data)).catch(() => setRows([])); }, [http]);
  if (rows === null) return <p className="pp-empty">Loading…</p>;
  if (!rows.length) return <p className="pp-empty">No readings yet. They appear here after a visit.</p>;
  return (
    <ul className="pp-list">
      {rows.map((v, i) => (
        <li key={i} className="pp-item" style={{ display: "block" }}>
          <strong>{day(v.taken_at)}</strong>
          <span>{[v.sys && v.dia && `Blood pressure ${v.sys}/${v.dia}`, v.pulse && `Pulse ${v.pulse}`, v.spo2 && `Oxygen ${v.spo2}%`, v.temperature && `Temperature ${v.temperature}`, v.glucose && `Sugar ${v.glucose}`, v.weight && `Weight ${v.weight} kg`].filter(Boolean).join(", ")}</span>
        </li>
      ))}
    </ul>
  );
}

export function FamilyTab({ http, profiles }) {
  const blank = { first_name: "", last_name: "", relationship: "child", gender: "Female", date_of_birth: "" };
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const add = async (e) => {
    e.preventDefault(); setBusy(true); setMessage("");
    try { await http("/portal/family", { method: "POST", data: form }); setForm(blank); setMessage("Added. Sign out and in again to switch to them."); }
    catch (err) { setMessage(msg(err)); }
    setBusy(false);
  };
  return (
    <form onSubmit={add} style={{ display: "grid", gap: 10 }}>
      {profiles.length > 1 && <p style={{ margin: 0, fontSize: 14 }}>On this number: {profiles.map((p) => p.name).join(", ")}</p>}
      <strong>Add a family member</strong>
      <input className="pp-input" required aria-label="First name" placeholder="First name" value={form.first_name} onChange={set("first_name")} />
      <input className="pp-input" required aria-label="Last name" placeholder="Last name" value={form.last_name} onChange={set("last_name")} />
      <select className="pp-select" aria-label="Relationship" value={form.relationship} onChange={set("relationship")}>
        {[["child", "My child"], ["spouse", "My husband or wife"], ["parent", "My parent"], ["sibling", "My brother or sister"], ["other", "Someone else"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select className="pp-select" aria-label="Gender" value={form.gender} onChange={set("gender")}><option>Female</option><option>Male</option><option>Other</option></select>
      <label className="pp-label" htmlFor="pp-dob">Date of birth</label>
      <input id="pp-dob" className="pp-input" type="date" value={form.date_of_birth} onChange={set("date_of_birth")} />
      <button className="pp-btn" disabled={busy}>Add</button>
      {message && <p role="status" style={{ margin: 0, fontSize: 14 }}>{message}</p>}
    </form>
  );
}
