import React from "react";

export default function SurfacePanel({
  title,
  subtitle,
  right,
  children,
  compact = false,
  className = "",
  style,
}) {
  return (
    <section
      className={`hxp-panel ${compact ? "hxp-panel-compact" : ""} ${className}`.trim()}
      style={style}
    >
      {(title || subtitle || right) && (
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "18px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            {title && (
              <h2
                style={{
                  margin: 0,
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#161616",
                  letterSpacing: "-0.02em",
                }}
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p
                style={{
                  margin: "3px 0 0",
                  fontSize: "12.5px",
                  color: "#969696",
                }}
              >
                {subtitle}
              </p>
            )}
          </div>
          {right && <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>{right}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
