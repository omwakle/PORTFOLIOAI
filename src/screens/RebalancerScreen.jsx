import { useState, useEffect, useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell,
  ResponsiveContainer,
} from "recharts";
import { useDebouncedCommentary } from "../hooks/useClaudeAI";
import { CustomTooltip } from "../components/CustomTooltip";
import { ImpactChip } from "../components/ImpactChip";
import { ThinkingAnimation } from "../components/ThinkingAnimation";
import { InsightPanel } from "../components/InsightPanel";
import { PROMPT_CHIPS_REBALANCER } from "../data/constants";
import { computeImpact } from "../utils/scoring";

function makeLongPressHandlers(onClick, onLongPress, delay = 480) {
  let timer = null;
  let didLong = false;
  const start = () => { didLong = false; timer = setTimeout(() => { didLong = true; onLongPress(); }, delay); };
  const end = () => { clearTimeout(timer); if (!didLong) onClick(); };
  const cancel = () => clearTimeout(timer);
  return { onMouseDown: start, onMouseUp: end, onMouseLeave: cancel, onTouchStart: start, onTouchEnd: end };
}

export const RebalancerScreen = ({ customer, onBack, onReview, onManageHoldings, presetAsset }) => {
  const [alloc, setAlloc] = useState(customer.allocation.map(a => ({ ...a, proposed: a.pct })));
  const [locked, setLocked] = useState({});
  const [insightChip, setInsightChip] = useState(null);

  const [highlighted, setHighlighted] = useState(presetAsset?.class || null);
  useEffect(() => {
    if (highlighted) {
      const t = setTimeout(() => setHighlighted(null), 2500);
      return () => clearTimeout(t);
    }
  }, [highlighted]);

  const { commentary, commentaryLoading } = useDebouncedCommentary(customer, alloc, 1800);
  const impact = useMemo(() => computeImpact(customer, alloc), [customer, alloc]);

  const total = alloc.reduce((s, a) => s + a.proposed, 0);
  const totalOk = Math.round(total) === 100;

  const r1 = (v) => Math.round(v * 10) / 10;

  const adjust = (idx, rawVal) => {
    const clamped = r1(Math.max(0, Math.min(100, rawVal)));
    const updated = alloc.map(a => ({ ...a }));
    const old = updated[idx].proposed;
    const diff = r1(clamped - old);
    if (diff === 0) return;
    updated[idx].proposed = clamped;

    const freeIdxs = updated.map((_, i) => i).filter(i => i !== idx && !locked[i]);
    if (freeIdxs.length === 0) { setAlloc(updated); return; }

    const freeTotal = r1(freeIdxs.reduce((s, i) => s + updated[i].proposed, 0));
    let remaining = r1(-diff);

    freeIdxs.forEach((fi, pos) => {
      const share = freeTotal > 0 ? updated[fi].proposed / freeTotal : 1 / freeIdxs.length;
      const isLast = pos === freeIdxs.length - 1;
      if (isLast) {
        const allocated = r1(freeIdxs.slice(0,-1).reduce((s, i) => s + updated[i].proposed, 0));
        const target = r1(100 - updated.filter((_, i) => locked[i]).reduce((s,a)=>s+a.proposed,0) - updated[idx].proposed - allocated);
        updated[fi].proposed = Math.max(0, r1(target));
      } else {
        const delta = r1(share * remaining);
        updated[fi].proposed = Math.max(0, r1(updated[fi].proposed + delta));
      }
    });

    setAlloc(updated);
  };

  const snapTo100 = () => {
    const current = alloc.reduce((s, a) => s + a.proposed, 0);
    const gap = r1(100 - current);
    if (Math.abs(gap) < 0.01) return;
    const updated = alloc.map(a => ({ ...a }));
    const freeIdxs = updated.map((_,i)=>i).filter(i=>!locked[i]);
    if (freeIdxs.length === 0) return;
    const largest = freeIdxs.reduce((best, i) => updated[i].proposed > updated[best].proposed ? i : best, freeIdxs[0]);
    updated[largest].proposed = r1(Math.max(0, updated[largest].proposed + gap));
    setAlloc(updated);
  };

  const barData = useMemo(() => alloc.map(a => ({
    name: a.class,
    Current: a.pct, Proposed: Math.round(a.proposed * 10) / 10, color: a.color,
  })), [alloc]);

  return (
    <div className="screen mesh-bg" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ padding: "20px 36px", borderBottom: "1px solid var(--card-border)", display: "flex", alignItems: "center", gap: 20, flexShrink: 0 }}>
        <button className="back-btn" onClick={onBack} aria-label="Go back to dashboard">← Dashboard</button>
        <div style={{ width: 2, height: 32, background: "var(--card-border)" }} />
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 400, flex: 1 }}>Rebalance Portfolio</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ padding: "8px 18px", borderRadius: 999, fontSize: 13, fontWeight: 600, background: totalOk ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)", color: totalOk ? "#10B981" : "#EF4444", border: `1px solid ${totalOk ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}` }} role="status" aria-label={`Total allocation: ${Math.round(total * 10) / 10}%`}>
            Total: {Math.round(total * 10) / 10}% {totalOk ? "✓" : "⚠"}
          </div>
          {!totalOk && (
            <button className="btn" onClick={snapTo100} aria-label="Snap allocation to 100%"
              style={{ padding: "8px 14px", borderRadius: 999, fontSize: 12, fontWeight: 600, background: "rgba(13,148,136,0.15)", color: "var(--teal)", border: "1px solid rgba(13,148,136,0.3)" }}>
              ⟳ Snap to 100%
            </button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", overflow: "hidden" }}>
        <div style={{ overflowY: "auto", padding: "24px 20px 24px 28px", borderRight: "1px solid var(--card-border)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <p className="section-label" style={{ marginBottom: 0 }}>Allocation Editor</p>
            <button className="btn btn-ghost" onClick={() => setAlloc(customer.allocation.map(a => ({ ...a, proposed: a.pct })))} aria-label="Reset all allocations to original" style={{ fontSize: 12, padding: "8px 14px" }}>↺ Reset</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {alloc.map((item, i) => {
              const diff = Math.round((item.proposed - item.pct) * 10) / 10;
              const isLocked = locked[i];
              const isHighlighted = highlighted === item.class;

              const minusBig = makeLongPressHandlers(
                () => !isLocked && adjust(i, item.proposed - 1),
                () => !isLocked && adjust(i, item.proposed - 5)
              );
              const plusBig = makeLongPressHandlers(
                () => !isLocked && adjust(i, item.proposed + 1),
                () => !isLocked && adjust(i, item.proposed + 5)
              );

              return (
                <div key={i} className="glass fade-up" style={{
                  padding: "16px 20px", opacity: isLocked ? 0.6 : 1,
                  border: isHighlighted ? "1px solid var(--teal)" : undefined,
                  boxShadow: isHighlighted ? "0 0 16px var(--teal-glow)" : undefined,
                  transition: "all 0.3s ease",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 3, background: item.color, flexShrink: 0 }} />
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{item.class}</span>
                    <span style={{ fontSize: 12, color: "var(--muted)", background: "rgba(255,255,255,0.05)", padding: "3px 8px", borderRadius: 6 }}>{item.pct}%</span>
                    {diff !== 0 && <span style={{ fontSize: 12, fontWeight: 700, color: diff > 0 ? "#10B981" : "#EF4444" }}>{diff > 0 ? "+" : ""}{diff}%</span>}
                    <button onClick={() => setLocked(l => ({ ...l, [i]: !l[i] }))}
                      aria-label={isLocked ? `Unlock ${item.class}` : `Lock ${item.class}`}
                      aria-pressed={isLocked}
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, color: isLocked ? "var(--teal)" : "var(--muted)", padding: "2px 4px" }}>
                      {isLocked ? "🔒" : "🔓"}
                    </button>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <button className="btn" {...minusBig}
                      aria-label={`Decrease ${item.class} by 1%`}
                      style={{ width: 36, height: 36, borderRadius: 10, background: "var(--card)", border: "1px solid var(--card-border)", color: "var(--text)", fontSize: 18, padding: 0, flexShrink: 0, cursor: isLocked ? "not-allowed" : "pointer" }}>−</button>
                    <input type="range" min={0} max={100} step={1} value={Math.round(item.proposed)}
                      disabled={isLocked} onChange={e => adjust(i, parseInt(e.target.value, 10))}
                      aria-label={`${item.class} allocation percentage`}
                      aria-valuetext={`${Math.round(item.proposed)}%`}
                      style={{ accentColor: item.color }} />
                    <button className="btn" {...plusBig}
                      aria-label={`Increase ${item.class} by 1%`}
                      style={{ width: 36, height: 36, borderRadius: 10, background: "var(--card)", border: "1px solid var(--card-border)", color: "var(--text)", fontSize: 18, padding: 0, flexShrink: 0, cursor: isLocked ? "not-allowed" : "pointer" }}>+</button>
                    <div style={{ minWidth: 44, textAlign: "right" }}>
                      <span style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 400, color: item.color }}>{Math.round(item.proposed * 10) / 10}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ overflowY: "auto", padding: "24px 28px 24px 20px", display: "flex", flexDirection: "column", gap: 20 }}>
          <div className="glass fade-up" style={{ padding: 20 }}>
            <p className="section-label" style={{ marginBottom: 16 }}>Current vs Proposed</p>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={barData} layout="vertical" barCategoryGap={8} barGap={3}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                <XAxis type="number" tick={{ fill: "#64748B", fontSize: 11 }} domain={[0, 45]} axisLine={false} tickLine={false} unit="%" />
                <YAxis type="category" dataKey="name" tick={{ fill: "#94A3B8", fontSize: 12 }} width={150} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Current" fill="rgba(148,163,184,0.55)" radius={4} />
                <Bar dataKey="Proposed" radius={4}>{barData.map((e, i) => <Cell key={i} fill={e.color} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="fade-up stagger-2" style={{ display: "flex", gap: 10 }}>
            <ImpactChip label="Risk Level" value={impact.risk.label} delta={impact.risk.delta} />
            <ImpactChip label="Exp. Return" value={`~${impact.return.val}%`} delta={impact.return.delta} />
            <ImpactChip label="Div. Score" value={impact.div.val} delta={impact.div.delta} unit="/10" />
          </div>

          <div className="glass fade-up stagger-2" style={{ padding: 20, border: "1px solid rgba(13,148,136,0.2)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 14 }}>✦</span>
              <span style={{ fontSize: 11, color: "var(--teal)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em" }}>Live AI Commentary</span>
              {commentaryLoading && (
                <span style={{ marginLeft: "auto", display: "flex", gap: 3 }} aria-label="Loading commentary">
                  <span className="typing-dot" /><span className="typing-dot" /><span className="typing-dot" />
                </span>
              )}
            </div>
            {commentaryLoading && !commentary && <ThinkingAnimation compact />}
            {commentary && <p style={{ fontSize: 13, color: "var(--muted2)", lineHeight: 1.75 }}>{commentary.split('FOLLOW_UP_QUESTIONS:')[0].trim()}</p>}
            {!commentary && !commentaryLoading && (
              <p style={{ fontSize: 13, color: "var(--muted)" }}>Move a slider to get live AI commentary…</p>
            )}
          </div>

          <div className="fade-up stagger-4">
            <p className="section-label" style={{ marginBottom: 12 }}>✦ Deep Analysis</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }} role="toolbar" aria-label="Deep analysis options">
              {PROMPT_CHIPS_REBALANCER.map(chip => (
                <button key={chip} className="chip" onClick={() => setInsightChip(chip)} aria-label={`Deep analysis: ${chip}`}>{chip}</button>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginTop: "auto" }} className="fade-up stagger-5">
            <button className="btn btn-outline" onClick={onBack} aria-label="Cancel and go back to dashboard">Cancel</button>
            <button className="btn btn-outline" onClick={onManageHoldings} aria-label="Open holdings manager"
              style={{ borderColor: "rgba(139,92,246,0.4)", color: "#A78BFA" }}>
              ◈ Manage Holdings
            </button>
            <button className="btn btn-primary" onClick={() => onReview(alloc)} disabled={!totalOk} aria-label="Review proposed changes">
              Review Changes →
            </button>
          </div>
        </div>
      </div>

      {insightChip && (
        <InsightPanel key={insightChip} chip={insightChip} customer={customer} proposedAlloc={alloc} onClose={() => setInsightChip(null)} />
      )}
    </div>
  );
};