import React from "react";

const TONE_MAP = {
  success: "is-success",
  completed: "is-success",
  active: "is-success",
  available: "is-success",
  paid: "is-success",
  admitted: "is-success",
  verified: "is-success",

  lavender: "is-lavender",
  info: "is-lavender",
  reserved: "is-lavender",
  "in consultation": "is-lavender",
  "in process": "is-lavender",
  in_progress: "is-lavender",
  "discharge planned": "is-lavender",

  warning: "is-warning",
  pending: "is-warning",
  "pending collection": "is-warning",
  waiting: "is-warning",
  cleaning: "is-warning",
  urgent: "is-warning",
  partial: "is-warning",

  danger: "is-danger",
  occupied: "is-danger",
  unpaid: "is-danger",
  cancelled: "is-danger",
  rejected: "is-danger",
  stat: "is-danger",
  critical: "is-danger",
  emergency: "is-danger",
};

export default function StatusBadge({ label, tone, style }) {
  const normalized = String(tone || label || "").trim().toLowerCase();
  const cls = TONE_MAP[normalized] || "is-neutral";
  return (
    <span className={`hxp-status-pill ${cls}`} style={style}>
      {label}
    </span>
  );
}
