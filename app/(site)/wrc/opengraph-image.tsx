import { ImageResponse } from "next/og";

// Share preview for /wrc — what sponsors see when the link is sent on WhatsApp.
export const alt =
  "WRC Edition II — Willary Robotics Competition Nairobi · Saturday 13 March 2027";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "60px 72px",
          color: "#fff",
          background: "linear-gradient(120deg, #1618C3 0%, #2A7BEF 50%, #7B1AB7 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              background: "rgba(255,196,0,0.2)",
              border: "2px solid rgba(255,196,0,0.6)",
              color: "#ffe27a",
              fontSize: 26,
              letterSpacing: 2,
            }}
          >
            WRC EDITION II
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,0.85)" }}>
            Willary Robotics Competition Nairobi
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "flex", flexWrap: "wrap", fontSize: 66, lineHeight: 1.08, letterSpacing: -1 }}>
            Engineering Sustainable Cities&nbsp;
            <span style={{ color: "#FDB35C" }}>Through Robotics and AI</span>
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "rgba(255,255,255,0.9)" }}>
            1,000 learners · primary to university · robots for real city problems
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 28 }}>
          <div style={{ display: "flex", color: "rgba(255,255,255,0.9)" }}>
            Saturday 13 March 2027 · Nairobi
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 999,
              background: "#F99B0B",
              color: "#1a1300",
            }}
          >
            Sponsors & venue partner wanted
          </div>
        </div>
      </div>
    ),
    size,
  );
}
