import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../utils/api";

const box = { border: "1px solid #E4E4E8", borderRadius: 10, padding: 16, marginBottom: 16, background: "var(--hx-surface, #fff)", display: "grid", gap: 8 };
const input = { border: "1px solid #D0D0D8", borderRadius: 8, padding: "8px 10px", background: "transparent", color: "inherit", width: "100%" };
const small = { padding: "7px 14px", borderRadius: 8, border: "1px solid #D0D0D8", fontWeight: 600 };

// each clinic's own accounts; secrets are typed in and never shown again
function HowPatientsPay() {
  const [saved, setSaved] = useState(null), [form, setForm] = useState({}), [note, setNote] = useState(""), [busy, setBusy] = useState(false);
  const fill = (d) => { setSaved(d); setForm({ razorpayKeyId: d.razorpayKeyId, razorpaySecret: "", webhookSecret: "", upiId: d.upiId, upiName: d.upiName, bankLink: d.bankLink }); };
  useEffect(() => { api.get("/online-pay/settings").then((r) => fill(r.data.data)).catch(() => {}); }, []);
  if (!saved) return null;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setNote("");
    try { fill((await api.put("/online-pay/settings", form)).data.data); setNote("Saved."); }
    catch (err) { setNote(err.response?.status === 403 ? "Only the clinic administrator can change this." : err.response?.data?.message || "Could not save."); }
    setBusy(false);
  };
  const field = (k, label, props) => <label style={{ display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }}>{label}<input style={input} value={form[k] || ""} onChange={set(k)} autoComplete="off" {...props} /></label>;
  return (
    <form onSubmit={save} style={box}>
      <strong>How patients pay</strong>
      <div style={{ fontSize: 13, color: "var(--hx-ink-2)" }}>Pay at the hospital is always offered. Add any of these so patients can also pay from their phone. The money goes straight to your own account. Leave all empty if you only take money at the hospital.</div>
      <strong style={{ fontSize: 14, marginTop: 8 }}>Razorpay (marked paid by itself)</strong>
      {field("razorpayKeyId", "Key ID", { placeholder: "rzp_live_..." })}
      {field("razorpaySecret", saved.razorpaySecretSaved ? "Key Secret (saved; type only to change it)" : "Key Secret", { type: "password" })}
      {field("webhookSecret", saved.webhookSecretSaved ? "Webhook secret (saved; type only to change it)" : "Webhook secret (optional)", { type: "password" })}
      <div style={{ fontSize: 12, color: "var(--hx-ink-2)", wordBreak: "break-all" }}>Webhook address to add in Razorpay, event payment.captured: {saved.webhookUrl}</div>
      <strong style={{ fontSize: 14, marginTop: 8 }}>UPI or your bank (the front desk checks and marks it paid)</strong>
      {field("upiId", "UPI ID", { placeholder: "name@bank" })}
      {field("upiName", "Name shown to the patient")}
      {field("bankLink", "Your bank's or gateway's payment page", { placeholder: "https://..." })}
      {note && <div role="status" style={{ fontSize: 14 }}>{note}</div>}
      <button type="submit" disabled={busy} style={{ ...small, justifySelf: "start" }}>Save</button>
    </form>
  );
}

