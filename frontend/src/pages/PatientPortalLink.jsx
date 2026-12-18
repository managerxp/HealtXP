import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../utils/api";

// The public patient-portal address for this hospital, to share on WhatsApp, the website, or a reception poster.
export default function PatientPortalLink() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => { api.get("/portal-link").then((r) => setUrl(r.data.url)).catch(() => setError("Could not load the link. Please try again.")); }, []);
  const copy = async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "24px 16px" }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: "0 0 4px" }}>Patient portal link</h1>
      <p style={{ margin: "0 0 18px", color: "var(--hx-ink-2)", fontSize: 14 }}>
        Patients open this page, enter their phone number, and get a code by SMS. They then see their own lab reports, appointments and discharge summaries.
      </p>
      {error && <div role="alert" style={{ color: "#B42318", marginBottom: 12 }}>{error}</div>}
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
