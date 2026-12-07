import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { feedbackApi, patientApi } from "../services/api";
import { Button, Alert, Card, Spinner } from "../components/shared/UI";

export default function TriggerPage() {
  const [patients, setPatients] = useState([]);
  const [visits, setVisits] = useState([]);
  const [form, setForm] = useState({
    patientId: "",
    visitId: "",
    channel: "SMS",
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loadingPatients, setLoadingPatients] = useState(true);

  useEffect(() => {
    patientApi
      .getAll()
      .then((r) => setPatients(r.data.data))
      .catch((e) => setError(e.message))
      .finally(() => setLoadingPatients(false));
  }, []);

  useEffect(() => {
    if (!form.patientId) {
      setVisits([]);
      setForm((f) => ({ ...f, visitId: "" }));
      return;
    }
    patientApi
      .getVisits(form.patientId)
      .then((r) => {
        setVisits(r.data.data);
        setForm((f) => ({ ...f, visitId: "" }));
      })
      .catch(() => {});
  }, [form.patientId]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!form.patientId || !form.visitId) {
      setError("Please select patient and visit");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await feedbackApi.send({
        patientId: parseInt(form.patientId),
        visitId: parseInt(form.visitId),
        channel: form.channel,
      });
      setResult(res.data.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const selectedVisit = visits.find(
    (v) => String(v.id) === String(form.visitId),
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--surface-alt)" }}>
      {/* Nav */}
      <nav
        style={{
          background: "var(--brand-deep)",
          padding: "0 28px",
          height: 60,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: "0 2px 12px rgba(0,0,0,.2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: "1.5rem" }}>🏥</span>
          <p
            style={{
              color: "#fff",
              fontFamily: "var(--font-serif)",
              fontSize: "1rem",
              fontWeight: 400,
            }}
          >
            HMS &mdash; Trigger Feedback
          </p>
        </div>
        <Link
          to="/admin"
          style={{
            color: "rgba(255,255,255,.8)",
            fontSize: "0.85rem",
            padding: "6px 14px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid rgba(255,255,255,.2)",
          }}
        >
          ← Dashboard
        </Link>
      </nav>

      <div style={{ maxWidth: 600, margin: "40px auto", padding: "0 20px" }}>
        <div style={{ marginBottom: 28, textAlign: "center" }}>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "1.8rem",
              fontWeight: 400,
              marginBottom: 6,
            }}
          >
            Send Feedback Request
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            Simulate post-consultation (OPD) or post-discharge (IPD) feedback
            trigger
          </p>
        </div>

        <Card style={{ padding: 28 }}>
          <form onSubmit={handleSend}>
            {/* Patient Select */}
            <div style={{ marginBottom: 18 }}>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: 7,
                  fontSize: "0.92rem",
                }}
              >
                Patient <span style={{ color: "var(--danger)" }}>*</span>
              </label>
              {loadingPatients ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    color: "var(--text-muted)",
                    fontSize: "0.88rem",
                  }}
                >
                  <Spinner size={16} /> Loading patients...
                </div>
              ) : (
                <select
                  value={form.patientId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, patientId: e.target.value }))
                  }
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    border: "1.5px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                    fontSize: "0.92rem",
                    background: "var(--surface-alt)",
                  }}
                >
                  <option value="">— Select Patient —</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.mobile})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Visit Select */}
            <div style={{ marginBottom: 18 }}>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: 7,
                  fontSize: "0.92rem",
                }}
              >
                Visit <span style={{ color: "var(--danger)" }}>*</span>
              </label>
              <select
                value={form.visitId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, visitId: e.target.value }))
                }
                disabled={!form.patientId || visits.length === 0}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  border: "1.5px solid var(--border)",
                  borderRadius: "var(--radius-md)",
                  fontSize: "0.92rem",
                  background: "var(--surface-alt)",
                  opacity: !form.patientId || visits.length === 0 ? 0.5 : 1,
                }}
              >
                <option value="">— Select Visit —</option>
                {visits.map((v) => (
                  <option key={v.id} value={v.id}>
                    [{v.visit_type}] {v.department} — Dr. {v.doctor_name} (
                    {v.status})
                  </option>
                ))}
              </select>
              {form.patientId && visits.length === 0 && (
                <p
                  style={{
                    fontSize: "0.78rem",
                    color: "var(--text-muted)",
                    marginTop: 5,
                  }}
                >
                  No visits found for this patient.
                </p>
              )}
            </div>

            {/* Visit Detail Preview */}
            {selectedVisit && (
              <div
                style={{
                  background: "var(--brand-light)",
                  borderRadius: "var(--radius-md)",
                  padding: "12px 16px",
                  marginBottom: 18,
                  fontSize: "0.85rem",
                }}
              >
                <p
                  style={{
                    fontWeight: 600,
                    color: "var(--brand-mid)",
                    marginBottom: 6,
                  }}
                >
                  Visit Details
                </p>
                {[
                  ["Type", selectedVisit.visit_type],
                  ["Department", selectedVisit.department],
                  ["Doctor", selectedVisit.doctor_name],
                  ["Status", selectedVisit.status],
                  [
                    "Visit Date",
                    new Date(selectedVisit.visit_date).toLocaleDateString(
                      "en-IN",
                    ),
                  ],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", gap: 8 }}>
                    <span style={{ color: "var(--text-muted)", minWidth: 90 }}>
                      {k}:
                    </span>
                    <span
                      style={{ color: "var(--text-primary)", fontWeight: 500 }}
                    >
                      {v}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Channel Select */}
            <div style={{ marginBottom: 24 }}>
              <label
                style={{
                  display: "block",
                  fontWeight: 500,
                  marginBottom: 7,
                  fontSize: "0.92rem",
                }}
              >
                Send Via
              </label>
              <div style={{ display: "flex", gap: 12 }}>
                {["SMS", "WHATSAPP"].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, channel: ch }))}
                    style={{
                      flex: 1,
                      padding: "10px",
                      borderRadius: "var(--radius-md)",
                      border: `2px solid ${form.channel === ch ? "var(--brand-accent)" : "var(--border)"}`,
                      background:
                        form.channel === ch
                          ? "var(--brand-light)"
                          : "var(--surface)",
                      color:
                        form.channel === ch
                          ? "var(--brand-accent)"
                          : "var(--text-secondary)",
                      fontWeight: form.channel === ch ? 700 : 500,
                      fontSize: "0.88rem",
                      cursor: "pointer",
                    }}
                  >
                    {ch === "SMS" ? "📱 SMS" : "💬 WhatsApp"}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <Alert type="error" style={{ marginBottom: 16 }}>
                {error}
              </Alert>
            )}

            <Button
              type="submit"
              size="lg"
              loading={loading}
              style={{ width: "100%" }}
            >
              Generate & Send Feedback Link
            </Button>
          </form>
        </Card>

        {/* Result */}
        {result && (
          <Card
            style={{
              padding: 24,
              marginTop: 20,
              borderLeft: "4px solid var(--success)",
            }}
          >
            <p
              style={{
                fontWeight: 700,
                color: "var(--success)",
                marginBottom: 12,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              ✅ Feedback Link Sent ({result.channel})
            </p>
            <div style={{ fontSize: "0.85rem" }}>
              {[
                ["Log ID", result.logId],
                ["Message ID", result.messageId],
                ["Channel", result.channel],
              ].map(([k, v]) => (
                <div
                  key={k}
                  style={{ display: "flex", gap: 8, marginBottom: 4 }}
                >
                  <span style={{ color: "var(--text-muted)", minWidth: 100 }}>
                    {k}:
                  </span>
                  <span
                    style={{ color: "var(--text-primary)", fontWeight: 500 }}
                  >
                    {v}
                  </span>
                </div>
              ))}
              <div style={{ marginTop: 12 }}>
                <span
                  style={{
                    color: "var(--text-muted)",
                    display: "block",
                    marginBottom: 5,
                  }}
                >
                  Feedback URL:
                </span>
                <a
                  href={result.feedbackUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: "block",
                    wordBreak: "break-all",
                    padding: "8px 12px",
                    background: "var(--surface-alt)",
                    borderRadius: "var(--radius-sm)",
                    fontSize: "0.82rem",
                    color: "var(--brand-accent)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {result.feedbackUrl}
                </a>
              </div>
              <p
                style={{
                  marginTop: 10,
                  fontSize: "0.8rem",
                  color: "var(--text-muted)",
                }}
              >
                💡 Check your terminal / backend console for the mock message
                output.
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
