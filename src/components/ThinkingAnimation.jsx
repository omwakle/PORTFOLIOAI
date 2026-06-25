import { useState, useEffect } from "react";

const PHRASES = [
  "Analysing portfolio…",
  "Crunching the numbers…",
  "Reading the market…",
  "Checking allocations…",
  "Thinking it through…",
];

export const ThinkingAnimation = ({ compact = false }) => {
  const [phraseIdx, setPhraseIdx] = useState(0);
  useEffect(() => {
    const t = setInterval(
      () => setPhraseIdx((i) => (i + 1) % PHRASES.length),
      1800
    );
    return () => clearInterval(t);
  }, []);

  if (compact) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            marginBottom: 4,
          }}
        >
          <div
            style={{
              width: 20,
              height: 20,
              flexShrink: 0,
              position: "relative",
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              style={{ animation: "spin 1s linear infinite", position: "absolute" }}
            >
              <circle cx="10" cy="10" r="8" fill="none" stroke="rgba(13,148,136,0.15)" strokeWidth="2" />
              <path d="M 10 2 A 8 8 0 0 1 18 10" fill="none" stroke="var(--teal)" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <span
            style={{
              fontSize: 12,
              color: "var(--teal)",
              fontWeight: 500,
              animation: "fadePhrase 0.4s ease",
            }}
          >
            {PHRASES[phraseIdx]}
          </span>
        </div>
        {[100, 85, 60].map((w, i) => (
          <div key={i} className="skeleton" style={{ height: 13, width: `${w}%` }} />
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "32px 0 24px",
        gap: 24,
      }}
    >
      <div style={{ position: "relative", width: 64, height: 64 }}>
        <svg width="64" height="64" viewBox="0 0 64 64" style={{ position: "absolute", animation: "spin 2.4s linear infinite" }}>
          <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(13,148,136,0.12)" strokeWidth="1.5" />
          <path d="M 32 4 A 28 28 0 0 1 60 32" fill="none" stroke="rgba(13,148,136,0.5)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <svg width="64" height="64" viewBox="0 0 64 64" style={{ position: "absolute", animation: "spinReverse 1.6s linear infinite" }}>
          <circle cx="32" cy="32" r="20" fill="none" stroke="rgba(14,165,233,0.1)" strokeWidth="1.5" />
          <path d="M 32 12 A 20 20 0 0 1 52 32" fill="none" stroke="rgba(14,165,233,0.5)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
            animation: "pulse 2s ease infinite",
          }}
        >
          ✦
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <p
          key={phraseIdx}
          style={{
            fontSize: 14,
            color: "var(--teal)",
            fontWeight: 600,
            animation: "fadePhrase 0.4s ease",
          }}
        >
          {PHRASES[phraseIdx]}
        </p>
        <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
          via AWS Bedrock
        </p>
      </div>
      <div
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {[100, 92, 100, 78, 100, 55].map((w, i) => (
          <div
            key={i}
            className="skeleton"
            style={{
              height: 13,
              width: `${w}%`,
              animationDelay: `${i * 0.08}s`,
            }}
          />
        ))}
      </div>
    </div>
  );
};