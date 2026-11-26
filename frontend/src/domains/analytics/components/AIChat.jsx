/**
 * AIChat — Compact Enterprise AI Assistant for Norway Company Intelligence.
 *
 * Requirements:
 * - Fixed floating panel (360-400px wide, 480-560px high, bottom: 24px, right: 24px)
 * - Does not push page content or resize layout
 * - Header: AI icon, "Norway Intelligence AI", subtitle, Back button, 34px Close button
 * - Status: Active · Verified BRREG Data (+ company context badge when applicable)
 * - Compact input row: [ Ask a question... ] [🎤] [➤] (38-42px high)
 * - Quick questions: compact chips wrapping naturally
 * - AI response area: compact card, clean line-height, source context
 * - Audio: NO auto-play. Explicit "Read Aloud" click only. Cancels immediately on close.
 * - Mic: Only requests permission after user explicitly clicks microphone.
 * - Back button: Returns to previous state without closing panel.
 * - Suggested explorations: compact clickable rows
 * - Safe z-index, fully responsive, error-resilient
 */
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Sparkles, X, ArrowLeft, Send, Mic, MicOff,
  Volume2, VolumeX, Loader2, RotateCcw, ChevronRight,
  CheckCircle2, Building2
} from "lucide-react";
import { sendAIChat, fetchAIHealth } from "@/api";

const WELCOME_TEXT =
  "Ask about any Norwegian company, verified annual operating revenue, national rankings, or statutory financial performance grounded in official Brønnøysundregistrene data.";

const GENERAL_QUICK_ACTIONS = [
  { label: "Who is #1 by revenue?", q: "Who is #1 by revenue?" },
  { label: "Top 5 companies", q: "Show top 5 companies by revenue" },
  { label: "Find Equinor", q: "Find Equinor" },
  { label: "Biggest movers", q: "Who are the biggest revenue movers?" },
  { label: "Compare companies", q: "Compare Equinor and DNB" },
];

const SUGGESTED_EXPLORATIONS = [
  { category: "MARKET LEADERS", q: "Who is #1 by revenue in 2024?" },
  { category: "PROFITABILITY", q: "Which companies had the highest operating margin?" },
  { category: "SECTOR GROWTH", q: "Which industry sectors grew the fastest?" },
  { category: "FILING INTEGRITY", q: "How is statutory revenue verified from Brønnøysund?" },
];

const AI_TIMEOUT_MS = 25000;

const getSpeechRecognition = () =>
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const stripMarkdown = (text = "") =>
  text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`(.*?)`/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/\n+/g, " ")
    .trim();

