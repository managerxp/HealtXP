import React from "react";
import { AlertTriangle, BedDouble, Droplets, Phone, User } from "lucide-react";
import StatusBadge from "./StatusBadge";

export default function PatientBanner({
  name,
  umr,
  age,
  gender,
  bloodGroup,
  phone,
  wardBed,
  visitId,
  status,
  allergies,
  photoUrl,
  actions,
  meta = [],
}) {
  const initials = (name || "PT")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <section className="hxp-patient-banner" aria-label="Selected patient information">
      <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0, flexWrap: "wrap" }}>
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={name || "Patient"}
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "16px",
              objectFit: "cover",
              border: "1px solid #E5E5E5",
            }}
          />
        ) : (
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "16px",
              background: "#F0EEFE",
              color: "#4A3FD1",
              display: "grid",
              placeItems: "center",
              fontSize: "15px",
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {initials || <User size={20} />}
          </div>
        )}

        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <strong style={{ fontSize: "16px", fontWeight: 700, color: "#161616" }}>
              {name || "Unnamed Patient"}
            </strong>
            {umr && (
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 600,
                  padding: "2px 9px",
                  borderRadius: "999px",
                  background: "#F7F7F9",
                  color: "#5C5C66",
                }}
              >
                UMR: {umr}
              </span>
            )}
            {visitId && (
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 600,
                  padding: "2px 9px",
                  borderRadius: "999px",
                  background: "#F0EEFE",
                  color: "#4A3FD1",
                }}
              >
                Visit: {visitId}
              </span>
            )}
            {status && <StatusBadge label={status} />}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              flexWrap: "wrap",
              marginTop: "5px",
              fontSize: "12.5px",
              color: "#666670",
            }}
          >
            {(age !== undefined && age !== null && age !== "") && <span>{age} yrs</span>}
            {gender && <span>{gender}</span>}
            {bloodGroup && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Droplets size={13} color="#DC2626" />
                {bloodGroup}
              </span>
            )}
            {phone && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Phone size={13} color="#969696" />
                {phone}
              </span>
            )}
            {wardBed && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <BedDouble size={13} color="#4A3FD1" />
                {wardBed}
              </span>
            )}
            {meta.map((item, idx) => (
              <span key={idx}>{item}</span>
            ))}
          </div>

          {allergies && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                marginTop: "6px",
                padding: "3px 10px",
                borderRadius: "999px",
                background: "#FEF2F2",
                color: "#DC2626",
                fontSize: "11.5px",
                fontWeight: 600,
              }}
            >
              <AlertTriangle size={12} />
              Allergies: {allergies}
            </div>
          )}
        </div>
      </div>

      {actions && (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {actions}
        </div>
      )}
    </section>
  );
}
