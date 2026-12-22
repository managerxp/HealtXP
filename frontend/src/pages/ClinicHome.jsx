import { Link } from "react-router-dom";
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

export default function ClinicHome() {
  const { user } = useAuth();
  return (
    <section style={{ maxWidth: 1100 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 4px" }}>Welcome{user?.name ? `, ${user.name}` : ""}</h1>
      <p style={{ margin: "0 0 24px", opacity: 0.75 }}>
        {user?.hospital_name || "Your clinic"}: tap a step. Each one opens the screen you need.
      </p>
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
