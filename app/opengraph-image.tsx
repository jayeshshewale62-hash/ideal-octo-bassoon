import { ImageResponse } from "next/og";

export const alt = "dontletitdie.lol — 60 minutes. One clock. Don't let it die.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 50% 50%, #0f3d2e 0%, #05070D 60%)",
          color: "white",
          fontFamily: "monospace",
        }}
      >
        <div style={{ fontSize: 40, color: "#94a3b8", display: "flex" }}>DONTLETITDIE.LOL</div>
        <div style={{ fontSize: 200, fontWeight: 800, color: "#d1fae5", textShadow: "0 0 60px #10B981", display: "flex" }}>
          59:59.9
        </div>
        <div style={{ fontSize: 40, color: "#e2e8f0", display: "flex" }}>60 minutes. One clock. Don&apos;t let it die.</div>
      </div>
    ),
    size,
  );
}
