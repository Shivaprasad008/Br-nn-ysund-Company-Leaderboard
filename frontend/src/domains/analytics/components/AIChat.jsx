/**
 * AIChat — Compact Enterprise AI Assistant for Norway Company Intelligence.
 * Layout strictly follows Prompt v10 Section 13:
 * - Header: "✨ Norway Intelligence AI" + subtitle + always-visible 36px Close button + distinct Back button
 * - Input placed DIRECTLY above response area with minimal spacing
 * - Quick action chips execute real queries immediately
 * - Clean Lucide icons (no raw unicode box / broken characters)
 * - Post-response actions: [Ask another question] [← Back] [× Close]
 * - Fixed floating position: bottom 20px, right 20px, 380px wide, 540px high
 */
import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  ArrowLeft, Bot, ChevronRight, Mic, MicOff, Send,
  Volume2, VolumeX, X, Loader2, RotateCcw, Building2, Trophy,
  HelpCircle, CheckCircle2
} from "lucide-react";
import { AINodeIcon } from "@/domains/layout";
import { sendAIChat, fetchAIHealth } from "@/api";

const WELCOME =
  "Ask about any Norwegian company, verified annual operating revenue, national rankings, or statutory financial performance grounded in official Brønnøysundregistrene data.";

const QUICK_ACTIONS = [
  { label: "Who is #1 by revenue?", question: "Who is #1 by revenue?" },
  { label: "Top 5 companies", question: "Show top 5 companies by revenue" },
  { label: "Find Equinor", question: "Find Equinor" },
  { label: "Biggest movers", question: "Who are the biggest revenue movers?" },
  { label: "Compare Equinor & DNB", question: "Compare Equinor and DNB" },
  { label: "Explain rankings", question: "Explain how company rankings are calculated" },
];

const AI_TIMEOUT_MS = 25000;

const getSpeechRecognition = () =>
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

const stripMarkdown = (text) =>
  text
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`(.*?)`/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/\n+/g, " ")
    .trim();

