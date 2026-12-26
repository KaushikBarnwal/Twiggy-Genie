import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Twiggy Genie — Order food from any AI assistant, safely";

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
          padding: "72px",
          background:
            "linear-gradient(135deg, #0f172a 0%, #1e293b 65%, #7c2d12 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #fb923c, #ea580c)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 800,
            }}
          >
            T
          </div>
          <div style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Twiggy Genie
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "900px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Order food from any AI assistant—safely, every time.
          </div>
          <div style={{ fontSize: "26px", color: "#cbd5e1", lineHeight: 1.35 }}>
            Open MCP server + streaming web agent with diet, allergy, budget &
            confirmation checks enforced in code.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "16px",
            fontSize: "20px",
            color: "#fdba74",
            fontWeight: 600,
          }}
        >
          <span>31/31 Clean Evals</span>
          <span>•</span>
          <span>0 Safety Violations</span>
          <span>•</span>
          <span>120 Restaurants · 3,000 Dishes</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
