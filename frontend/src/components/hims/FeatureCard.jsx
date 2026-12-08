import React from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function FeatureCard({
  tone = "green", // "green" | "lavender" | "cream"
  icon: Icon,
  avatarSrc,
  avatarName,
  title,
  subtitle,
  tag,
  to,
  onClick,
  arrowVariant = "right", // "right" | "up-right"
  style,
}) {
  const navigate = useNavigate();
  const toneClass =
    tone === "lavender" ? "is-lavender" : tone === "cream" ? "is-cream" : "is-green";

  const handleAction = () => {
    if (onClick) onClick();
    else if (to) navigate(to);
  };

  const ArrowIcon = arrowVariant === "up-right" ? ArrowUpRight : ArrowRight;

  return (
    <article
      className={`hxp-feature-card ${toneClass}`}
      style={{ cursor: to || onClick ? "pointer" : "default", ...style }}
      onClick={to || onClick ? handleAction : undefined}
    >
      {/* Subtle decorative arc / dot pattern matching primary reference */}
      {tone === "cream" ? (
        <svg className="hxp-feature-card-arc" viewBox="0 0 320 200" fill="none" aria-hidden="true">
          <defs>
            <pattern id="hxp-dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.3" fill="#B5B796" />
            </pattern>
          </defs>
          <rect width="320" height="200" fill="url(#hxp-dots)" />
        </svg>
      ) : (
        <svg className="hxp-feature-card-arc" viewBox="0 0 320 220" fill="none" aria-hidden="true">
          <circle cx="235" cy="190" r="115" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="245" cy="205" r="150" stroke="#FFFFFF" strokeWidth="1.2" />
        </svg>
      )}

      <div style={{ position: "relative", zIndex: 1 }}>
        {(Icon || avatarSrc || avatarName) && (
          <div style={{ marginBottom: "18px" }}>
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={avatarName || ""}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "2px solid rgba(255,255,255,0.85)",
                }}
              />
            ) : avatarName ? (
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: "#FFFFFF",
                  color: "#161616",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                {avatarName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()}
              </div>
            ) : (
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: "#FFFFFF",
                  color: "#161616",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Icon size={18} strokeWidth={2} />
              </div>
            )}
          </div>
        )}

        {tone === "cream" && tag && (
          <div
            style={{
              fontSize: "10.5px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#6A6B56",
              marginBottom: "14px",
            }}
          >
            {tag}
          </div>
        )}

        <h3
          style={{
            margin: 0,
            fontSize: "17px",
            fontWeight: 700,
            lineHeight: 1.28,
            letterSpacing: "-0.02em",
            color: "#161616",
          }}
        >
          {title}
        </h3>
        {subtitle && (
          <p
            style={{
              margin: "6px 0 0",
              fontSize: "12.5px",
              lineHeight: 1.45,
              color: "rgba(22, 22, 22, 0.72)",
            }}
          >
            {subtitle}
          </p>
        )}
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "12px",
          marginTop: "18px",
        }}
      >
        <span
          style={{
            fontSize: "10.5px",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "rgba(22, 22, 22, 0.65)",
          }}
        >
          {tone !== "cream" ? tag || "" : ""}
        </span>
        {(to || onClick) && (
          <button
            type="button"
            className="hxp-circle-btn"
            aria-label={title || "Open"}
            onClick={(e) => {
              e.stopPropagation();
              handleAction();
            }}
          >
            <ArrowIcon size={17} strokeWidth={2.1} />
          </button>
        )}
      </div>
    </article>
  );
}
