// Front desk booking on one screen: pick a doctor, a day and a time, then the patient.
import PatientRecord from "../components/PatientRecord";
import { useCallback, useEffect, useState } from "react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import { API_ORIGIN } from "../utils/apiOrigin";
import "./BookVisit.css";
import { Steps } from "../components/motion/Motion";
import { burst } from "../components/motion/effects";

const TINTS = ["#8fdede", "#bfe58a", "#c7b8f4", "#f6c99a", "#f4b6c6", "#a9cbf5"];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const date = (s) => new Date(`${s}T00:00`);
const short = (s) => date(s).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
// free = not taken and still to come
const free = (day, s) => s.status === "Available" && new Date(`${day}T${s.start_time}`) > new Date();

export default function BookVisit() {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id;
  const [doctors, setDoctors] = useState(null);
  const [slots, setSlots] = useState({}); // doctor id -> { date: [slot] }
  const [patients, setPatients] = useState([]);
  const [doctor, setDoctor] = useState(null);
  const [week, setWeek] = useState(0);
  const [day, setDay] = useState(iso(new Date()));
  const [pm, setPm] = useState(new Date().getHours() >= 12);
  const [slot, setSlot] = useState(null);
  const [find, setFind] = useState("");
  const [patient, setPatient] = useState(null);
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const loadSlots = useCallback(async (id) => {
    const r = await api.get(`/doctor-shifts/slots/${id}`).catch(() => ({ data: { data: [] } }));
    setSlots((all) => ({ ...all, [id]: Object.fromEntries((r.data.data || []).map((d) => [d.date, d.time_slots])) }));
  }, []);
  useEffect(() => {
    api.get("/doctor-board").then((r) => { setDoctors(r.data.data); setDoctor(r.data.data[0]?.id ?? null); r.data.data.forEach((d) => loadSlots(d.id)); }).catch(() => setDoctors([]));
  }, [loadSlots]);
  // ponytail: the patient list is searched in the browser; ask the server to search once a hospital has thousands
  useEffect(() => { if (hospital_id) api.get(`/patients?hospital_id=${hospital_id}&limit=500`).then((r) => setPatients(r.data.patients || r.data.data || [])).catch(() => {}); }, [hospital_id]);

  const mine = slots[doctor] || {};
  const times = (mine[day] || []).filter((s) => (Number(s.start_time.slice(0, 2)) >= 12) === pm);
  const days = Array.from({ length: 7 }, (_, i) => iso(plus(week * 7 + i)));
  const nextFree = (id) => {
    for (const d of Object.keys(slots[id] || {}).filter((d) => d >= iso(new Date())).sort()) {
      const s = slots[id][d].find((s) => free(d, s));
      if (s) return `Next: ${d === iso(new Date()) ? "Today" : short(d)} ${s.start_time.slice(0, 5)}`;
    }
    return slots[id] ? "No open times" : "Loading…";
  };
  const nameOf = (p) => `${p.first_name || ""} ${p.last_name || ""}`.trim();
  const matches = find.trim() ? patients.filter((p) => `${nameOf(p)} ${p.phone_number || ""} ${p.umr_no || ""}`.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 6) : [];
  const chosen = doctors?.find((d) => d.id === doctor);

  const book = async () => {
    setBusy(true); setMessage("");
    try {
      await api.post("/appointments", { emp_id: doctor, patient_id: patient.patient_id, slot_id: slot.slot_id, notes, hospital_id, date: day });
      setMessage(`Booked: ${nameOf(patient)} with Dr ${chosen.name}, ${short(day)} at ${slot.start_time.slice(0, 5)}.`);
      setSlot(null); setPatient(null); setNotes("");
      burst();
    } catch (e) { setMessage(e.response?.data?.message || "Could not book. Please try again."); }
    await loadSlots(doctor); setBusy(false);
  };

  if (!doctors) return <p className="bv">Loading…</p>;
  if (!doctors.length) return <p className="bv">Add a doctor and their timings first.</p>;
  return (
    <div className="bv">
      <h1>Book a visit</h1>
      <Steps labels={["Doctor", "Day and time", "Patient", "Book"]} current={!doctor ? 0 : !slot ? 1 : !patient ? 2 : 3} />
      <div className="bv-doctors">
        {doctors.map((d, i) => (
          <button type="button" key={d.id} className="bv-doctor hxp-unstyled" aria-pressed={d.id === doctor} style={{ "--tint": TINTS[i % TINTS.length] }} onClick={() => { setDoctor(d.id); setSlot(null); }}>
            <span className="bv-doctor-text">
              <strong>Dr {d.name}</strong>
              <span>{d.specialization || "Doctor"}</span>
              <span className="bv-next">{nextFree(d.id)}</span>
            </span>
            {d.photo && <img src={API_ORIGIN + d.photo} alt="" />}
          </button>
        ))}
      </div>

      <div className="bv-main">
        <section className="bv-card">
          <div className="bv-head">
            <h2>Availability</h2>
            <div className="bv-month">
              <button type="button" aria-label="Earlier week" disabled={week === 0} onClick={() => setWeek(week - 1)}>‹</button>
              <span>{date(days[0]).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</span>
              <button type="button" aria-label="Later week" disabled={week >= 3} onClick={() => setWeek(week + 1)}>›</button>
            </div>
          </div>
          <div className="bv-days">
            {days.map((d) => (
              <button type="button" className="hxp-unstyled" key={d} aria-pressed={d === day} disabled={!(mine[d] || []).some((s) => free(d, s))} onClick={() => { setDay(d); setSlot(null); }}>
                <strong>{date(d).getDate()}</strong>{date(d).toLocaleDateString("en-IN", { weekday: "short" })}
              </button>
            ))}
          </div>
          <div className="bv-head">
            <h2>Start time <small>{times.filter((s) => free(day, s)).length} available</small></h2>
            <div className="bv-ampm">
              <button type="button" aria-pressed={!pm} onClick={() => setPm(false)}>AM</button>
              <button type="button" aria-pressed={pm} onClick={() => setPm(true)}>PM</button>
            </div>
          </div>
          {times.length ? (
            <div className="bv-times">
              {times.map((s) => <button type="button" key={s.slot_id} disabled={!free(day, s)} aria-pressed={slot?.slot_id === s.slot_id} onClick={() => setSlot(s)}>{s.start_time.slice(0, 5)}</button>)}
            </div>
          ) : <p>No {pm ? "afternoon" : "morning"} times on {short(day)}.</p>}
        </section>

        <section className="bv-card">
          <h2>Visit details</h2>
          <label htmlFor="bv-patient">Patient</label>
          {patient ? (
            <div className="bv-picked"><span><strong>{nameOf(patient)}</strong><br />{patient.phone_number} {patient.umr_no}</span><PatientRecord patientId={patient.patient_id} /><button type="button" onClick={() => setPatient(null)}>Change</button></div>
          ) : (
            <>
              <input id="bv-patient" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Type name, mobile or UMR" autoComplete="off" />
              {matches.map((p) => <button type="button" className="bv-match" key={p.patient_id} onClick={() => { setPatient(p); setFind(""); }}>{nameOf(p)} <span>{p.phone_number}</span></button>)}
              {find.trim() && !matches.length && <p>No patient found. <a href="/add-patient/basic">Register a new patient</a></p>}
            </>
          )}
          {chosen?.fee != null && <p>Consultation fee ₹{chosen.fee}</p>}
          <label htmlFor="bv-notes">Visit notes</label>
          <textarea id="bv-notes" rows="3" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button type="button" className="bv-book" disabled={!slot || !patient || busy} onClick={book}>
            <strong>{busy ? "Booking…" : "Book visit"}</strong>
            <span>{slot ? `${short(day)}, ${slot.start_time.slice(0, 5)}, Dr ${chosen?.name}` : "Choose a time"}</span>
          </button>
          {message && <p role="status">{message}</p>}
        </section>
      </div>
    </div>
  );
}
