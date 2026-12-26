import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import axios from "axios";
import "./PatientPortal.css";
import useIdle from "../utils/useIdle";
import { BookTab, BillsTab, FamilyTab, VitalsTab } from "./PortalBooking";

const API = import.meta.env.VITE_API_URL || "http://localhost:6100/api";
const read = () => { try { return JSON.parse(sessionStorage.getItem("patientSession")); } catch { return null; } };
// the clinic stores some of these as text, some as lists or objects: show whatever is there as plain lines
const lines = (v) => (v == null || v === "" ? [] : Array.isArray(v) ? v.flatMap(lines) : typeof v === "object" ? Object.values(v).flatMap(lines) : [String(v)]);
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

// Your rights over your own details: download them, ask for a correction, ask for erasure.
const STATUS = { open: "Received", in_progress: "Being looked at", done: "Done", rejected: "Not possible" };

function MyData({ http }) {
  const [requests, setRequests] = useState(null);
  const [type, setType] = useState("correction");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => http("/portal/requests").then((r) => setRequests(r.data.requests)).catch(() => setRequests([])), [http]);
  useEffect(() => { load(); }, [load]);

  const download = async () => {
    try {
      const r = await http("/portal/my-data", { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(r.data);
      a.download = "my-health-data.json";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { setMessage("We could not prepare your download. Please try again."); }
  };

  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      await http("/portal/requests", { method: "POST", data: { type, details } });
      setDetails(""); setMessage("Request sent. The hospital will reply here."); load();
    } catch (err) { setMessage(err.response?.data?.message || "We could not send your request. Please try again."); }
    setBusy(false);
  };

  return (
    <div style={{ display: "grid", gap: 20, marginTop: 8 }}>
      <div>
        <strong>Download your data</strong>
        <p style={{ margin: "4px 0 10px", fontSize: 14, color: "var(--hx-ink-2)" }}>Your profile, visits, appointments, report list and the consents you gave, as one file.</p>
        <button className="pp-open" onClick={download}>Download my data</button>
      </div>

      <form onSubmit={send} style={{ display: "grid", gap: 10 }}>
        <strong>Ask the hospital to change or remove your details</strong>
        <select className="pp-select" aria-label="Kind of request" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="correction">Correct something that is wrong</option>
          <option value="erasure">Erase my details</option>
        </select>
        <textarea className="pp-select" rows={3} required maxLength={2000} aria-label="What should change" value={details} onChange={(e) => setDetails(e.target.value)}
          placeholder={type === "correction" ? "What is wrong, and what it should say" : "What you would like removed, and why"} style={{ height: "auto", padding: 10 }} />
        <div><button className="pp-open" disabled={busy || !details.trim()}>Send request</button></div>
        {message && <p role="status" style={{ margin: 0, fontSize: 14 }}>{message}</p>}
      </form>

      {requests?.length > 0 && (
        <ul className="pp-list">
          {requests.map((r) => (
            <li key={r.request_id} className="pp-item">
              <div><strong>{r.request_type === "erasure" ? "Erasure" : "Correction"} request</strong><span>{day(r.created_at)}{r.resolution_note ? ` · ${r.resolution_note}` : ""}</span></div>
              <span>{STATUS[r.status] || r.status}</span>
            </li>
          ))}
        </ul>
      )}
      <p style={{ margin: 0, fontSize: 13 }}><a href="/privacy" target="_blank" rel="noreferrer">How your details are used</a></p>
    </div>
  );
}

