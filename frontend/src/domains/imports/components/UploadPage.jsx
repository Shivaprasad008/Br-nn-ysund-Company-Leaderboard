import React, { useRef, useState, useCallback, useEffect } from "react";
import {
  UploadCloud, FileUp, CheckCircle2, AlertTriangle, AlertCircle,
  ArrowRight, ArrowLeft, RefreshCw, X, FileText, Check, Database,
  TrendingUp, Building2, Eye, ShieldAlert, Sparkles, Layers,
  BarChart3, Megaphone, HelpCircle, BrainCircuit, ShieldCheck,
  CircleAlert, CheckCheck, Fingerprint, FolderOpen, Trash2, Replace,
  Zap, Bot, Play, Square, Terminal, Cpu, Activity,
  Mic, MicOff, Send, Loader2, ChevronRight
} from "lucide-react";
import {
  uploadDataset,
  screenImport,
  fetchImportPreview,
  validateImport,
  fetchImportComparison,
  confirmImport,
  formatCurrency,
  runAgentPipeline,
  sendAIChat,
} from "@/api";
import "./UploadPage.css";

const ACCEPTED_EXTENSIONS = ".csv,.xlsx,.xls,.json,.pdf";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const ACCEPTED_TYPES = ["csv", "xlsx", "xls", "json", "pdf"];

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

const getSpeechRecognition = () =>
  typeof window !== "undefined"
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

// ─── Domain Configuration ─────────────────────────────────────────────────────
const DOMAINS = [
  {
    id: "company_information",
    label: "Company Information",
    icon: Building2,
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.08)",
    border: "rgba(59,130,246,0.25)",
    desc: "Company registration, organisation number, address, industry, legal form, status, and company details.",
    tags: ["org_number", "company_name", "municipality", "industry"],
  },
  {
    id: "financial_data",
    label: "Financial Data",
    icon: BarChart3,
    color: "#22c55e",
    bg: "rgba(34,197,94,0.08)",
    border: "rgba(34,197,94,0.25)",
    desc: "Revenue, profit, assets, liabilities, employees, financial year, and annual account data.",
    tags: ["revenue", "profit", "assets", "employees"],
  },
  {
    id: "advertisement",
    label: "Advertisement",
    icon: Megaphone,
    color: "#f59e0b",
    bg: "rgba(245,158,11,0.08)",
    border: "rgba(245,158,11,0.25)",
    desc: "Sponsored company advertisements, promotional content, logo, headline, CTA, and sponsorship details.",
    tags: ["advertiser", "headline", "description", "CTA"],
  },
  {
    id: "other",
    label: "Other / Custom Dataset",
    icon: HelpCircle,
    color: "#8b5cf6",
    bg: "rgba(139,92,246,0.08)",
    border: "rgba(139,92,246,0.25)",
    desc: "Other supported structured information or custom datasets not covered by the above categories.",
    tags: ["custom", "structured", "tabular"],
  },
];

const REQUIRED_FIELDS = [
  { key: "org_number", label: "Organisation Number", required: true, note: "9-digit BRREG identifier" },
  { key: "company_name", label: "Company Name", required: true, note: "Official registered name" },
  { key: "revenue", label: "Operating Revenue", required: true, note: "Required for revenue rankings" },
  { key: "financial_year", label: "Financial Year", required: true, note: "Fiscal reporting year (e.g. 2024)" },
  { key: "employees", label: "Employees", required: false, note: "Headcount where available" },
  { key: "operating_profit", label: "Operating Profit", required: false, note: "Driftsresultat" },
  { key: "currency", label: "Currency", required: false, note: "Defaults to NOK" },
];

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

function DomainBadge({ domain }) {
  const d = DOMAINS.find((x) => x.id === domain);
  if (!d) return null;
  const Icon = d.icon;
  return (
    <span className="domain-badge" style={{ color: d.color, background: d.bg, borderColor: d.border }}>
      <Icon size={11} />
      {d.label}
    </span>
  );
}

// ─── Steps Definition ─────────────────────────────────────────────────────────
const STEPS = [
  { num: 0, label: "Domain & Upload" },
  { num: 1, label: "AI Screen" },
  { num: 2, label: "Preview" },
  { num: 3, label: "Map Fields" },
  { num: 4, label: "Validate" },
  { num: 5, label: "Compare" },
  { num: 6, label: "Confirm" },
  { num: 7, label: "Complete" },
];

// Map internal processing steps (1-8) to stepper display steps (0-7)
const STEPPER_MAP = { 0: 0, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7 };

