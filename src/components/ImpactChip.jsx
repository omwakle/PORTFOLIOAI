export const ImpactChip = ({ label, value, delta, unit = "" }) => {
    const positive = delta > 0;
    const neutral = Math.abs(delta) < 0.5;
    const color = neutral
      ? "var(--muted2)"
      : positive
        ? "#10B981"
        : "#EF4444";
    const bg = neutral
      ? "rgba(255,255,255,0.04)"
      : positive
        ? "rgba(16,185,129,0.1)"
        : "rgba(239,68,68,0.1)";
    const border = neutral
      ? "var(--card-border)"
      : positive
        ? "rgba(16,185,129,0.25)"
        : "rgba(239,68,68,0.25)";
    return (
      <div
        style={{
          flex: 1,
          background: bg,
          border: `1px solid ${border}`,
          borderRadius: 12,
          padding: "10px 14px",
        }}
      >
        <p
          style={{
            fontSize: 10,
            color: "var(--muted)",
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            marginBottom: 4,
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: 15,
            fontWeight: 700,
            color,
            fontFamily: "var(--font-display)",
            fontStyle: "italic",
          }}
        >
          {value}
          {unit}{" "}
          {!neutral && (
            <span style={{ fontSize: 11 }}>{positive ? "↑" : "↓"}</span>
          )}
        </p>
      </div>
    );
  };