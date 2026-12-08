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
        {eyebrow && (
          <div
            style={{
              fontSize: "11.5px",
              fontWeight: 600,
              color: "#969696",
              marginBottom: "4px",
              letterSpacing: "0.02em",
            }}
          >
            {eyebrow}
          </div>
        )}
        <h1
          style={{
            margin: 0,
            fontSize: "clamp(22px, 2.1vw, 28px)",
            fontWeight: 700,
            letterSpacing: "-0.035em",
            lineHeight: 1.2,
            color: "#161616",
          }}
        >
          {greetingPrefix ? (
            <>
              <span style={{ fontWeight: 500 }}>{greetingPrefix} </span>
              <span>{greetingName}</span>
            </>
          ) : (
            title
          )}
        </h1>
        {subtitle && (
          <p
            style={{
              margin: "5px 0 0",
              fontSize: "13px",
              color: "#969696",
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
