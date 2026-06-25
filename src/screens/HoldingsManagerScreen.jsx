import { useState, useEffect, useMemo } from "react";
import { HCInstrumentCard } from "../components/HCInstrumentCard";
import { EXTENDED_CATALOGUE } from "../data/catalogue";
import { hcTypeColor } from "../data/constants";
import { scoreInstruments } from "../utils/scoring";

export const HoldingsManagerScreen = ({ customer, onBack, onSave, isPostConfirm = false, proposedAlloc = null }) => {
  const [selectedClass, setSelectedClass] = useState(customer.allocation[0]?.class || null);
  const [holdings, setHoldings] = useState(() => {
    const init = {};
    customer.allocation.forEach(a => {
      const cat = EXTENDED_CATALOGUE[a.class] || [];
      const scored = scoreInstruments(cat, customer, a.pct);
      init[a.class] = new Set(scored.slice(0, Math.min(3, scored.length)).map(i => i.id));
    });
    return init;
  });
  const [typeFilter, setTypeFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [showOnlyActive, setShowOnlyActive] = useState(false);
  const [showToast, setShowToast] = useState(isPostConfirm);

  useEffect(() => {
    if (showToast) {
      const t = setTimeout(() => setShowToast(false), 4000);
      return () => clearTimeout(t);
    }
  }, [showToast]);

  const currentAlloc = (() => {
    if (proposedAlloc) {
      const pa = proposedAlloc.find(a => a.class === selectedClass);
      if (pa) return { ...pa, pct: Math.round(pa.proposed * 10) / 10 };
    }
    return customer.allocation.find(a => a.class === selectedClass);
  })();

  const instruments = EXTENDED_CATALOGUE[selectedClass] || [];

  const scored = useMemo(
    () => scoreInstruments(instruments, customer),
    [instruments, customer]
  );

  const types = useMemo(
    () => ["All", ...new Set(instruments.map(i => i.type))],
    [instruments]
  );

  const recommended = useMemo(() => scored.slice(0, 4), [scored]);
  const recommendedIds = useMemo(() => new Set(recommended.map(i => i.id)), [recommended]);

  const filtered = useMemo(() => scored.filter(inst => {
    if (typeFilter !== "All" && inst.type !== typeFilter) return false;
    if (showOnlyActive && !holdings[selectedClass]?.has(inst.id)) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!inst.name.toLowerCase().includes(q) &&
          !inst.ticker.toLowerCase().includes(q) &&
          !(inst.tags || []).some(t => t.toLowerCase().includes(q))) return false;
    }
    return true;
  }), [scored, typeFilter, showOnlyActive, holdings, selectedClass, search]);

  const toggleInstrument = (classKey, id) => {
    setHoldings(prev => {
      const set = new Set(prev[classKey] || []);
      if (set.has(id)) { if (set.size <= 1) return prev; set.delete(id); }
      else set.add(id);
      return { ...prev, [classKey]: set };
    });
  };

  const totalHoldings = Object.values(holdings).reduce((s, set) => s + set.size, 0);
  const activeCount = holdings[selectedClass]?.size || 0;

  const recSelected = recommended.filter(r => holdings[selectedClass]?.has(r.id)).length;
  const coverageRatio = recommended.length > 0 ? recSelected / Math.min(3, recommended.length) : 1;
  const coverageColor = coverageRatio >= 0.66 ? "#10B981" : coverageRatio >= 0.33 ? "#F59E0B" : "#EF4444";

  const handleSave = () => {
    const result = {};
    Object.keys(holdings).forEach(cls => {
      result[cls] = (EXTENDED_CATALOGUE[cls] || []).filter(i => holdings[cls].has(i.id));
    });
    onSave(result);
  };

  return (
    <div className="screen mesh-bg" style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {showToast && (
        <div className="hc-toast" role="status">
          ✅ Portfolio rebalanced successfully — now select your holdings
        </div>
      )}

      <div style={{
        padding: "18px 32px", borderBottom: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", gap: 16, flexShrink: 0,
      }}>
        <button className="back-btn" onClick={onBack} aria-label={isPostConfirm ? "Go to dashboard" : "Go back"}>
          ← {isPostConfirm ? "Dashboard" : "Back"}
        </button>
        <div style={{ width: 1, height: 28, background: "rgba(255,255,255,0.06)" }} />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <h1 style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 400 }}>
              Manage Holdings
            </h1>
            {isPostConfirm && (
              <span style={{
                fontSize: 10, padding: "3px 10px", borderRadius: 999, fontWeight: 700,
                background: "rgba(139,92,246,0.12)", color: "#A78BFA",
                border: "1px solid rgba(139,92,246,0.3)",
              }}>Step 2 of 2</span>
            )}
          </div>
          <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
            {customer.name} · {totalHoldings} instruments across {customer.allocation.length} classes
          </p>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{
          display: "flex", alignItems: "center", gap: 8, padding: "7px 14px",
          borderRadius: 10, background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.2)",
        }} aria-label="Live prices indicator">
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#10B981", animation: "tealPulse 2s ease infinite" }} />
          <span style={{ fontSize: 11, color: "#10B981", fontWeight: 600 }}>LIVE PRICES</span>
        </div>
        <button className="btn btn-primary" onClick={handleSave} aria-label={isPostConfirm ? "Done, go to dashboard" : "Save holdings"} style={{ padding: "12px 24px", fontSize: 14 }}>
          {isPostConfirm ? "Done — Go to Dashboard ✓" : "Save Holdings ✓"}
        </button>
      </div>

      <div style={{ flex: 1, display: "grid", gridTemplateColumns: "230px 1fr", overflow: "hidden" }}>
        <div style={{ borderRight: "1px solid rgba(255,255,255,0.05)", overflowY: "auto", padding: "16px 10px" }} role="navigation" aria-label="Asset class sidebar">
          <p style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 12, paddingLeft: 6 }}>
            Asset Classes
          </p>
          {customer.allocation.map(a => {
            const isSelected = selectedClass === a.class;
            const count = holdings[a.class]?.size || 0;
            const total = (EXTENDED_CATALOGUE[a.class] || []).length;
            const pct = proposedAlloc
              ? Math.round((proposedAlloc.find(p => p.class === a.class)?.proposed || a.pct) * 10) / 10
              : a.pct;
            const classInsts = EXTENDED_CATALOGUE[a.class] || [];
            const classScored = scoreInstruments(classInsts, customer);
            const classRec = classScored.slice(0, 3);
            const classRecSel = classRec.filter(r => holdings[a.class]?.has(r.id)).length;
            const classCov = classRec.length > 0 ? classRecSel / classRec.length : 1;
            const classCovColor = classCov >= 0.66 ? "#10B981" : classCov >= 0.33 ? "#F59E0B" : "#EF4444";

            return (
              <button
                key={a.class}
                onClick={() => { setSelectedClass(a.class); setTypeFilter("All"); setSearch(""); setShowOnlyActive(false); }}
                aria-label={`${a.class}, ${pct}% allocated, ${count} instruments selected`}
                aria-pressed={isSelected}
                style={{
                  width: "100%", textAlign: "left", padding: "14px 14px", borderRadius: 14, marginBottom: 4,
                  background: isSelected ? "rgba(13,148,136,0.14)" : "transparent",
                  border: `1.5px solid ${isSelected ? "rgba(13,148,136,0.38)" : "transparent"}`,
                  cursor: "pointer", transition: "all 0.15s",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 3, background: a.color, flexShrink: 0 }} />
                  <span style={{
                    fontSize: 12, fontWeight: 600,
                    color: isSelected ? "#14B8A6" : "var(--muted2)",
                    lineHeight: 1.2, flex: 1,
                  }}>
                    {a.class}
                  </span>
                  <span style={{
                    fontSize: 11, fontWeight: 800, color: a.color,
                    fontFamily: "var(--font-display)",
                  }}>{pct}%</span>
                </div>

                <div style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <div style={{ flex: 1, height: 4, borderRadius: 4, background: "rgba(255,255,255,0.06)" }}>
                      <div style={{
                        width: `${Math.max(5, (count / Math.max(total, 1)) * 100)}%`,
                        height: "100%", borderRadius: 4, background: classCovColor,
                        transition: "all 0.3s ease",
                      }} />
                    </div>
                    <span style={{ fontSize: 9, fontWeight: 700, color: classCovColor, minWidth: 26, textAlign: "right" }}>{count}/{total}</span>
                  </div>
                  {classCov < 0.66 && (
                    <span style={{ fontSize: 9, color: classCovColor, fontWeight: 500 }}>
                      {classRecSel === 0 ? "No picks yet" : `${classRec.length - classRecSel} rec. missing`}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          <div style={{
            marginTop: 12, padding: "14px", borderRadius: 14,
            background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)",
          }}>
            <p style={{ fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>Summary</p>
            <div style={{ fontSize: 22, fontFamily: "var(--font-display)", color: "var(--teal)", marginBottom: 4 }}>{totalHoldings}</div>
            <p style={{ fontSize: 11, color: "var(--muted)" }}>instruments selected</p>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{
            padding: "14px 22px", borderBottom: "1px solid rgba(255,255,255,0.05)",
            flexShrink: 0, display: "flex", flexDirection: "column", gap: 10,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {currentAlloc && (
                <div style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 12,
                  background: `${currentAlloc.color}12`, border: `1px solid ${currentAlloc.color}28`,
                }}>
                  <div style={{ width: 10, height: 10, borderRadius: 3, background: currentAlloc.color }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: currentAlloc.color }}>{currentAlloc.class}</span>
                  <span style={{ fontSize: 12, color: "var(--muted)" }}>{currentAlloc.pct}% allocated</span>
                  {proposedAlloc && (
                    <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 999, background: "rgba(139,92,246,0.1)", color: "#A78BFA", fontWeight: 600 }}>updated</span>
                  )}
                </div>
              )}
              <div style={{
                padding: "8px 14px", borderRadius: 12,
                background: activeCount > 0 ? "rgba(16,185,129,0.08)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${activeCount > 0 ? "rgba(16,185,129,0.25)" : "rgba(255,255,255,0.06)"}`,
              }}>
                <span style={{ fontSize: 12, color: activeCount > 0 ? "#10B981" : "var(--muted)", fontWeight: 600 }}>
                  {activeCount} selected · {instruments.length} available
                </span>
              </div>
              <div style={{
                padding: "8px 14px", borderRadius: 12,
                background: `${coverageColor}10`, border: `1px solid ${coverageColor}30`,
                display: "flex", alignItems: "center", gap: 6,
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: coverageColor }} />
                <span style={{ fontSize: 11, color: coverageColor, fontWeight: 600 }}>
                  {recSelected}/{Math.min(3, recommended.length)} recommended picked
                </span>
              </div>
              <button onClick={() => setShowOnlyActive(v => !v)} aria-label={showOnlyActive ? "Show all instruments" : "Show only active instruments"} aria-pressed={showOnlyActive} style={{
                padding: "8px 14px", borderRadius: 12, cursor: "pointer", fontSize: 11, fontWeight: 600,
                background: showOnlyActive ? "rgba(13,148,136,0.14)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${showOnlyActive ? "rgba(13,148,136,0.38)" : "rgba(255,255,255,0.06)"}`,
                color: showOnlyActive ? "#0D9488" : "var(--muted)", transition: "all 0.15s",
              }}>
                {showOnlyActive ? "✓ Active only" : "Show all"}
              </button>
              <div style={{ flex: 1 }} />
              <div style={{
                display: "flex", alignItems: "center", gap: 7, padding: "8px 14px", borderRadius: 12,
                background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)",
              }}>
                <span style={{ fontSize: 13, color: "var(--muted)" }} aria-hidden="true">⌕</span>
                <input
                  value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="name, ticker, tag…"
                  aria-label="Search instruments by name, ticker, or tag"
                  style={{
                    background: "transparent", border: "none", outline: "none",
                    color: "var(--text)", fontSize: 12, fontFamily: "var(--font-body)", width: 160,
                  }}
                />
                {search && (
                  <button onClick={() => setSearch("")} aria-label="Clear search" style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 15, padding: 0 }}>×</button>
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }} role="toolbar" aria-label="Filter by instrument type">
              {types.map(t => {
                const tc = t === "All" ? "#0D9488" : hcTypeColor(t);
                const isActive = typeFilter === t;
                return (
                  <button key={t} onClick={() => setTypeFilter(t)} aria-label={`Filter: ${t}`} aria-pressed={isActive} style={{
                    padding: "5px 12px", borderRadius: 999, fontSize: 10, fontWeight: 600, cursor: "pointer",
                    background: isActive ? `${tc}20` : "rgba(255,255,255,0.03)",
                    border: `1px solid ${isActive ? `${tc}55` : "rgba(255,255,255,0.06)"}`,
                    color: isActive ? tc : "var(--muted)", transition: "all 0.15s",
                  }}>{t}</button>
                );
              })}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "0" }}>
            {!showOnlyActive && !search && typeFilter === "All" && recommended.length > 0 && (
              <div style={{
                padding: "18px 22px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)",
                background: "rgba(13,148,136,0.03)",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                  <span style={{ fontSize: 14 }}>✦</span>
                  <span style={{
                    fontSize: 11, fontWeight: 700, color: "var(--teal)",
                    textTransform: "uppercase", letterSpacing: "0.08em",
                  }}>Recommended for {customer.name.split(" ")[0]}</span>
                  <span style={{ fontSize: 10, color: "var(--muted)", fontWeight: 400 }}>— {customer.risk} · {customer.goal} · {customer.horizon}Y</span>
                </div>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${Math.min(4, recommended.length)}, 1fr)`,
                  gap: 10,
                }}>
                  {recommended.map(inst => (
                    <HCInstrumentCard
                      key={inst.id}
                      instrument={inst}
                      isActive={holdings[selectedClass]?.has(inst.id) || false}
                      onToggle={() => toggleInstrument(selectedClass, inst.id)}
                      score={inst.score}
                    />
                  ))}
                </div>
              </div>
            )}

            <div style={{ padding: "14px 20px" }}>
              {!showOnlyActive && !search && typeFilter === "All" && recommended.length > 0 && (
                <p style={{
                  fontSize: 10, color: "var(--muted)", textTransform: "uppercase",
                  letterSpacing: "0.08em", marginBottom: 12, paddingLeft: 2,
                }}>All instruments</p>
              )}
              {filtered.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px 0", color: "var(--muted)" }}>
                  <p style={{ fontSize: 26, marginBottom: 10 }}>🔍</p>
                  <p style={{ fontSize: 14 }}>No instruments match your filters.</p>
                  <button onClick={() => { setSearch(""); setTypeFilter("All"); setShowOnlyActive(false); }}
                    aria-label="Clear all filters"
                    style={{ marginTop: 10, fontSize: 12, color: "var(--teal)", background: "none", border: "none", cursor: "pointer", textDecoration: "underline" }}>
                    Clear filters
                  </button>
                </div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 10 }}>
                  {filtered.map(inst => (
                    <HCInstrumentCard
                      key={inst.id}
                      instrument={inst}
                      isActive={holdings[selectedClass]?.has(inst.id) || false}
                      onToggle={() => toggleInstrument(selectedClass, inst.id)}
                      isRecommended={recommendedIds.has(inst.id)}
                      score={inst.score}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {activeCount > 0 && (
            <div style={{
              padding: "12px 22px", borderTop: "1px solid rgba(255,255,255,0.06)",
              background: "rgba(7,12,24,0.92)", backdropFilter: "blur(16px)",
              display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", flexShrink: 0,
            }} role="status" aria-label={`${activeCount} instruments selected for ${currentAlloc?.class}`}>
              <span style={{
                fontSize: 10, color: "var(--teal)", textTransform: "uppercase",
                letterSpacing: "0.08em", fontWeight: 700, flexShrink: 0,
              }}>
                {currentAlloc?.class} ({activeCount}):
              </span>
              {(EXTENDED_CATALOGUE[selectedClass] || [])
                .filter(i => holdings[selectedClass]?.has(i.id))
                .map(i => (
                  <span key={i.id} style={{
                    fontSize: 10, padding: "3px 10px", borderRadius: 999, fontWeight: 600,
                    background: `${hcTypeColor(i.type)}14`,
                    border: `1px solid ${hcTypeColor(i.type)}28`,
                    color: hcTypeColor(i.type),
                  }}>
                    {i.name.length > 30 ? i.name.substring(0, 30) + "…" : i.name}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};