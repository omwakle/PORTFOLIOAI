import { useState, useEffect } from "react";

async function fetchHCLivePrice(ticker, type) {
  try {
    // Crypto — use CoinGecko proxy
    if (type === "Crypto" || type === "Index Crypto") {
      const id = [
        "bitcoin",
        "ethereum",
        "solana",
        "ripple",
        "polkadot",
        "matic-network",
      ].includes(ticker.toLowerCase())
        ? ticker.toLowerCase()
        : "bitcoin";

      const res = await fetch(`/api/crypto-price/${id}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return null;
      return res.json();
    }

    // Stocks/ETFs — use Yahoo Finance proxy
    if (ticker && !ticker.startsWith("0P")) {
      const res = await fetch(`/api/quote/${encodeURIComponent(ticker)}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      return res.json();
    }
  } catch {
    /* silently fallback */
  }
  return null;
}

export const HCPriceBadge = ({ ticker, type, currency }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchHCLivePrice(ticker, type).then((d) => {
      if (!cancelled) {
        setData(d);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ticker, type]);

  const sym =
    currency === "INR" ? "₹" : currency === "AED" ? "د.إ" : "$";

  if (loading)
    return (
      <span style={{ fontSize: 10, color: "#475569" }}>fetching…</span>
    );
  if (!data)
    return <span style={{ fontSize: 10, color: "#334155" }}>—</span>;

  const up = parseFloat(data.change1d) >= 0;
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: "#CBD5E1" }}>
        {sym}
        {data.price?.toLocaleString(undefined, {
          maximumFractionDigits: 2,
        })}
      </span>
      {data.change1d && (
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: up ? "#10B981" : "#EF4444",
          }}
        >
          {up ? "▲" : "▼"}
          {Math.abs(parseFloat(data.change1d))}%
        </span>
      )}
    </span>
  );
};