export default function AIChat({
  open,
  onClose,
  onSelectCompany,
  onNavigate,
  selectedOrg = null,
  companyName = null,
  initialQuestion = null,
}) {
  const [messages, setMessages] = useState([
    { id: "welcome", role: "assistant", text: WELCOME_TEXT },
  ]);
  const [historyStack, setHistoryStack] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState({ status: "checking", mode: "grounded_db" });
  const [voiceState, setVoiceState] = useState("idle"); // idle | listening | error
  const [voiceError, setVoiceError] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [lastInitialQ, setLastInitialQ] = useState("");

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Stop any active speech synthesis
  const stopSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
  }, []);

  // Stop voice recognition
  const stopVoice = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (_) {}
      recognitionRef.current = null;
    }
    setVoiceState("idle");
    setVoiceError("");
  }, []);

  // Safe Close
  const handleClose = useCallback(() => {
    stopSpeech();
    stopVoice();
    onClose?.();
  }, [stopSpeech, stopVoice, onClose]);

  // Safe Back
  const handleBack = useCallback(() => {
    stopSpeech();
    stopVoice();
    setHistoryStack((prev) => {
      if (prev.length === 0) {
        setMessages([{ id: "welcome", role: "assistant", text: WELCOME_TEXT }]);
        return [];
      }
      const last = prev[prev.length - 1];
      setMessages(last);
      return prev.slice(0, -1);
    });
  }, [stopSpeech, stopVoice]);

  // Clean speech synthesis: ONLY runs on explicit user click, NEVER auto-plays
  const handleToggleReadAloud = (msgId, text) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speakingMsgId === msgId) {
      stopSpeech();
      return;
    }

    stopSpeech();
    const clean = stripMarkdown(text);
    if (!clean) return;

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = 1.0;
    utterance.onstart = () => setSpeakingMsgId(msgId);
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    window.speechSynthesis.speak(utterance);
  };

  // Explicit microphone activation (never auto-requested)
  const handleToggleMic = async () => {
    stopSpeech();

    if (voiceState === "listening") {
      stopVoice();
      return;
    }

    const SR = getSpeechRecognition();
    if (!SR) {
      setVoiceState("error");
      setVoiceError("Microphone input is not supported in this browser.");
      return;
    }

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (_) {
      setVoiceState("error");
      setVoiceError("Microphone access denied. You can continue typing.");
      return;
    }

    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    setVoiceState("listening");
    setVoiceError("");

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join("");
      const isFinal = event.results[event.results.length - 1].isFinal;
      setInput(transcript);
      if (isFinal) {
        stopVoice();
        sendQuery(transcript);
      }
    };

    recognition.onerror = () => {
      stopVoice();
      setVoiceState("error");
      setVoiceError("Voice recognition was interrupted. Try again or type below.");
    };

    recognition.onend = () => {
      if (voiceState === "listening") {
        setVoiceState("idle");
      }
    };

    try {
      recognition.start();
    } catch (_) {
      stopVoice();
      setVoiceState("error");
      setVoiceError("Could not start microphone.");
    }
  };

  // Check health on open
  useEffect(() => {
    if (!open) return;
    fetchAIHealth()
      .then((res) => {
        setAiStatus({
          status: res.ai_available ? "online" : "offline",
          mode: res.mode || "grounded_db",
        });
      })
      .catch(() => {
        setAiStatus({ status: "offline", mode: "grounded_db" });
      });
  }, [open]);

  // Clean up audio on close or unmount
  useEffect(() => {
    if (!open) {
      stopSpeech();
      stopVoice();
    }
    return () => {
      stopSpeech();
      stopVoice();
    };
  }, [open, stopSpeech, stopVoice]);

  // Handle company context changes
  useEffect(() => {
    if (selectedOrg && open) {
      const orgLabel = companyName ? `${companyName} (Org. ${selectedOrg})` : `Org. ${selectedOrg}`;
      setMessages([
        {
          id: `ctx-${selectedOrg}`,
          role: "assistant",
          text: `Grounded in ${orgLabel}. Ask about latest revenue, operating profit, national rank, or compare with another company.`,
        },
      ]);
    }
  }, [selectedOrg, companyName, open]);

  // Scroll to bottom on new message
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Send Query
  const sendQuery = useCallback(
    async (rawText) => {
      const textToSend = (typeof rawText === "string" ? rawText : input).trim();
      if (!textToSend || loading) return;

      stopSpeech();
      stopVoice();
      setInput("");

      // Save to history stack for Back button
      setHistoryStack((prev) => [...prev, messages]);

      const userMsgId = `user-${Date.now()}`;
      setMessages((curr) => [...curr, { id: userMsgId, role: "user", text: textToSend }]);
      setLoading(true);

      if (abortControllerRef.current) abortControllerRef.current.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

      try {
        const payloadContext = selectedOrg
          ? { org_number: selectedOrg, company_name: companyName, page: "company-profile" }
          : { page: "leaderboard" };

        const result = await sendAIChat(textToSend, payloadContext, null, controller.signal);
        clearTimeout(timeoutId);

        const answer = result?.answer || result?.message;
        if (!answer) {
          throw new Error("Empty response from AI assistant.");
        }

        const botMsgId = `bot-${Date.now()}`;
        setMessages((curr) => [
          ...curr,
          {
            id: botMsgId,
            role: "assistant",
            text: answer,
            actions: result.actions || [],
            sources: result.sources || [{ type: "Official BRREG", reference: "Regnskapsregisteret" }],
          },
        ]);
      } catch (err) {
        clearTimeout(timeoutId);
        const botMsgId = `err-${Date.now()}`;
        const isTimeout = err.name === "AbortError";
        const errorText = isTimeout
          ? "Request timed out. Please try asking again."
          : "AI service is temporarily unavailable. Try again.";

        setMessages((curr) => [
          ...curr,
          {
            id: botMsgId,
            role: "assistant",
            text: errorText,
            isError: true,
            retry: () => sendQuery(textToSend),
          },
        ]);
      } finally {
        setLoading(false);
        abortControllerRef.current = null;
      }
    },
    [input, loading, messages, selectedOrg, companyName, stopSpeech, stopVoice]
  );

  // Handle external initial question trigger
  useEffect(() => {
    if (open && initialQuestion && initialQuestion !== lastInitialQ) {
      setLastInitialQ(initialQuestion);
      sendQuery(initialQuestion);
    }
  }, [open, initialQuestion, lastInitialQ, sendQuery]);

  const handleActionClick = (act) => {
    if (act.type === "company" && act.org_number) {
      onSelectCompany?.(act.org_number);
    } else if (act.type === "navigation" && act.route === "/leaderboard") {
      onNavigate?.("leaderboard");
      handleClose();
    } else if (act.type === "navigation" && act.route === "/upload") {
      onNavigate?.("upload");
      handleClose();
    }
  };

  if (!open) return null;

  // Context-aware quick chips
  const quickChips = selectedOrg
    ? [
        { label: "Latest revenue", q: "What is the latest revenue?" },
        { label: "Operating profit", q: "What is the operating profit?" },
        { label: "Current rank", q: "What is the current rank?" },
        { label: "Financial history", q: "Show the financial history" },
      ]
    : GENERAL_QUICK_ACTIONS;

  const latestAssistantMsg = [...messages].reverse().find((m) => m.role === "assistant" && !m.isError && m.id !== "welcome");

  return (
    <aside
      className="ai-compact-panel"
      role="dialog"
      aria-modal="true"
      aria-label="Norway Intelligence AI Assistant"
    >
      {/* 1. AI HEADER */}
      <div className="ai-panel-header">
        <div className="ai-header-brand">
          <div className="ai-header-badge">
            <Sparkles size={14} className="ai-sparkle-icon" aria-hidden="true" />
          </div>
          <div className="ai-header-text">
            <h2 className="ai-header-title">Norway Intelligence AI</h2>
            <p className="ai-header-sub">Ask about companies, rankings</p>
          </div>
        </div>

        <div className="ai-header-btns">
          <button
            type="button"
            className="ai-back-btn"
            onClick={handleBack}
            aria-label="Go back"
            title="Go back to previous query"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            <span>Back</span>
          </button>

          <button
            type="button"
            className="ai-close-btn"
            onClick={handleClose}
            aria-label="Close AI assistant"
            title="Close AI panel"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 2. ACTIVE STATUS STRIP */}
      <div className="ai-status-row">
        <div className="ai-status-pill">
          <span className="ai-status-indicator" />
          <span className="ai-status-label">Active · Verified BRREG Data</span>
        </div>

        {selectedOrg && (
          <div className="ai-context-badge" title={`Org: ${selectedOrg}`}>
            <Building2 size={11} aria-hidden="true" />
            <span className="ai-context-text">{companyName || `Org. ${selectedOrg}`}</span>
          </div>
        )}
      </div>

      {/* 3. QUESTION INPUT ROW */}
      <div className="ai-input-section">
        <form
          className="ai-input-form"
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="ai-input-field"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a company or ranking question…"
            aria-label="Ask a company or ranking question"
            disabled={loading}
          />

          <button
            type="button"
            className={`ai-mic-btn ${voiceState === "listening" ? "listening" : ""}`}
            onClick={handleToggleMic}
            title={voiceState === "listening" ? "Stop microphone" : "Voice input"}
            aria-label={voiceState === "listening" ? "Stop microphone" : "Voice input"}
            disabled={loading}
          >
            {voiceState === "listening" ? <MicOff size={14} /> : <Mic size={14} />}
          </button>

          <button
            type="submit"
            className="ai-send-btn"
            disabled={!input.trim() || loading}
            aria-label="Send question"
            title="Send question"
          >
            {loading ? <Loader2 size={13} className="spin-icon" /> : <Send size={13} />}
          </button>
        </form>

        {/* Voice error notice */}
        {voiceState === "error" && voiceError && (
          <div className="ai-voice-notice">{voiceError}</div>
        )}

        {/* 4. QUICK QUESTIONS CHIPS */}
        <div className="ai-quick-row" aria-label="Quick questions">
          {quickChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              className="ai-chip-btn"
              onClick={() => sendQuery(chip.q)}
              disabled={loading}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* 5. MAIN SCROLLABLE CONTENT BODY */}
      <div className="ai-messages-body">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          const isSpeaking = speakingMsgId === msg.id;

          return (
            <div key={msg.id} className={`ai-msg-row ${isUser ? "user" : "assistant"}`}>
              {!isUser && (
                <div className="ai-msg-avatar" aria-hidden="true">
                  <Sparkles size={12} />
                </div>
              )}

              <div className={`ai-msg-bubble ${isUser ? "user" : "assistant"} ${msg.isError ? "error" : ""}`}>
                <p className="ai-msg-text">{msg.text}</p>

                {/* Structured actions */}
                {msg.actions && msg.actions.length > 0 && (
                  <div className="ai-action-list">
                    {msg.actions.map((act) => (
                      <button
                        key={act.label}
                        type="button"
                        className="ai-action-chip"
                        onClick={() => handleActionClick(act)}
                      >
                        <span>{act.label}</span>
                        <ChevronRight size={11} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}

                {/* Retry action if error */}
                {msg.retry && (
                  <button type="button" className="ai-retry-btn" onClick={msg.retry}>
                    <RotateCcw size={11} /> Retry
                  </button>
                )}

                {/* Per-message Read Aloud button (explicit only) */}
                {!isUser && !msg.isError && msg.id !== "welcome" && (
                  <div className="ai-bubble-actions">
                    <button
                      type="button"
                      className={`ai-read-btn ${isSpeaking ? "active" : ""}`}
                      onClick={() => handleToggleReadAloud(msg.id, msg.text)}
                      aria-label={isSpeaking ? "Stop audio" : "Read aloud"}
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX size={11} aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 size={11} aria-hidden="true" />
                          <span>Read Aloud</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Loading indicator */}
        {loading && (
          <div className="ai-msg-row assistant">
            <div className="ai-msg-avatar" aria-hidden="true">
              <Sparkles size={12} />
            </div>
            <div className="ai-msg-bubble assistant loading">
              <Loader2 size={13} className="spin-icon" aria-hidden="true" />
              <span>Analyzing verified company data…</span>
            </div>
          </div>
        )}

        {/* 6. SUGGESTED EXPLORATIONS (on initial screen) */}
        {messages.length <= 1 && (
          <div className="ai-suggestions-section">
            <div className="ai-suggestions-title">
              <span>SUGGESTED EXPLORATIONS</span>
            </div>
            <div className="ai-suggestions-list">
              {SUGGESTED_EXPLORATIONS.map((item) => (
                <button
                  key={item.q}
                  type="button"
                  className="ai-suggestion-row"
                  onClick={() => sendQuery(item.q)}
                  disabled={loading}
                >
                  <div className="ai-suggestion-texts">
                    <span className="ai-sug-category">{item.category}: </span>
                    <span className="ai-sug-q">{item.q}</span>
                  </div>
                  <ChevronRight size={13} className="ai-sug-arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* 7. FOOTER ACTION BAR */}
      <div className="ai-panel-footer">
        {latestAssistantMsg && (
          <button
            type="button"
            className={`ai-footer-btn ${speakingMsgId === latestAssistantMsg.id ? "active" : ""}`}
            onClick={() => handleToggleReadAloud(latestAssistantMsg.id, latestAssistantMsg.text)}
            aria-label={speakingMsgId === latestAssistantMsg.id ? "Stop audio" : "Read aloud"}
          >
            {speakingMsgId === latestAssistantMsg.id ? (
              <>
                <VolumeX size={12} /> Stop Audio
              </>
            ) : (
              <>
                <Volume2 size={12} /> Read Aloud
              </>
            )}
          </button>
        )}

        <button
          type="button"
          className="ai-footer-btn"
          onClick={() => {
            setInput("");
            inputRef.current?.focus();
          }}
        >
          Ask another
        </button>

        <button
          type="button"
          className="ai-footer-btn"
          onClick={handleBack}
          aria-label="Go back"
        >
          <ArrowLeft size={12} /> Back
        </button>

        <button
          type="button"
          className="ai-footer-btn close-accent"
          onClick={handleClose}
          aria-label="Close AI panel"
        >
          <X size={12} /> Close
        </button>
      </div>
    </aside>
  );
}
