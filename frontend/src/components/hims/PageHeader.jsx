import React from "react";

export default function PageHeader({
  eyebrow,
  title,
  greetingPrefix,
  greetingName,
  subtitle,
  actions,
  style,
}) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
        flexWrap: "wrap",
        ...style,
      }}
    >
      <div style={{ minWidth: 0 }}>
        {/* eyebrow is accepted but not shown: the top bar already carries the breadcrumb */}
        <h1
          style={{
            margin: 0,
            fontSize: "clamp(22px, 2.1vw, 28px)",
            fontWeight: 700,
            lineHeight: 1.2,
            color: "#161616",
          }}
        >
          {greetingPrefix ? (
            <>
              {greetingPrefix}{" "}
              {greetingName}
            </>
          ) : (
            title
          )}
        </h1>
        {subtitle && (
          <p
            style={{
              margin: "5px 0 0",
              fontSize: "var(--hx-text-sm)",
              color: "#6B6B75",
            }}
          >
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {actions}
        </div>
      )}
    </header>
  );
}
