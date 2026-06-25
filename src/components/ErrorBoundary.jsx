import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary]", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#070C18",
            fontFamily: "'Geist', sans-serif",
          }}
        >
          <div
            style={{
              maxWidth: 480,
              padding: "40px",
              borderRadius: 20,
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(239,68,68,0.25)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
            <h2
              style={{
                fontFamily: "'Instrument Serif', serif",
                fontStyle: "italic",
                fontSize: 24,
                fontWeight: 400,
                color: "#EF4444",
                marginBottom: 12,
              }}
            >
              Something went wrong
            </h2>
            <p
              style={{
                fontSize: 14,
                color: "#94A3B8",
                lineHeight: 1.7,
                marginBottom: 8,
              }}
            >
              {this.state.error?.message || "An unexpected error occurred."}
            </p>
            <p
              style={{
                fontSize: 12,
                color: "#64748B",
                lineHeight: 1.6,
                marginBottom: 24,
              }}
            >
              This usually resolves by refreshing. If the problem persists,
              check that{" "}
              <code
                style={{
                  background: "rgba(255,255,255,0.06)",
                  padding: "2px 6px",
                  borderRadius: 4,
                }}
              >
                node server.js
              </code>{" "}
              is running.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <button
                onClick={() => window.location.reload()}
                style={{
                  padding: "12px 28px",
                  borderRadius: 14,
                  background: "#0D9488",
                  color: "white",
                  border: "none",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "'Geist', sans-serif",
                }}
              >
                Refresh Page
              </button>
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                style={{
                  padding: "12px 28px",
                  borderRadius: 14,
                  background: "transparent",
                  color: "#94A3B8",
                  border: "1px solid rgba(255,255,255,0.08)",
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                  fontFamily: "'Geist', sans-serif",
                }}
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}