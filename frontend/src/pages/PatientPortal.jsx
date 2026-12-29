import { VoiceNote } from "../components/PatientRecord";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import axios from "axios";
import { Activity, BedDouble, CalendarDays, CalendarPlus, FileText, HeartPulse, House, LogOut, Pill, ShieldCheck, Users, Video, Wallet } from "lucide-react";
import "./PatientPortal.css";
import useIdle from "../utils/useIdle";
import { BookTab, BillsTab, FamilyTab, VitalsTab, DoctorsNow } from "./PortalBooking";

const BodyReport = lazy(() => import("../components/BodyReport")); // the 3D code loads only when this is opened

const API = import.meta.env.VITE_API_URL || "http://localhost:6100/api";
const read = () => { try { return JSON.parse(sessionStorage.getItem("patientSession")); } catch { return null; } };
// the clinic stores some of these as text, some as lists or objects: show whatever is there as plain lines
const lines = (v) => (v == null || v === "" ? [] : Array.isArray(v) ? v.flatMap(lines) : typeof v === "object" ? Object.values(v).flatMap(lines) : [String(v)]);
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

const NAV = [["home", "Overview", House], ["book", "Book a visit", CalendarPlus], ["appointments", "Appointments", CalendarDays], ["body", "My body report", Activity], ["reports", "Lab reports", FileText],
  ["prescriptions", "Prescriptions", Pill], ["discharge", "Discharge summaries", BedDouble], ["vitals", "My readings", HeartPulse], ["bills", "Bills", Wallet],
  ["video", "Video visits", Video], ["family", "Family", Users], ["data", "My data", ShieldCheck]];

