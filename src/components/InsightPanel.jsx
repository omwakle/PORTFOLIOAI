import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useClaudeAI } from "../hooks/useClaudeAI";
import { buildPrompt } from "../lib/prompts";
import { parseAIResponse } from "../utils/parseAIResponse";
import { generateFollowUpQuestions } from "../utils/followups";
import { ThinkingAnimation } from "./ThinkingAnimation";
import { MarkdownText } from "./MarkdownText";
import { FollowUpQuestions } from "./FollowUpQuestions";

export const InsightPanel = ({ chip, customer, proposedAlloc, onClose }) => {
  const { ask, loading, error, response, clear } = useClaudeAI({
    initialLoading: true,
  });
  const [activeChip, setActiveChip] = useState(chip);
  const [apiFallbackFollowUps, setApiFallbackFollowUps] = useState([]);
  const [apiFetchDone, setApiFetchDone] = useState(false);
  const [history, setHistory] = useState([]);
  const [restoredResponse, setRestoredResponse] = useState(null);
  const [restoredFollowUps, setRestoredFollowUps] = useState(null);

  const followUpAbortRef = useRef(null);

  const parsed = useMemo(() => {
    if (!response) return { text: null, followUps: [] };
    return parseAIResponse(response);
  }, [response]);

  const embeddedFollowUps = useMemo(
    () => (parsed.followUps.length > 0 ? parsed.followUps : null),
    [parsed.followUps]
  );

  useEffect(() => {
    if (restoredResponse) return;
    const prompt = buildPrompt(activeChip, customer, proposedAlloc, null, history);
    ask(prompt);
  }, [activeChip]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only fetch follow-ups via API when no embedded ones exist
  useEffect(() => {
    if (!parsed.text || loading) return;
    if (embeddedFollowUps) return;

    let cancelled = false;
    followUpAbortRef.current = { cancelled: false };
    const ref = followUpAbortRef.current;

    generateFollowUpQuestions(parsed.text, activeChip, customer)
      .then((qs) => {
        if (!ref.cancelled && !cancelled) {
          setApiFallbackFollowUps(qs);
        }
      })
      .catch(() => {
        if (!ref.cancelled && !cancelled) {
          setApiFallbackFollowUps([
            "Tell me more.",
            "What are the risks?",
            "What should I do next?",
          ]);
        }
      })
      .finally(() => {
        if (!ref.cancelled && !cancelled) {
          setApiFetchDone(true);
        }
      });

    return () => {
      cancelled = true;
      ref.cancelled = true;
    };
  }, [parsed.text, loading, embeddedFollowUps]); // eslint-disable-line react-hooks/exhaustive-deps

  // Derive display values — no synchronous setState needed
  const displayFollowUps = restoredFollowUps || embeddedFollowUps || apiFallbackFollowUps;
  const needsApiFetch = !restoredFollowUps && !embeddedFollowUps;
  const displayFollowUpsLoading = needsApiFetch && !apiFetchDone && !!parsed.text && !loading;

  const handleFollowUp = useCallback(
    (q) => {
      const currentText = restoredResponse || parsed.text;
      if (currentText) {
        setHistory((prev) => [
          ...prev,
          { question: activeChip, response: currentText, followUps: displayFollowUps },
        ]);
      }
      if (followUpAbortRef.current) followUpAbortRef.current.cancelled = true;
      setRestoredResponse(null);
      setRestoredFollowUps(null);
      setApiFallbackFollowUps([]);
      setApiFetchDone(false);
      setActiveChip(q);
    },
    [restoredResponse, parsed.text, activeChip, displayFollowUps]
  );

  const handleBack = useCallback(() => {
    if (history.length === 0) {
      onClose();
      return;
    }
    const prev = history[history.length - 1];
    if (followUpAbortRef.current) followUpAbortRef.current.cancelled = true;
    setHistory((h) => h.slice(0, -1));
    setActiveChip(prev.question);
    setRestoredResponse(prev.response);
    setRestoredFollowUps(prev.followUps);
    setApiFallbackFollowUps([]);
    setApiFetchDone(false);
    clear();
  }, [history, onClose, clear]);

  const shownText = restoredResponse || parsed.text;

  return (
    <div
      className="panel-in"
      role="dialog"
      aria-label={`AI Advisor: ${activeChip}`}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: "min(460px, 42%)",
        background: "rgba(7,12,24,0.98)",
        borderLeft: "1px solid rgba(13,148,136,0.25)",
        backdropFilter: "blur(24px)",
        display: "flex",
        flexDirection: "column",
        zIndex: 100,
        boxShadow: "-20px 0 60px rgba(0,0,0,0.5)",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "24px 28px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {history.length > 0 && (
              <button className="ai-nav-btn" onClick={handleBack} aria-label="Go back to previous question">
                ← Back
              </button>
            )}
            <div className="ai-icon-lg">✦</div>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 18,
                fontWeight: 400,
                color: "var(--teal)",
              }}
            >
              AI Advisor
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginTop: 4,
            }}
          >
            {history.length > 0 && (
              <span style={{ fontSize: 11, color: "var(--muted)" }}>
                {history.length} previous ·{" "}
              </span>
            )}
            <p style={{ fontSize: 13, color: "var(--muted)" }}>{activeChip}</p>
          </div>
        </div>
        <button
          className="btn"
          onClick={onClose}
          aria-label="Close AI advisor panel"
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: "var(--card)",
            border: "1px solid var(--card-border)",
            color: "var(--muted2)",
            fontSize: 18,
          }}
        >
          ×
        </button>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
        {loading && <ThinkingAnimation />}
        {error && !loading && (
          <div className="error-card">
            <p className="error-msg" style={{ fontWeight: 600 }}>
              Connection error
            </p>
            <p
              style={{
                fontSize: 13,
                color: "var(--muted2)",
                lineHeight: 1.7,
                marginBottom: 16,
              }}
            >
              {error}
            </p>
            <button
              className="btn btn-ghost"
              onClick={() =>
                ask(buildPrompt(activeChip, customer, proposedAlloc))
              }
              aria-label="Retry AI request"
              style={{ fontSize: 13 }}
            >
              ↺ Try Again
            </button>
          </div>
        )}
        {shownText && !loading && (
          <div>
            <div className="teal-bar-lg" />
            <MarkdownText
              text={shownText}
              fontSize={15}
              lineHeight={1.85}
            />
            <FollowUpQuestions
              questions={displayFollowUps}
              loading={displayFollowUpsLoading}
              onSelect={handleFollowUp}
            />
          </div>
        )}
      </div>
    </div>
  );
};