import React from "react";

export default function MetricCard({
  icon: Icon,
  label,
  value,
  badge,
  badgeTone = "neutral", // "green" | "lavender" | "danger" | "neutral"
  detail,
  tone = "white", // "white" | "green" | "lavender" | "cream"
  action,
  onClick,
}) {
  const bgMap = {
    white: "#FFFFFF",
    green: "#A6E89B",
    lavender: "#EFEDFE",
    cream: "#F3F4E3",
  };

  const badgeBgMap = {
    green: "#EAF9E7",
    lavender: "#F0EEFE",
    danger: "#FEF2F2",
    neutral: "#F4F4F6",
  };
  const badgeColorMap = {
    green: "#166534",
    lavender: "#4A3FD1",
    danger: "#DC2626",
    neutral: "#5C5C66",
  };

  return (
    <article
      onClick={onClick}
      style={{
        background: bgMap[tone] || "#FFFFFF",
        border: tone === "white" ? "1px solid #EFEFEF" : "1px solid transparent",
        borderRadius: "24px",
        padding: "20px",
        boxShadow: tone === "white" ? "0 2px 10px rgba(13, 11, 22, 0.035)" : "none",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: "12px",
        cursor: onClick ? "pointer" : "default",
        transition: "transform 0.16s ease",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "12px" }}>
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              display: "block",
              fontSize: "12.5px",
              fontWeight: 600,
              color: tone === "white" ? "#969696" : "rgba(22, 22, 22, 0.72)",
            }}
          >
            {label}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
            <strong
              style={{
                fontSize: "30px",
                fontWeight: 700,
                lineHeight: 1.12,
                letterSpacing: "-0.03em",
                color: "#161616",
              }}
            >
              {value ?? "—"}
            </strong>
            {badge && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 9px",
                  borderRadius: "999px",
                  background: tone === "white" ? badgeBgMap[badgeTone] : "rgba(255,255,255,0.68)",
                  color: tone === "white" ? badgeColorMap[badgeTone] : "#161616",
                }}
              >
                {badge}
              </span>
            )}
          </div>
        </div>

        {Icon && (
          <div
            className="hxp-squircle-icon"
            style={{
              background: tone === "white" ? "#F7F7F9" : "rgba(255, 255, 255, 0.72)",
              borderColor: "transparent",
            }}
          >
            <Icon size={19} strokeWidth={1.9} />
          </div>
        )}
      </div>

      {(detail || action) && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            paddingTop: "10px",
            borderTop: "1px solid rgba(22, 22, 22, 0.07)",
            fontSize: "12px",
            color: tone === "white" ? "#969696" : "rgba(22, 22, 22, 0.72)",
          }}
        >
          <span>{detail}</span>
          {action}
        </div>
      )}
    </article>
  );
}
