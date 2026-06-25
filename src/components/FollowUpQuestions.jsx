export const FollowUpQuestions = ({ questions, loading, onSelect }) => {
  if (loading) {
    return (
      <div style={{ marginTop: 16 }}>
        <p className="section-label" style={{ marginBottom: 8, fontSize: 10, letterSpacing: "0.1em" }}>
          Generating follow-up questions…
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {[90, 75, 85].map((w, i) => (
            <div
              key={i}
              className="skeleton"
              style={{ height: 36, width: `${w}%`, borderRadius: 10 }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (!questions || questions.length === 0) return null;

  return (
    <div style={{ marginTop: 16 }} role="list" aria-label="Follow-up questions">
      <p className="section-label" style={{ marginBottom: 8, fontSize: 10, letterSpacing: "0.1em" }}>
        ✦ Explore further
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {questions.map((q, i) => (
          <button key={i} className="followup-btn" onClick={() => onSelect(q)} aria-label={`Follow up: ${q}`} role="listitem">
            <span
              style={{
                color: "var(--teal)",
                fontSize: 11,
                flexShrink: 0,
                marginTop: 1,
              }}
            >
              →
            </span>
            <span>{q}</span>
          </button>
        ))}
      </div>
    </div>
  );
};