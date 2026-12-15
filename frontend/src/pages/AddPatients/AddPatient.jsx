import React, { useEffect } from "react";
import { Outlet, useLocation, useNavigate, Link } from "react-router-dom";
import { CheckCircle2, Circle, ClipboardList, Users } from "lucide-react";
import { useWorkspacePage } from "../../context/WorkspacePages";
import "../patients.css";
import { usePatientForm } from "../../context/PatientFormContext";
import {
  FeatureCard,
  PageHeader,
  RightContextPanel,
  StatusBadge,
} from "../../components/hims";

const AddPatient = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { formData, photoPreview } = usePatientForm();

  useEffect(() => {
    if (location.pathname === "/add-patient") {
      navigate("/add-patient/basic", { replace: true });
    }
  }, [location.pathname, navigate]);

  const steps = [
    {
      id: "basic",
      label: "Basic Info",
      path: "/add-patient/basic",
      complete: Boolean(formData?.FirstName && formData?.Gender),
    },
    {
      id: "contact",
      label: "Contact",
      path: "/add-patient/contact",
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
      complete: Boolean(formData?.PhoneNumber && formData?.EmailID),
    },
    {
      id: "address",
      label: "Address",
      path: "/add-patient/address",
      disabled: formData?.is_main_profile === false,
      badge: formData?.is_main_profile === false ? "Inherited" : null,
      complete: Boolean(formData?.AddressLine1 && formData?.City),
    },
    {
      id: "identification",
      label: "Identification",
      path: "/add-patient/identification",
      complete: Boolean(formData?.GovernmentID || formData?.ABHAID || formData?.InsuranceID),
    },
    {
      id: "medical",
      label: "Medical Info",
      path: "/add-patient/medical",
      complete: Boolean(formData?.Allergies),
    },
  ];

  const currentStepIndex = steps.findIndex((step) =>
    location.pathname.startsWith(step.path)
  );

  const canViewDirectory = useWorkspacePage("/patients");
  const fullName =
    [formData?.FirstName, formData?.LastName].filter(Boolean).join(" ") ||
    "New patient profile";

  return (
    <div className="hxp-split-layout">
      <div className="hxp-split-main">
        <PageHeader
          eyebrow="Patients / Registration"
          title="Register patient"
          subtitle="Create a new patient profile with personal, contact, address, and clinical details"
          actions={
            canViewDirectory && (
              <Link className="hxp-pill-btn is-secondary is-sm" to="/patients">
                <Users size={15} />
                <span>Patient directory</span>
              </Link>
            )
          }
        />

        <div className="pt-panel">
          <nav className="pt-steps" aria-label="Registration steps">
            {steps.map((step, index) => (
              <button
                key={step.id}
                type="button"
                disabled={step.disabled}
                aria-current={currentStepIndex === index ? "step" : undefined}
                onClick={() => navigate(step.path)}
              >
                <span>{index + 1}</span>
                {step.label}
                {step.disabled && <small>Inherited</small>}
              </button>
            ))}
          </nav>

          <label className="pt-step-picker">
            Registration step
            <select
              value={steps[currentStepIndex]?.path || steps[0].path}
              onChange={(e) => navigate(e.target.value)}
            >
              {steps.map((step, index) => (
                <option key={step.id} value={step.path} disabled={step.disabled}>
                  {index + 1} of {steps.length} - {step.label}
                  {step.disabled ? " (inherited)" : ""}
                </option>
              ))}
            </select>
          </label>

          <div className="pt-step-content">
            <Outlet />
          </div>
        </div>
      </div>

      {/* Contextual Right-Side Registration Progress & Live Summary */}
      <RightContextPanel
        title="Intake summary"
        subtitle="Live registration preview"
        footer={
          <FeatureCard
            tone="lavender"
            icon={ClipboardList}
            title="OPD Check-in ready"
            subtitle="After registration, route the patient directly to OPD check-in"
            arrowVariant="up-right"
            to="/opd-checkin"
          />
        }
      >
        <div
          style={{
            padding: "16px",
            borderRadius: "12px",
            background: "#F7F7F9",
            display: "flex",
            alignItems: "center",
            gap: "12px",
          }}
        >
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={fullName}
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "12px",
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                width: "46px",
                height: "46px",
                borderRadius: "12px",
                background: "#A39AF5",
                color: "#161616",
                display: "grid",
                placeItems: "center",
                fontWeight: 700,
                fontSize: "14px",
                flexShrink: 0,
              }}
            >
              {fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((n) => n[0])
                .join("")
                .toUpperCase()}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#161616" }}>
              {fullName}
            </div>
            <div style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
              {formData?.Age ? `${formData.Age} yrs, ` : ""}
              {formData?.Gender || "Gender pending"}
            </div>
            <div style={{ marginTop: "6px" }}>
              <StatusBadge
                label={formData?.is_main_profile === false ? "Family Member" : "Primary Account"}
                tone="lavender"
              />
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gap: "8px" }}>
          {steps.map((step, index) => {
            const active = currentStepIndex === index;
            return (
              <button
                key={step.id}
                type="button"
                disabled={step.disabled}
                onClick={() => navigate(step.path)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "12px",
                  border: active ? "1px solid #111111" : "1px solid #EFEFEF",
                  background: active ? "#FFFFFF" : "#FAFAFC",
                  color: step.disabled ? "#6B6B75" : "#161616",
                  fontSize: "13px",
                  fontWeight: active ? 700 : 500,
                  cursor: step.disabled ? "not-allowed" : "pointer",
                  textAlign: "left",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  {step.complete || step.disabled ? (
                    <CheckCircle2 size={16} color="#16A34A" />
                  ) : (
                    <Circle size={16} color="#CFCFD6" />
                  )}
                  <span>{step.label}</span>
                </span>
                <span style={{ fontSize: "13px", color: "var(--hx-muted)" }}>
                  {step.badge || (active ? "Current" : `Step ${index + 1}`)}
                </span>
              </button>
            );
          })}
        </div>
      </RightContextPanel>
    </div>
  );
};

export default AddPatient;