// The first screen: the next visit, how many records there are, the newest ones, and the patient's own details.
function Overview({ person, appointments, reports, prescriptions, summaries, go }) {
  const next = (appointments || []).filter((a) => a.upcoming && ["scheduled", "confirmed"].includes(a.status))
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))[0];
  const count = (list) => (list === null ? "…" : list.length);
  const records = [
    ...(reports || []).map((r) => ({ key: `r${r.report_id}`, at: r.reported_at, title: r.test_name || "Lab report", tab: "reports", Icon: FileText })),
    ...(prescriptions || []).map((p) => ({ key: `p${p.prescription_id}`, at: p.prescription_date, title: p.doctor ? `Prescription from Dr ${p.doctor}` : "Prescription", tab: "prescriptions", Icon: Pill })),
    ...(summaries || []).map((d) => ({ key: `d${d.summary_id}`, at: d.discharge_date, title: "Discharge summary", tab: "discharge", Icon: BedDouble })),
    ...(appointments || []).filter((a) => !a.upcoming).map((a) => ({ key: `a${a.appointment_id}`, at: a.appointment_date, title: `Visit with Dr ${a.doctor}`, tab: "appointments", Icon: CalendarDays })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6);
  const details = [["Mobile", person.phone], ["Email", person.email], ["Date of birth", day(person.date_of_birth)], ["Age", person.age], ["Gender", person.gender], ["Blood group", person.blood_group], ["Patient number", person.umr_no]];
  return (
    <>
      <div className="pt-next">
        <div>
          <span>Next visit</span>
          <strong>{appointments === null ? "Loading…" : next ? `Dr ${next.doctor}` : "Nothing booked"}</strong>
          {next && <span>{day(next.appointment_date)}{next.start_time ? ` at ${String(next.start_time).slice(0, 5)}` : ""}</span>}
        </div>
        <button className="pp-open" onClick={() => go(next ? "appointments" : "book")}>{next ? "See details" : "Book a visit"}</button>
      </div>
      <div className="pt-counts">
        {[["appointments", "Appointments", appointments, CalendarDays], ["reports", "Lab reports", reports, FileText], ["prescriptions", "Prescriptions", prescriptions, Pill], ["discharge", "Discharge summaries", summaries, BedDouble]].map(([tab, label, list, Icon]) => (
          <button key={tab} onClick={() => go(tab)}><Icon size={18} aria-hidden="true" /><b>{count(list)}</b><span>{label}</span></button>
        ))}
      </div>
      <div className="pt-two">
        <section className="pt-box">
          <h3>Recent records</h3>
          {!records.length ? <p className="pp-empty">Your visits, reports and prescriptions appear here.</p> : (
            <ul className="pp-list">
              {records.map(({ key, at, title, tab, Icon }) => (
                <li key={key}><button className="pt-record" onClick={() => go(tab)}><Icon size={16} aria-hidden="true" /><span>{title}</span><time>{day(at)}</time></button></li>
              ))}
            </ul>
          )}
        </section>
        <section className="pt-box">
          <h3>My details</h3>
          <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not recorded"}</dd></div>)}</dl>
          <button className="pp-link" onClick={() => go("data")}>Something wrong? Ask for a correction</button>
        </section>
      </div>
    </>
  );
}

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
  const [tab, setTab] = useState(() => (sessionStorage.getItem("patientWants") ? "book" : "home"));
  const [moving, setMoving] = useState(null), [changed, setChanged] = useState(0);
  const [reports, setReports] = useState(null), [results, setResults] = useState(null);
  const [appointments, setAppointments] = useState(null);
  const [canPay, setCanPay] = useState(false);
  const [summaries, setSummaries] = useState(null);
  const [prescriptions, setPrescriptions] = useState(null);
  const [visits, setVisits] = useState(null), [refills, setRefills] = useState([]), [agree, setAgree] = useState({}), [note, setNote] = useState("");
  const [hospitalName, setHospitalName] = useState(""), [logo, setLogo] = useState("");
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
    setReports(null); setResults(null); setAppointments(null); setSummaries(null); setError("");
    const expired = (e) => (e.response?.status === 401 ? signOut() : setError("Could not load your records. Please try again."));
    http("/portal/reports").then((r) => setReports(r.data.reports)).catch(expired);
    http("/portal/results").then((r) => setResults(r.data.results)).catch(expired);
    http("/portal/appointments").then((r) => { setAppointments(r.data.appointments); setCanPay(!!r.data.online_payment); }).catch(expired);
    http("/portal/video-visits").then((r) => setVisits(r.data.visits)).catch(() => setVisits([]));
    http("/portal/refills").then((r) => setRefills(r.data.requests)).catch(() => {});
    http("/portal/prescriptions").then((r) => setPrescriptions(r.data.prescriptions)).catch(expired);
    http("/portal/discharge-summaries").then((r) => setSummaries(r.data.summaries)).catch(expired);
    axios.get(`${API}/auth/hospital/${session.hospital}`).then((r) => { setHospitalName(r.data.name); setLogo(r.data.logo || ""); }).catch(() => {});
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
  // on a phone the menu sits above the record, so bring the record into view
  const go = (k) => { setTab(k); setMoving(null); setNote(""); if (window.innerWidth <= 760) document.querySelector(".pt-main")?.scrollIntoView(); };
  const me = profiles.find((p) => p.patient_id === session.user.id) || {};
  const name = me.name || session.user.name || `${session.user.first_name} ${session.user.last_name}`;
  // phone and email come with the sign-in; the rest with the chosen profile
  const person = { ...me, phone: session.user.phone_number, email: session.user.email, umr_no: me.umr_no || session.user.umr_no };
  return (
    <main className="pp-page pt-page">
      <aside className="pt-side">
        <div className="pt-hospital">
          {logo ? <img src={logo.startsWith("/") ? `${new URL(API).origin}${logo}` : logo} alt="" /> : <i aria-hidden="true">{(hospitalName || "H")[0]}</i>}
          <strong>{hospitalName || "Patient portal"}</strong>
        </div>
        <div className="pt-patient">
          <i aria-hidden="true">{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</i>
          <div>
            <strong>{name}</strong>
            {person.umr_no && <span>UMR {person.umr_no}</span>}
            <span>{[person.age && `${person.age} yrs`, person.gender, person.blood_group].filter(Boolean).join(" · ")}</span>
          </div>
        </div>
        {profiles.length > 1 && (
          <select className="pp-select" aria-label="Whose records" value={session.user.id} onChange={(e) => switchTo(e.target.value)}>
            {profiles.map((p) => <option key={p.patient_id} value={p.patient_id}>{p.name}{p.relationship && p.relationship !== "self" ? ` (${p.relationship})` : ""}</option>)}
          </select>
        )}
        <nav aria-label="My records">
          {NAV.map(([k, label, Icon]) => (
            <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}><Icon size={18} aria-hidden="true" />{label}</button>
          ))}
        </nav>
        <button className="pt-out" onClick={signOut}><LogOut size={18} aria-hidden="true" />Sign out</button>
      </aside>

      <div className="pp-card pt-main">
        <h1 className="pp-title">{NAV.find(([k]) => k === tab)?.[1]}</h1>
        {error && <div className="pp-error" role="alert">{error}</div>}

        {tab === "home" && <DoctorsNow http={http} onPick={() => go("book")} />}
        {tab === "home" && <Overview person={person} appointments={appointments} reports={reports} prescriptions={prescriptions} summaries={summaries} go={go} />}

        {tab === "body" && (loading(results) ? <p className="pp-empty">Loading…</p> : !results?.length ? <p className="pp-empty">Your body report appears here once the lab releases a report with results.</p> : (
          <Suspense fallback={<p className="pp-empty">Loading…</p>}><BodyReport key={session.token} results={results} gender={person.gender} /></Suspense>
        ))}

        {tab === "reports" && (loading(reports) ? <p className="pp-empty">Loading…</p> : !reports?.length ? <p className="pp-empty">No reports yet. They appear here as soon as the lab finishes them.</p> : (
          <ul className="pp-list">
            {reports.map((r) => (
              <li key={r.report_id} className="pp-item">
                <div><strong>{r.test_name || (r.test_type ? `${r.test_type[0].toUpperCase()}${r.test_type.slice(1)} report` : "Report")}</strong><span>{day(r.reported_at)}</span></div>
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
                {p.investigations?.length ? <p style={{ margin: "10px 0 0", fontSize: 14 }}><strong>Tests</strong><br />{p.investigations.map((t) => t.order_name).join(", ")}</p> : null}
                {p.follow_up_date ? <p style={{ margin: "10px 0 0", fontSize: 14 }}><strong>Come back on</strong> {day(p.follow_up_date)}</p> : null}
                {p.has_voice ? <VoiceNote load={() => http(`/portal/prescriptions/${p.prescription_id}/voice`, { responseType: "blob" })} /> : null}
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
