import { useState, useEffect } from "react";
import { useClaudeAI } from "../hooks/useClaudeAI";
import { buildPrompt } from "../lib/prompts";
import { parseAIResponse } from "../utils/parseAIResponse";
import { Avatar } from "../components/Avatar";
import { ThinkingAnimation } from "../components/ThinkingAnimation";
import { MarkdownText } from "../components/MarkdownText";
import { formatValue } from "../utils/formatting";

export const ReviewScreen = ({ customer, proposed, onBack, onConfirm }) => {
  const [confirmed, setConfirmed] = useState(false);
  const { ask, loading, response } = useClaudeAI({ initialLoading: true });

  const total = proposed.reduce((s, a) => s + a.proposed, 0);
  const totalOk = Math.round(total) === 100;

  const displayText = response ? parseAIResponse(response).text : null;

  useEffect(() => {
    ask(buildPrompt("Why This Allocation?", customer, proposed));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleConfirm = () => { setConfirmed(true); setTimeout(onConfirm, 1800); };

  const handlePrint = () => {
    const lines = [
      `PortfolioIQ — Rebalancing Summary`,
      `Generated: ${new Date().toLocaleString()}`,
      ``,
      `Investor: ${customer.name}`,
      `Goal: ${customer.goal} | Horizon: ${customer.horizon} Years | Risk: ${customer.risk}`,
      `Portfolio Value: ${formatValue(customer.totalValue, customer.currency)}`,
      ``,
      `─── Proposed Changes ───`,
      ...proposed.map(a => {
        const d = Math.round((a.proposed - a.pct) * 10) / 10;
        const tag = d > 0 ? `+${d}%` : d < 0 ? `${d}%` : "no change";
        return `  ${a.class.padEnd(28)} ${a.pct}% → ${Math.round(a.proposed * 10) / 10}%  (${tag})`;
      }),
      ``,
      `  Total: 100%`,
      ``,
      `─── AI Rationale ───`,
      displayText ? displayText.replace(/\*\*/g, "").replace(/\*/g, "") : "(AI summary not yet loaded)",
      ``,
      `─── Disclaimer ───`,
      `This is AI-generated guidance. Please consult a certified financial advisor before acting.`,
    ];

    const win = window.open("", "_blank");
    win.document.write(`<pre style="font-family:monospace;font-size:14px;padding:32px;line-height:1.7;white-space:pre-wrap;">${lines.join("\n")}</pre>`);
    win.document.close();
    win.print();
  };

  return (
    <div className="screen mesh-bg" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "20px 36px", borderBottom: "1px solid var(--card-border)", display: "flex", alignItems: "center", gap: 20, flexShrink: 0 }}>
        <button className="back-btn" onClick={onBack} aria-label="Go back to edit allocations">← Edit</button>
        <div style={{ width: 2, height: 32, background: "var(--card-border)" }} />
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, flex: 1 }}>Review Changes</h1>
        <button className="btn btn-ghost" onClick={handlePrint} aria-label="Print rebalancing summary" style={{ fontSize: 13, gap: 8 }}>
          🖨 Print Summary
        </button>
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 380px", overflow: "hidden" }}>
        <div style={{ overflowY: "auto", padding: "28px 20px 28px 36px" }}>
          <div className="glass fade-up" style={{ padding: 24, marginBottom: 24, border: "1px solid rgba(13,148,136,0.25)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <span style={{ fontSize: 20 }}>✦</span>
              <span style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 400, color: "var(--teal)" }}>AI Summary</span>
              {loading && (
                <span style={{ marginLeft: "auto", display: "flex", gap: 3 }} aria-label="Loading AI summary">
                  <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                </span>
              )}
            </div>
            {loading && <ThinkingAnimation compact />}
            {displayText && !loading && <MarkdownText text={displayText} fontSize={14} lineHeight={1.8} />}
          </div>

          <div className="glass fade-up stagger-2" style={{ overflow: "hidden" }} role="table" aria-label="Allocation changes">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 100px 100px 80px", padding: "14px 20px", borderBottom: "1px solid var(--card-border)", fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em" }} role="row">
              <span role="columnheader">Asset Class</span><span style={{ textAlign: "right" }} role="columnheader">Current</span><span style={{ textAlign: "right" }} role="columnheader">Proposed</span><span style={{ textAlign: "right" }} role="columnheader">Change</span>
            </div>
            {proposed.map((item, i) => {
              const diff = Math.round((item.proposed - item.pct) * 10) / 10;
              const changed = diff !== 0;
              return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 100px 100px 80px", padding: "14px 20px", borderBottom: "1px solid var(--card-border)", background: changed ? "rgba(255,255,255,0.02)" : "transparent" }} role="row">
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 8, height: 8, borderRadius: 2, background: item.color }} aria-hidden="true" />
                    <span style={{ fontSize: 14, color: "var(--text)" }}>{item.class}</span>
                    {changed && <span style={{ fontSize: 11, background: diff > 0 ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", color: diff > 0 ? "#10B981" : "#EF4444", padding: "2px 8px", borderRadius: 999 }}>Modified</span>}
                  </div>
                  <span style={{ textAlign: "right", fontSize: 14, color: "var(--muted2)" }}>{item.pct}%</span>
                  <span style={{ textAlign: "right", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{Math.round(item.proposed * 10) / 10}%</span>
                  <span style={{ textAlign: "right", fontSize: 14, fontWeight: 700, color: diff > 0 ? "#10B981" : diff < 0 ? "#EF4444" : "var(--muted)" }}>
                    {diff > 0 ? "+" : ""}{diff !== 0 ? diff : "—"}
                  </span>
                </div>
              );
            })}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 100px 100px 80px", padding: "14px 20px", borderTop: "2px solid var(--card-border)", background: "rgba(255,255,255,0.02)" }} role="row">
              <span style={{ fontWeight: 700, fontSize: 14 }}>Total</span>
              <span style={{ textAlign: "right", fontWeight: 700 }}>100%</span>
              <span style={{ textAlign: "right", fontWeight: 700, color: totalOk ? "#10B981" : "#EF4444" }}>{Math.round(total * 10) / 10}%</span>
              <span style={{ textAlign: "right", color: totalOk ? "#10B981" : "#EF4444" }}>{totalOk ? "✓" : "⚠"}</span>
            </div>
          </div>
        </div>

        <div style={{ padding: "28px 36px 28px 20px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glass fade-up" style={{ padding: 24, textAlign: "center" }}>
            {confirmed ? (
              <div role="status" aria-label="Portfolio updated successfully">
                <div style={{ fontSize: 56, marginBottom: 16 }}>✅</div>
                <p style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, color: "#10B981" }}>Portfolio Updated!</p>
                <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 8 }}>Opening holdings manager…</p>
              </div>
            ) : (
              <>
                <p className="section-label" style={{ marginBottom: 20 }}>Confirm Rebalancing</p>
                <div style={{ marginBottom: 20 }}>
                  <Avatar name={customer.name} size={52} />
                  <p style={{ fontFamily: "var(--font-display)", fontWeight: 400, fontSize: 18, marginTop: 12 }}>{customer.name}</p>
                  <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>{proposed.filter(a => a.proposed !== a.pct).length} changes to apply</p>
                </div>
                <div style={{
                  padding: "12px 16px", borderRadius: 12, marginBottom: 16, textAlign: "left",
                  background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.25)",
                }}>
                  <p style={{ fontSize: 12, color: "#A78BFA", fontWeight: 600, marginBottom: 4 }}>◈ Next: Select Holdings</p>
                  <p style={{ fontSize: 11, color: "var(--muted2)", lineHeight: 1.6 }}>
                    After confirming, you'll choose specific instruments for each asset class in your updated allocation.
                  </p>
                </div>
                <button className="btn btn-primary" onClick={handleConfirm} disabled={!totalOk} aria-label="Confirm rebalancing and select holdings" style={{ width: "100%", padding: "18px", fontSize: 16 }}>
                  Confirm & Select Holdings →
                </button>
                <button className="btn btn-outline" onClick={onBack} aria-label="Go back and edit allocations" style={{ width: "100%", marginTop: 10, padding: "14px", fontSize: 15 }}>
                  Go Back & Edit
                </button>
              </>
            )}
          </div>

          <div className="glass fade-up stagger-2" style={{ padding: 20 }}>
            <p className="section-label">Summary of Changes</p>
            {proposed.filter(a => a.proposed !== a.pct).map((a, i) => {
              const d = Math.round((a.proposed - a.pct) * 10) / 10;
              return (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--card-border)", fontSize: 13 }}>
                  <div style={{ width: 8, height: 8, borderRadius: 2, background: a.color }} aria-hidden="true" />
                  <span style={{ flex: 1, color: "var(--muted2)" }}>{a.class}</span>
                  <span style={{ fontWeight: 700, color: d > 0 ? "#10B981" : "#EF4444" }}>{d > 0 ? "+" : ""}{d}%</span>
                </div>
              );
            })}
            {proposed.filter(a => a.proposed !== a.pct).length === 0 && (
              <p style={{ fontSize: 13, color: "var(--muted)", textAlign: "center", padding: "20px 0" }}>No changes made</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};