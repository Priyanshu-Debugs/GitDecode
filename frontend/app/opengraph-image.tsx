import { ImageResponse } from "next/og";

export const alt =
  "GitDecode — Codebase Explainer & Understanding Platform";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const TAGS = [
  "Codebase Explainer",
  "AST Knowledge Graph",
  "Blast Radius",
  "10 Languages",
];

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
          padding: "64px 72px",
          backgroundColor: "#062314",
          backgroundImage:
            "radial-gradient(circle at 82% 20%, rgba(77,234,156,0.22) 0%, rgba(17,141,79,0.16) 28%, rgba(6,35,20,0) 64%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
          border: "1px solid rgba(77,234,156,0.22)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 4,
                backgroundColor: "#4DEA9C",
                color: "#062314",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 700,
              }}
            >
              G
            </div>
            <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.8 }}>
              GitDecode
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 14px",
              borderRadius: 2,
              border: "1px dashed rgba(77,234,156,0.45)",
              backgroundColor: "rgba(255,255,255,0.05)",
              color: "#86F2BD",
              fontSize: 20,
            }}
          >
            gitdecode.app
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div
            style={{
              fontSize: 64,
              lineHeight: 1.08,
              fontWeight: 600,
              letterSpacing: -2,
              maxWidth: 960,
            }}
          >
            Understand any codebase in minutes.
          </div>
          <div
            style={{
              fontSize: 27,
              lineHeight: 1.4,
              color: "rgba(255,255,255,0.76)",
              maxWidth: 900,
            }}
          >
            Deterministic Tree-sitter AST graphs, interactive architecture
            diagrams, blast radius maps, and cited answers.
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {TAGS.map((tag) => (
            <div
              key={tag}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 18px",
                borderRadius: 2,
                border: "1px solid rgba(77,234,156,0.35)",
                backgroundColor: "rgba(17,141,79,0.22)",
                color: "#86F2BD",
                fontSize: 20,
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