export default function UploadPage({ onNavigateLeaderboard, onSelectCompany, onOpenAdvertise }) {
  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  // currentStep: 0 = Domain+Upload, 1 = Uploading, 2 = AI Screen, 3 = Preview,
  //              4 = Field Mapping, 5 = Validation, 6 = Comparison, 7 = Confirm, 8 = Complete
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedDomain, setSelectedDomain] = useState("company_information");
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [importId, setImportId] = useState(null);

  // Step Data
  const [screeningResult, setScreeningResult] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [validationData, setValidationData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [confirmResult, setConfirmResult] = useState(null);
  const [fieldMappings, setFieldMappings] = useState({});

  // ── AI Agent States ────────────────────────────────────────────────────────
  const [agentMode, setAgentMode] = useState("agent"); // "agent" (autonomous) | "manual" (guided)
  const [agentActive, setAgentActive] = useState(false);
  const [agentComplete, setAgentComplete] = useState(false);
  const [agentCurrentStage, setAgentCurrentStage] = useState(null);
  const [agentEvents, setAgentEvents] = useState([]);
  const [agentStagesState, setAgentStagesState] = useState({
    init: { status: "pending", message: "" },
    screen: { status: "pending", message: "" },
    map_fields: { status: "pending", message: "" },
    validate: { status: "pending", message: "" },
    assess: { status: "pending", message: "" },
    confirm: { status: "pending", message: "" },
  });
  const [agentStats, setAgentStats] = useState({
    rowCount: 0,
    validCount: 0,
    errorCount: 0,
    duplicateCount: 0,
    conflictCount: 0,
    mappedCols: 0,
    qualityScore: null,
    decision: null,
    decisionReason: "",
    autoConfirmed: false,
    confirmedRows: 0,
  });
  const agentAbortRef = useRef(null);
  const terminalBottomRef = useRef(null);
  const agentInputRef = useRef(null);
  const recognitionRef = useRef(null);

  // Conversational Assistant State (Norway Intelligence AI style)
  const [agentInput, setAgentInput] = useState("");
  const [agentLiveStatus, setAgentLiveStatus] = useState("");
  const [agentMessages, setAgentMessages] = useState([
    { id: "welcome", role: "assistant", text: WELCOME_TEXT },
  ]);
  const [voiceState, setVoiceState] = useState("idle"); // idle | listening | error
  const [voiceError, setVoiceError] = useState("");

  // Stop voice recognition
  const stopVoice = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch (_) {}
      recognitionRef.current = null;
    }
    setVoiceState("idle");
  }, []);

  // Voice toggle
  const handleToggleMic = useCallback(() => {
    if (voiceState === "listening") {
      stopVoice();
      return;
    }
    const SpeechRecognition = getSpeechRecognition();
    if (!SpeechRecognition) {
      setVoiceState("error");
      setVoiceError("Speech recognition not supported in this browser.");
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = "en-US";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (evt) => {
        const transcript = evt.results[0][0].transcript;
        setAgentInput(transcript);
        stopVoice();
      };
      rec.onerror = () => {
        setVoiceState("error");
        setVoiceError("Microphone error or permission denied.");
      };
      rec.onend = () => setVoiceState("idle");
      recognitionRef.current = rec;
      rec.start();
      setVoiceState("listening");
      setVoiceError("");
    } catch (e) {
      setVoiceState("error");
      setVoiceError("Unable to access microphone.");
    }
  }, [voiceState, stopVoice]);

  // Auto-scroll messages body to bottom
  useEffect(() => {
    if (currentStep === "agent" && terminalBottomRef.current) {
      terminalBottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [agentMessages, agentLiveStatus, currentStep]);

  const handleReset = () => {
    if (agentAbortRef.current) {
      try { agentAbortRef.current(); } catch { /* ignore */ }
    }
    stopVoice();
    setFile(null);
    setCurrentStep(0);
    setSelectedDomain("company_information");
    setUploadProgress(0);
    setBusy(false);
    setError("");
    setImportId(null);
    setScreeningResult(null);
    setPreviewData(null);
    setValidationData(null);
    setComparisonData(null);
    setConfirmResult(null);
    setFieldMappings({});
    setAgentActive(false);
    setAgentComplete(false);
    setAgentCurrentStage(null);
    setAgentEvents([]);
    setAgentInput("");
    setAgentLiveStatus("");
    setAgentMessages([{ id: "welcome", role: "assistant", text: WELCOME_TEXT }]);
    setVoiceState("idle");
    setVoiceError("");
    setAgentStagesState({
      init: { status: "pending", message: "" },
      screen: { status: "pending", message: "" },
      map_fields: { status: "pending", message: "" },
      validate: { status: "pending", message: "" },
      assess: { status: "pending", message: "" },
      confirm: { status: "pending", message: "" },
    });
    setAgentStats({
      rowCount: 0,
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
      conflictCount: 0,
      mappedCols: 0,
      qualityScore: null,
      decision: null,
      decisionReason: "",
      autoConfirmed: false,
      confirmedRows: 0,
    });
  };

  // ── AI Agent Runner ────────────────────────────────────────────────────────
  const handleStartAgent = useCallback((idToProcess) => {
    const targetId = idToProcess || importId;
    if (!targetId) return;

    setAgentActive(true);
    setAgentComplete(false);
    setError("");
    setAgentEvents([]);
    setAgentLiveStatus("Initializing autonomous dataset verification pipeline…");

    setAgentMessages([
      { id: "welcome", role: "assistant", text: WELCOME_TEXT },
      {
        id: "start-" + Date.now(),
        role: "assistant",
        text: `⚡ Autonomous Ingestion Agent activated. Processing dataset with official Brønnøysundregistrene schema verification. Streaming live updates...`
      }
    ]);

    setAgentStagesState({
      init: { status: "running", message: "Connecting to OpenAI Agent pipeline…" },
      screen: { status: "pending", message: "" },
      map_fields: { status: "pending", message: "" },
      validate: { status: "pending", message: "" },
      assess: { status: "pending", message: "" },
      confirm: { status: "pending", message: "" },
    });

    const addEvent = (evt) => {
      const timestamp = new Date().toLocaleTimeString();
      setAgentEvents((prev) => [...prev, { ...evt, timestamp }]);
    };

    const abortFn = runAgentPipeline(
      targetId,
      (evt) => {
        addEvent(evt);
        const stage = evt.stage;
        const status = evt.status;
        const msg = evt.message;
        const data = evt.data || {};

        setAgentCurrentStage(stage);
        setAgentLiveStatus(msg);

        // When a stage completes, post a clean conversational assistant bubble
        if (status === "done" || status === "warning" || status === "blocked") {
          setAgentMessages((prev) => [
            ...prev,
            {
              id: `${stage}-${Date.now()}`,
              role: "assistant",
              text: msg,
              isError: status === "blocked" || status === "error"
            }
          ]);
        }

        setAgentStagesState((prev) => {
          const next = { ...prev };
          if (next[stage]) {
            next[stage] = { status, message: msg };
          }
          return next;
        });

        // Update stats progressively
        setAgentStats((prev) => {
          const updated = { ...prev };
          if (data.row_count !== undefined) updated.rowCount = data.row_count;
          if (data.mappings) updated.mappedCols = Object.keys(data.mappings).length;
          if (data.validation) {
            updated.validCount = data.validation.valid_count ?? 0;
            updated.errorCount = data.validation.error_count ?? 0;
            updated.duplicateCount = data.validation.duplicate_count ?? 0;
            updated.conflictCount = data.validation.conflict_count ?? 0;
          }
          if (data.assessment) {
            updated.decision = data.assessment.decision;
            updated.decisionReason = data.assessment.reason;
            updated.qualityScore = data.assessment.quality_score;
          }
          if (data.auto_confirmed) {
            updated.autoConfirmed = true;
            updated.confirmedRows = data.result?.confirmed_rows ?? updated.validCount;
          }
          return updated;
        });

        if (stage === "confirm" && (status === "done" || status === "blocked")) {
          setAgentComplete(true);
        }
      },
      () => {
        setAgentActive(false);
        setAgentComplete(true);
        setAgentLiveStatus("");
      },
      (err) => {
        setAgentActive(false);
        setAgentLiveStatus("");
        setError(`Agent pipeline error: ${err.message}`);
        setAgentMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            text: `Agent pipeline encountered an error: ${err.message}`,
            isError: true
          }
        ]);
      }
    );

    agentAbortRef.current = abortFn;
  }, [importId]);

  // Query / instruction handler for the interactive agent chat
  const handleSendAgentQuery = useCallback(async (customQuery = null) => {
    const q = (customQuery || agentInput).trim();
    if (!q || busy) return;

    setAgentInput("");
    const userMsgId = `user-${Date.now()}`;
    setAgentMessages((prev) => [...prev, { id: userMsgId, role: "user", text: q }]);

    const lowerQ = q.toLowerCase();

    // Check if user is asking for dataset action or info
    if (lowerQ.includes("run") || lowerQ.includes("auto-process") || lowerQ.includes("start")) {
      if (importId) {
        handleStartAgent(importId);
        return;
      }
    }

    if (lowerQ.includes("confirm") || lowerQ.includes("recalculate")) {
      if (importId) {
        try {
          setBusy(true);
          const res = await confirmImport(importId);
          setConfirmResult(res);
          setAgentMessages((prev) => [
            ...prev,
            {
              id: `reply-${Date.now()}`,
              role: "assistant",
              text: `✅ Import confirmed! ${res.confirmed_rows || "All"} records written into database. Official rankings recalculated.`
            }
          ]);
        } catch (err) {
          setAgentMessages((prev) => [
            ...prev,
            {
              id: `reply-${Date.now()}`,
              role: "assistant",
              text: `Confirmation failed: ${err.message}`,
              isError: true
            }
          ]);
        } finally {
          setBusy(false);
        }
        return;
      }
    }

    if (lowerQ.includes("mapping") || lowerQ.includes("columns")) {
      const cols = previewData?.rows?.[0] ? Object.keys(previewData.rows[0]) : [];
      setAgentMessages((prev) => [
        ...prev,
        {
          id: `reply-${Date.now()}`,
          role: "assistant",
          text: cols.length > 0
            ? `Detected columns in this dataset: ${cols.join(", ")}. The OpenAI agent mapped ${agentStats.mappedCols || cols.length} columns to standard BRREG schema fields.`
            : "No dataset columns loaded yet. Upload a dataset file to inspect column mappings."
        }
      ]);
      return;
    }

    if (lowerQ.includes("valid") || lowerQ.includes("error") || lowerQ.includes("integrity")) {
      setAgentMessages((prev) => [
        ...prev,
        {
          id: `reply-${Date.now()}`,
          role: "assistant",
          text: `Validation summary: ${agentStats.validCount} valid records, ${agentStats.errorCount} flagged errors, ${agentStats.duplicateCount} duplicates. AI Quality Score: ${agentStats.qualityScore ?? 100}/100.`
        }
      ]);
      return;
    }

    // Forward to backend sendAIChat for official grounded corporate answer
    try {
      setBusy(true);
      const res = await sendAIChat(q);
      const replyText = res?.answer || res?.text || res?.reply || "No response received.";
      setAgentMessages((prev) => [
        ...prev,
        {
          id: `reply-${Date.now()}`,
          role: "assistant",
          text: replyText
        }
      ]);
    } catch (err) {
      setAgentMessages((prev) => [
        ...prev,
        {
          id: `reply-${Date.now()}`,
          role: "assistant",
          text: `I encountered an issue retrieving data: ${err.message}`,
          isError: true
        }
      ]);
    } finally {
      setBusy(false);
    }
  }, [agentInput, busy, importId, handleStartAgent, previewData, agentStats]);

  // Switch from Agent Console to Manual Guided Mode
  const handleSwitchToManual = async () => {
    if (agentAbortRef.current) {
      try { agentAbortRef.current(); } catch { /* ignore */ }
    }
    setAgentActive(false);
    if (importId) {
      try {
        setBusy(true);
        const preview = await fetchImportPreview(importId);
        setPreviewData(preview);
        const val = await validateImport(importId);
        setValidationData(val);
      } catch {
        // fallback
      } finally {
        setBusy(false);
      }
      setCurrentStep(3); // Go to Preview
    } else {
      setCurrentStep(0);
    }
  };

  // Hand over an active manual import to OpenAI Agent
  const handleHandoffToAgent = () => {
    if (!importId) return;
    setCurrentStep("agent");
    handleStartAgent(importId);
  };

  // ── Domain Selection ──────────────────────────────────────────────────────
  const handleDomainSelect = (domainId) => {
    if (currentStep > 0 && currentStep !== "agent") return;
    setSelectedDomain(domainId);
    setError("");
  };

  // ── File Validation ───────────────────────────────────────────────────────
  const validateFile = (selectedFile) => {
    if (!selectedFile) return "No file selected.";
    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      return `File too large (${formatBytes(selectedFile.size)}). Maximum allowed: 10 MB.`;
    }
    const ext = selectedFile.name.split(".").pop().toLowerCase();
    if (!ACCEPTED_TYPES.includes(ext)) {
      return `Unsupported file format (.${ext}). Accepted: CSV, XLSX, XLS, JSON, PDF.`;
    }
    return null;
  };

  // ── Upload + Process (Agent or Manual) ─────────────────────────────────────
  const handleFileUpload = useCallback(async (selectedFile, forceAgent = null) => {
    const domainToUse = selectedDomain || "company_information";
    if (!selectedDomain) {
      setSelectedDomain("company_information");
    }

    if (domainToUse === "advertisement") {
      if (onOpenAdvertise) onOpenAdvertise("create");
      return;
    }

    const validationError = validateFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setFile(selectedFile);
    setCurrentStep(1); // Uploading state
    setUploadProgress(10);
    setBusy(true);

    try {
      const progressTimer = setInterval(() => {
        setUploadProgress((p) => (p < 80 ? p + 15 : p));
      }, 150);

      const res = await uploadDataset(selectedFile, domainToUse);
      clearInterval(progressTimer);
      setUploadProgress(100);

      const newImportId = res.id || res.import_id;
      setImportId(newImportId);

      const runWithAgent = forceAgent !== null ? forceAgent : (agentMode === "agent");

      if (runWithAgent) {
        // Launch Autonomous OpenAI Agent Console
        setCurrentStep("agent");
        handleStartAgent(newImportId);
      } else {
        // Guided Manual Steps
        setCurrentStep(2);
        await handleAIScreen(newImportId);
      }
    } catch (err) {
      setError(err.message || "Upload failed. Please check the file format and try again.");
      setCurrentStep(0);
      setFile(null);
      setUploadProgress(0);
    } finally {
      setBusy(false);
    }
  }, [selectedDomain, onOpenAdvertise, agentMode, handleStartAgent]);

  // ── Drop Handlers ─────────────────────────────────────────────────────────
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    if (currentStep > 0 && currentStep < 8) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleFileUpload(dropped);
  }, [currentStep, handleFileUpload]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    if (currentStep === 0) setIsDragging(true);
  }, [currentStep]);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  // ── AI Screening ─────────────────────────────────────────────────────────
  const handleAIScreen = async (id) => {
    const targetId = id || importId;
    if (!targetId) return;
    setBusy(true);
    setError("");
    try {
      const result = await screenImport(targetId);
      setScreeningResult(result);

      // Load preview in parallel
      const preview = await fetchImportPreview(targetId);
      setPreviewData(preview);

      // Auto-populate field mappings from column names
      const cols = preview.rows?.length > 0 ? Object.keys(preview.rows[0]) : [];
      const initialMap = {};
      REQUIRED_FIELDS.forEach((rf) => {
        const matched = cols.find(
          (c) =>
            c.toLowerCase().replace(/[^a-z0-9]/g, "") === rf.key.replace(/[^a-z0-9]/g, "") ||
            c.toLowerCase().includes(rf.key.split("_")[0])
        );
        if (matched) initialMap[rf.key] = matched;
      });

      // Also apply AI-suggested mappings
      const aiMappings = result?.screening?.suggested_field_mappings || {};
      Object.entries(aiMappings).forEach(([col, field]) => {
        if (!initialMap[field]) initialMap[field] = col;
      });
      setFieldMappings({ ...initialMap });
    } catch (err) {
      setError("AI screening encountered an issue. You may continue manually.");
      setScreeningResult({ error: true, screening: { status: "review_required" } });
    } finally {
      setBusy(false);
    }
  };

  // ── Validation ───────────────────────────────────────────────────────────
  const handleRunValidation = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const val = await validateImport(importId);
      setValidationData(val);
      setCurrentStep(5);
    } catch (err) {
      setError(err.message || "Validation failed. Please review file format.");
    } finally {
      setBusy(false);
    }
  };

  // ── Comparison ───────────────────────────────────────────────────────────
  const handleLoadComparison = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const cmp = await fetchImportComparison(importId);
      setComparisonData(cmp);
      setCurrentStep(6);
    } catch {
      setCurrentStep(7);
    } finally {
      setBusy(false);
    }
  };

  // ── Confirm Import ────────────────────────────────────────────────────────
  const handleConfirmImport = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const res = await confirmImport(importId);
      setConfirmResult(res);
      setCurrentStep(8);
    } catch (err) {
      setError(err.message || "Import confirmation failed. Please review validation results.");
    } finally {
      setBusy(false);
    }
  };

  // ── Replace File ─────────────────────────────────────────────────────────
  const handleReplaceFile = (newFile) => {
    if (!newFile) return;
    const validationError = validateFile(newFile);
    if (validationError) { setError(validationError); return; }
    handleReset();
    setTimeout(() => handleFileUpload(newFile), 100);
  };

  const activeDomain = DOMAINS.find((d) => d.id === selectedDomain);
  const screeningStatus = screeningResult?.screening?.status;
  const isScreeningCompatible = screeningStatus === "compatible";
  const isScreeningMismatch = screeningStatus === "mismatch";
  const stepperStep = STEPPER_MAP[currentStep] ?? 0;

  return (
    <div className="upload-page-container">

      {/* Progress Stepper (shown after upload starts in manual mode) */}
      {currentStep > 0 && currentStep !== "agent" && (
        <div className="upload-stepper-container">
          <div className="upload-stepper">
            {STEPS.map((s, idx) => {
              const isCompleted = stepperStep > s.num;
              const isCurrent = stepperStep === s.num;
              return (
                <div key={s.num} className={`upload-step-item ${isCompleted ? "completed" : ""} ${isCurrent ? "active" : ""}`}>
                  <div className="upload-step-number">
                    {isCompleted ? <Check size={12} strokeWidth={3} /> : s.num + 1}
                  </div>
                  <span className="upload-step-label">{s.label}</span>
                  {idx < STEPS.length - 1 && <div className="upload-step-connector" />}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="upload-alert upload-alert-error">
          <AlertCircle size={18} />
          <div style={{ flex: 1 }}>{error}</div>
          <button className="upload-alert-close" onClick={() => setError("")}>
            <X size={14} />
          </button>
        </div>
      )}

      <div className="upload-main-card">

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 0: DOMAIN SELECTION + INLINE UPLOAD                          */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 0 && (
          <div className="domain-selector-view">
            {/* Domain Selection Heading */}
            <div className="domain-selector-heading">
              <Fingerprint size={20} style={{ color: "var(--accent-blue)" }} />
              <div>
                <h2>What type of data are you uploading?</h2>
                <p>
                  Select a domain before uploading. This determines which AI screening rules,
                  validation schema, and processing pipeline will be applied to your file.
                </p>
              </div>
            </div>

            {/* Domain Cards Grid */}
            <div className="domain-cards-grid">
              {DOMAINS.map((domain) => {
                const Icon = domain.icon;
                const isSelected = selectedDomain === domain.id;
                return (
                  <button
                    key={domain.id}
                    type="button"
                    className={`domain-card ${isSelected ? "domain-card-selected" : ""}`}
                    style={{
                      borderColor: isSelected ? domain.color : undefined,
                      background: isSelected ? domain.bg : undefined,
                    }}
                    onClick={() => handleDomainSelect(domain.id)}
                    id={`domain-card-${domain.id}`}
                  >
                    <div className="domain-card-icon" style={{ color: domain.color, background: domain.bg }}>
                      <Icon size={22} />
                    </div>
                    <div className="domain-card-content">
                      <div className="domain-card-label">{domain.label}</div>
                      <div className="domain-card-desc">{domain.desc}</div>
                      <div className="domain-card-tags">
                        {domain.tags.map((t) => (
                          <span key={t} className="domain-tag">{t}</span>
                        ))}
                      </div>
                    </div>
                    {isSelected && (
                      <div className="domain-card-check">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* ── INLINE UPLOAD SECTION (always visible for data domains) ───── */}
            {selectedDomain !== "advertisement" && (
              <div className="inline-upload-section" id="upload-document-section">
                <div className="inline-upload-header">
                  <div className="inline-upload-title-row">
                    <UploadCloud size={18} style={{ color: "var(--accent-blue)" }} />
                    <h3 className="inline-upload-title">Upload your document</h3>
                    {selectedDomain && <DomainBadge domain={selectedDomain} />}
                  </div>
                  <p className="inline-upload-subtitle">
                    Select your preferred workflow mode below, then drag and drop your dataset file or click to browse.
                  </p>
                </div>

                {/* ── Mode Selection: Autonomous OpenAI Agent vs Guided Wizard ── */}
                <div className="agent-mode-selector-wrap">
                  <div className="agent-mode-selector-label">
                    <Sparkles size={14} style={{ color: "#3b82f6" }} />
                    <span>Choose Processing Workflow</span>
                  </div>
                  <div className="agent-mode-cards-grid">
                    <div
                      className={`agent-mode-card ${agentMode === "agent" ? "selected" : ""}`}
                      onClick={() => setAgentMode("agent")}
                      id="mode-card-agent"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="agent-mode-card-icon">
                        <Zap size={20} />
                      </div>
                      <div className="agent-mode-card-info">
                        <div className="agent-mode-card-header">
                          <div className="agent-mode-card-title">Autonomous OpenAI Agent</div>
                          <span className="agent-mode-badge">Recommended</span>
                        </div>
                        <p className="agent-mode-card-desc">
                          Autonomous pipeline via GPT-4o-mini: screens content, maps Norwegian columns, validates every record, scores quality, and confirms import with live SSE streaming terminal.
                        </p>
                      </div>
                    </div>

                    <div
                      className={`agent-mode-card ${agentMode === "manual" ? "selected" : ""}`}
                      onClick={() => setAgentMode("manual")}
                      id="mode-card-manual"
                      role="button"
                      tabIndex={0}
                    >
                      <div className="agent-mode-card-icon" style={{ background: "rgba(100, 116, 139, 0.1)", color: "#64748b" }}>
                        <Layers size={20} />
                      </div>
                      <div className="agent-mode-card-info">
                        <div className="agent-mode-card-header">
                          <div className="agent-mode-card-title">Guided Step-by-Step</div>
                        </div>
                        <p className="agent-mode-card-desc">
                          Manual 7-step wizard: view AI screening report, inspect table preview, configure column mappings, review diff comparison, and manually confirm.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dropzone */}
                <div
                  id="upload-dropzone"
                  className={`upload-dropzone upload-dropzone-inline ${isDragging ? "dragging" : ""}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  aria-label="Click or drag and drop to upload a file"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click(); }}
                >
                  <div className="upload-dropzone-icon">
                    {agentMode === "agent" ? (
                      <BrainCircuit size={42} style={{ color: "#2563eb" }} />
                    ) : (
                      <UploadCloud size={40} />
                    )}
                  </div>
                  <h4 className="upload-dropzone-title">
                    {isDragging
                      ? "Drop your dataset file here"
                      : agentMode === "agent"
                      ? "Drop dataset to launch OpenAI Autonomous Agent"
                      : "Drag & drop your dataset file here"}
                  </h4>
                  <p className="upload-dropzone-sub">
                    {agentMode === "agent"
                      ? "The AI agent will automatically process each and every data record"
                      : "or click anywhere in this area to browse from your computer"}
                  </p>

                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "center" }}>
                    <button
                      type="button"
                      className="btn btn-primary upload-browse-btn"
                      id="browse-files-btn"
                      onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
                    >
                      {agentMode === "agent" ? (
                        <><Zap size={15} /> Select & Auto-Process with AI Agent</>
                      ) : (
                        <><FolderOpen size={15} /> Browse Files</>
                      )}
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={ACCEPTED_EXTENSIONS}
                    style={{ display: "none" }}
                    id="file-upload-input"
                    onChange={(e) => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); e.target.value = ""; }}
                  />

                  {/* Accepted Formats */}
                  <div className="upload-dropzone-formats">
                    {["CSV", "XLSX", "XLS", "JSON", "PDF"].map((f) => (
                      <span key={f} className="format-pill">{f}</span>
                    ))}
                  </div>
                  <div className="upload-dropzone-limit">
                    Maximum file size: 10 MB • {agentMode === "agent" ? "⚡ AI Agent Mode Active" : "📋 Guided Wizard Active"}
                  </div>
                </div>

                {/* Security note */}
                <div className="upload-security-note">
                  <ShieldCheck size={13} />
                  <span>
                    Domain selection prevents misrouting. Advertisement data is kept separate from
                    official BRREG company/financial records. Files are validated server-side before any data is committed.
                  </span>
                </div>
              </div>
            )}

            {/* Advertisement domain CTA */}
            {selectedDomain === "advertisement" && (
              <div className="advertisement-cta-section">
                <div className="ad-cta-icon">
                  <Megaphone size={28} style={{ color: "#f59e0b" }} />
                </div>
                <div className="ad-cta-content">
                  <h3 className="ad-cta-title">Advertisement Workflow</h3>
                  <p className="ad-cta-desc">
                    Advertisement data is managed through a separate dedicated workflow to keep it
                    completely isolated from official BRREG financial and company records.
                  </p>
                  <button
                    className="btn btn-primary"
                    id="launch-ad-workflow-btn"
                    onClick={() => { if (onOpenAdvertise) onOpenAdvertise("create"); }}
                  >
                    Launch Advertisement Workflow <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 1: UPLOADING PROGRESS                                        */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 1 && file && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>UPLOADING FILE</h2>
                <p>Transferring your dataset to the server for processing.</p>
              </div>
              {selectedDomain && <DomainBadge domain={selectedDomain} />}
            </div>
            <div className="upload-file-card">
              <div className="upload-file-icon"><FileText size={32} /></div>
              <div className="upload-file-info">
                <div className="upload-file-name">{file.name}</div>
                <div className="upload-file-meta">
                  {file.name.split(".").pop().toUpperCase()} • {formatBytes(file.size)}
                  {selectedDomain && <DomainBadge domain={selectedDomain} />}
                </div>
                <div className="upload-progress-bar-wrap">
                  <div className="upload-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
                </div>
                <div className="upload-progress-text">
                  {uploadProgress < 100
                    ? `Uploading... ${uploadProgress}%`
                    : agentMode === "agent"
                    ? "100% Upload Complete — Initializing OpenAI Agent Pipeline…"
                    : "100% Upload Complete — Running AI Screening…"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* AUTONOMOUS OPENAI AGENT CONSOLE VIEW                              */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* NORWAY INTELLIGENCE AI EMBEDDED CONSOLE                           */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === "agent" && (
          <div className="ai-agent-display-wrapper" id="agent-console-view">
            <aside
              className="ai-compact-panel ai-agent-panel-embedded"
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
                    onClick={() => setCurrentStep(0)}
                    aria-label="Go back"
                    title="Go back to previous step"
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    className="ai-close-btn"
                    onClick={handleReset}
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

                {file && (
                  <div className="ai-context-badge" title={file.name}>
                    <Building2 size={11} aria-hidden="true" />
                    <span className="ai-context-text">{file.name}</span>
                  </div>
                )}
              </div>

              {/* 3. QUESTION INPUT ROW */}
              <div className="ai-input-section">
                <form
                  className="ai-input-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendAgentQuery();
                  }}
                >
                  <input
                    ref={agentInputRef}
                    type="text"
                    className="ai-input-field"
                    value={agentInput}
                    onChange={(e) => setAgentInput(e.target.value)}
                    placeholder="Ask a company or ranking question…"
                    aria-label="Ask a company or ranking question"
                    disabled={busy}
                  />

                  <button
                    type="button"
                    className={`ai-mic-btn ${voiceState === "listening" ? "listening" : ""}`}
                    onClick={handleToggleMic}
                    title={voiceState === "listening" ? "Stop microphone" : "Voice input"}
                    aria-label={voiceState === "listening" ? "Stop microphone" : "Voice input"}
                    disabled={busy}
                  >
                    {voiceState === "listening" ? <MicOff size={14} /> : <Mic size={14} />}
                  </button>

                  <button
                    type="submit"
                    className="ai-send-btn"
                    disabled={!agentInput.trim() || busy}
                    aria-label="Send question"
                    title="Send question"
                  >
                    {busy ? <Loader2 size={13} className="spin-icon" /> : <Send size={13} />}
                  </button>
                </form>

                {/* Voice error notice */}
                {voiceState === "error" && voiceError && (
                  <div className="ai-voice-notice">{voiceError}</div>
                )}

                {/* 4. QUICK QUESTIONS CHIPS */}
                <div className="ai-quick-row" aria-label="Quick questions">
                  {GENERAL_QUICK_ACTIONS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      className="ai-chip-btn"
                      onClick={() => handleSendAgentQuery(chip.q)}
                      disabled={busy}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5. MAIN SCROLLABLE CONTENT BODY */}
              <div className="ai-messages-body">
                {agentMessages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div key={msg.id} className={`ai-msg-row ${isUser ? "user" : "assistant"}`}>
                      {!isUser && (
                        <div className="ai-msg-avatar" aria-hidden="true">
                          <Sparkles size={12} />
                        </div>
                      )}

                      <div className={`ai-msg-bubble ${isUser ? "user" : "assistant"} ${msg.isError ? "error" : ""}`}>
                        <p className="ai-msg-text">{msg.text}</p>
                      </div>
                    </div>
                  );
                })}

                {/* Live streaming status */}
                {(agentActive || (busy && !agentMessages.some((m) => m.role === "user"))) && (
                  <div className="ai-msg-row assistant">
                    <div className="ai-msg-avatar" aria-hidden="true">
                      <Sparkles size={12} />
                    </div>
                    <div className="ai-msg-bubble assistant loading">
                      <Loader2 size={13} className="spin-icon" aria-hidden="true" />
                      <span>{agentLiveStatus || "Analyzing verified company data…"}</span>
                    </div>
                  </div>
                )}

                {/* 6. SUGGESTED EXPLORATIONS (shown when message count is low) */}
                {agentMessages.length <= 2 && (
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
                          onClick={() => handleSendAgentQuery(item.q)}
                          disabled={busy}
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

                <div ref={terminalBottomRef} />
              </div>

              {/* 7. FOOTER ACTION BAR */}
              <div className="ai-panel-footer">
                {agentStats.autoConfirmed && (
                  <button
                    type="button"
                    className="ai-footer-btn"
                    style={{ background: "#7c3aed", color: "#ffffff", borderColor: "#7c3aed", fontWeight: 600 }}
                    onClick={() => {
                      if (onNavigateLeaderboard) onNavigateLeaderboard();
                    }}
                  >
                    <TrendingUp size={12} /> View Leaderboard
                  </button>
                )}

                <button
                  type="button"
                  className="ai-footer-btn"
                  onClick={() => {
                    setAgentInput("");
                    agentInputRef.current?.focus();
                  }}
                >
                  Ask another
                </button>

                <button
                  type="button"
                  className="ai-footer-btn"
                  onClick={() => setCurrentStep(0)}
                  aria-label="Go back"
                >
                  <ArrowLeft size={12} /> Back
                </button>

                <button
                  type="button"
                  className="ai-footer-btn close-accent"
                  onClick={handleReset}
                  aria-label="Close AI panel"
                >
                  <X size={12} /> Close
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 2: AI SCREENING                                               */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 2 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 2 — AI DATA SCREENING</h2>
                <p>AI is analyzing your file content and comparing it against the selected domain.</p>
              </div>
              <div className="upload-stats-pills">
                {selectedDomain && <DomainBadge domain={selectedDomain} />}
              </div>
            </div>

            {/* File card mini summary */}
            {file && (
              <div className="upload-file-card upload-file-card-compact">
                <div className="upload-file-icon upload-file-icon-sm"><FileText size={20} /></div>
                <div className="upload-file-info">
                  <div className="upload-file-name" style={{ fontSize: "0.88rem" }}>{file.name}</div>
                  <div className="upload-file-meta">{file.name.split(".").pop().toUpperCase()} • {formatBytes(file.size)}</div>
                </div>
                <button
                  className="btn btn-secondary btn-sm"
                  title="Replace file"
                  onClick={() => replaceInputRef.current?.click()}
                  disabled={busy}
                >
                  <Replace size={13} /> Replace
                </button>
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  style={{ display: "none" }}
                  onChange={(e) => { if (e.target.files?.[0]) handleReplaceFile(e.target.files[0]); e.target.value = ""; }}
                />
              </div>
            )}

            {busy ? (
              <div className="ai-screening-loading">
                <BrainCircuit size={36} className="spin-slow" style={{ color: "var(--accent-blue)" }} />
                <div className="ai-screening-loading-text">
                  <strong>AI is screening your dataset…</strong>
                  <span>Analyzing column structure, content patterns, and domain compatibility</span>
                </div>
              </div>
            ) : screeningResult ? (
              <div className="ai-screening-result-card">
                {/* Status Banner */}
                <div className={`ai-status-banner ${isScreeningCompatible ? "compatible" : isScreeningMismatch ? "mismatch" : "review"}`}>
                  {isScreeningCompatible ? (
                    <><CheckCheck size={20} /> <span>Compatible — Content matches selected domain</span></>
                  ) : isScreeningMismatch ? (
                    <><CircleAlert size={20} /> <span>Domain Mismatch Detected</span></>
                  ) : (
                    <><AlertTriangle size={20} /> <span>Review Required</span></>
                  )}
                </div>

                <div className="ai-result-grid">
                  <div className="ai-result-row">
                    <span className="ai-result-label">Selected Domain</span>
                    <span className="ai-result-val">
                      <DomainBadge domain={selectedDomain} />
                    </span>
                  </div>
                  <div className="ai-result-row">
                    <span className="ai-result-label">Detected Content</span>
                    <span className="ai-result-val ai-detected-domain">
                      {screeningResult?.screening?.detected_domain?.replace("_", " ") || "Unknown"}
                    </span>
                  </div>
                  <div className="ai-result-row">
                    <span className="ai-result-label">Confidence</span>
                    <span className={`ai-confidence-badge ai-conf-${(screeningResult?.screening?.confidence || "low").toLowerCase()}`}>
                      {screeningResult?.screening?.confidence || "—"}
                    </span>
                  </div>
                  <div className="ai-result-row">
                    <span className="ai-result-label">Status</span>
                    <span className={`ai-status-pill ${isScreeningCompatible ? "status-ok" : isScreeningMismatch ? "status-mismatch" : "status-review"}`}>
                      {isScreeningCompatible ? "✓ Compatible" : isScreeningMismatch ? "⚠ Mismatch" : "↻ Needs Review"}
                    </span>
                  </div>
                </div>

                {screeningResult?.screening?.summary && (
                  <div className="ai-summary-box">
                    <span className="ai-summary-label"><BrainCircuit size={12} /> AI Summary</span>
                    <p>{screeningResult.screening.summary}</p>
                  </div>
                )}

                {screeningResult?.screening?.anomalies?.length > 0 && (
                  <div className="ai-anomalies-box">
                    <span className="ai-anomalies-label"><AlertTriangle size={12} /> Issues Detected</span>
                    <ul>
                      {screeningResult.screening.anomalies.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {screeningResult?.screening?.ai_recommendation && (
                  <div className="ai-recommendation-box">
                    <Sparkles size={13} style={{ color: "var(--accent-blue)" }} />
                    <span>{screeningResult.screening.ai_recommendation}</span>
                  </div>
                )}

                <div className="ai-disclaimer-note">
                  <ShieldCheck size={12} />
                  <span>
                    AI classification is advisory only. AI does not approve, publish, or modify official records.
                    Final decisions belong to you and deterministic validation.
                  </span>
                </div>

                <div className="upload-action-footer">
                  <button className="btn btn-secondary" onClick={handleReset}>
                    <X size={14} /> Start Over
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ borderColor: "#3b82f6", color: "#2563eb" }}
                    onClick={handleHandoffToAgent}
                    title="Let OpenAI Agent finish the remaining steps automatically"
                  >
                    <Zap size={14} /> Auto-Process with OpenAI Agent
                  </button>
                  {isScreeningMismatch && (
                    <button
                      className="btn btn-warning"
                      onClick={() => setCurrentStep(3)}
                    >
                      <Eye size={14} /> Review File Anyway
                    </button>
                  )}
                  <button
                    className="btn btn-primary"
                    id="continue-to-preview-btn"
                    onClick={() => setCurrentStep(3)}
                    disabled={busy}
                  >
                    {isScreeningCompatible ? "Continue to Preview" : "Continue Anyway"} <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="upload-empty-state">AI screening data unavailable.</div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 3: DATA PREVIEW                                               */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 3 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 3 — DATA PREVIEW</h2>
                <p>Review the first records detected in your dataset before configuring field mapping.</p>
              </div>
              <div className="upload-stats-pills">
                <div className="upload-stat-pill">
                  <span className="stat-label">Rows:</span>
                  <span className="stat-value">{previewData?.rows?.length || 0}</span>
                </div>
                <div className="upload-stat-pill">
                  <span className="stat-label">Columns:</span>
                  <span className="stat-value">{previewData?.rows?.[0] ? Object.keys(previewData.rows[0]).length : 0}</span>
                </div>
                {selectedDomain && <DomainBadge domain={selectedDomain} />}
              </div>
            </div>

            {previewData?.rows?.length > 0 ? (
              <div className="upload-table-container">
                <table className="upload-data-table">
                  <thead>
                    <tr>
                      <th style={{ width: "45px" }}>#</th>
                      {Object.keys(previewData.rows[0]).map((col) => (
                        <th key={col}>{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewData.rows.slice(0, 15).map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td style={{ color: "var(--text-muted)", fontFamily: "var(--font-mono)", fontSize: "0.75rem" }}>
                          {rIdx + 1}
                        </td>
                        {Object.keys(previewData.rows[0]).map((col) => (
                          <td key={col}>
                            {row[col] != null ? String(row[col]) : <span style={{ color: "var(--text-muted)" }}>—</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="upload-empty-state">No preview rows available.</div>
            )}

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(2)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ borderColor: "#3b82f6", color: "#2563eb" }}
                onClick={handleHandoffToAgent}
                title="Let OpenAI Agent map columns and validate automatically"
              >
                <Zap size={14} /> Auto-Process with OpenAI Agent
              </button>
              <button className="btn btn-primary" id="continue-to-mapping-btn" onClick={() => setCurrentStep(4)}>
                Continue to Field Mapping <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 4: FIELD MAPPING                                              */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 4 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 4 — FIELD MAPPING</h2>
                <p>Map columns in your dataset to the platform's standardized schema fields.</p>
              </div>
            </div>

            <div className="upload-mapping-grid">
              {REQUIRED_FIELDS.map((rf) => {
                const detectedCols = previewData?.rows?.[0] ? Object.keys(previewData.rows[0]) : [];
                const currentVal = fieldMappings[rf.key] || "";
                const isMapped = Boolean(currentVal);
                const aiSuggested = screeningResult?.screening?.suggested_field_mappings?.[currentVal];

                return (
                  <div key={rf.key} className={`upload-mapping-card ${isMapped ? "mapped" : rf.required ? "required-unmapped" : ""}`}>
                    <div className="mapping-card-header">
                      <div>
                        <span className="mapping-field-name">{rf.label}</span>
                        {rf.required && <span className="mapping-badge required">Required</span>}
                        {!rf.required && <span className="mapping-badge optional">Optional</span>}
                        {aiSuggested && <span className="mapping-badge ai-suggested"><Sparkles size={9} /> AI Suggested</span>}
                      </div>
                      <span className={`mapping-status-pill ${isMapped ? "status-mapped" : "status-unmapped"}`}>
                        {isMapped ? "Mapped" : "Unmapped"}
                      </span>
                    </div>
                    <div className="mapping-field-desc">{rf.note}</div>
                    <div className="mapping-selector-row">
                      <span className="mapping-arrow">Column →</span>
                      <select
                        className="select-control mapping-select"
                        value={currentVal}
                        onChange={(e) => setFieldMappings({ ...fieldMappings, [rf.key]: e.target.value })}
                      >
                        <option value="">-- Select Source Column --</option>
                        {detectedCols.map((c) => (
                          <option key={c} value={c}>
                            {c}{previewData?.rows?.[0]?.[c] != null ? ` (e.g. ${String(previewData.rows[0][c]).slice(0, 20)})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(3)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ borderColor: "#3b82f6", color: "#2563eb" }}
                onClick={handleHandoffToAgent}
                title="Let OpenAI Agent validate and confirm automatically"
              >
                <Zap size={14} /> Auto-Process with OpenAI Agent
              </button>
              <button className="btn btn-primary" id="validate-dataset-btn" onClick={handleRunValidation} disabled={busy}>
                {busy ? "Running Validation..." : "Validate Dataset"} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 5: VALIDATION                                                 */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 5 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 5 — VALIDATION</h2>
                <p>Validation results and data integrity checks across all records.</p>
              </div>
            </div>

            <div className="upload-val-cards-grid">
              <div className="val-stat-card valid">
                <div className="val-stat-icon"><CheckCircle2 size={24} color="#16A34A" /></div>
                <div className="val-stat-count">{validationData?.valid_count ?? 0}</div>
                <div className="val-stat-label">Valid Records</div>
                <div className="val-stat-desc">Passed all integrity checks</div>
              </div>
              <div className="val-stat-card warning">
                <div className="val-stat-icon"><AlertTriangle size={24} color="#D97706" /></div>
                <div className="val-stat-count">{validationData?.uncertain_count ?? validationData?.warning_count ?? 0}</div>
                <div className="val-stat-label">Needs Review</div>
                <div className="val-stat-desc">Missing optional metrics or variances</div>
              </div>
              <div className="val-stat-card error">
                <div className="val-stat-icon"><ShieldAlert size={24} color="#DC2626" /></div>
                <div className="val-stat-count">{validationData?.error_count ?? 0}</div>
                <div className="val-stat-label">Invalid Records</div>
                <div className="val-stat-desc">Malformed numbers or invalid Org IDs</div>
              </div>
              <div className="val-stat-card duplicate">
                <div className="val-stat-icon"><Layers size={24} color="#6366F1" /></div>
                <div className="val-stat-count">{validationData?.duplicate_count ?? 0}</div>
                <div className="val-stat-label">Duplicates</div>
                <div className="val-stat-desc">Matched identical existing filings</div>
              </div>
            </div>

            {validationData?.errors?.length > 0 && (
              <div className="val-issues-box">
                <h4>Validation Issues ({validationData.errors.length}):</h4>
                <div className="val-issues-list">
                  {validationData.errors.map((err, idx) => (
                    <div key={idx} className="val-issue-item">
                      <span className="issue-row">Row {err.row_number || idx + 1}:</span>
                      <span className="issue-msg">{err.error_message || err.message || JSON.stringify(err)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(4)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ borderColor: "#3b82f6", color: "#2563eb" }}
                onClick={handleHandoffToAgent}
                title="Let OpenAI Agent assess quality and confirm automatically"
              >
                <Zap size={14} /> Auto-Confirm with OpenAI Agent
              </button>
              <button className="btn btn-primary" id="compare-data-btn" onClick={handleLoadComparison} disabled={busy}>
                {busy ? "Comparing..." : "Compare with Existing Data"} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 6: COMPARISON                                                 */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 6 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 6 — OLD DATA vs NEW DATA</h2>
                <p>Compare new data against existing historical filings stored in the database.</p>
              </div>
            </div>

            {comparisonData?.items?.length > 0 ? (
              <div className="upload-comparison-list">
                {comparisonData.items.slice(0, 8).map((item, idx) => {
                  const revOld = item.old_revenue;
                  const revNew = item.revenue;
                  const revGrowth = revOld && revNew ? (((revNew - revOld) / revOld) * 100).toFixed(1) : null;
                  return (
                    <div key={idx} className="comparison-row-card">
                      <div className="comp-header">
                        <div className="comp-name">
                          <strong>{item.company_name || "Company"}</strong>
                          <span className="comp-org">Org.nr {item.org_number}</span>
                        </div>
                        <span className="comp-year-badge">Fiscal Year {item.financial_year}</span>
                      </div>
                      <div className="comp-metrics-grid">
                        <div className="comp-metric-box">
                          <span className="metric-title">Operating Revenue</span>
                          <div className="metric-values">
                            <span className="old-val">Previous: {revOld ? formatCurrency(revOld, item.currency) : "Not Available"}</span>
                            <span className="arrow-sep">→</span>
                            <span className="new-val">New: {revNew ? formatCurrency(revNew, item.currency) : "Not Available"}</span>
                          </div>
                          {revGrowth && (
                            <span className={`comp-growth-badge ${Number(revGrowth) >= 0 ? "positive" : "negative"}`}>
                              Growth: {Number(revGrowth) >= 0 ? `+${revGrowth}%` : `${revGrowth}%`}
                            </span>
                          )}
                        </div>
                        <div className="comp-metric-box">
                          <span className="metric-title">Operating Profit</span>
                          <div className="metric-values">
                            <span className="old-val">Previous: {item.old_operating_profit ? formatCurrency(item.old_operating_profit, item.currency) : "—"}</span>
                            <span className="arrow-sep">→</span>
                            <span className="new-val">New: {item.operating_profit ? formatCurrency(item.operating_profit, item.currency) : "—"}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="upload-comparison-empty">
                <CheckCircle2 size={32} color="#16A34A" />
                <p>All records in this dataset represent new entries or new fiscal years — no conflicts found.</p>
              </div>
            )}

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(5)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button className="btn btn-primary" id="proceed-to-confirm-btn" onClick={() => setCurrentStep(7)}>
                Proceed to Confirmation <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 7: CONFIRM IMPORT                                             */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 7 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 7 — CONFIRM IMPORT</h2>
                <p>Review final summary before writing records to the database. No automatic overwrites.</p>
              </div>
            </div>

            <div className="upload-summary-box">
              <div className="summary-banner">
                <Database size={28} color="var(--accent-blue)" />
                <div>
                  <h3>Ready to Import Dataset</h3>
                  <p>{file?.name} ({formatBytes(file?.size)})</p>
                </div>
              </div>

              <div className="summary-stats-list">
                <div className="summary-stat-row">
                  <span>Domain:</span>
                  <strong>{activeDomain?.label || selectedDomain}</strong>
                </div>
                <div className="summary-stat-row">
                  <span>AI Screening:</span>
                  <strong style={{ color: isScreeningCompatible ? "#16A34A" : "#D97706" }}>
                    {isScreeningCompatible ? "✓ Compatible" : isScreeningMismatch ? "⚠ Mismatch (continuing)" : "↻ Review required"}
                  </strong>
                </div>
                <div className="summary-stat-row">
                  <span>Total Records Detected:</span>
                  <strong>{previewData?.rows?.length || 0}</strong>
                </div>
                <div className="summary-stat-row">
                  <span>Valid Records to Process:</span>
                  <strong style={{ color: "#16A34A" }}>{validationData?.valid_count ?? previewData?.rows?.length ?? 0}</strong>
                </div>
                <div className="summary-stat-row">
                  <span>Records Flagged for Review:</span>
                  <strong style={{ color: "#D97706" }}>{validationData?.uncertain_count ?? 0}</strong>
                </div>
                <div className="summary-stat-row">
                  <span>Duplicates / Skipped:</span>
                  <strong style={{ color: "var(--text-muted)" }}>{validationData?.duplicate_count ?? 0}</strong>
                </div>
                {selectedDomain !== "advertisement" && (
                  <div className="summary-stat-row highlight">
                    <span>Post-Import Action:</span>
                    <strong>Recalculate deterministic revenue ranks</strong>
                  </div>
                )}
                {selectedDomain === "advertisement" && (
                  <div className="summary-stat-row" style={{ color: "#f59e0b" }}>
                    <span>⚠ Note:</span>
                    <strong>Advertisement data is routed separately — not into financial rankings</strong>
                  </div>
                )}
              </div>
            </div>

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={handleReset} disabled={busy}>
                Cancel
              </button>
              {selectedDomain !== "advertisement" ? (
                <button
                  className="btn btn-primary btn-lg"
                  id="confirm-import-btn"
                  onClick={handleConfirmImport}
                  disabled={busy}
                >
                  {busy ? (
                    <><RefreshCw className="spin" size={16} /> Processing Import…</>
                  ) : (
                    <><CheckCircle2 size={16} /> Confirm &amp; Import Dataset</>
                  )}
                </button>
              ) : (
                <button className="btn btn-warning" disabled>
                  Advertisement import requires Admin review
                </button>
              )}
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* STEP 8: SUCCESS                                                    */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {currentStep === 8 && (
          <div className="upload-step-view upload-success-view">
            <div className="success-icon-badge">
              <CheckCircle2 size={54} color="#16A34A" />
            </div>
            <h2 className="success-title">✓ Data Imported Successfully</h2>
            <p className="success-sub">
              Your dataset has been validated, stored in the database, and leaderboard rankings have been recalculated.
            </p>
            <div className="success-stats-card">
              <div className="success-stat-item">
                <span className="success-stat-val">{confirmResult?.confirmed_rows ?? previewData?.rows?.length ?? 0}</span>
                <span className="success-stat-lbl">Records Processed</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val">{confirmResult?.companies_updated ?? "—"}</span>
                <span className="success-stat-lbl">Companies Updated</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val" style={{ color: "#16A34A" }}>Updated</span>
                <span className="success-stat-lbl">Leaderboard Recalculated</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val">
                  <DomainBadge domain={selectedDomain} />
                </span>
                <span className="success-stat-lbl">Domain</span>
              </div>
            </div>
            <div className="success-buttons-row">
              <button className="btn btn-primary" id="view-leaderboard-btn" onClick={() => { if (onNavigateLeaderboard) onNavigateLeaderboard(); }}>
                <TrendingUp size={16} /> View Updated Leaderboard
              </button>
              <button className="btn btn-secondary" id="upload-another-btn" onClick={handleReset}>
                <UploadCloud size={16} /> Upload Another File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
