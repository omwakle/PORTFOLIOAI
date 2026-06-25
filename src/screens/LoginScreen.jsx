import { useState, useEffect, useRef, useCallback } from "react";
import { Avatar } from "../components/Avatar";
import { RISK_COLORS, GOAL_ICONS } from "../data/constants";
import { formatValue } from "../utils/formatting";
import { useCustomerPolling } from "../hooks/useCustomerPolling";
import SyncToast from "../components/SyncToast";

export const LoginScreen = ({ onLogin }) => {
  const [customers, setCustomers] = useState([]);
  const [loadState, setLoadState] = useState("loading");
  const [activeLetter, setActiveLetter] = useState(null);
  const [selected, setSelected] = useState(null);
  const [entering, setEntering] = useState(false);
  const cardRefs = useRef({});

  // ─── Phase 3: Polling for new customers ─────────────────────────────────────
  const { changeDetected, acknowledgeChange } = useCustomerPolling(15000);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const prevCountRef = useRef(null);

  // ─── Fetch customers (extracted so polling can re-use it) ───────────────────
  const fetchCustomers = useCallback(() => {
    return fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (!data.customers?.length) {
          setLoadState("empty");
          return null;
        }
        const sorted = [...data.customers].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        setCustomers(sorted);
        setLoadState("ok");
        return sorted;
      })
      .catch(() => {
        setLoadState("error");
        return null;
      });
  }, []);

  // ─── Initial load ───────────────────────────────────────────────────────────
  useEffect(() => {
    fetchCustomers().then((sorted) => {
      if (sorted) prevCountRef.current = sorted.length;
    });
  }, [fetchCustomers]);

  // ─── Phase 3: React to changes detected by polling ──────────────────────────
  useEffect(() => {
    if (!changeDetected) return;

    fetchCustomers().then((sorted) => {
      if (sorted) {
        const prevCount = prevCountRef.current;
        const newCount = sorted.length;
        const diff = newCount - (prevCount || 0);

        if (diff > 0) {
          const newNames = sorted.slice(-diff).map((c) => c.name);
          const nameList =
            newNames.length <= 2
              ? newNames.join(" and ")
              : `${newNames.length} new customers`;
          setToastMessage(`${nameList} added!`);
          setToastVisible(true);
        } else if (prevCount !== null && newCount !== prevCount) {
          setToastMessage("Customer list updated");
          setToastVisible(true);
        }

        prevCountRef.current = newCount;
      }
      acknowledgeChange();
    });
  }, [changeDetected, fetchCustomers, acknowledgeChange]);

  // ─── Everything below is your original code, untouched ──────────────────────

  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const visibleLetters = new Set(
    customers.map((c) => c.name[0].toUpperCase())
  );
  const filtered = activeLetter
    ? customers.filter((c) => c.name.toUpperCase().startsWith(activeLetter))
    : customers;

  const handleCardTap = (c) => {
    if (selected?.id === c.id) {
      setEntering(true);
      setTimeout(() => onLogin(c), 600);
    } else {
      setSelected(c);
    }
  };

  const handleConfirm = () => {
    if (!selected) return;
    setEntering(true);
    setTimeout(() => onLogin(selected), 600);
  };

  return (
    <div
      className="screen mesh-bg dot-bg"
      style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      {/* Header */}
      <div
        style={{
          padding: "24px 48px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "var(--teal)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
            }}
            aria-hidden="true"
          >
            ◈
          </div>
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 24,
              fontWeight: 400,
              letterSpacing: "-0.01em",
            }}
          >
            PortfolioIQ
          </span>
        </div>
        <div
          style={{
            fontSize: 13,
            color: "var(--muted)",
            background: "var(--card)",
            border: "1px solid var(--card-border)",
            padding: "8px 16px",
            borderRadius: 999,
          }}
          aria-label={`Today's date`}
        >
          {new Date().toLocaleDateString("en-US", {
            weekday: "short",
            month: "long",
            day: "numeric",
          })}
        </div>
      </div>

      {/* Title */}
      <div
        style={{ textAlign: "center", padding: "20px 0 16px" }}
        className="fade-up"
      >
        <p
          style={{
            fontSize: 13,
            color: "var(--teal)",
            fontWeight: 500,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            marginBottom: 8,
          }}
        >
          Welcome
        </p>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "clamp(28px,2.8vw,42px)",
            fontWeight: 400,
            letterSpacing: "-0.01em",
            lineHeight: 1.15,
            color: "var(--text)",
          }}
          className="glow"
        >
          Tap your name to begin
        </h1>
      </div>

      {/* Alphabet filter */}
      {loadState === "ok" && (
        <div
          className="fade-up stagger-2"
          role="toolbar"
          aria-label="Filter customers by letter"
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 4,
            padding: "0 48px 14px",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={() => setActiveLetter(null)}
            aria-label="Show all customers"
            aria-pressed={activeLetter === null}
            style={{
              minWidth: 36,
              height: 36,
              borderRadius: 8,
              border: "none",
              cursor: "pointer",
              fontFamily: "var(--font-body)",
              fontSize: 12,
              fontWeight: 700,
              transition: "all 0.15s",
              background:
                activeLetter === null ? "var(--teal)" : "rgba(255,255,255,0.05)",
              color: activeLetter === null ? "white" : "var(--muted)",
            }}
          >
            All
          </button>
          {ALPHABET.map((l) => (
            <button
              key={l}
              onClick={() =>
                setActiveLetter(activeLetter === l ? null : l)
              }
              disabled={!visibleLetters.has(l)}
              aria-label={`Filter by letter ${l}`}
              aria-pressed={activeLetter === l}
              style={{
                minWidth: 36,
                height: 36,
                borderRadius: 8,
                border: "none",
                cursor: visibleLetters.has(l) ? "pointer" : "default",
                fontFamily: "var(--font-body)",
                fontSize: 13,
                fontWeight: 600,
                transition: "all 0.15s",
                background:
                  activeLetter === l
                    ? "var(--teal)"
                    : visibleLetters.has(l)
                      ? "rgba(255,255,255,0.06)"
                      : "transparent",
                color:
                  activeLetter === l
                    ? "white"
                    : visibleLetters.has(l)
                      ? "var(--muted2)"
                      : "rgba(255,255,255,0.15)",
              }}
            >
              {l}
            </button>
          ))}
        </div>
      )}

      {/* Customer list area */}
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          padding: "0 48px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {loadState === "loading" && (
          <div style={{ flex: 1, padding: "0 0 24px" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 14,
              }}
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="fade-up"
                  style={{
                    minHeight: 90,
                    borderRadius: 18,
                    padding: "18px 20px",
                    background: "rgba(255,255,255,0.04)",
                    border: "2px solid rgba(255,255,255,0.08)",
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    animationDelay: `${i * 0.05}s`,
                  }}
                >
                  <div
                    className="skeleton"
                    style={{ width: 44, height: 44, borderRadius: 15, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton" style={{ height: 16, width: "75%", marginBottom: 8 }} />
                    <div className="skeleton" style={{ height: 12, width: "50%", marginBottom: 10 }} />
                    <div style={{ display: "flex", gap: 6 }}>
                      <div className="skeleton" style={{ height: 18, width: 65, borderRadius: 999 }} />
                      <div className="skeleton" style={{ height: 18, width: 90, borderRadius: 999 }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {loadState === "error" && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
            }}
          >
            <div
              className="glass"
              style={{
                padding: "32px 40px",
                textAlign: "center",
                border: "1px solid rgba(239,68,68,0.25)",
                maxWidth: 480,
              }}
              role="alert"
            >
              <p style={{ fontSize: 22, marginBottom: 12 }}>⚠️</p>
              <p
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: "#EF4444",
                  marginBottom: 8,
                }}
              >
                Could not load customers
              </p>
              <p
                style={{
                  fontSize: 13,
                  color: "var(--muted)",
                  lineHeight: 1.7,
                }}
              >
                The server may not be running.
                <br />
                Start it with{" "}
                <code
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    padding: "2px 6px",
                    borderRadius: 4,
                  }}
                >
                  node server.js
                </code>{" "}
                and refresh.
              </p>
            </div>
          </div>
        )}

        {loadState === "empty" && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
            }}
          >
            <div
              className="glass"
              style={{ padding: "32px 40px", textAlign: "center", maxWidth: 480 }}
            >
              <p
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: "var(--muted2)",
                  marginBottom: 8,
                }}
              >
                No customers loaded
              </p>
              <p style={{ fontSize: 13, color: "var(--muted)" }}>
                Please contact support or check customers.csv.
              </p>
            </div>
          </div>
        )}

        {loadState === "ok" && (
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              paddingBottom: selected ? 120 : 24,
            }}
          >
            {filtered.length === 0 ? (
              <div
                style={{
                  textAlign: "center",
                  padding: "40px 0",
                  color: "var(--muted)",
                  fontSize: 14,
                }}
              >
                No names starting with &ldquo;{activeLetter}&rdquo;
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(220px, 1fr))",
                  gap: 14,
                }}
                role="list"
                aria-label="Customer list"
              >
                {filtered.map((c) => {
                  const isSelected = selected?.id === c.id;
                  return (
                    <button
                      key={c.id}
                      ref={(el) => (cardRefs.current[c.id] = el)}
                      onClick={() => handleCardTap(c)}
                      role="listitem"
                      aria-label={`Select ${c.name}, ${c.age} years, ${c.risk} risk, ${c.goal}`}
                      aria-pressed={isSelected}
                      style={{
                        minHeight: 90,
                        borderRadius: 18,
                        padding: "18px 20px",
                        background: isSelected
                          ? "rgba(13,148,136,0.12)"
                          : "rgba(255,255,255,0.04)",
                        border: `2px solid ${isSelected ? "var(--teal)" : "rgba(255,255,255,0.08)"}`,
                        boxShadow: isSelected
                          ? "0 0 0 3px rgba(13,148,136,0.2), 0 0 24px rgba(13,148,136,0.15)"
                          : "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 14,
                        textAlign: "left",
                        transition: "all 0.2s ease",
                        animation: isSelected
                          ? "tealPulse 1.4s ease infinite"
                          : "none",
                      }}
                    >
                      <Avatar name={c.name} size={44} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontFamily: "var(--font-display)",
                            fontSize: 17,
                            fontWeight: 400,
                            color: isSelected
                              ? "var(--teal)"
                              : "var(--text)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {c.name}
                        </p>
                        <p
                          style={{
                            fontSize: 11,
                            color: "var(--muted)",
                            marginTop: 3,
                          }}
                        >
                          {c.age}y · {c.location}
                        </p>
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            marginTop: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            style={{
                              fontSize: 10,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: `${RISK_COLORS[c.risk]}18`,
                              color: RISK_COLORS[c.risk],
                              fontWeight: 600,
                            }}
                          >
                            {c.risk}
                          </span>
                          <span
                            style={{
                              fontSize: 10,
                              padding: "2px 8px",
                              borderRadius: 999,
                              background: "rgba(255,255,255,0.05)",
                              color: "var(--muted2)",
                            }}
                          >
                            {GOAL_ICONS[c.goal] || "📊"} {c.goal}
                          </span>
                        </div>
                        {isSelected && (
                          <p
                            style={{
                              fontSize: 11,
                              color: "var(--teal)",
                              marginTop: 6,
                              fontWeight: 600,
                            }}
                          >
                            Tap again to confirm
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom bar — selected */}
      {selected && !entering && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: "rgba(7,12,24,0.96)",
            borderTop: "1px solid rgba(13,148,136,0.3)",
            backdropFilter: "blur(20px)",
            padding: "16px 48px",
            display: "flex",
            alignItems: "center",
            gap: 20,
            animation: "fadeUp 0.25s ease",
          }}
        >
          <Avatar name={selected.name} size={44} />
          <div style={{ flex: 1 }}>
            <p
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 18,
                fontWeight: 400,
              }}
            >
              {selected.name}
            </p>
            <p
              style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}
            >
              {formatValue(selected.totalValue, selected.currency)} portfolio ·{" "}
              {selected.risk} risk
            </p>
          </div>
          <button
            className="btn"
            onClick={() => setSelected(null)}
            aria-label="Cancel selection"
            style={{
              padding: "12px 20px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "var(--muted2)",
              fontSize: 14,
            }}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            aria-label={`Confirm and enter ${selected.name}'s portfolio`}
            style={{ padding: "14px 32px", fontSize: 16 }}
          >
            Enter →
          </button>
        </div>
      )}

      {/* Bottom bar — entering */}
      {entering && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            background: "rgba(7,12,24,0.96)",
            borderTop: "1px solid rgba(13,148,136,0.3)",
            backdropFilter: "blur(20px)",
            padding: "16px 48px",
            display: "flex",
            alignItems: "center",
            gap: 16,
            animation: "fadeUp 0.25s ease",
          }}
          role="status"
          aria-label="Loading portfolio"
        >
          <div style={{ width: 20, height: 20 }}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              style={{ animation: "spin 1s linear infinite" }}
              aria-hidden="true"
            >
              <circle cx="10" cy="10" r="8" fill="none" stroke="rgba(13,148,136,0.2)" strokeWidth="2.5" />
              <path d="M 10 2 A 8 8 0 0 1 18 10" fill="none" stroke="var(--teal)" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <p
            style={{ fontSize: 15, color: "var(--teal)", fontWeight: 500 }}
          >
            Loading {selected?.name}&apos;s portfolio…
          </p>
        </div>
      )}

      {/* Phase 3: Sync toast notification */}
      <SyncToast
        visible={toastVisible}
        message={toastMessage}
        onDismiss={() => setToastVisible(false)}
      />
    </div>
  );
};