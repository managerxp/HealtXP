import React from "react";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function RightContextPanel({ children, quickActions, title, subtitle, footer }) {
  const navigate = useNavigate();

  return (
    <aside className="hxp-right-panel">
      {(title || subtitle) && (
        <div>
          {title && (
            <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#161616" }}>
              {title}
            </h2>
          )}
          {subtitle && (
            <p style={{ margin: "3px 0 0", fontSize: "13px", color: "var(--hx-muted)" }}>{subtitle}</p>
          )}
        </div>
      )}

      {children}

      {Array.isArray(quickActions) && quickActions.length > 0 && (
        <div>
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: "13px",
              fontWeight: 700,
              color: "#161616",
            }}
          >
            Quick actions
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.label}
                  type="button"
                  onClick={() => (act.onClick ? act.onClick() : act.to && navigate(act.to))}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                    width: "100%",
                    padding: "11px 14px",
                    borderRadius: "12px",
                    border: act.primary ? "1px solid #111111" : "1px solid #EFEFEF",
                    background: act.primary ? "#111111" : "#F7F7F9",
                    color: act.primary ? "#FFFFFF" : "#161616",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    {Icon && <Icon size={16} strokeWidth={2} />}
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {act.label}
                    </span>
                  </span>
                  <ChevronRight size={15} opacity={0.7} />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {footer}
    </aside>
  );
}
