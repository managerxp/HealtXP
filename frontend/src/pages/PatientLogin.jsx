import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { CalendarDays, FileText, Pill, ShieldCheck } from "lucide-react";
import "./PatientPortal.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

export default function PatientLogin() {
  const [params] = useSearchParams();
  const hospital = params.get("h");
  const navigate = useNavigate();
  const [hospitalName, setHospitalName] = useState("");
  const [logo, setLogo] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(null); // channel the code went by
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const codeBox = useRef(null);

  useEffect(() => {
    if (hospital) axios.get(`${API}/auth/hospital/${hospital}`).then((r) => { setHospitalName(r.data.name); setLogo(r.data.logo || ""); }).catch(() => {});
  }, [hospital]);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const fail = (e) => setError(e.response?.data?.message || "Something went wrong. Please try again.");
  const digits = phone.replace(/\D/g, "");

  const sendCode = async (e) => {
    e?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await axios.post(`${API}/auth/send-otp`, { PhoneNumber: digits, mode: "login", hospital_id: Number(hospital), channel: "whatsapp" });
      setSent(data.channel || null);
      setCode("");
      setWait(60);
      setTimeout(() => codeBox.current?.focus(), 50);
    } catch (err) { fail(err); } finally { setBusy(false); }
  };

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { data } = await axios.post(`${API}/auth/verify-otp`, { PhoneNumber: digits, mode: "login", hospital_id: Number(hospital), otp: code });
      sessionStorage.setItem("patientSession", JSON.stringify({ token: data.token, user: data.user, profiles: data.profiles, hospital: Number(hospital) }));
      navigate("/patient-portal", { replace: true });
    } catch (err) { fail(err); } finally { setBusy(false); }
  };

  if (!hospital) {
    return (
      <main className="pp-page pl-page"><div className="pp-card pl-card">
        <h1 className="pp-title">Patient portal</h1>
        <p className="pp-sub">Open the link your hospital sent you to see your reports and appointments.</p>
      </div></main>
    );
  }

  const step2 = sent !== null;
  return (
    <main className="pp-page pl-page">
      <form className="pp-card pl-card" onSubmit={step2 ? verify : sendCode}>
        <header className="pl-brand">
          {logo
            ? <img className="pl-logo" src={logo} alt="" onError={() => setLogo("")} />
            : <span className="pl-logo pl-initial" aria-hidden="true">{(hospitalName || "+").charAt(0).toUpperCase()}</span>}
          <p className="pl-name">{hospitalName || "Patient portal"}</p>
          <span className="pl-chip">Patient portal</span>
        </header>
        <h1 className="pp-title">{step2 ? "Enter your code" : "See your health records"}</h1>
        <p className="pp-sub">
          {step2
            ? `We sent a 6-digit code to ${phone} by ${sent === "whatsapp" ? "WhatsApp" : "SMS"}. It works for 10 minutes.`
            : "Enter the mobile number you gave the hospital. We will send a one-time code to your WhatsApp."}
        </p>

        {!step2 ? (
          <>
            <label className="pp-label" htmlFor="pp-phone">Mobile number</label>
            <input id="pp-phone" className="pp-input" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210"
              value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus />
            <button className="pp-btn" disabled={busy || digits.length < 10}>{busy ? "Sending…" : "Send code"}</button>
          </>
        ) : (
          <>
            <label className="pp-label" htmlFor="pp-code">6-digit code</label>
            <input id="pp-code" ref={codeBox} className="pp-input pp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <button className="pp-btn" disabled={busy || code.length !== 6}>{busy ? "Checking…" : "Sign in"}</button>
            <p className="pp-note">
              <button type="button" className="pp-link" disabled={wait > 0 || busy} onClick={sendCode}>
                {wait > 0 ? `Send again in ${wait}s` : "Send a new code"}
              </button>
              {" · "}
              <button type="button" className="pp-link" onClick={() => { setSent(null); setError(""); }}>Change number</button>
            </p>
          </>
        )}
        {error && <div className="pp-error" role="alert">{error}</div>}
        {!step2 && <p className="pp-note">If this number is registered, a code arrives within a minute. Not registered? Ask the front desk.</p>}
        <ul className="pl-features">
          <li><FileText size={18} aria-hidden="true" />Reports</li>
          <li><CalendarDays size={18} aria-hidden="true" />Appointments</li>
          <li><Pill size={18} aria-hidden="true" />Prescriptions</li>
        </ul>
      </form>
      <p className="pl-foot"><ShieldCheck size={14} aria-hidden="true" /> Only you can open your records · Powered by HealthXP</p>
    </main>
  );
}
