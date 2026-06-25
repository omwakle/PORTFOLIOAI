import { useState, useEffect, useMemo } from "react";
import {
  PieChart, Pie, Cell, ResponsiveContainer,
} from "recharts";
import { useClaudeAI } from "../hooks/useClaudeAI";
import { buildPrompt } from "../lib/prompts";
import { parseAIResponse } from "../utils/parseAIResponse";
import { generateFollowUpQuestions } from "../utils/followups";
import { Avatar } from "../components/Avatar";
import { ThinkingAnimation } from "../components/ThinkingAnimation";
import { MarkdownText } from "../components/MarkdownText";
import { FollowUpQuestions } from "../components/FollowUpQuestions";
import { formatValue, formatDate } from "../utils/formatting";
import {
  RISK_COLORS, EF_COLORS, EF_LABELS, GOAL_ICONS,
} from "../data/constants";
import { usePortfolioNews } from "../hooks/useMarketNews";
import { NewsCard, NewsCardSkeleton } from "../components/NewsCard";

const DASHBOARD_CHIPS = [
  { label: "Explain My Portfolio", icon: "📊" },
  { label: "What Should I Change?", icon: "🔄" },
  { label: "Am I On Track?", icon: "🎯" },
  { label: "Tax Tips", icon: "💡" },
  { label: "Risk Assessment", icon: "⚡" },
  { label: "Diversification Check", icon: "🧩" },
  { label: "Income Potential", icon: "💰" },
  { label: "Market Outlook", icon: "🌍" },
];

