import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../utils/api";
import { CalendarPlus, ClipboardList, FileText, HeartPulse, Hourglass, IndianRupee, Pill, Receipt, Stethoscope, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// The day's work in the order it happens at a clinic.
const STEPS = [
  { to: "/add-patient/basic", icon: UserPlus, title: "1. New patient", text: "Register a patient and get the UMR number" },
  { to: "/book-visit", icon: CalendarPlus, title: "2. Book appointment", text: "Pick a doctor, date and time slot" },
  { to: "/opd-checkin", icon: ClipboardList, title: "3. Check-in and token", text: "Patient arrives: give a token number" },
  { to: "/active-visits", icon: Hourglass, title: "4. Waiting list", text: "Who is waiting, who is with the doctor" },
  { to: "/opd-casesheets", icon: HeartPulse, title: "5. Vitals", text: "Nurse notes weight, pulse, BP and temperature" },
  { to: "/opd-consultation", icon: Stethoscope, title: "6. Doctor sees patient", text: "Examine, diagnose, advise" },
  { to: "/opd-prescriptions", icon: FileText, title: "7. Prescription", text: "Write and print the prescription" },
  { to: "/billing", icon: Receipt, title: "8. Bill and payment", text: "Cash, UPI or card, with receipt" },
  { to: "/pharmacy/dispense", icon: Pill, title: "9. Medicines", text: "Give medicines from the pharmacy" },
];

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// The clinic's numbers: today's work at the top, then income, patients and doctors for the chosen period. Refreshed every minute.
const RANGES = [["today", "Today"], ["7", "7 days"], ["30", "30 days"], ["month", "This month"], ["year", "This year"]];
const COLORS = ["var(--hx-ink, #111111)", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];
const [INK, LAVENDER, GREEN] = COLORS;
const clip = (t) => (String(t).length > 18 ? `${String(t).slice(0, 17)}…` : t); // long names are shown in full on hover
const short = (n) => (n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${(n / 1e3).toFixed(1)}k` : `₹${Math.round(n)}`);
const LINE = "1px solid var(--hxp-border-soft, #EFEFEF)";
const BOX = { background: "var(--hx-surface, #fff)", boxShadow: "var(--hx-shadow)", borderRadius: 18, minWidth: 0 };
const Panel = ({ title, children, empty, wide, height = 170 }) => (
  <div style={{ ...BOX, padding: "14px 16px", gridColumn: wide ? "1 / -1" : undefined }}>
    <strong style={{ fontSize: 16 }}>{title}</strong>
    {empty ? <p style={{ margin: "10px 0 0", opacity: 0.55, fontSize: 13 }}>Nothing recorded in this period.</p> : <div style={{ height, marginTop: 8 }}>{children}</div>}
  </div>
);
const Bars = ({ data, money, color = INK }) => (
  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
    <XAxis type="number" hide /><YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} tickFormatter={clip} interval={0} axisLine={false} tickLine={false} />
    <Tooltip formatter={(v) => (money ? inr(v) : v)} /><Bar dataKey="value" fill={color} radius={[0, 8, 8, 0]} barSize={14} />
  </BarChart></ResponsiveContainer>
);
const Donut = ({ data, money }) => (
  <ResponsiveContainer width="100%" height="100%"><PieChart>
    <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>{data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie>
    <Tooltip formatter={(v) => (money ? inr(v) : v)} /><Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
  </PieChart></ResponsiveContainer>
);
// a number with its icon; "change" compares with the period just before
const Card = ({ icon: Icon, color, label, value, note, to, change }) => {
  const inner = <>
    <span style={{ display: "grid", placeItems: "center", width: 36, height: 36, borderRadius: 14, background: color, color: color === INK ? "var(--hx-surface, #fff)" : "#111", flexShrink: 0 }}><Icon size={18} aria-hidden="true" /></span>
    <span style={{ minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 12, opacity: 0.75 }}>{label}</span>
      <strong style={{ display: "block", fontSize: 20, lineHeight: 1.3, whiteSpace: "nowrap" }}>{value}</strong>
      <span style={{ display: "block", fontSize: 11, opacity: 0.65 }}>{note}</span>
      {change != null && <span style={{ display: "block", fontSize: 11, fontWeight: 600, color: change > 0 ? "#15803d" : change < 0 ? "#b91c1c" : "inherit" }}>{change > 0 ? "▲" : change < 0 ? "▼" : ""} {Math.abs(change)}% vs before</span>}
    </span>
  </>;
  const st = { ...BOX, display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 14px", color: "inherit", textDecoration: "none" };
  return to ? <Link to={to} style={st}>{inner}</Link> : <div style={st}>{inner}</div>;
};
// no percentage when there was nothing before: "up 100%" from zero would mislead
const changed = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

export function Today() {
  const [s, setS] = useState(null), [bad, setBad] = useState(false), [range, setRange] = useState("30");
  useEffect(() => {
    const load = () => api.get("/clinic-summary", { params: { range } }).then((r) => { setS(r.data.data); setBad(false); }).catch(() => setBad(true));
    load(); const t = setInterval(load, 60000); return () => clearInterval(t);
  }, [range]);
  if (bad) return <p style={{ margin: "0 0 16px", color: "#B45309" }}>The numbers could not be loaded. Refresh the page to try again.</p>;
  if (!s) return <p style={{ margin: "0 0 16px", opacity: 0.6 }}>Loading the numbers…</p>;
  const show = (k) => !s.cards || s.cards.includes(k); // no list = admin, everything
  const report = ["income", "visits", "new_patients", "appointments_period", "income_per_visit", "income_by_day", "income_by_service", "paid_by", "by_doctor", "diagnoses", "by_age", "by_gender", "busy_hours", "appt_status"].some(show);
  const b = s.bi, t = b.totals, p = b.previous, day = (d) => d.slice(5);
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(160px, 100%), 1fr))", gap: 10 };
  const two = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: 10, marginTop: 10, alignItems: "start" };
  const h2 = { fontSize: 17, margin: 0 };
  const todo = [
    !show("waiting") && ["Waiting for the nurse or doctor", s.waitingNurse + s.waitingDoctor, "/active-visits"],
    ["Bills not paid", s.unpaidInvoices, "/billing", s.unpaidAmount ? inr(s.unpaidAmount) : ""],
    ["Lab tests not finished", s.attention.lab_pending, "/sample-collection"],
    ["Medicines running low (10 or fewer)", s.attention.low_stock, "/pharmacy/stock"],
    ["Medicines expired or expiring in 30 days", s.attention.expiring, "/pharmacy/stock"],
  ].filter((r) => r && r[1] > 0);
  return (
    <div style={{ margin: "0 0 16px" }}>
      <div style={grid}>
        {show("waiting") && <Card icon={Hourglass} color={GREEN} label="Waiting now" value={s.waitingNurse + s.waitingDoctor} note={`${s.waitingNurse} with nurse, ${s.waitingDoctor} for doctor`} to="/active-visits" />}
        {show("seen") && <Card icon={Stethoscope} color={LAVENDER} label="Seen today" value={s.seenToday} note={`${s.visitsToday} visits in all`} to="/active-visits" />}
        {show("appointments_today") && <Card icon={CalendarPlus} color={LAVENDER} label="Appointments" value={s.appointmentsToday} note="booked for today" to="/appointments" />}
        {show("new_today") && <Card icon={UserPlus} color={GREEN} label="New patients" value={s.registeredToday} note="registered today" to="/patients" />}
        {show("collected_today") && <Card icon={IndianRupee} color={INK} label="Collected" value={inr(s.collectedToday)} note={`${s.paymentsToday} payments`} to="/payment" />}
      </div>
      <div style={two}>
        {show("today_list") && <div style={{ ...BOX, padding: "14px 16px" }}>
          <strong style={{ fontSize: 16 }}>Today's appointments</strong>
          {!s.todayList.length && <p style={{ margin: "8px 0 0", fontSize: 13, opacity: 0.6 }}>No appointments booked for today. <Link to="/appointments" style={{ textDecoration: "underline" }}>Book one</Link></p>}
          {s.todayList.map((a) => <div key={a.appointment_id} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: LINE, fontSize: 13 }}><b style={{ width: 44, flexShrink: 0 }}>{a.time || "-"}</b><span style={{ flex: 1, minWidth: 0 }}>{a.patient}{a.doctor && <span style={{ opacity: 0.6 }}> with {a.doctor}</span>}</span><span style={{ opacity: 0.7, textTransform: "capitalize" }}>{a.status}</span></div>)}
        </div>}
        {show("attention") && <div style={{ ...BOX, padding: "14px 16px" }}>
          <strong style={{ fontSize: 16 }}>Needs attention</strong>
          {!todo.length && <p style={{ margin: "8px 0 0", fontSize: 13, opacity: 0.6 }}>Nothing is waiting. All caught up.</p>}
          {todo.map(([label, n, to, extra]) => <Link key={label} to={to} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: LINE, fontSize: 13, color: "inherit", textDecoration: "none" }}><span>{label}</span><b>{n}{extra ? `, ${extra}` : ""}</b></Link>)}
        </div>}
      </div>

      {report && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, margin: "14px 0 8px" }}>
        <h2 style={h2}>Business report</h2>
        <div role="group" aria-label="Report period" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {RANGES.map(([id, label]) => <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)} style={{ padding: "6px 12px", borderRadius: 999, border: LINE, background: range === id ? INK : "var(--hx-surface, #fff)", color: range === id ? "var(--hx-surface, #fff)" : "inherit", cursor: "pointer", fontSize: 13 }}>{label}</button>)}
        </div>
      </div>}
      <div style={grid}>
        {show("income") && <Card icon={IndianRupee} color={INK} label="Income collected" value={inr(t.income)} note={`${inr(t.billed)} billed in ${t.invoices} bills`} change={changed(t.income, p.income)} />}
        {show("visits") && <Card icon={Stethoscope} color={LAVENDER} label="Doctor visits" value={t.visits} note={`${t.patients_seen} different patients`} change={changed(t.visits, p.visits)} />}
        {show("new_patients") && <Card icon={UserPlus} color={GREEN} label="New patients" value={t.new_patients} note={b.returning.total ? `${b.returning.returning} of ${b.returning.total} seen were returning` : "registered in this period"} change={changed(t.new_patients, p.new_patients)} />}
        {show("appointments_period") && <Card icon={CalendarPlus} color={LAVENDER} label="Appointments" value={t.appointments} note="booked in this period" change={changed(t.appointments, p.appointments)} />}
        {show("income_per_visit") && <Card icon={Receipt} color={GREEN} label="Income per visit" value={t.visits ? inr(Math.round(t.income / t.visits)) : "-"} note="all money received ÷ visits" />}
      </div>
      <div style={two}>
        {show("income_by_day") && <Panel wide height={200} title="Income and visits, day by day" empty={!t.income && !t.visits}>
          <ResponsiveContainer width="100%" height="100%"><ComposedChart data={b.byDay} margin={{ left: 0, right: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EFEFEF" /><XAxis dataKey="day" tickFormatter={day} tick={{ fontSize: 11 }} minTickGap={16} />
            <YAxis yAxisId="money" tickFormatter={short} tick={{ fontSize: 11 }} width={48} /><YAxis yAxisId="count" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} width={32} />
            <Tooltip formatter={(v, n) => (n === "Income" ? inr(v) : v)} labelFormatter={day} /><Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
            <Bar yAxisId="count" name="Visits" dataKey="visits" fill={LAVENDER} radius={[8, 8, 0, 0]} barSize={14} />
            <Area yAxisId="money" name="Income" type="monotone" dataKey="income" stroke={INK} strokeWidth={2} fill={GREEN} fillOpacity={0.3} />
          </ComposedChart></ResponsiveContainer>
        </Panel>}
        {show("income_by_service") && <Panel title="Income by service" empty={!b.incomeByService.length}><Bars data={b.incomeByService} money /></Panel>}
        {show("paid_by") && <Panel title="How patients paid" empty={!b.incomeByMode.length}><Donut data={b.incomeByMode} money /></Panel>}
        {show("by_doctor") && <Panel title="Visits by doctor" empty={!b.byDoctor.length}><Bars data={b.byDoctor.map((d) => ({ name: d.name, value: d.visits }))} color={LAVENDER} /></Panel>}
        {show("diagnoses") && <Panel title="Common diagnoses" empty={!b.topDiagnoses.length}><Bars data={b.topDiagnoses} /></Panel>}
        {show("by_age") && <Panel title="Patients by age" empty={!b.byAge.length}><Bars data={b.byAge} color={LAVENDER} /></Panel>}
        {show("by_gender") && <Panel title="Patients by gender" empty={!b.byGender.length}><Donut data={b.byGender} /></Panel>}
        {show("busy_hours") && <Panel title="Busiest hours" empty={!b.byHour.length}><ResponsiveContainer width="100%" height="100%"><BarChart data={b.byHour} margin={{ left: 0, right: 8 }}><XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} /><Tooltip labelFormatter={(h) => `${h}:00`} /><Bar name="Visits" dataKey="visits" fill={INK} radius={[8, 8, 0, 0]} barSize={14} /></BarChart></ResponsiveContainer></Panel>}
        {show("appt_status") && <Panel title="Appointments by status" empty={!b.appointmentsByStatus.length}><Donut data={b.appointmentsByStatus} /></Panel>}
      </div>
    </div>
  );
}

export default function ClinicHome() {
  const { user } = useAuth();
  const button = { display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, fontSize: 13, fontWeight: 700, textDecoration: "none", border: `1px solid ${INK}` };
  return (
    <section style={{ maxWidth: 1400, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, margin: "0 0 12px" }}>
        <div>
          <h1 style={{ fontSize: 21, margin: 0 }}>Welcome{user?.name ? `, ${user.name}` : ""}</h1>
          <span style={{ fontSize: 13, opacity: 0.7 }}>{user?.hospital_name || "Your clinic"}, {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link to="/add-patient/basic" style={{ ...button, background: INK, color: "var(--hx-surface, #fff)" }}><UserPlus size={15} aria-hidden="true" /> New patient</Link>
          <Link to="/appointments" style={{ ...button, color: "inherit" }}><CalendarPlus size={15} aria-hidden="true" /> Book appointment</Link>
        </div>
      </div>
      <Today />
      <h2 style={{ fontSize: 15, margin: "0 0 8px" }}>Steps of the day</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {STEPS.filter((s) => !(["dental-clinic", "physiotherapy-clinic"].includes(user?.speciality) && s.to.startsWith("/pharmacy"))).map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} title={text} className="hx-clinic-step"
            style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "8px 14px", background: "var(--hx-surface, #fff)", boxShadow: "var(--hx-shadow)", borderRadius: 999, color: "inherit", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>
            <Icon size={16} aria-hidden="true" />{title}
          </Link>
        ))}
      </div>
    </section>
  );
}