export default function PatientPortal() {
  const navigate = useNavigate();
  const [session, setSession] = useState(read);
  const [tab, setTab] = useState(() => (sessionStorage.getItem("patientWants") ? "book" : "reports"));
  const [moving, setMoving] = useState(null), [changed, setChanged] = useState(0);
  const [reports, setReports] = useState(null);
  const [appointments, setAppointments] = useState(null);
  const [canPay, setCanPay] = useState(false);
  const [summaries, setSummaries] = useState(null);
  const [prescriptions, setPrescriptions] = useState(null);
  const [visits, setVisits] = useState(null), [refills, setRefills] = useState([]), [agree, setAgree] = useState({}), [note, setNote] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [error, setError] = useState("");

  const http = useCallback(
    (url, opts = {}) => axios({ url: `${API}${url}`, headers: { Authorization: `Bearer ${session.token}` }, ...opts }),
    [session],
  );
  const signOut = useCallback(() => {
    const h = session?.hospital;
    sessionStorage.removeItem("patientSession");
    navigate(`/patient-login?h=${h ?? ""}`, { replace: true });
  }, [navigate, session]);

  useIdle(signOut, 10, !!session); // a phone left open on a table: sign the patient out after 10 minutes

  useEffect(() => {
    if (!session) return;
    setReports(null); setAppointments(null); setSummaries(null); setError("");
    const expired = (e) => (e.response?.status === 401 ? signOut() : setError("Could not load your records. Please try again."));
    http("/portal/reports").then((r) => setReports(r.data.reports)).catch(expired);
    http("/portal/appointments").then((r) => { setAppointments(r.data.appointments); setCanPay(!!r.data.online_payment); }).catch(expired);
    http("/portal/video-visits").then((r) => setVisits(r.data.visits)).catch(() => setVisits([]));
    http("/portal/refills").then((r) => setRefills(r.data.requests)).catch(() => {});
    http("/portal/prescriptions").then((r) => setPrescriptions(r.data.prescriptions)).catch(expired);
    http("/portal/discharge-summaries").then((r) => setSummaries(r.data.summaries)).catch(expired);
    axios.get(`${API}/auth/hospital/${session.hospital}`).then((r) => setHospitalName(r.data.name)).catch(() => {});
  }, [session, http, signOut, changed]);

  if (!session) return <Navigate to="/patient-login" replace />;

  const switchTo = async (id) => {
    try {
      const { data } = await http("/auth/select-profile", { method: "post", data: { patient_id: Number(id) } });
      const next = { ...session, token: data.token, user: { ...session.user, ...data.user } };
      sessionStorage.setItem("patientSession", JSON.stringify(next));
      setSession(next);
    } catch { setError("Could not switch profile."); }
  };

  const openReport = async (id) => {
    const win = window.open("", "_blank"); // opened first so the browser does not block it
    try {
      const { data } = await http(`/portal/reports/${id}/file`, { responseType: "blob" });
      if (win) win.location = URL.createObjectURL(data);
    } catch { win?.close(); setError("This report could not be opened."); }
  };

  const cancel = async (a) => {
    if (!window.confirm(`Cancel your visit with Dr ${a.doctor} on ${day(a.appointment_date)}?`)) return;
    try { await http(`/portal/bookings/${a.appointment_id}/cancel`, { method: "post" }); setNote("Booking cancelled."); setChanged((n) => n + 1); }
    catch (e) { setNote(e.response?.data?.message || "Could not cancel. Please call the clinic."); }
  };
  const payFee = async (a) => {
    try { window.location.assign(`/pay/${(await http(`/portal/bookings/${a.appointment_id}/pay`, { method: "post" })).data.data.token}`); }
    catch (e) { setNote(e.response?.data?.message || "Could not start the payment. Please pay at the clinic."); }
  };
  const profiles = session.profiles || [];
  const joinVisit = async (v) => { try { const r = await http(`/portal/video-visits/${v.visit_id}/join`, { method: "POST", data: { consent: true } }); window.open(r.data.link, "_blank", "noopener"); } catch (e) { setNote(e.response?.data?.message || "Could not join"); } };
  const askRefill = async (id) => { try { await http("/portal/refills", { method: "POST", data: { prescription_id: id } }); setNote("Refill requested. Your doctor will reply here."); setRefills((await http("/portal/refills")).data.requests); } catch (e) { setNote(e.response?.data?.message || "Could not send the request"); } };
  const refillOf = (id) => refills.find((r) => r.prescription_id === id);
  const loading = (list) => list === null && !error;
  return (
    <main className="pp-page">
      <div className="pp-card pp-wide">
        <div className="pp-row">
          <div>
            <p className="pp-eyebrow">{hospitalName || "Patient portal"}</p>
            <h1 className="pp-title">{session.user.name || `${session.user.first_name} ${session.user.last_name}`}</h1>
            {session.user.umr_no && <p className="pp-sub" style={{ margin: 0 }}>UMR {session.user.umr_no}</p>}
          </div>
          <div className="pp-row">
            {profiles.length > 1 && (
              <select className="pp-select" aria-label="Whose records" value={session.user.id} onChange={(e) => switchTo(e.target.value)}>
                {profiles.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name}{p.relationship && p.relationship !== "self" ? ` (${p.relationship})` : ""}</option>)}
              </select>
            )}
            <button className="pp-open" onClick={signOut}>Sign out</button>
          </div>
        </div>

        <div className="pp-tabs" role="tablist">
          {[["book", "Book a visit"], ["appointments", "Appointments"], ["reports", "Lab reports"], ["vitals", "My readings"], ["bills", "Bills"], ["family", "Family"], ["video", "Video visits"], ["prescriptions", "Prescriptions"], ["discharge", "Discharge summaries"], ["data", "My data"]].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setMoving(null); setNote(""); }}>{label}</button>
          ))}
        </div>
        {error && <div className="pp-error" role="alert">{error}</div>}

        {tab === "reports" && (loading(reports) ? <p className="pp-empty">Loading…</p> : !reports?.length ? <p className="pp-empty">No reports yet. They appear here as soon as the lab finishes them.</p> : (
          <ul className="pp-list">
            {reports.map((r) => (
              <li key={r.report_id} className="pp-item">
                <div><strong>{r.test_type ? `${r.test_type[0].toUpperCase()}${r.test_type.slice(1)} report` : "Report"}</strong><span>{day(r.reported_at)}</span></div>
                {r.has_file && <button className="pp-open" onClick={() => openReport(r.report_id)}>View PDF</button>}
              </li>
            ))}
          </ul>
        ))}

        {tab === "prescriptions" && (loading(prescriptions) ? <p className="pp-empty">Loading…</p> : !prescriptions?.length ? <p className="pp-empty">No prescriptions yet. They appear here after a doctor's visit.</p> : (
          <ul className="pp-list">
            {prescriptions.map((p) => (
              <li key={p.prescription_id} className="pp-item" style={{ display: "block" }}>
                <div><strong>{day(p.prescription_date)}</strong>{p.doctor ? <span>Dr {p.doctor}</span> : null}</div>
                {(Array.isArray(p.medicine) ? p.medicine : []).map((m, i) => (
                  <p key={i} style={{ margin: "10px 0 0", fontSize: 14 }}><strong>{m.drug_name}</strong> {m.dosage}<br />{[m.frequency, m.duration && `${m.duration} days`, m.food_timing].filter(Boolean).join(" · ")}</p>
                ))}
                {p.instructions ? <p style={{ margin: "10px 0 0", fontSize: 14 }}><strong>Advice</strong><br />{p.instructions}</p> : null}
                {(() => { const r = refillOf(p.prescription_id); return r?.status === "pending" ? <p style={{ margin: "10px 0 0", fontSize: 14 }}>Refill requested, waiting for your doctor.</p> : <><button type="button" className="pp-btn" style={{ marginTop: 10 }} onClick={() => askRefill(p.prescription_id)}>Request refill</button>{r?.status === "declined" ? <p style={{ margin: "6px 0 0", fontSize: 13 }}>Last request declined: {r.reason}</p> : null}</>; })()}
              </li>
            ))}
          </ul>
        ))}

        {tab === "discharge" && (loading(summaries) ? <p className="pp-empty">Loading…</p> : !summaries?.length ? <p className="pp-empty">No discharge summaries yet. They appear here after a hospital stay.</p> : (
          <ul className="pp-list">
            {summaries.map((d) => {
              const rows = [
                ["Diagnosis", lines(d.final_diagnosis_text)], ["Procedures", lines(d.procedures_performed?.length ? d.procedures_performed : d.procedures_done)],
                ["Treatment", lines(d.treatment_summary)], ["Medicines", lines(d.medications_prescribed)], ["Condition when you left", lines(d.condition_at_discharge)],
                ["Advice", lines(d.advice_on_discharge)],
                ["Follow-up", [...(d.follow_up_required && d.follow_up_date ? [`Please visit on ${day(d.follow_up_date)}`] : []), ...lines(d.follow_up_instructions)]],
              ].filter(([, v]) => v.length);
              return (
                <li key={d.summary_id} className="pp-item" style={{ display: "block" }}>
                  <div><strong>Discharged {day(d.discharge_date)}</strong>{d.length_of_stay_days ? <span>{d.length_of_stay_days} day stay</span> : null}</div>
                  {rows.map(([title, v]) => <p key={title} style={{ margin: "10px 0 0", fontSize: 14 }}><strong>{title}</strong><br />{v.join(", ")}</p>)}
                  {d.follow_up_required && <button type="button" className="pp-open" style={{ marginTop: 10 }} onClick={() => setTab("book")}>Book the follow-up</button>}
                </li>
              );
            })}
          </ul>
        ))}

        {tab === "book" && <BookTab key={moving?.appointment_id || "new"} http={http} hospital={session.hospital} moving={moving} onDone={(text) => { setMoving(null); setChanged((n) => n + 1); setTab("appointments"); setNote(text); }} />}
        {tab === "vitals" && <VitalsTab key={session.token} http={http} />}
        {tab === "bills" && <BillsTab http={http} />}
        {tab === "family" && <FamilyTab http={http} profiles={profiles} />}
        {tab === "data" && <MyData http={http} />}

        {note ? <p role="status" style={{ margin: "0 0 10px", fontSize: 14 }}>{note}</p> : null}
        {tab === "video" && (loading(visits) ? <p className="pp-empty">Loading…</p> : !visits?.length ? <p className="pp-empty">No video visits booked. Your clinic will book one when a doctor offers it.</p> : (
          <ul className="pp-list">
            {visits.map((v) => (
              <li key={v.visit_id} className="pp-item" style={{ display: "block" }}>
                <div><strong>Dr {v.doctor}</strong><span>{new Date(v.scheduled_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></div>
                {v.reason ? <p style={{ margin: "6px 0 0", fontSize: 14 }}>{v.reason}</p> : null}
                {v.status === "scheduled" ? (v.window === "open" ? <div style={{ marginTop: 10 }}><label style={{ fontSize: 14 }}><input type="checkbox" checked={!!agree[v.visit_id]} onChange={(e) => setAgree({ ...agree, [v.visit_id]: e.target.checked })} /> I agree to a video consultation with my doctor.</label><br /><button type="button" className="pp-btn" disabled={!agree[v.visit_id]} style={{ marginTop: 8 }} onClick={() => joinVisit(v)}>Join video visit</button></div> : <p style={{ margin: "8px 0 0", fontSize: 14 }}>{v.window === "not_yet" ? "The Join button appears 10 minutes before your visit." : "This visit time has passed."}</p>) : <p style={{ margin: "8px 0 0", fontSize: 14, textTransform: "capitalize" }}>{v.status.replace("_", " ")}</p>}
              </li>
            ))}
          </ul>
        ))}

        {tab === "appointments" && (loading(appointments) ? <p className="pp-empty">Loading…</p> : !appointments?.length ? <p className="pp-empty">No appointments found.</p> : (
          <ul className="pp-list">
            {appointments.map((a) => (
              <li key={a.appointment_id} className="pp-item">
                <div><strong>Dr {a.doctor}</strong><span>{day(a.appointment_date)}{a.start_time ? ` · ${String(a.start_time).slice(0, 5)}` : ""}</span></div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <span style={{ textTransform: "capitalize" }}>{a.status}</span>
                  {a.payment && <span>{a.payment === "refunded" ? "Fee refunded" : a.payment === "checking" ? "Payment being checked" : a.status === "cancelled" ? "Fee paid, refund pending" : "Fee paid"}</span>}
                  {canPay && !a.payment && a.fee > 0 && a.upcoming && ["scheduled", "confirmed"].includes(a.status) && <button className="pp-open" onClick={() => payFee(a)}>Pay ₹{a.fee} now</button>}
                  {a.upcoming && ["scheduled", "confirmed"].includes(a.status) && <>
                    <button className="pp-open" onClick={() => { setMoving(a); setTab("book"); }}>Change time</button>
                    <button className="pp-open" onClick={() => cancel(a)}>Cancel</button>
                  </>}
                </div>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </main>
  );
}
