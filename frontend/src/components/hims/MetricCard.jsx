import React from "react";

// A flat figure: label, number, one line of context. No tinted fill, icon tile or shadow,
// so a row of these reads as a summary strip rather than a row of widgets.
const badgeColor = {
  green: "var(--hxp-green-ink)",
  lavender: "var(--hx-accent-ink)",
  danger: "var(--hx-danger)",
  neutral: "var(--hx-ink-2)",
};

export default function MetricCard({
  label,
  value,
  badge,
  badgeTone = "neutral", // "green" | "lavender" | "danger" | "neutral"
  detail,
  action,
  onClick,
}) {
  const Root = onClick ? "button" : "div";
  return (
    <Root
      type={onClick ? "button" : undefined}
      onClick={onClick}
      style={{
        display: "block",
        width: "100%",
        textAlign: "left",
        font: "inherit",
        background: "transparent",
        border: 0,
        borderTop: "2px solid var(--hx-line)",
        padding: "12px 0 4px",
        cursor: onClick ? "pointer" : "default",
      }}
    >
      <span
        style={{
          display: "block",
          fontSize: "var(--hx-text-sm)",
          fontWeight: 600,
          color: "var(--hx-muted)",
        }}
      >
        {label}
      </span>
      <span style={{ display: "flex", alignItems: "baseline", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
        <strong style={{ fontSize: "28px", fontWeight: 700, lineHeight: 1.15, fontVariantNumeric: "tabular-nums", color: "var(--hx-ink)" }}>
          {value ?? "—"}
        </strong>
        {badge && (
          <span style={{ fontSize: "var(--hx-text-xs)", fontWeight: 600, color: badgeColor[badgeTone] || badgeColor.neutral }}>{badge}</span>
        )}
      </span>
      {(detail || action) && (
        <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "2px", fontSize: "var(--hx-text-sm)", color: "var(--hx-ink-2)" }}>
          <span>{detail}</span>
          {action}
        </span>
      )}
    </Root>
  );
}
