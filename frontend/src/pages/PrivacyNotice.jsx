import React, { useEffect, useState } from "react";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";

const API = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

// Plain-language notice under the Digital Personal Data Protection Act, 2023.
// Shown from the registration form and the patient pages. Keep it in step with what the software really does.
const section = { margin: "28px 0 0" };
const h2 = { margin: "0 0 8px", fontSize: "18px", fontWeight: 700, color: "var(--hx-ink)", letterSpacing: "-0.01em" };
const p = { margin: "0 0 8px", fontSize: "15px", lineHeight: 1.65, color: "#3A3A44", maxWidth: "68ch" };

export default function PrivacyNotice() {
  const [info, setInfo] = useState(null);

  useEffect(() => {
    fetch(`${API}/auth/privacy-info`)
      .then((r) => r.json())
      .then(setInfo)
      .catch(() => setInfo({}));
  }, []);

  return (
    <main style={{ minHeight: "100dvh", background: "var(--hx-surface-2)", padding: "32px 16px", fontFamily: "inherit" }}>
      <article style={{ maxWidth: 820, margin: "0 auto", background: "#FFFFFF", borderRadius: 24, padding: "clamp(22px, 5vw, 44px)" }}>
        <img src={healthxpLogo} alt="HealthXP" style={{ height: 44, marginBottom: 18 }} />
        <h1 style={{ margin: 0, fontSize: "clamp(26px, 4vw, 34px)", fontWeight: 800, letterSpacing: "-0.03em", color: "var(--hx-ink)" }}>
          How your health details are used
        </h1>
        <p style={{ ...p, marginTop: 10 }}>
          This notice is for patients of hospitals that use HealthXP. Version {info?.version || "2026-12"}.
        </p>

        <section style={section}>
          <h2 style={h2}>Who holds your details</h2>
          <p style={p}>
            The hospital or clinic that registered you decides what is collected and why. HealthXP, a ManagerXP product, is the software it uses, and handles your details only on the hospital's behalf.
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>What is collected</h2>
          <p style={p}>
            Your name, date of birth, gender, mobile number, email, address, emergency and guardian contacts, and, if you choose to
            give them, government, ABHA or insurance IDs. During care: visits, vitals, diagnoses, prescriptions, lab reports,
            admissions, bills and uploaded documents.
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>Why it is used</h2>
          <p style={p}>
            To register you, treat you, keep your medical record, book appointments, bill you and give you your reports. Nothing
            here is used for advertising. Reports and appointment updates go to your WhatsApp number only if you agreed to that.
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>Who can see it</h2>
          <p style={p}>
            Hospital staff, limited by their role. Every time someone opens or changes a patient record, the hospital's system
            writes it to an access log. Other hospitals on HealthXP cannot see your details.
          </p>
          <p style={p}>
            Services that receive part of your details: the text-message or WhatsApp provider (your mobile number and the message),
            Google Places when staff use address suggestions (the part of the address typed), and India Post's PIN code lookup
            (the PIN only). Your login code is sent the same way. If a doctor uses voice typing for your notes or prescription, what they
            say is turned into text by the speech service of their web browser's maker (for example Google or Apple).
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>How long it is kept</h2>
          <p style={p}>
            Medical records are kept for as long as the law and the hospital's own rules require. Ask the hospital for its period.
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>Your rights</h2>
          <p style={p}>
            You can download everything held about you, ask for a correction, ask for your details to be erased, and ask the
            front desk to stop WhatsApp messages. Sign in to the patient portal and open <strong>My data</strong> to do the first
            three. Some records must be kept by law, so an erasure request may be partly refused, and you will be told why.
          </p>
          <p style={p}>
            If you are under 18, a parent or guardian gives consent for you and makes these requests.
          </p>
        </section>

        <section style={section}>
          <h2 style={h2}>Complaints</h2>
          <p style={p}>
            {info?.grievance_email ? (
              <>
                Write to {info.grievance_name ? `${info.grievance_name} at ` : ""}
                <a style={{ display: "inline-block", padding: "3px 0" }} href={`mailto:${info.grievance_email}`}>{info.grievance_email}</a>. If you are not satisfied with the reply, you
                may complain to the Data Protection Board of India.
              </>
            ) : (
              <>
                Ask the hospital's front desk for the person who handles complaints about personal data. If you are not satisfied
                with the reply, you may complain to the Data Protection Board of India.
              </>
            )}
          </p>
        </section>
      </article>
    </main>
  );
}
