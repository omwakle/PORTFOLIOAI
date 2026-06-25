export const MarkdownText = ({ text, fontSize = 14, lineHeight = 1.85 }) => {
    if (!text) return null;
    const parseInline = (str) => {
      const parts = [];
      const re = /(\*\*(.+?)\*\*|\*(.+?)\*)/g;
      let last = 0,
        m;
      while ((m = re.exec(str)) !== null) {
        if (m.index > last)
          parts.push(<span key={last}>{str.slice(last, m.index)}</span>);
        if (m[0].startsWith("**")) {
          parts.push(
            <strong
              key={m.index}
              style={{ color: "var(--text)", fontWeight: 700 }}
            >
              {m[2]}
            </strong>
          );
        } else {
          parts.push(
            <em
              key={m.index}
              style={{ color: "var(--muted2)", fontStyle: "italic" }}
            >
              {m[3]}
            </em>
          );
        }
        last = m.index + m[0].length;
      }
      if (last < str.length)
        parts.push(<span key={last}>{str.slice(last)}</span>);
      return parts.length ? parts : str;
    };
    const lines = text.split("\n").filter((l) => l.trim());
    return (
      <div
        style={{
          lineHeight,
          fontSize,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {lines.map((line, i) => {
          const trimmed = line.trim();
          const numMatch = trimmed.match(/^(\d+)\.(\s+.*)$/);
          if (numMatch) {
            return (
              <div
                key={i}
                style={{ display: "flex", gap: 10, alignItems: "flex-start" }}
              >
                <span
                  style={{
                    color: "var(--teal)",
                    fontWeight: 800,
                    fontFamily: "var(--font-display)",
                    fontStyle: "italic",
                    fontSize: fontSize - 1,
                    minWidth: 20,
                    marginTop: 2,
                  }}
                >
                  {numMatch[1]}.
                </span>
                <span style={{ color: "var(--muted2)", flex: 1 }}>
                  {parseInline(numMatch[2].trim())}
                </span>
              </div>
            );
          }
          const boldHeading = trimmed.match(/^\*\*(.+?)\*\*:?$/);
          if (boldHeading) {
            return (
              <p
                key={i}
                style={{
                  color: "var(--text)",
                  fontWeight: 700,
                  fontSize: fontSize - 1,
                  marginTop: i > 0 ? 6 : 0,
                }}
              >
                {boldHeading[1]}
              </p>
            );
          }
          return (
            <p key={i} style={{ color: "var(--muted2)", margin: 0 }}>
              {parseInline(trimmed)}
            </p>
          );
        })}
      </div>
    );
  };