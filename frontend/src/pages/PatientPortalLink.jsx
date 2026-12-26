import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../utils/api";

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
    if (!window.confirm(`Send ₹${r.amount} back to ${r.patient}? This cannot be undone.`)) return;
    setBusy(r.online_payment_id); setNote("");
    try { setNote((await api.post(`/online-pay/refund/${r.online_payment_id}`)).data.message); }
    catch (e) { setNote(e.response?.data?.message || "Could not refund. Please try again."); }
    setBusy(0); loadRefunds();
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
          <div style={{ fontSize: 13, color: "var(--hx-ink-2)" }}>Switching this on publishes a page with your doctors' names, specialities, consultation fees and open times. Patients book there, and pay at the clinic or online.</div>
          {booking.online_booking && <a href={booking.booking_url} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all", fontWeight: 600 }}>{booking.booking_url}</a>}
        </div>
      )}
      {(refunds.length > 0 || note) && (
        <div style={{ border: "1px solid #E4E4E8", borderRadius: 10, padding: 16, marginBottom: 16, background: "var(--hx-surface, #fff)", display: "grid", gap: 8 }}>
          <strong>Refunds</strong>
          {note && <div role="status" style={{ fontSize: 14 }}>{note}</div>}
          {refunds.map((r) => (
            <div key={r.online_payment_id} style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
              <span>{r.patient}, ₹{r.amount}{r.invoice_number ? `, ${r.invoice_number}` : ""}</span>
              {r.due ? <button disabled={busy === r.online_payment_id} onClick={() => refund(r)} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #D0D0D8", fontWeight: 600 }}>Refund</button>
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
