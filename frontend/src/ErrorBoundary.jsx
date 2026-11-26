import React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an unhandled error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#0b1329",
          color: "#f8fafc",
          fontFamily: "'Inter', sans-serif",
          padding: "2rem"
        }}>
          <div style={{
            maxWidth: "540px",
            width: "100%",
            backgroundColor: "#131f37",
            border: "1px solid #1e293b",
            borderRadius: "14px",
            padding: "2rem",
            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
            textAlign: "center"
          }}>
            <div style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              backgroundColor: "rgba(239, 68, 68, 0.15)",
              color: "#ef4444",
              marginBottom: "1rem"
            }}>
              <AlertTriangle size={28} />
            </div>

            <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: "0 0 0.5rem 0", color: "#ffffff" }}>
              Something went wrong
            </h2>

            <p style={{ fontSize: "0.88rem", color: "#94a3b8", margin: "0 0 1.25rem 0", lineHeight: 1.5 }}>
              The application encountered an unexpected runtime error. Your data is safe.
            </p>

            {import.meta.env.DEV && this.state.error && (
              <div style={{
                backgroundColor: "#090f1d",
                border: "1px solid #233554",
                borderRadius: "8px",
                padding: "0.85rem 1rem",
                textAlign: "left",
                fontFamily: "monospace",
                fontSize: "0.78rem",
                color: "#fca5a5",
                marginBottom: "1.5rem",
                overflowX: "auto",
                maxHeight: "160px"
              }}>
                {this.state.error.toString()}
              </div>
            )}

            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
              <button
                onClick={this.handleReload}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.6rem 1.25rem",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <RefreshCw size={14} /> Refresh Page
              </button>

              <button
                onClick={this.handleReset}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  padding: "0.6rem 1.25rem",
                  backgroundColor: "transparent",
                  color: "#cbd5e1",
                  border: "1px solid #334155",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <Home size={14} /> Return to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