export const DashboardScreen = ({ customer, onRebalance, onBack, onAssetClick }) => {
  const [viewMode, setViewMode] = useState("current");
  const [insightChip, setInsightChip] = useState(null);
  const [hoveredSlice, setHoveredSlice] = useState(null);

  const hasPrevious = !!(customer.previousAllocation);
  const data = viewMode === "previous" && hasPrevious ? customer.previousAllocation : customer.allocation;

  const activeRiskScore = useMemo(() => {
    const equity = data.filter(a => /equity|cap|markets|equities/i.test(a.class)).reduce((s, a) => s + a.pct, 0);
    const bond = data.filter(a => /bond/i.test(a.class)).reduce((s, a) => s + a.pct, 0);
    return Math.min(100, Math.max(0, equity * 0.7 + (100 - bond) * 0.3));
  }, [data]);
  const activeRiskColor = activeRiskScore > 66 ? "#EF4444" : activeRiskScore > 33 ? "#F59E0B" : "#22C55E";

  const { ask: askDash, loading: dashLoading, response: dashResponse, error: dashError, clear: dashClear } = useClaudeAI({});
  const [apiFallbackFollowUps, setApiFallbackFollowUps] = useState([]);
  const [apiFetchDone, setApiFetchDone] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [dashHistory, setDashHistory] = useState([]);
  const [dashRestoredResponse, setDashRestoredResponse] = useState(null);
  const [restoredFollowUps, setRestoredFollowUps] = useState(null);
  const { articles: newsArticles, loading: newsLoading } = usePortfolioNews(customer.allocation);

  const dashParsed = useMemo(() => {
    if (!dashResponse) return { text: null, followUps: [] };
    return parseAIResponse(dashResponse);
  }, [dashResponse]);

  const embeddedFollowUps = useMemo(
    () => (dashParsed.followUps.length > 0 ? dashParsed.followUps : null),
    [dashParsed.followUps]
  );

  // Only fetch follow-ups via API when no embedded ones exist
  useEffect(() => {
    if (!dashParsed.text || dashLoading || !currentQuestion) return;
    if (dashRestoredResponse) return;
    if (embeddedFollowUps) return;

    let cancelled = false;
    generateFollowUpQuestions(dashParsed.text, currentQuestion, customer)
      .then(qs => { if (!cancelled) setApiFallbackFollowUps(qs); })
      .catch(() => {
        if (!cancelled) setApiFallbackFollowUps([
          "What's the impact on my returns?",
          "How does this compare to other investors?",
          "When should I review this again?",
        ]);
      })
      .finally(() => { if (!cancelled) setApiFetchDone(true); });

    return () => { cancelled = true; };
  }, [dashParsed.text, dashLoading, embeddedFollowUps]); // eslint-disable-line react-hooks/exhaustive-deps

  // Derive display values — no synchronous setState
  const displayFollowUps = restoredFollowUps || embeddedFollowUps || apiFallbackFollowUps;
  const needsApiFetch = !restoredFollowUps && !embeddedFollowUps;
  const displayFollowUpsLoading = needsApiFetch && !apiFetchDone && !!dashParsed.text && !dashLoading;

  const fireQuestion = (question) => {
    const currentResponse = dashRestoredResponse || dashParsed.text;
    if (currentResponse && currentQuestion) {
      setDashHistory(prev => [...prev, { question: currentQuestion, response: currentResponse, followUps: displayFollowUps }]);
    }
    setInsightChip(question);
    setCurrentQuestion(question);
    setApiFallbackFollowUps([]);
    setApiFetchDone(false);
    setDashRestoredResponse(null);
    setRestoredFollowUps(null);
    dashClear();
    const prompt = buildPrompt(question, customer, null, null, dashHistory);
    askDash(prompt);
  };

  const handleChipClick = (chip) => fireQuestion(chip);
  const handleFollowUp = (question) => fireQuestion(question);

  const handleDashBack = () => {
    if (dashHistory.length === 0) {
      setInsightChip(null);
      setCurrentQuestion(null);
      setApiFallbackFollowUps([]);
      setApiFetchDone(false);
      setDashRestoredResponse(null);
      setRestoredFollowUps(null);
      dashClear();
      return;
    }
    const prev = dashHistory[dashHistory.length - 1];
    setDashHistory(h => h.slice(0, -1));
    setInsightChip(prev.question);
    setCurrentQuestion(prev.question);
    setDashRestoredResponse(prev.response);
    setRestoredFollowUps(prev.followUps);
    setApiFallbackFollowUps([]);
    setApiFetchDone(false);
    dashClear();
  };

  const handleDashClose = () => {
    setInsightChip(null);
    setCurrentQuestion(null);
    setApiFallbackFollowUps([]);
    setApiFetchDone(false);
    setDashHistory([]);
    setDashRestoredResponse(null);
    setRestoredFollowUps(null);
    dashClear();
  };

  return (
    <div className="screen mesh-bg" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "20px 36px", borderBottom: "1px solid var(--card-border)", display: "flex", alignItems: "center", gap: 20, flexShrink: 0 }}>
        <button className="back-btn" onClick={onBack} aria-label="Go back to login">← Back</button>
        <div style={{ width: 2, height: 32, background: "var(--card-border)" }} />
        <Avatar name={customer.name} size={36} />
        <div>
          <p style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 18 }}>{customer.name}</p>
          <p style={{ fontSize: 12, color: "var(--muted)" }}>{customer.goal} · {customer.horizon}Y Horizon</p>
        </div>
        <div style={{ flex: 1 }} />
        {hasPrevious && ["current", "previous"].map(m => {
          const isActive = viewMode === m;
          return (
            <button key={m} onClick={() => setViewMode(m)} className="btn"
              aria-label={`Show ${m} allocation`}
              aria-pressed={isActive}
              style={{ padding: "10px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: isActive ? "var(--teal)" : "var(--card)", color: isActive ? "white" : "var(--muted2)", border: `1px solid ${isActive ? "var(--teal)" : "var(--card-border)"}`, cursor: "pointer", transition: "all 0.2s" }}>
              {m === "current" ? "Current" : "Previous"}
            </button>
          );
        })}
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--card)", border: "1px solid var(--card-border)", padding: "8px 18px", borderRadius: 12 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: EF_COLORS[customer.emergencyFund] }} />
          <span style={{ fontSize: 12, color: "var(--muted2)" }}>{EF_LABELS[customer.emergencyFund]}</span>
        </div>
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "280px 1fr 600px", overflow: "hidden" }}>
        {/* ── LEFT: Profile ── */}
        <div style={{ padding: "24px 20px 24px 28px", overflowY: "auto", borderRight: "1px solid var(--card-border)" }}>
          <div className="glass fade-up" style={{ padding: 20, marginBottom: 16 }}>
            <Avatar name={customer.name} size={56} />
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 400, marginTop: 14, lineHeight: 1.2 }}>{customer.name}</h2>
            <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>{customer.age} years · {customer.location}</p>
            <div style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { label: "Risk Profile", value: customer.risk, color: RISK_COLORS[customer.risk] },
                { label: "Goal", value: `${GOAL_ICONS[customer.goal] || ""} ${customer.goal}` },
                { label: "Horizon", value: `${customer.horizon} Years` },
                { label: "Monthly SIP", value: customer.monthly },
                { label: "Currency", value: customer.currency },
                { label: "Last Rebalanced", value: formatDate(customer.lastRebalanced) },
              ].map(({ label, value, color }) => (
                <div key={label} className="kv-row">
                  <span className="kv-label">{label}</span>
                  {color
                    ? <span className="badge" style={{ background: `${color}18`, color, fontSize: 12 }}>{value}</span>
                    : <span className="kv-value">{value}</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="glass fade-up stagger-2" style={{ padding: 16 }}>
            <p className="section-label" style={{ marginBottom: 10 }}>Advisor Note</p>
            <p style={{ fontSize: 13, color: "var(--muted2)", lineHeight: 1.7 }}>{customer.summary}</p>
          </div>
        </div>

        {/* ── CENTRE: Chart ── */}
        <div style={{ padding: "24px 20px", display: "flex", flexDirection: "column", gap: 20, overflow: "hidden" }}>
          <div className="fade-up" style={{ display: "flex", gap: 16 }}>
            {[
              { label: "Total Value", val: formatValue(customer.totalValue, customer.currency), sub: "Current Portfolio" },
              { label: "Projected", val: formatValue(Math.round(customer.totalValue * Math.pow(1.114, customer.horizon)), customer.currency), sub: `${customer.horizon}Y @ ~11.4% p.a.` },
              { label: "Assets", val: customer.allocation.length, sub: "Asset Classes" },
            ].map(({ label, val, sub }) => (
              <div key={label} className="glass" style={{ flex: 1, padding: "18px 20px" }}>
                <p style={{ fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</p>
                <p style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 22, color: "var(--teal)", textShadow: "0 0 28px rgba(13,148,136,0.35)", marginTop: 6 }}>{val}</p>
                <p style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>{sub}</p>
              </div>
            ))}
          </div>

          <div className="glass fade-up stagger-2" style={{ flex: 1, display: "flex", gap: 24, padding: 24, minHeight: 0 }}>
            <div style={{ flex: "0 0 340px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <ResponsiveContainer width="100%" height={340}>
                <PieChart>
                  <Pie data={data} cx="50%" cy="50%" innerRadius={100} outerRadius={150}
                    dataKey="pct" paddingAngle={2}
                    onMouseEnter={(_, idx) => setHoveredSlice(idx)}
                    onMouseLeave={() => setHoveredSlice(null)}>
                    {data.map((entry, index) => (
                      <Cell key={index} fill={entry.color}
                        opacity={hoveredSlice === null || hoveredSlice === index ? 1 : 0.4}
                        stroke="transparent" />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, justifyContent: "center", overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                <p className="section-label" style={{ marginBottom: 0 }}>
                  {viewMode === "previous" ? "Previous Portfolio" : "Current Portfolio"}
                </p>
                {viewMode === "previous" && (
                  <span style={{ fontSize: 11, color: "#F59E0B", background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", padding: "3px 10px", borderRadius: 999 }}>
                    Before {formatDate(customer.lastRebalanced)}
                  </span>
                )}
              </div>
              {data.map((item, i) => (
                <button key={i} onClick={() => onAssetClick(item)} className="btn"
                  aria-label={`View ${item.class}, ${item.pct}% allocated, ${formatValue(item.value, customer.currency)}`}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 12, background: hoveredSlice === i ? "rgba(255,255,255,0.05)" : "transparent", border: "1px solid transparent", textAlign: "left" }}
                  onMouseEnter={() => setHoveredSlice(i)} onMouseLeave={() => setHoveredSlice(null)}>
                  <div style={{ width: 10, height: 10, borderRadius: 3, background: item.color, flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 13, color: "var(--text)" }}>{item.class}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: item.color }}>{item.pct}%</span>
                  <span style={{ fontSize: 12, color: "var(--muted)", minWidth: 80, textAlign: "right" }}>{formatValue(item.value, customer.currency)}</span>
                </button>
              ))}
            </div>
          </div>

          <button className="btn btn-primary fade-up stagger-4" onClick={onRebalance} aria-label="Open portfolio rebalancer" style={{ width: "100%", padding: "18px", fontSize: 16 }}>
            ⟳  Rebalance Portfolio
          </button>
        </div>

        {/* ── RIGHT: AI Panel ── */}
        <div style={{ padding: "24px 28px 24px 20px", overflowY: "auto", borderLeft: "1px solid var(--card-border)", display: "flex", flexDirection: "column", gap: 16 }}>
          {!insightChip && (
            <div className="fade-up">
              <p className="section-label" style={{ marginBottom: 12 }}>✦ AI Insights</p>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }} role="toolbar" aria-label="AI insight options">
                {DASHBOARD_CHIPS.map(({ label, icon }) => (
                  <button
                    key={label}
                    onClick={() => handleChipClick(label)}
                    className="btn glass hc-card-hover"
                    aria-label={`Ask AI: ${label}`}
                    style={{
                      padding: "14px 14px", borderRadius: 14, textAlign: "left", fontSize: 12,
                      fontWeight: 500, color: "var(--text)", justifyContent: "flex-start",
                      alignItems: "flex-start", flexDirection: "column", gap: 8,
                      border: "1px solid var(--card-border)", transition: "all 0.2s", minHeight: 64,
                    }}
                  >
                    <span style={{ fontSize: 18 }}>{icon}</span>
                    <span style={{ lineHeight: 1.3 }}>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {insightChip && (
            <div className="glass fade-up" style={{
              padding: 20, border: "1px solid rgba(13,148,136,0.2)",
              flex: 1, display: "flex", flexDirection: "column", minHeight: 0,
            }} role="region" aria-label="AI Advisor response">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  {dashHistory.length > 0 && (
                    <button className="ai-nav-btn" onClick={handleDashBack} aria-label="Go back to previous question">← Back</button>
                  )}
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div className="ai-icon">✦</div>
                    <span style={{ fontFamily: "var(--font-display)", fontSize: 15, color: "var(--teal)" }}>AI Advisor</span>
                  </div>
                  {dashLoading && (
                    <span style={{ display: "flex", gap: 3, marginLeft: 8 }} aria-label="Loading">
                      <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                    </span>
                  )}
                </div>
                <button className="ai-nav-btn" onClick={handleDashClose} aria-label="Close AI advisor" style={{ fontSize: 14, padding: "4px 10px" }}>×</button>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14, flexShrink: 0 }}>
                {dashHistory.length > 0 && (
                  <span style={{ fontSize: 10, color: "var(--muted)", background: "rgba(255,255,255,0.04)", padding: "2px 8px", borderRadius: 999 }}>{dashHistory.length} prev</span>
                )}
                <span style={{ fontSize: 13, color: "var(--muted)" }}>{insightChip}</span>
              </div>

              <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
                {dashLoading && <ThinkingAnimation compact />}
                {dashError && !dashLoading && (
                  <div className="error-card">
                    <p className="error-msg">{dashError}</p>
                    <button className="btn btn-ghost" onClick={() => askDash(buildPrompt(insightChip, customer, null, null, dashHistory))} aria-label="Retry AI request" style={{ fontSize: 12, padding: "8px 14px" }}>↺ Retry</button>
                  </div>
                )}
                {(dashRestoredResponse || dashParsed.text) && !dashLoading && (
                  <div style={{ animation: "fadeUp 0.4s ease" }}>
                    <div className="teal-bar" />
                    <MarkdownText text={dashRestoredResponse || dashParsed.text} fontSize={13} lineHeight={1.8} />
                    <FollowUpQuestions
                      questions={displayFollowUps}
                      loading={displayFollowUpsLoading}
                      onSelect={handleFollowUp}
                    />
                    <div style={{ borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 14, marginTop: 20 }}>
                      <p style={{ fontSize: 9, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 10 }}>Ask something else</p>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {DASHBOARD_CHIPS.filter(({ label }) => label !== insightChip).map(({ label, icon }) => (
                          <button
                            key={label}
                            onClick={() => handleChipClick(label)}
                            aria-label={`Switch to: ${label}`}
                            style={{
                              padding: "6px 12px", borderRadius: 999, fontSize: 11, fontWeight: 500,
                              cursor: "pointer", background: "rgba(255,255,255,0.04)",
                              border: "1px solid rgba(255,255,255,0.08)", color: "var(--muted2)",
                              transition: "all 0.15s", display: "flex", alignItems: "center", gap: 5,
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "rgba(13,148,136,0.4)"; e.currentTarget.style.color = "var(--teal)"; }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; e.currentTarget.style.color = "var(--muted2)"; }}
                          >
                            <span style={{ fontSize: 13 }}>{icon}</span>
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {!insightChip && (
            <>
              <div className="glass fade-up stagger-3" style={{ padding: 20 }}>
                <p className="section-label">Risk Meter</p>
                <div style={{ position: "relative", height: 8, borderRadius: 8, background: "linear-gradient(to right, #22C55E, #F59E0B, #EF4444)", marginBottom: 12 }} role="meter" aria-valuenow={Math.round(activeRiskScore)} aria-valuemin={0} aria-valuemax={100} aria-label="Portfolio risk level">
                  <div style={{
                    position: "absolute", left: `${activeRiskScore}%`, top: "50%",
                    transform: "translate(-50%, -50%)", width: 18, height: 18, borderRadius: "50%",
                    background: "white", boxShadow: `0 0 0 3px ${activeRiskColor}`,
                    transition: "left 0.4s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.4s ease"
                  }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)" }}>
                  <span>Conservative</span><span>Moderate</span><span>Aggressive</span>
                </div>
              </div>

              <div className="glass fade-up stagger-4" style={{ padding: 20 }}>
                <p className="section-label">Portfolio Health</p>
                {[
                  { label: "Equity Exposure", val: `${customer.allocation.filter(a => /equity|cap|markets|equities/i.test(a.class)).reduce((s, a) => s + a.pct, 0)}%`, good: true },
                  { label: "Fixed Income", val: `${customer.allocation.filter(a => /bond/i.test(a.class)).reduce((s, a) => s + a.pct, 0)}%`, good: true },
                  { label: "Emergency Fund", val: EF_LABELS[customer.emergencyFund], good: customer.emergencyFund !== "none" },
                  { label: "Diversification", val: `${customer.allocation.length} classes`, good: customer.allocation.length >= 5 },
                ].map(({ label, val, good }) => (
                  <div key={label} className="kv-row">
                    <span className="kv-label">{label}</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: good ? "var(--emerald)" : "#EF4444" }}>{val}</span>
                  </div>
                ))}
              </div>
              <div className="glass fade-up stagger-5" style={{ padding: 20 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                  <p className="section-label" style={{ marginBottom: 0 }}>📰 Market News</p>
                  {!newsLoading && newsArticles.length > 0 && (
                    <span style={{ fontSize: 10, color: "var(--muted)", background: "rgba(255,255,255,0.04)", padding: "2px 8px", borderRadius: 999 }}>
                      {newsArticles.length} stories
                    </span>
                  )}
                </div>
                {newsLoading && <NewsCardSkeleton count={3} />}
                {!newsLoading && newsArticles.length === 0 && (
                  <p style={{ fontSize: 12, color: "var(--muted)" }}>No recent news for your holdings</p>
                )}
                {!newsLoading && newsArticles.length > 0 && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {newsArticles.slice(0, 5).map((article) => (
                      <NewsCard key={article.uuid} article={article} compact />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};