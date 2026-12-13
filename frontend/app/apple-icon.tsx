import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111214",
          borderRadius: 40,
        }}
      >
        <svg viewBox="0 0 32 32" width="128" height="128">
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
    ),
    { ...size },
  );
}
