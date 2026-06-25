import { useState, useEffect, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useClaudeAI } from "../hooks/useClaudeAI";
import { buildPrompt } from "../lib/prompts";
import { parseAIResponse } from "../utils/parseAIResponse";
import { generateFollowUpQuestions } from "../utils/followups";
import { CustomTooltip } from "../components/CustomTooltip";
import { ThinkingAnimation } from "../components/ThinkingAnimation";
import { MarkdownText } from "../components/MarkdownText";
import { FollowUpQuestions } from "../components/FollowUpQuestions";
import { FALLBACK_STATS, FALLBACK_HISTORY } from "../data/constants";
import { formatValue } from "../utils/formatting";
import { useMarketNews, getTickersForAsset } from "../hooks/useMarketNews";
import { NewsCard, NewsCardSkeleton } from "../components/NewsCard";

export const AssetDetailScreen = ({ asset, customer, assetData, onBack, onRebalance }) => {
  const [period, setPeriod] = useState("1Y");
  const { ask, loading, error, response } = useClaudeAI({ initialLoading: true });

  const stats = (assetData?.assetStats?.[asset.class]) || FALLBACK_STATS;
  const assetHistory = assetData?.historicalData?.[asset.class] || {};
  const lineData = (assetHistory[period] || FALLBACK_HISTORY[period] || FALLBACK_HISTORY["1Y"]);
  const funds = (assetData?.composition?.[asset.class]) || [
    { name: `${asset.class} Index Fund A`, type: "Index", pct: Math.round(asset.pct * 0.55), reasoning: "Low-cost passive exposure, tracks benchmark with minimal tracking error." },
    { name: `${asset.class} Active Fund B`, type: "Active", pct: Math.round(asset.pct * 0.45), reasoning: "Actively managed with strong alpha generation over the last 5 years." },
  ];

  // ── Follow-up state ──────────────────────────────────────────────────────
  const [apiFallbackFollowUps, setApiFallbackFollowUps] = useState([]);
  const [apiFetchDone, setApiFetchDone] = useState(false);
  const [currentAssetQuestion, setCurrentAssetQuestion] = useState("Why This Fund?");
  const [assetNavHistory, setAssetNavHistory] = useState([]);
  const [assetRestoredResponse, setAssetRestoredResponse] = useState(null);
  const [restoredFollowUps, setRestoredFollowUps] = useState(null);

  const { ask: askFollowUp, loading: followUpLoading, response: followUpResponse, clear: clearFollowUp } = useClaudeAI({});

  // ── Follow-up state for follow-up responses ──────────────────────────────
  const [fuApiFallback, setFuApiFallback] = useState([]);
  const [fuApiFetchDone, setFuApiFetchDone] = useState(false);

  const assetTickers = getTickersForAsset(asset.class);
  const { articles: assetNews, loading: assetNewsLoading } = useMarketNews(assetTickers, 5);

  // ── Fire initial AI request ──────────────────────────────────────────────
  useEffect(() => {
    const assetWithStats = { ...asset, stats };
    ask(buildPrompt("Why This Fund?", customer, null, assetWithStats));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Parse initial response ───────────────────────────────────────────────
  const initialParsed = useMemo(() => {
    if (!response) return { text: null, followUps: [] };
    return parseAIResponse(response);
  }, [response]);

  const initialEmbedded = useMemo(
    () => (initialParsed.followUps.length > 0 ? initialParsed.followUps : null),
    [initialParsed.followUps]
  );

  // Fetch fallback follow-ups for initial response (only if no embedded)
  useEffect(() => {
    if (!initialParsed.text || loading) return;
    if (initialEmbedded) return;

    let cancelled = false;
    generateFollowUpQuestions(initialParsed.text, "Why This Fund? for " + asset.class, customer)
      .then(qs => { if (!cancelled) setApiFallbackFollowUps(qs); })
      .catch(() => {
        if (!cancelled) setApiFallbackFollowUps([
          "How does this fit my risk profile?",
          "What are the fees for this asset?",
          "When should I rebalance this holding?",
        ]);
      })
      .finally(() => { if (!cancelled) setApiFetchDone(true); });

    return () => { cancelled = true; };
  }, [initialParsed.text, loading, initialEmbedded]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Parse follow-up response ─────────────────────────────────────────────
  const followUpParsed = useMemo(() => {
    if (!followUpResponse) return { text: null, followUps: [] };
    return parseAIResponse(followUpResponse);
  }, [followUpResponse]);

  const fuEmbedded = useMemo(
    () => (followUpParsed.followUps.length > 0 ? followUpParsed.followUps : null),
    [followUpParsed.followUps]
  );

  // Fetch fallback follow-ups for follow-up response (only if no embedded)
  useEffect(() => {
    if (!followUpParsed.text || followUpLoading) return;
    if (assetRestoredResponse) return;
    if (fuEmbedded) return;

    let cancelled = false;
    generateFollowUpQuestions(followUpParsed.text, currentAssetQuestion, customer)
      .then(qs => { if (!cancelled) setFuApiFallback(qs); })
      .catch(() => {
        if (!cancelled) setFuApiFallback([
          "Tell me more.",
          "What are the tax implications?",
          "How does this compare to alternatives?",
        ]);
      })
      .finally(() => { if (!cancelled) setFuApiFetchDone(true); });

    return () => { cancelled = true; };
  }, [followUpParsed.text, followUpLoading, fuEmbedded]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Resolve which follow-ups to display ──────────────────────────────────
  const isShowingFollowUp = !!followUpParsed.text || followUpLoading;
  const isShowingRestored = !!assetRestoredResponse;

  const displayFollowUps = (() => {
    if (isShowingRestored) return restoredFollowUps || [];
    if (isShowingFollowUp) return fuEmbedded || fuApiFallback;
    return initialEmbedded || apiFallbackFollowUps;
  })();

  const displayFollowUpsLoading = (() => {
    if (isShowingRestored) return false;
    if (isShowingFollowUp) {
      const needsFuApi = !fuEmbedded;
      return needsFuApi && !fuApiFetchDone && !!followUpParsed.text && !followUpLoading;
    }
    const needsInitialApi = !initialEmbedded;
    return needsInitialApi && !apiFetchDone && !!initialParsed.text && !loading;
  })();

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleAssetFollowUp = (question) => {
    const currentResponse = assetRestoredResponse || followUpParsed.text || initialParsed.text;
    if (currentResponse) {
      setAssetNavHistory(prev => [...prev, {
        question: currentAssetQuestion,
        response: currentResponse,
        followUps: displayFollowUps,
      }]);
    }
    setCurrentAssetQuestion(question);
    setAssetRestoredResponse(null);
    setRestoredFollowUps(null);
    setFuApiFallback([]);
    setFuApiFetchDone(false);
    clearFollowUp();
    const assetWithStats = { ...asset, stats };
    const prompt = buildPrompt(question, customer, null, assetWithStats, assetNavHistory);
    askFollowUp(prompt || `Answer this investor question about their ${asset.class} holding: "${question}"`);
  };

  const handleAssetBack = () => {
    if (assetNavHistory.length === 0) return;
    const prev = assetNavHistory[assetNavHistory.length - 1];
    setAssetNavHistory(h => h.slice(0, -1));
    setCurrentAssetQuestion(prev.question);
    setAssetRestoredResponse(prev.response);
    setRestoredFollowUps(prev.followUps);
    setFuApiFallback([]);
    setFuApiFetchDone(false);
    clearFollowUp();
  };

  const activeDisplayResponse = assetRestoredResponse || followUpParsed.text || initialParsed.text;
  const activeLoading = !assetRestoredResponse && (followUpLoading || (loading && !followUpParsed.text && !initialParsed.text));

  return (
    <div className="screen mesh-bg" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* ── Header ── */}
      <div style={{ padding: "20px 36px", borderBottom: "1px solid var(--card-border)", display: "flex", alignItems: "center", gap: 20, flexShrink: 0 }}>
        <button className="back-btn" onClick={onBack} aria-label="Go back to dashboard">← Back</button>
        <div style={{ width: 2, height: 32, background: "var(--card-border)" }} />
        <div style={{ width: 12, height: 12, borderRadius: 3, background: asset.color }} aria-hidden="true" />
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400 }}>{asset.class}</h1>
        <span className="badge" style={{ background: `${asset.color}18`, color: asset.color }}>{asset.pct}% allocated</span>
        <div style={{ flex: 1 }} />
        {["1Y", "3Y", "5Y", "10Y"].map(p => (
          <button key={p} onClick={() => setPeriod(p)} className="btn"
            aria-label={`Show ${p} performance`}
            aria-pressed={period === p}
            style={{ padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: period === p ? "var(--teal)" : "var(--card)", color: period === p ? "white" : "var(--muted2)", border: `1px solid ${period === p ? "var(--teal)" : "var(--card-border)"}` }}>
            {p}
          </button>
        ))}
      </div>

      {/* ── Body ── */}
      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 320px", overflow: "hidden" }}>
        {/* ── Left: Stats + Chart + Composition ── */}
        <div style={{ overflowY: "auto", padding: "24px 20px 24px 28px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }} className="fade-up">
            {[
              { label: "Annualised Return", val: `${stats.return}%`, color: "#10B981" },
              { label: "Volatility", val: `${stats.volatility}%`, color: "#F59E0B" },
              { label: "Sharpe Ratio", val: stats.sharpe.toFixed(2), color: "var(--sky)" },
              { label: "Max Drawdown", val: `${stats.drawdown}%`, color: "#EF4444" },
            ].map(({ label, val, color }) => (
              <div key={label} className="glass" style={{ padding: "18px 20px" }}>
                <p style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</p>
                <p style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 400, color, marginTop: 8 }}>{val}</p>
              </div>
            ))}
          </div>

          <div className="glass fade-up stagger-2" style={{ padding: 24, marginBottom: 24 }}>
            <p className="section-label" style={{ marginBottom: 16 }}>Performance — {period}</p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={lineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="month" tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#64748B", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" domain={['auto', 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                <Line type="monotone" dataKey="value" stroke={asset.color} strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="glass fade-up stagger-3" style={{ padding: 20 }}>
            <p className="section-label" style={{ marginBottom: 16 }}>Fund Composition</p>
            {funds.map((f, i) => (
              <div key={i} style={{ padding: "16px 0", borderBottom: i < funds.length - 1 ? "1px solid var(--card-border)" : "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <span style={{ fontWeight: 600, color: "var(--text)", fontSize: 14 }}>{f.name}</span>
                  <span className="badge" style={{ background: "rgba(255,255,255,0.06)", color: "var(--muted2)", fontSize: 11 }}>{f.type}</span>
                  <span style={{ marginLeft: "auto", fontFamily: "var(--font-display)", fontWeight: 400, color: asset.color, fontSize: 18 }}>{f.pct}%</span>
                </div>
                <p style={{ fontSize: 13, color: "var(--muted2)", lineHeight: 1.6 }}>{f.reasoning || f.reason}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Right: AI + Actions + News ── */}
        <div style={{ padding: "24px 28px 24px 0", display: "flex", flexDirection: "column", gap: 16, overflowY: "auto" }}>
          {assetNavHistory.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <button className="ai-nav-btn" onClick={handleAssetBack} aria-label="Go back to previous AI answer">
                ← Previous answer
              </button>
            </div>
          )}

          {/* AI Analysis Card */}
          <div className="glass fade-up" style={{ padding: 20, border: "1px solid rgba(13,148,136,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: activeLoading ? 16 : 12 }}>
              <span aria-hidden="true">✦</span>
              <span style={{ fontSize: 11, color: "var(--teal)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>AI Analysis</span>
              {activeLoading && (
                <span style={{ marginLeft: "auto", display: "flex", gap: 3 }} aria-label="Loading AI analysis">
                  <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                </span>
              )}
            </div>
            {activeLoading && <ThinkingAnimation compact />}
            {error && <p style={{ fontSize: 13, color: "#EF4444" }}>{error}</p>}
            {activeDisplayResponse && !activeLoading && (
              <>
                <MarkdownText text={activeDisplayResponse} fontSize={13} lineHeight={1.75} />
                <FollowUpQuestions
                  questions={displayFollowUps}
                  loading={displayFollowUpsLoading}
                  onSelect={handleAssetFollowUp}
                />
              </>
            )}
          </div>

          {/* Quick Actions */}
          <div className="glass fade-up stagger-2" style={{ padding: 20 }}>
            <p className="section-label">Quick Actions</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button className="btn btn-primary" onClick={() => onRebalance(asset, "increase")}
                aria-label={`Increase ${asset.class} allocation`}
                style={{ justifyContent: "flex-start", padding: "14px 18px", fontSize: 14 }}>
                ↑ Increase Allocation
              </button>
              <button className="btn btn-outline" onClick={() => onRebalance(asset, "decrease")}
                aria-label={`Decrease ${asset.class} allocation`}
                style={{ justifyContent: "flex-start", padding: "14px 18px", fontSize: 14 }}>
                ↓ Reduce Allocation
              </button>
            </div>
          </div>

          {/* Value Card */}
          <div className="glass fade-up stagger-3" style={{ padding: 20 }}>
            <p className="section-label">Value in Portfolio</p>
            <p style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 400, color: asset.color, textShadow: "0 0 28px rgba(13,148,136,0.35)" }}>{formatValue(asset.value, customer.currency)}</p>
            <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>{asset.pct}% of total portfolio</p>
          </div>

          {/* News Card */}
          <div className="glass fade-up stagger-4" style={{ padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <p className="section-label" style={{ marginBottom: 0 }}>📰 Latest News</p>
              {assetNews.length > 0 && (
                <span style={{
                  fontSize: 9, padding: "2px 8px", borderRadius: 999, fontWeight: 600,
                  background: assetNews[0]?.sentimentLabel === "positive" ? "rgba(16,185,129,0.1)" : assetNews[0]?.sentimentLabel === "negative" ? "rgba(239,68,68,0.1)" : "rgba(255,255,255,0.04)",
                  color: assetNews[0]?.sentimentLabel === "positive" ? "#10B981" : assetNews[0]?.sentimentLabel === "negative" ? "#EF4444" : "#64748B",
                }}>
                  {assetNews[0]?.sentimentLabel === "positive" ? "📈 Bullish" : assetNews[0]?.sentimentLabel === "negative" ? "📉 Bearish" : "➡️ Neutral"} sentiment
                </span>
              )}
            </div>
            {assetNewsLoading && <NewsCardSkeleton count={3} />}
            {!assetNewsLoading && assetNews.length === 0 && (
              <p style={{ fontSize: 12, color: "var(--muted)" }}>No recent news for {asset.class}</p>
            )}
            {!assetNewsLoading && assetNews.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {assetNews.map((article) => (
                  <NewsCard key={article.uuid} article={article} compact />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};