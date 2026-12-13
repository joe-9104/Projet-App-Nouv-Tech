import { ImageResponse } from "next/og";

export const alt = "Athenia — Academic Intelligence Platform";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#111214",
          color: "#FFFFFF",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              background: "#1C1E24",
              border: "1px solid rgba(245,185,27,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg viewBox="0 0 32 32" width="36" height="36">
              <path
                d="M9.5 23.5 16 8.5l6.5 15"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="16" cy="19" r="2.3" fill="#F5B91B" />
            </svg>
          </div>
          <span
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.24em",
              textTransform: "uppercase",
              color: "#FFFFFF",
            }}
          >
            ATHENIA
          </span>
        </div>

        {/* Main headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, maxWidth: 960 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 16,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#F5B91B",
            }}
          >
            Academic Intelligence Platform
          </div>
          <div
            style={{
              fontSize: 58,
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
            }}
          >
            Your knowledge. Your pace. Your intelligence.
          </div>
          <div style={{ fontSize: 24, lineHeight: 1.45, color: "rgba(255,255,255,0.72)" }}>
            Grounded PDF citations, AI study workspace, adaptive quizzes, and a 4-state learner model.
          </div>
        </div>

        {/* Bottom gold accent bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.12)",
            paddingTop: 22,
            fontSize: 16,
            color: "rgba(255,255,255,0.55)",
          }}
        >
          <span>Every answer, traced back to the page it came from.</span>
          <span style={{ color: "#F5B91B" }}>athenia</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
