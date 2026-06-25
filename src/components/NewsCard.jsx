const SENTIMENT_STYLES = {
    positive: { bg: "rgba(16,185,129,0.08)", border: "rgba(16,185,129,0.25)", color: "#10B981", label: "Bullish" },
    negative: { bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)", color: "#EF4444", label: "Bearish" },
    neutral:  { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.08)", color: "#64748B", label: "Neutral" },
  };
  
  const timeAgo = (dateStr) => {
    if (!dateStr) return "";
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };
  
  export const NewsCard = ({ article, compact = false }) => {
    const sentLabel = article.sentimentLabel || "neutral";
    const style = SENTIMENT_STYLES[sentLabel];
  
    if (compact) {
      return (
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex",
            gap: 10,
            padding: "10px 12px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.02)",
            border: "1px solid rgba(255,255,255,0.06)",
            textDecoration: "none",
            transition: "all 0.15s",
            cursor: "pointer",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = "rgba(13,148,136,0.3)";
            e.currentTarget.style.background = "rgba(255,255,255,0.04)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)";
            e.currentTarget.style.background = "rgba(255,255,255,0.02)";
          }}
        >
          {/* Sentiment dot */}
          <div style={{
            width: 8, height: 8, borderRadius: "50%",
            background: style.color, flexShrink: 0, marginTop: 5,
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{
              fontSize: 12, fontWeight: 500, color: "var(--text)",
              lineHeight: 1.4, marginBottom: 4,
              display: "-webkit-box", WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical", overflow: "hidden",
            }}>
              {article.title}
            </p>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>{article.source}</span>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>·</span>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>{timeAgo(article.publishedAt)}</span>
              <span style={{
                fontSize: 9, padding: "1px 6px", borderRadius: 999,
                background: style.bg, border: `1px solid ${style.border}`,
                color: style.color, fontWeight: 600, marginLeft: "auto",
              }}>
                {style.label}
              </span>
            </div>
          </div>
        </a>
      );
    }
  
    return (
      <a
        href={article.url}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: "block",
          padding: "16px",
          borderRadius: 16,
          background: "rgba(255,255,255,0.02)",
          border: `1px solid ${style.border}`,
          textDecoration: "none",
          transition: "all 0.15s",
          cursor: "pointer",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "rgba(255,255,255,0.04)";
          e.currentTarget.style.transform = "translateY(-1px)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "rgba(255,255,255,0.02)";
          e.currentTarget.style.transform = "none";
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          {article.imageUrl && (
            <img
              src={article.imageUrl}
              alt=""
              style={{
                width: 64, height: 48, borderRadius: 8,
                objectFit: "cover", flexShrink: 0,
                background: "rgba(255,255,255,0.05)",
              }}
              onError={(e) => { e.target.style.display = "none"; }}
            />
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{
              fontSize: 13, fontWeight: 600, color: "var(--text)",
              lineHeight: 1.4, marginBottom: 6,
              display: "-webkit-box", WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical", overflow: "hidden",
            }}>
              {article.title}
            </p>
            {article.description && (
              <p style={{
                fontSize: 11, color: "var(--muted2)", lineHeight: 1.5,
                marginBottom: 8,
                display: "-webkit-box", WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical", overflow: "hidden",
              }}>
                {article.description}
              </p>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 500 }}>{article.source}</span>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>·</span>
              <span style={{ fontSize: 10, color: "var(--muted)" }}>{timeAgo(article.publishedAt)}</span>
              <span style={{
                fontSize: 9, padding: "2px 8px", borderRadius: 999,
                background: style.bg, border: `1px solid ${style.border}`,
                color: style.color, fontWeight: 700,
              }}>
                {style.label} {article.sentiment != null ? `(${article.sentiment > 0 ? "+" : ""}${article.sentiment.toFixed(2)})` : ""}
              </span>
              {article.relevantSymbols?.slice(0, 3).map((s) => (
                <span key={s.symbol} style={{
                  fontSize: 9, padding: "2px 6px", borderRadius: 999,
                  background: "rgba(255,255,255,0.04)", color: "var(--muted)",
                  fontFamily: "monospace",
                }}>
                  {s.symbol}
                </span>
              ))}
            </div>
          </div>
        </div>
      </a>
    );
  };
  
  // Loading skeleton for news
  export const NewsCardSkeleton = ({ count = 3 }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ display: "flex", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="skeleton" style={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, marginTop: 5 }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton" style={{ height: 12, width: "90%", marginBottom: 6 }} />
            <div className="skeleton" style={{ height: 10, width: "60%" }} />
          </div>
        </div>
      ))}
    </div>
  );