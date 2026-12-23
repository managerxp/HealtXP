import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../context/AuthContext";

// A poster for the counter: patients scan it, type their phone number and see their token on their own phone.
export default function CounterQr() {
  const { user } = useAuth();
  const url = `${window.location.origin}/queue?h=${user?.hospital_id}`;
  return (
    <div style={{ maxWidth: 520, margin: "0 auto", padding: "24px 16px", textAlign: "center" }}>
      <div className="no-print" style={{ textAlign: "left", marginBottom: 16 }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Counter QR</h1>
        <p style={{ margin: 0, color: "var(--hx-ink-2)", fontSize: 14 }}>Print this and put it at the counter. A patient scans it, types their phone number and sees their token on their phone. Each slip also has its own QR.</p>
        <button onClick={() => window.print()} style={{ marginTop: 12, padding: "9px 16px", borderRadius: 8, fontWeight: 600, border: "1px solid #D0D0D8", background: "#fff" }}>Print</button>
      </div>
      <div style={{ border: "2px solid #111", borderRadius: 16, padding: 24, background: "#fff", color: "#111" }}>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{user?.hospital_name}</div>
        <div style={{ fontSize: 18, margin: "6px 0 16px" }}>Scan to see your token</div>
        <QRCodeSVG value={url} size={260} level="M" />
        <div style={{ fontSize: 14, marginTop: 12 }}>Use your phone camera. Enter the phone number you gave at the counter.</div>
      </div>
    </div>
  );
}
