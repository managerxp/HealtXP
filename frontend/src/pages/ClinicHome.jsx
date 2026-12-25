import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../utils/api";
import { CalendarPlus, ClipboardList, FileText, HeartPulse, Hourglass, Pill, Receipt, Stethoscope, UserPlus } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// The day's work in the order it happens at a clinic.
const STEPS = [
  { to: "/add-patient/basic", icon: UserPlus, title: "1. New patient", text: "Register a patient and get the UMR number" },
  { to: "/appointments", icon: CalendarPlus, title: "2. Book appointment", text: "Pick a doctor, date and time slot" },
  { to: "/opd-checkin", icon: ClipboardList, title: "3. Check-in and token", text: "Patient arrives: give a token number" },
  { to: "/active-visits", icon: Hourglass, title: "4. Waiting list", text: "Who is waiting, who is with the doctor" },
  { to: "/opd-casesheets", icon: HeartPulse, title: "5. Vitals", text: "Nurse notes weight, pulse, BP and temperature" },
  { to: "/opd-consultation", icon: Stethoscope, title: "6. Doctor sees patient", text: "Examine, diagnose, advise" },
  { to: "/opd-prescriptions", icon: FileText, title: "7. Prescription", text: "Write and print the prescription" },
  { to: "/billing", icon: Receipt, title: "8. Bill and payment", text: "Cash, UPI or card, with receipt" },
  { to: "/pharmacy/dispense", icon: Pill, title: "9. Medicines", text: "Give medicines from the pharmacy" },
];

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// The clinic's numbers: today's queue at the top, then income, patients and doctors for the chosen period. Refreshed every minute.
const RANGES = [["today", "Today"], ["7", "7 days"], ["30", "30 days"], ["month", "This month"], ["year", "This year"]];
const COLORS = ["#0f766e", "#2563eb", "#d97706", "#9333ea", "#dc2626", "#0891b2", "#65a30d", "#db2777"];
const short = (n) => (n >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${(n / 1e3).toFixed(1)}k` : `₹${Math.round(n)}`);
const Panel = ({ title, children, empty }) => (
  <div style={{ padding: 16, border: "1px solid #E5E5E5", borderRadius: 14, minWidth: 0 }}>
    <span style={{ fontSize: 13, opacity: 0.7 }}>{title}</span>
    {empty ? <p style={{ margin: "24px 0 8px", opacity: 0.55, fontSize: 13 }}>Nothing recorded in this period.</p> : <div style={{ height: 210, marginTop: 8 }}>{children}</div>}
  </div>
);
const Bars = ({ data, money, color = COLORS[0] }) => (
  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
    <XAxis type="number" hide /><YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 12 }} interval={0} />
    <Tooltip formatter={(v) => (money ? inr(v) : v)} /><Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} />
  </BarChart></ResponsiveContainer>
);
const Donut = ({ data, money }) => (
  <ResponsiveContainer width="100%" height="100%"><PieChart>
    <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={2}>{data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie>
    <Tooltip formatter={(v) => (money ? inr(v) : v)} /><Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
  </PieChart></ResponsiveContainer>
);

function Today() {
  const [s, setS] = useState(null), [bad, setBad] = useState(false), [range, setRange] = useState("30");
  useEffect(() => {
    const load = () => api.get("/clinic-summary", { params: { range } }).then((r) => { setS(r.data.data); setBad(false); }).catch(() => setBad(true));
    load(); const t = setInterval(load, 60000); return () => clearInterval(t);
  }, [range]);
  if (bad) return <p style={{ margin: "0 0 16px", color: "#B45309" }}>The numbers could not be loaded. Refresh the page to try again.</p>;
  if (!s) return <p style={{ margin: "0 0 16px", opacity: 0.6 }}>Loading the numbers…</p>;
  const b = s.bi, t = b.totals, day = (d) => d.slice(5);
  const now = [
    ["Waiting now", s.waitingNurse + s.waitingDoctor, `${s.waitingNurse} with nurse, ${s.waitingDoctor} for doctor`, "/active-visits"],
    ["Seen today", s.seenToday, `${s.visitsToday} visits in all`, "/active-visits"],
    ["Appointments today", s.appointmentsToday, "booked for today", "/appointments"],
    ["Collected today", inr(s.collectedToday), `${s.paymentsToday} payments`, "/payment"],
    ["Unpaid bills", s.unpaidInvoices, `${inr(s.unpaidAmount)} to collect`, "/billing"],
  ];
  const kpi = [
    ["Income collected", inr(t.income), `${inr(t.billed)} billed in ${t.invoices} bills`],
    ["Doctor visits", t.visits, `${t.patients_seen} different patients`],
    ["New patients", t.new_patients, b.returning.total ? `${b.returning.returning} of ${b.returning.total} seen were returning` : "registered in this period"],
    ["Appointments", t.appointments, "booked in this period"],
    ["Average per visit", t.visits ? inr(Math.round(t.income / t.visits)) : "-", "income divided by visits"],
  ];
  const card = ([label, value, note, to]) => {
    const inner = <><span style={{ fontSize: 13, opacity: 0.7 }}>{label}</span><strong style={{ display: "block", fontSize: 28, lineHeight: 1.2 }}>{value}</strong><span style={{ fontSize: 12, opacity: 0.65 }}>{note}</span></>;
    const st = { display: "block", padding: 16, border: "1px solid #E5E5E5", borderRadius: 14, color: "inherit", textDecoration: "none" };
    return to ? <Link key={label} to={to} style={st}>{inner}</Link> : <div key={label} style={st}>{inner}</div>;
  };
  const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 12 };
  const two = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 12, marginTop: 12 };
  return (
    <div style={{ margin: "0 0 28px" }}>
      <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>Right now</h2>
      <div style={grid}>{now.map(card)}</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, margin: "24px 0 8px" }}>
        <h2 style={{ fontSize: 16, margin: 0 }}>Business report</h2>
        <div role="group" aria-label="Report period" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {RANGES.map(([id, label]) => <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)} style={{ padding: "6px 12px", borderRadius: 999, border: "1px solid #D4D4D4", background: range === id ? "#0f766e" : "transparent", color: range === id ? "#fff" : "inherit", cursor: "pointer", fontSize: 13 }}>{label}</button>)}
        </div>
      </div>
      <div style={grid}>{kpi.map(card)}</div>
      <div style={two}>
        <Panel title="Income collected per day" empty={!t.income}><ResponsiveContainer width="100%" height="100%"><AreaChart data={b.byDay} margin={{ left: 0, right: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" tickFormatter={day} tick={{ fontSize: 11 }} minTickGap={16} /><YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={(v) => inr(v)} labelFormatter={day} /><Area dataKey="income" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} /></AreaChart></ResponsiveContainer></Panel>
        <Panel title="Doctor visits per day" empty={!t.visits}><ResponsiveContainer width="100%" height="100%"><BarChart data={b.byDay} margin={{ left: 0, right: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" tickFormatter={day} tick={{ fontSize: 11 }} minTickGap={16} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} /><Tooltip labelFormatter={day} /><Bar dataKey="visits" fill={COLORS[1]} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></Panel>
        <Panel title="Visits by doctor" empty={!b.byDoctor.length}><Bars data={b.byDoctor.map((d) => ({ name: d.name, value: d.visits }))} color={COLORS[1]} /></Panel>
        <Panel title="Income by service" empty={!b.incomeByService.length}><Bars data={b.incomeByService} money color={COLORS[0]} /></Panel>
        <Panel title="How patients paid" empty={!b.incomeByMode.length}><Donut data={b.incomeByMode} money /></Panel>
        <Panel title="Patients by age" empty={!b.byAge.length}><Bars data={b.byAge} color={COLORS[2]} /></Panel>
        <Panel title="Patients by gender" empty={!b.byGender.length}><Donut data={b.byGender} /></Panel>
        <Panel title="Busiest hours" empty={!b.byHour.length}><ResponsiveContainer width="100%" height="100%"><BarChart data={b.byHour} margin={{ left: 0, right: 8 }}><XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={32} /><Tooltip labelFormatter={(h) => `${h}:00`} /><Bar dataKey="visits" fill={COLORS[3]} radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></Panel>
        <Panel title="Appointments by status" empty={!b.appointmentsByStatus.length}><Donut data={b.appointmentsByStatus} /></Panel>
        <Panel title="Common diagnoses" empty={!b.topDiagnoses.length}><Bars data={b.topDiagnoses} color={COLORS[4]} /></Panel>
      </div>
    </div>
  );
}

export default function ClinicHome() {
  const { user } = useAuth();
  return (
    <section style={{ maxWidth: 1100 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 4px" }}>Welcome{user?.name ? `, ${user.name}` : ""}</h1>
      <p style={{ margin: "0 0 24px", opacity: 0.75 }}>
        {user?.hospital_name || "Your clinic"}: the queue right now, the business report, and the steps of the day.
      </p>
      <Today />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
        {STEPS.map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} className="hx-clinic-step"
            style={{ display: "block", padding: 20, border: "1px solid #E5E5E5", borderRadius: 18, color: "inherit", textDecoration: "none" }}>
            <Icon size={26} aria-hidden="true" />
            <strong style={{ display: "block", margin: "10px 0 4px", fontSize: 17 }}>{title}</strong>
            <span style={{ opacity: 0.75, fontSize: 14 }}>{text}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
