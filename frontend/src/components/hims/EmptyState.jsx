import React from "react";

export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div
      className="hx-empty"
      style={{
        padding: "40px 20px",
        textAlign: "center",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      {Icon && (
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "12px",
            background: "#F7F7F9",
            color: "#5C5C66",
            display: "grid",
            placeItems: "center",
          }}
        >
          <Icon size={22} />
        </div>
      )}
      {title && (
        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#161616" }}>{title}</h3>
      )}
      {description && (
        <p style={{ margin: 0, fontSize: "13px", color: "#6B6B75", maxWidth: "360px" }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: "6px" }}>{action}</div>}
    </div>
  );
}
