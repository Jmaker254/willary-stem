import { ImageResponse } from "next/og";
import { SITE_URL } from "@/lib/site";

// Default share preview (WhatsApp, Facebook, X, LinkedIn…) for every page
// that doesn't set its own. Generated once at build time.
export const alt =
  "Willary STEM — Building Problem-Solvers, Not Certificate Holders. Robotics & coding in Nairobi, Kenya.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  const host = new URL(SITE_URL).host.replace(/^www\./, "");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          color: "#fff",
          background:
            "linear-gradient(120deg, #1618C3 0%, #2A7BEF 50%, #7B1AB7 100%)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 40,
            }}
          >
            🤖
          </div>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Willary STEM</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: -1.5,
              display: "flex",
              flexWrap: "wrap",
            }}
          >
            Building Problem-Solvers,&nbsp;
            <span style={{ color: "#FDB35C" }}>Not Certificate Holders</span>
          </div>
          <div style={{ fontSize: 30, color: "rgba(255,255,255,0.88)" }}>
            Robotics · Coding · Community robot visits — Nairobi, Kenya
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 26,
            color: "rgba(255,255,255,0.85)",
          }}
        >
          <div style={{ display: "flex" }}>{host}</div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              background: "#F99B0B",
              color: "#1a1300",
              fontWeight: 700,
            }}
          >
            Our mission: 1,000 children
          </div>
        </div>
      </div>
    ),
    size,
  );
}
