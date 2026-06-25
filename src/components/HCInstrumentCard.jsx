import { hcTypeColor } from "../data/constants";
import { HCPriceBadge } from "./HCPriceBadge";

export const HCInstrumentCard = ({
  instrument,
  isActive,
  onToggle,
  isRecommended,
  score,
}) => {
  const tc = hcTypeColor(instrument.type);
  const typeIcon =
    instrument.type === "Stock"
      ? "S"
      : instrument.type === "Crypto" || instrument.type === "Index Crypto"
        ? "₿"
        : instrument.type.includes("ETF") || instrument.type === "ETN"
          ? "E"
          : instrument.type.includes("REIT")
            ? "R"
            : "M";

  return (
    <button
      onClick={onToggle}
      className="hc-card-hover"
      aria-label={`${isActive ? 'Remove' : 'Add'} ${instrument.name} (${instrument.ticker})`}
      aria-pressed={isActive}
      style={{
        width: "100%",
        textAlign: "left",
        padding: "18px 18px 14px",
        borderRadius: 18,
        background: isActive
          ? "rgba(13,148,136,0.1)"
          : "rgba(255,255,255,0.025)",
        border: `1.5px solid ${isActive ? "rgba(13,148,136,0.45)" : "rgba(255,255,255,0.06)"}`,
        cursor: "pointer",
        transition: "all 0.2s ease",
        position: "relative",
        boxShadow: isActive ? "0 0 18px rgba(13,148,136,0.12)" : "none",
      }}
    >
      {isRecommended && (
        <div className="hc-recommended-badge">✦ Recommended</div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
          marginBottom: 10,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            flexShrink: 0,
            background: `${tc}18`,
            border: `1.5px solid ${tc}35`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 15,
            fontWeight: 800,
            color: tc,
            fontFamily: "'Inter', sans-serif", 
          }}
        >
          {typeIcon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: isActive ? "#14B8A6" : "#CBD5E1",
              lineHeight: 1.3,
              marginBottom: 3,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {instrument.name}
          </p>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{ fontSize: 10, color: "#64748B", fontFamily: "'Inter', sans-serif" }}
            >
              {instrument.ticker}
            </span>
            <span style={{ fontSize: 10, color: "#334155" }}>·</span>
            <span style={{ fontSize: 10, color: "#475569" }}>
              {instrument.exchange}
            </span>
          </div>
        </div>
        <div
          aria-hidden="true"
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            flexShrink: 0,
            background: isActive
              ? "rgba(13,148,136,0.25)"
              : "rgba(255,255,255,0.05)",
            border: `2px solid ${isActive ? "#0D9488" : "rgba(255,255,255,0.1)"}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 16,
            color: isActive ? "#14B8A6" : "#475569",
            transition: "all 0.18s",
          }}
        >
          {isActive ? "✓" : "+"}
        </div>
      </div>

      <div
        style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 10 }}
      >
        <span
          style={{
            fontSize: 9,
            padding: "3px 8px",
            borderRadius: 999,
            fontWeight: 700,
            background: `${tc}15`,
            color: tc,
            border: `1px solid ${tc}28`,
          }}
        >
          {instrument.type}
        </span>
        {instrument.expenseRatio > 0 && (
          <span
            style={{
              fontSize: 9,
              padding: "3px 8px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.04)",
              color: "#64748B",
              fontWeight: 500,
            }}
          >
            {instrument.expenseRatio}% ER
          </span>
        )}
        {instrument.expenseRatio === 0 && (
          <span
            style={{
              fontSize: 9,
              padding: "3px 8px",
              borderRadius: 999,
              background: "rgba(16,185,129,0.1)",
              color: "#10B981",
              fontWeight: 600,
            }}
          >
            0% fee
          </span>
        )}
        {score !== undefined && (
          <span
            style={{
              fontSize: 9,
              padding: "3px 8px",
              borderRadius: 999,
              fontWeight: 700,
              marginLeft: "auto",
              background:
                score >= 80
                  ? "rgba(16,185,129,0.1)"
                  : score >= 60
                    ? "rgba(245,158,11,0.1)"
                    : "rgba(255,255,255,0.04)",
              color:
                score >= 80
                  ? "#10B981"
                  : score >= 60
                    ? "#F59E0B"
                    : "#64748B",
              border: `1px solid ${score >= 80 ? "rgba(16,185,129,0.25)" : score >= 60 ? "rgba(245,158,11,0.25)" : "rgba(255,255,255,0.08)"}`,
            }}
          >
            Fit: {score}%
          </span>
        )}
      </div>

      <div
        style={{ display: "flex", flexWrap: "wrap", gap: 3, marginBottom: 10 }}
      >
        {instrument.tags?.slice(0, 4).map((tag) => (
          <span
            key={tag}
            style={{
              fontSize: 9,
              padding: "2px 7px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.03)",
              color: "#475569",
            }}
          >
            {tag}
          </span>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: 8,
          borderTop: "1px solid rgba(255,255,255,0.04)",
        }}
      >
        <HCPriceBadge
          ticker={instrument.ticker}
          type={instrument.type}
          currency={instrument.currency}
        />
        <span style={{ fontSize: 9, color: "#334155" }}>
          live
        </span>
      </div>
    </button>
  );
};