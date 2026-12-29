import { ImageResponse } from "next/og";

export const alt = "Hrithik M, AI/ML engineer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: "#000", color: "#fff" }}>
        <div style={{ fontSize: 132, fontWeight: 700 }}>Hrithik M</div>
        <div style={{ fontSize: 56, color: "#e4222f" }}>AI/ML engineer</div>
      </div>
    ),
    size,
  );
}