// The public patient-portal address for this hospital, to share on WhatsApp, the website, or a reception poster.
export default function PatientPortalLink() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [booking, setBooking] = useState(null);
  useEffect(() => { api.get("/portal-link").then((r) => { setUrl(r.data.url); setBooking(r.data); }).catch(() => setError("Could not load the link. Please try again.")); }, []);
  const publish = async (online_booking) => {
    setError("");
    try { setBooking((await api.put("/portal-link", { online_booking })).data); } catch { setError("Only the clinic administrator can change online booking."); }
  };
  const [refunds, setRefunds] = useState([]), [note, setNote] = useState(""), [busy, setBusy] = useState(0);
  const loadRefunds = () => api.get("/online-pay/refunds").then((r) => setRefunds(r.data.data)).catch(() => {});
  useEffect(() => { loadRefunds(); }, []);
  const refund = async (r) => {
    if (!window.confirm(r.gateway === "manual" ? `Have you sent ₹${r.amount} back to ${r.patient} yourself? This records it as refunded.` : `Send ₹${r.amount} back to ${r.patient}? This cannot be undone.`)) return;
    setBusy(r.online_payment_id); setNote("");
    try { setNote((await api.post(`/online-pay/refund/${r.online_payment_id}`)).data.message); }
    catch (e) { setNote(e.response?.data?.message || "Could not refund. Please try again."); }
    setBusy(0); loadRefunds();
  };
  const [toCheck, setToCheck] = useState([]);
  const loadToCheck = () => api.get("/online-pay/to-check").then((r) => setToCheck(r.data.data)).catch(() => {});
  useEffect(() => { loadToCheck(); }, []);
  const answer = async (r, received) => {
    if (!window.confirm(received ? `Have you seen ₹${r.amount} from ${r.patient} in your account?` : `Mark ₹${r.amount} from ${r.patient} as not received?`)) return;
    setNote("");
    try { setNote((await api.post(`/online-pay/confirm/${r.online_payment_id}`, { received })).data.message); }
    catch (e) { setNote(e.response?.data?.message || "Could not save. Please try again."); }
    loadToCheck(); loadRefunds();
  };
  const copy = async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "24px 16px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Patient portal link</h1>
      <p style={{ margin: "0 0 18px", color: "var(--hx-ink-2)", fontSize: 14 }}>
        Patients open this page, enter their phone number, and get a code on WhatsApp. They then see their own reports, appointments, prescriptions and bills, and can book a visit.
      </p>
      {error && <div role="alert" style={{ color: "#B42318", marginBottom: 12 }}>{error}</div>}
      {booking && (
        <div style={{ border: "1px solid #E4E4E8", borderRadius: 10, padding: 16, marginBottom: 16, background: "var(--hx-surface, #fff)", display: "grid", gap: 8 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontWeight: 600 }}><input type="checkbox" checked={booking.online_booking} onChange={(e) => publish(e.target.checked)} /> Take bookings online</label>
          <div style={{ fontSize: 13, color: "var(--hx-ink-2)" }}>Switching this on publishes a page with your doctors' names, specialities, consultation fees and open times. Patients book there, and pay at the clinic or online, as set below.</div>
          {booking.online_booking && <a href={booking.booking_url} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all", fontWeight: 600 }}>{booking.booking_url}</a>}
        </div>
      )}
      <HowPatientsPay />
      {toCheck.length > 0 && (
        <div style={box}>
          <strong>Payments to check</strong>
          <div style={{ fontSize: 13, color: "var(--hx-ink-2)" }}>Patients say they paid by UPI or your bank. Look at your account before pressing Received.</div>
          {toCheck.map((r) => (
            <div key={r.online_payment_id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
              <span>{r.patient}, ₹{r.amount}, number {r.reference}{r.appointment_on ? `, visit ${r.appointment_on}` : ""}{r.invoice_number ? `, ${r.invoice_number}` : ""}</span>
              <span style={{ display: "flex", gap: 8 }}><button style={small} onClick={() => answer(r, true)}>Received</button><button style={small} onClick={() => answer(r, false)}>Not received</button></span>
            </div>
          ))}
        </div>
      )}
      {(refunds.length > 0 || note) && (
        <div style={{ border: "1px solid #E4E4E8", borderRadius: 10, padding: 16, marginBottom: 16, background: "var(--hx-surface, #fff)", display: "grid", gap: 8 }}>
          <strong>Refunds</strong>
          {note && <div role="status" style={{ fontSize: 14 }}>{note}</div>}
          {refunds.map((r) => (
            <div key={r.online_payment_id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
              <span>{r.patient}, ₹{r.amount}{r.invoice_number ? `, ${r.invoice_number}` : ""}</span>
              {r.due ? <button disabled={busy === r.online_payment_id} onClick={() => refund(r)} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #D0D0D8", fontWeight: 600 }}>{r.gateway === "manual" ? "Mark refunded" : "Refund"}</button>
                : <span>{r.status === "refunded" ? "Refunded" : "Check in Razorpay"}</span>}
            </div>
          ))}
        </div>
      )}
      {url && (
        <div style={{ border: "1px solid #E4E4E8", borderRadius: 10, padding: 16, display: "grid", gap: 14, background: "var(--hx-surface, #fff)" }}>
          <div style={{ fontSize: 15, wordBreak: "break-all", fontWeight: 600 }}>{url}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn btn-primary" onClick={copy} style={{ padding: "9px 16px", borderRadius: 8, fontWeight: 600 }}>{copied ? "Copied" : "Copy link"}</button>
            <a href={url} target="_blank" rel="noreferrer" style={{ padding: "9px 16px", borderRadius: 8, border: "1px solid #D0D0D8", fontWeight: 600, textDecoration: "none", color: "inherit" }}>Open page</a>
          </div>
          <div>
            <div style={{ fontSize: 13, color: "var(--hx-ink-2)", marginBottom: 8 }}>Print this code for the reception desk. Patients scan it with their phone camera.</div>
            <div style={{ background: "#fff", padding: 12, display: "inline-block", borderRadius: 8, border: "1px solid #E4E4E8" }}><QRCodeSVG value={url} size={176} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