function MessageBubble({ msg, onRead, currentlySpeaking, onAction, onAskAnother, onGoBack, onClose }) {
  const isBot = msg.role === "assistant";
  const isError = msg.isError;
  const isWelcome = msg.id === "welcome";
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const handleReadAloud = () => {
    if (!speechSupported) return;
    if (localSpeaking || currentlySpeaking === msg.id) {
      window.speechSynthesis.cancel();
      setLocalSpeaking(false);
      onRead(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = stripMarkdown(msg.text || "");
    if (!clean) return;

    const speak = () => {
      const utt = new SpeechSynthesisUtterance(clean);
      utt.rate = 0.95;
      utt.onstart = () => { setLocalSpeaking(true); onRead(msg.id); };
      utt.onend = () => { setLocalSpeaking(false); onRead(null); };
      utt.onerror = () => { setLocalSpeaking(false); onRead(null); };
      window.speechSynthesis.speak(utt);
    };

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      speak();
    } else {
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.onvoiceschanged = null;
        speak();
      };
    }
  };

  const speaking = localSpeaking || currentlySpeaking === msg.id;

  return (
    <div className={`ai-message ai-message-${msg.role}`}>
      {isBot && (
        <div className="ai-avatar-icon">
          <Bot size={14} />
        </div>
      )}
      <div className="ai-bubble-content">
        {isError ? (
          <p className="ai-error-text">{msg.text}</p>
        ) : (
          <p className="ai-body-text">{msg.text}</p>
        )}

        {msg.actions && msg.actions.length > 0 && (
          <div className="ai-action-buttons">
            {msg.actions.map((action) => (
              <button
                className="ai-action"
                key={action.label}
                onClick={() => onAction?.(action)}
              >
                <span>{action.label}</span>
                <ChevronRight size={11} />
              </button>
            ))}
          </div>
        )}

        {isBot && !isError && msg.text && speechSupported && !isWelcome && (
          <button
            className={`read-aloud-btn ${speaking ? "speaking" : ""}`}
            onClick={handleReadAloud}
            aria-label={speaking ? "Stop reading aloud" : "Read aloud"}
            title={speaking ? "Stop" : "Read aloud"}
          >
            {speaking ? <><VolumeX size={11} /> Stop</> : <><Volume2 size={11} /> Read aloud</>}
          </button>
        )}

        {msg.retry && (
          <button className="ai-action retry" onClick={msg.retry}>
            <RotateCcw size={11} /> Retry
          </button>
        )}

        {/* Section 13 requirement: after every AI response, show [Ask another question] [← Back] [× Close] */}
        {isBot && !isWelcome && (
          <div className="ai-post-response-controls">
            <button className="ai-mini-btn" onClick={onAskAnother} title="Focus input">
              Ask another question
            </button>
            <button className="ai-mini-btn" onClick={onGoBack} title="Go back to previous query">
              <ArrowLeft size={11} /> Back
            </button>
            <button className="ai-mini-btn ai-mini-close" onClick={onClose} title="Close AI panel">
              <X size={11} /> Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AIChat({ open, onClose, onSelectCompany, onNavigate, selectedOrg, initialQuestion }) {
  const [messages, setMessages] = useState([{ id: "welcome", role: "assistant", text: WELCOME }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState({ status: "checking", reason: "" });
  const [voiceState, setVoiceState] = useState("idle"); // idle | listening | processing | error
  const [voiceMessage, setVoiceMessage] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(null);
  const [currentlySpeaking, setCurrentlySpeaking] = useState(null);
  const [lastMessage, setLastMessage] = useState("");
  const [messageHistory, setMessageHistory] = useState([]);
  const endRef = useRef(null);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const inputRef = useRef(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (_) {}
      recognitionRef.current = null;
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setVoiceState("idle");
    setVoiceMessage("");
  }, []);

  const startListening = async () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setCurrentlySpeaking(null);
    }

    const SR = getSpeechRecognition();
    if (!SR) {
      setVoiceState("error");
      setVoiceMessage("Voice input is not supported in this browser.");
      return;
    }

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (permErr) {
      setVoiceState("error");
      setVoiceMessage("Microphone access was denied.");
      return;
    }

    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    setVoiceState("listening");
    setVoiceMessage("Listening...");

    silenceTimerRef.current = setTimeout(() => {
      stopListening();
      setVoiceMessage("I didn't catch that — please try again.");
      setVoiceState("error");
    }, 10000);

    recognition.onresult = (event) => {
      clearTimeout(silenceTimerRef.current);
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join("");
      const isFinal = event.results[event.results.length - 1].isFinal;
      setVoiceMessage(`"${transcript}"`);
      if (isFinal) {
        stopListening();
        setVoiceState("processing");
        setInput(transcript);
        send(transcript);
      }
    };

    recognition.onerror = (event) => {
      clearTimeout(silenceTimerRef.current);
      recognitionRef.current = null;
      setVoiceState("error");
      if (event.error === "not-allowed") {
        setVoiceMessage("Microphone permission denied.");
      } else {
        setVoiceMessage("Voice recognition interrupted.");
      }
    };

    recognition.onend = () => {
      clearTimeout(silenceTimerRef.current);
      if (voiceState === "listening") {
        setVoiceState("idle");
        setVoiceMessage("");
      }
      recognitionRef.current = null;
    };

    try {
      recognition.start();
    } catch (startErr) {
      setVoiceState("error");
      setVoiceMessage("Could not start voice recognition.");
      recognitionRef.current = null;
    }
  };

  const handleMicClick = () => {
    if (voiceState === "listening") {
      stopListening();
    } else {
      startListening();
    }
  };

  useEffect(() => {
    const SR = getSpeechRecognition();
    setVoiceSupported(!!SR);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (selectedOrg && open) {
      setMessages([
        {
          id: `ctx-${selectedOrg}`,
          role: "assistant",
          text: `I'm ready to answer questions about organisation ${selectedOrg}. What would you like to know?`,
        },
      ]);
    }
  }, [selectedOrg, open]);

  useEffect(() => {
    if (!open) return;
    setAiStatus({ status: "checking", reason: "" });
    fetchAIHealth()
      .then((res) => {
        setAiStatus({
          status: res.ai_available ? "online" : "offline",
          reason: res.reason || "",
          mode: res.mode,
        });
      })
      .catch(() => {
        setAiStatus({ status: "offline", reason: "Could not reach the AI service." });
      });
  }, [open]);

  // Immediately cancel speech synthesis and voice listening when AI is closed or unmounted
  useEffect(() => {
    if (!open) {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      stopListening();
      setCurrentlySpeaking(null);
    }
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [open]);

  const handleClosePanel = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    stopListening();
    setCurrentlySpeaking(null);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (open && initialQuestion && initialQuestion !== lastMessage) {
      setLastMessage(initialQuestion);
      send(initialQuestion);
    }
  }, [open, initialQuestion]);

  const goBack = useCallback(() => {
    setMessageHistory((prev) => {
      if (!prev.length) {
        setMessages([{ id: "welcome", role: "assistant", text: WELCOME }]);
        return [];
      }
      const previous = prev[prev.length - 1];
      setMessages(previous);
      return prev.slice(0, -1);
    });
  }, []);

  const send = useCallback(async (value = input) => {
    const message = (typeof value === "string" ? value : input).trim();
    if (!message || loading) return;
    setInput("");
    setVoiceState("idle");
    setMessageHistory((prev) => [...prev, messages]);

    const userMsgId = `user-${Date.now()}`;
    setMessages((curr) => [...curr, { id: userMsgId, role: "user", text: message }]);
    setLoading(true);

    if (abortControllerRef.current) abortControllerRef.current.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

    try {
      const result = await sendAIChat(
        message,
        { page: selectedOrg ? "company-profile" : "leaderboard", company_org_number: selectedOrg || undefined },
        null,
        controller.signal
      );
      clearTimeout(timeoutId);

      const answer = result.answer || result.message || "";
      if (!answer) {
        throw new Error("Empty response from AI service.");
      }

      const botMsgId = `bot-${Date.now()}`;
      const actions = (result.actions || []).map((action) => ({ ...action }));

      setMessages((curr) => [
        ...curr,
        {
          id: botMsgId,
          role: "assistant",
          text: answer,
          actions,
        },
      ]);
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        const retryFn = () => send(message);
        setMessages((curr) => [
          ...curr,
          {
            id: `timeout-${Date.now()}`,
            role: "assistant",
            text: "The AI assistant is taking longer than expected. Please try again.",
            isError: false,
            retry: retryFn,
          },
        ]);
      } else {
        const errText =
          aiStatus.status === "offline"
            ? aiStatus.reason || "AI analysis is currently using local database queries."
            : err.message || "Norway Company AI is temporarily unavailable. Please try again.";
        const retryFn = () => send(message);
        setMessages((curr) => [
          ...curr,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: errText,
            isError: true,
            retry: retryFn,
          },
        ]);
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  }, [input, loading, selectedOrg, aiStatus, messages]);

  const handleAction = useCallback((action) => {
    if (action.type === "company" && action.org_number) onSelectCompany(action.org_number);
    if (action.type === "navigation" && action.route === "/leaderboard") onNavigate("leaderboard");
    if (action.type === "navigation" && action.route === "/upload") onNavigate("upload");
    if (action.type === "navigation" && action.route === "/imports") onNavigate("imports");
    if (action.type === "leaderboard") onNavigate("leaderboard");
    if (action.type === "upload") onNavigate("upload");
  }, [onSelectCompany, onNavigate]);

  const statusText =
    aiStatus.status === "online"
      ? (aiStatus.mode === "hybrid_openai" ? "Online · Hybrid GPT-4o" : "Active · Verified BRREG Data")
      : "Active · Database Grounded";

  if (!open) return null;

  return (
    <aside className="ai-chat-panel" aria-label="Norway Intelligence AI Assistant">
      {/* 1. Header with Title + Back + 36px Close button */}
      <header className="ai-chat-header">
        <div className="ai-chat-title">
          <span className="ai-logo"><AINodeIcon size={15} color="#A78BFA" /></span>
          <div>
            <strong>✨ Norway Intelligence AI</strong>
            <small>Ask about a company, ranking or performance.</small>
          </div>
        </div>

        <div className="ai-chat-controls">
          <button
            onClick={goBack}
            aria-label="Back"
            title="Step back to previous question"
            className="ai-back-btn"
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </button>
          <button
            onClick={handleClosePanel}
            aria-label="Close"
            title="Close AI panel"
            className="ai-close-btn"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* 2. Compact Status Indicator */}
      <div className="ai-status-bar">
        <div className="ai-status-dot" />
        <span>{statusText}</span>
        {selectedOrg && <span className="ai-context-chip">Org: {selectedOrg}</span>}
      </div>

      {/* 3. INPUT SITS DIRECTLY ABOVE RESPONSE WITH MINIMAL SPACING */}
      <div className="ai-input-wrapper-top">
        <form
          className="ai-chat-form-top"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="ai-search-field"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a company, ranking or performance..."
            aria-label="Ask about a company"
            disabled={loading}
          />
          {voiceSupported !== false && (
            <button
              type="button"
              className={`ai-mic-btn ${voiceState === "listening" ? "active-mic" : ""}`}
              onClick={handleMicClick}
              title={voiceState === "listening" ? "Stop listening" : "Speak question"}
              disabled={loading}
            >
              {voiceState === "listening" ? <MicOff size={14} /> : <Mic size={14} />}
            </button>
          )}
          <button
            type="submit"
            className="ai-submit-btn"
            disabled={!input.trim() || loading}
            aria-label="Submit query"
          >
            {loading ? <Loader2 size={14} className="spin-icon" /> : <Send size={14} />}
          </button>
        </form>

        {/* Voice indicator strip */}
        {(voiceState === "listening" || voiceState === "processing" || voiceState === "error") && (
          <div className="ai-voice-strip">
            {voiceState === "listening" && <><span className="voice-dot" /> Listening… {voiceMessage}</>}
            {voiceState === "processing" && <><Loader2 size={11} className="spin-icon" /> Analyzing voice input…</>}
            {voiceState === "error" && <span className="text-rose">{voiceMessage}</span>}
          </div>
        )}

        {/* Quick action chips */}
        <div className="ai-quick-chips">
          {QUICK_ACTIONS.map(({ label, question }) => (
            <button
              key={label}
              type="button"
              className="ai-chip"
              onClick={() => send(question)}
              disabled={loading}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Response & Conversation History Area */}
      <div className="ai-chat-messages">
        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            msg={msg}
            onRead={setCurrentlySpeaking}
            currentlySpeaking={currentlySpeaking}
            onAction={handleAction}
            onAskAnother={() => inputRef.current?.focus()}
            onGoBack={goBack}
            onClose={handleClosePanel}
          />
        ))}

        {/* 5. Idle Suggestions to fill empty panel space productively */}
        {messages.length <= 1 && (
          <div className="ai-idle-suggestions">
            <div className="ai-idle-header">
              <AINodeIcon size={11} color="var(--accent-purple)" />
              <span>Suggested Explorations</span>
            </div>
            <div className="ai-suggestion-list">
              {[
                { title: "Market Leaders", q: "Who is #1 by revenue in 2024?" },
                { title: "Profitability", q: "Which companies had the highest operating margin?" },
                { title: "Sector Growth", q: "Which industry sectors grew the fastest?" },
                { title: "Filing Integrity", q: "How is statutory revenue verified from Brønnøysund?" },
              ].map(({ title, q }) => (
                <button
                  key={q}
                  type="button"
                  className="ai-suggestion-card"
                  onClick={() => send(q)}
                  disabled={loading}
                >
                  <div>
                    <span className="ai-suggestion-group-title">{title}: </span>
                    <span>{q}</span>
                  </div>
                  <ChevronRight size={11} color="var(--accent-blue)" />
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="ai-message ai-message-assistant">
            <div className="ai-avatar-icon">
              <Bot size={14} />
            </div>
            <div className="ai-bubble-content">
              <div className="ai-typing">
                <Loader2 size={12} className="spin-icon" />
                <span>Analyzing Brønnøysundregistrene statutory data…</span>
              </div>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
    </aside>
  );
}
