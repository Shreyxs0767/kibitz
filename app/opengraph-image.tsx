import { ImageResponse } from "next/og";

export const alt = "Kibitz Chess: free, unlimited chess game reviews with Stockfish 19";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The preview shown when someone shares a Kibitz link
export default function OpengraphImage() {
  const squares = Array.from({ length: 64 }, (_, i) => ((i >> 3) + i) % 2 === 0);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#0b0e0c", color: "#eef0f2", padding: 72, alignItems: "center", gap: 64 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 28, color: "#f1cd76", letterSpacing: 4, textTransform: "uppercase" }}>Kibitz Chess</div>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.05, marginTop: 24 }}>Free chess game review</div>
          <div style={{ display: "flex", fontSize: 32, color: "#a9b0aa", marginTop: 28, lineHeight: 1.35 }}>
            Unlimited reviews. Stockfish 19 in your browser. Every move explained.
          </div>
          <div style={{ display: "flex", marginTop: 40, fontSize: 26, color: "#0b0e0c", background: "#f1cd76", borderRadius: 999, padding: "14px 30px", alignSelf: "flex-start" }}>
            No account · No daily limit · Free forever
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 400, height: 400, borderRadius: 20, overflow: "hidden", border: "8px solid #2a2e33" }}>
          {squares.map((light, i) => (
            <div key={i} style={{ width: 48, height: 48, background: light ? "#ece8df" : "#6f9a7f" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
