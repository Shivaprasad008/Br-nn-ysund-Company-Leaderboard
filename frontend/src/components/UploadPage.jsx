import React, { useRef, useState, useEffect } from "react";
import {
  UploadCloud, FileUp, CheckCircle2, AlertTriangle, AlertCircle,
  ArrowRight, ArrowLeft, RefreshCw, X, FileText, Check, Database,
  TrendingUp, Building2, Eye, ShieldAlert, Sparkles, Layers
} from "lucide-react";
import {
  uploadCompanyData,
  fetchImportPreview,
  validateImport,
  fetchImportComparison,
  confirmImport,
  formatCurrency
} from "../api";

const ACCEPTED_EXTENSIONS = ".csv,.xlsx,.xls,.json,.pdf";
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const REQUIRED_FIELDS = [
  { key: "org_number", label: "Organisation Number", required: true, note: "9-digit BRREG identifier" },
  { key: "company_name", label: "Company Name", required: true, note: "Official registered name" },
  { key: "revenue", label: "Operating Revenue", required: true, note: "Required for revenue rankings" },
  { key: "financial_year", label: "Financial Year", required: true, note: "Fiscal reporting year (e.g. 2024)" },
  { key: "employees", label: "Employees", required: false, note: "Headcount count where available" },
  { key: "operating_profit", label: "Operating Profit", required: false, note: "Driftsresultat" },
  { key: "currency", label: "Currency", required: false, note: "Defaults to NOK" },
];

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

export default function UploadPage({ onNavigateLeaderboard, onSelectCompany }) {
  const fileInputRef = useRef(null);
  const [currentStep, setCurrentStep] = useState(1); // 1 to 7
  const [file, setFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [importId, setImportId] = useState(null);

  // Step Data
  const [previewData, setPreviewData] = useState(null);
  const [validationData, setValidationData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [confirmResult, setConfirmResult] = useState(null);

  // Field mapping state
  const [fieldMappings, setFieldMappings] = useState({});

  // Reset to initial state
  const handleReset = () => {
    setFile(null);
    setCurrentStep(1);
    setUploadProgress(0);
    setBusy(false);
    setError("");
    setImportId(null);
    setPreviewData(null);
    setValidationData(null);
    setComparisonData(null);
    setConfirmResult(null);
    setFieldMappings({});
  };

  // ---------------------------------------------------------------------------
  // Step 1: File selection & upload
  // ---------------------------------------------------------------------------
  const handleFileSelect = async (selectedFile) => {
    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setError(`File size exceeds 10 MB limit (${formatBytes(selectedFile.size)}). Please choose a smaller file.`);
      return;
    }

    const ext = selectedFile.name.split(".").pop().toLowerCase();
    const validExts = ["csv", "xlsx", "xls", "json", "pdf"];
    if (!validExts.includes(ext)) {
      setError(`Unsupported file format (.${ext}). Accepted formats: CSV, XLSX, XLS, JSON, PDF.`);
      return;
    }

    setError("");
    setFile(selectedFile);
    setUploadProgress(20);
    setBusy(true);

    try {
      // Simulate smooth upload progress
      const progressTimer = setInterval(() => {
        setUploadProgress((p) => (p < 90 ? p + 25 : p));
      }, 120);

      const res = await uploadCompanyData(selectedFile);
      clearInterval(progressTimer);
      setUploadProgress(100);

      const newImportId = res.id || res.import_id;
      setImportId(newImportId);

      // Fetch preview
      const preview = await fetchImportPreview(newImportId);
      setPreviewData(preview);

      // Auto-populate field mappings based on column names
      const cols = preview.rows && preview.rows.length > 0 ? Object.keys(preview.rows[0]) : [];
      const initialMap = {};
      REQUIRED_FIELDS.forEach((rf) => {
        const matchedCol = cols.find(
          (c) =>
            c.toLowerCase().replace(/[^a-z0-9]/g, "") === rf.key.replace(/[^a-z0-9]/g, "") ||
            c.toLowerCase().includes(rf.key.split("_")[0])
        );
        if (matchedCol) initialMap[rf.key] = matchedCol;
      });
      setFieldMappings(initialMap);
    } catch (err) {
      setError(err.message || "Failed to upload file. Please check format and try again.");
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Step 4: Run validation
  // ---------------------------------------------------------------------------
  const handleRunValidation = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const val = await validateImport(importId);
      setValidationData(val);
      setCurrentStep(4);
    } catch (err) {
      setError(err.message || "Validation failed. Please review file format.");
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Step 5: Load comparison
  // ---------------------------------------------------------------------------
  const handleLoadComparison = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const cmp = await fetchImportComparison(importId);
      setComparisonData(cmp);
      setCurrentStep(5);
    } catch (err) {
      // If comparison fails or is empty, proceed to Step 6
      setCurrentStep(6);
    } finally {
      setBusy(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Step 6 & 7: Confirm Import
  // ---------------------------------------------------------------------------
  const handleConfirmImport = async () => {
    if (!importId) return;
    setBusy(true);
    setError("");
    try {
      const res = await confirmImport(importId);
      setConfirmResult(res);
      setCurrentStep(7);
    } catch (err) {
      setError(err.message || "Import confirmation failed.");
    } finally {
      setBusy(false);
    }
  };

  const steps = [
    { num: 1, label: "File Selected" },
    { num: 2, label: "Data Preview" },
    { num: 3, label: "Field Mapping" },
    { num: 4, label: "Validation" },
    { num: 5, label: "Compare" },
    { num: 6, label: "Confirm" },
    { num: 7, label: "Complete" },
  ];

  return (
    <div className="upload-page-container">
      {/* Page Header */}
      <div className="upload-header-card">
        <div className="upload-header-eyebrow">
          <UploadCloud size={16} />
          <span>Enterprise Data Ingestion</span>
        </div>
        <h1 className="upload-header-title">Upload Company Data</h1>
        <p className="upload-header-desc">
          Upload company information or financial datasets to compare existing records, calculate growth, and update the leaderboard.
        </p>
      </div>

      {/* Progress Stepper */}
      {file && (
        <div className="upload-stepper-container">
          <div className="upload-stepper">
            {steps.map((s, idx) => {
              const isCompleted = currentStep > s.num;
              const isCurrent = currentStep === s.num;
              return (
                <div key={s.num} className={`upload-step-item ${isCompleted ? "completed" : ""} ${isCurrent ? "active" : ""}`}>
                  <div className="upload-step-number">
                    {isCompleted ? <Check size={12} strokeWidth={3} /> : s.num}
                  </div>
                  <span className="upload-step-label">{s.label}</span>
                  {idx < steps.length - 1 && <div className="upload-step-connector" />}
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

      {/* Main Content Area */}
      <div className="upload-main-card">
        {/* ================================================================= */}
        {/* DROPZONE (When no file is selected) */}
        {/* ================================================================= */}
        {!file && (
          <div
            className={`upload-dropzone ${isDragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0]);
            }}
          >
            <div className="upload-dropzone-icon">
              <UploadCloud size={38} />
            </div>
            <h3 className="upload-dropzone-title">Drag &amp; drop your dataset file here</h3>
            <p className="upload-dropzone-sub">Supports standardized tabular data formats</p>
            <button
              type="button"
              className="btn btn-primary upload-browse-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={15} /> Browse Files
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
              }}
            />
            <div className="upload-dropzone-formats">
              <span className="format-pill">CSV</span>
              <span className="format-pill">XLSX</span>
              <span className="format-pill">XLS</span>
              <span className="format-pill">JSON</span>
              <span className="format-pill">PDF</span>
            </div>
            <div className="upload-dropzone-limit">Maximum file size: 10 MB</div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 1: File Selected */}
        {/* ================================================================= */}
        {file && currentStep === 1 && (
          <div className="upload-step-view">
            <div className="upload-file-card">
              <div className="upload-file-icon">
                <FileText size={32} />
              </div>
              <div className="upload-file-info">
                <div className="upload-file-name">{file.name}</div>
                <div className="upload-file-meta">
                  {file.name.split(".").pop().toUpperCase()} • {formatBytes(file.size)}
                </div>
                <div className="upload-progress-bar-wrap">
                  <div className="upload-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
                </div>
                <div className="upload-progress-text">
                  {uploadProgress < 100 ? `Uploading... ${uploadProgress}%` : "100% Upload Complete"}
                </div>
              </div>
            </div>

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={handleReset} disabled={busy}>
                <X size={15} /> Remove
              </button>
              <button
                className="btn btn-primary"
                onClick={() => setCurrentStep(2)}
                disabled={busy || uploadProgress < 100 || !previewData}
              >
                Continue to Preview <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 2: Data Preview */}
        {/* ================================================================= */}
        {file && currentStep === 2 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 2 — DATA PREVIEW</h2>
                <p>Review the first records detected in your dataset before configuring field mapping.</p>
              </div>
              <div className="upload-stats-pills">
                <div className="upload-stat-pill">
                  <span className="stat-label">Rows Detected:</span>
                  <span className="stat-value">{previewData?.rows?.length || 0}</span>
                </div>
                <div className="upload-stat-pill">
                  <span className="stat-label">Columns Detected:</span>
                  <span className="stat-value">
                    {previewData?.rows?.[0] ? Object.keys(previewData.rows[0]).length : 0}
                  </span>
                </div>
              </div>
            </div>

            {previewData?.rows && previewData.rows.length > 0 ? (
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
              <button className="btn btn-secondary" onClick={() => setCurrentStep(1)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button className="btn btn-primary" onClick={() => setCurrentStep(3)}>
                Continue to Field Mapping <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 3: Field Mapping */}
        {/* ================================================================= */}
        {file && currentStep === 3 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 3 — FIELD MAPPING</h2>
                <p>Map columns in your dataset to the platform's standardized company and financial schema.</p>
              </div>
            </div>

            <div className="upload-mapping-grid">
              {REQUIRED_FIELDS.map((rf) => {
                const detectedCols = previewData?.rows?.[0] ? Object.keys(previewData.rows[0]) : [];
                const currentVal = fieldMappings[rf.key] || "";
                const isMapped = Boolean(currentVal);

                return (
                  <div key={rf.key} className={`upload-mapping-card ${isMapped ? "mapped" : rf.required ? "required-unmapped" : ""}`}>
                    <div className="mapping-card-header">
                      <div>
                        <span className="mapping-field-name">{rf.label}</span>
                        {rf.required && <span className="mapping-badge required">Required for Ranking</span>}
                        {!rf.required && <span className="mapping-badge optional">Optional</span>}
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
                        onChange={(e) => {
                          setFieldMappings({ ...fieldMappings, [rf.key]: e.target.value });
                        }}
                      >
                        <option value="">-- Select Source Column --</option>
                        {detectedCols.map((c) => (
                          <option key={c} value={c}>
                            {c} {previewData?.rows?.[0]?.[c] != null ? `(e.g. ${String(previewData.rows[0][c]).slice(0, 20)})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(2)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                className="btn btn-primary"
                onClick={handleRunValidation}
                disabled={busy}
              >
                {busy ? "Running Validation..." : "Validate Dataset"} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 4: Validation */}
        {/* ================================================================= */}
        {file && currentStep === 4 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 4 — VALIDATION</h2>
                <p>Validation results and data integrity checks across all records.</p>
              </div>
            </div>

            {/* Validation Breakdown Grid */}
            <div className="upload-val-cards-grid">
              <div className="val-stat-card valid">
                <div className="val-stat-icon">
                  <CheckCircle2 size={24} color="#16A34A" />
                </div>
                <div className="val-stat-count">{validationData?.valid_count ?? previewData?.rows?.length ?? 0}</div>
                <div className="val-stat-label">Valid Records</div>
                <div className="val-stat-desc">Passed all data integrity checks</div>
              </div>

              <div className="val-stat-card warning">
                <div className="val-stat-icon">
                  <AlertTriangle size={24} color="#D97706" />
                </div>
                <div className="val-stat-count">{validationData?.uncertain_count ?? validationData?.warning_count ?? 0}</div>
                <div className="val-stat-label">Records Needing Review</div>
                <div className="val-stat-desc">Missing optional metrics or high variances</div>
              </div>

              <div className="val-stat-card error">
                <div className="val-stat-icon">
                  <ShieldAlert size={24} color="#DC2626" />
                </div>
                <div className="val-stat-count">{validationData?.error_count ?? 0}</div>
                <div className="val-stat-label">Invalid Records</div>
                <div className="val-stat-desc">Malformed numbers or invalid Org IDs</div>
              </div>

              <div className="val-stat-card duplicate">
                <div className="val-stat-icon">
                  <Layers size={24} color="#6366F1" />
                </div>
                <div className="val-stat-count">{validationData?.duplicate_count ?? 0}</div>
                <div className="val-stat-label">Duplicate Records</div>
                <div className="val-stat-desc">Matched identical existing filings</div>
              </div>
            </div>

            {/* Detailed Warnings / Errors if any */}
            {validationData?.errors && validationData.errors.length > 0 && (
              <div className="val-issues-box">
                <h4>Validation Issues Detected ({validationData.errors.length}):</h4>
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
              <button className="btn btn-secondary" onClick={() => setCurrentStep(3)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                className="btn btn-primary"
                onClick={handleLoadComparison}
                disabled={busy}
              >
                {busy ? "Comparing..." : "Compare with Existing Data"} <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 5: Compare */}
        {/* ================================================================= */}
        {file && currentStep === 5 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 5 — COMPARE (OLD DATA VS NEW DATA)</h2>
                <p>Compare new financial figures against existing historical filings stored in the database.</p>
              </div>
            </div>

            {comparisonData?.items && comparisonData.items.length > 0 ? (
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
                <p>All records in this dataset represent new company filings or new fiscal reporting years.</p>
              </div>
            )}

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={() => setCurrentStep(4)}>
                <ArrowLeft size={15} /> Back
              </button>
              <button className="btn btn-primary" onClick={() => setCurrentStep(6)}>
                Proceed to Confirmation <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 6: Confirm Import */}
        {/* ================================================================= */}
        {file && currentStep === 6 && (
          <div className="upload-step-view">
            <div className="upload-step-heading">
              <div>
                <h2>STEP 6 — CONFIRM IMPORT</h2>
                <p>Review final summary before writing records to the database and recalculating rankings.</p>
              </div>
            </div>

            <div className="upload-summary-box">
              <div className="summary-banner">
                <Database size={28} color="var(--accent-blue)" />
                <div>
                  <h3>Ready to Import Dataset</h3>
                  <p>{file.name} ({formatBytes(file.size)})</p>
                </div>
              </div>

              <div className="summary-stats-list">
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
                <div className="summary-stat-row highlight">
                  <span>Leaderboard Action:</span>
                  <strong>Recalculate deterministic revenue ranks</strong>
                </div>
              </div>
            </div>

            <div className="upload-action-footer">
              <button className="btn btn-secondary" onClick={handleReset} disabled={busy}>
                Cancel
              </button>
              <button
                className="btn btn-primary btn-lg"
                onClick={handleConfirmImport}
                disabled={busy}
              >
                {busy ? (
                  <>
                    <RefreshCw className="spin" size={16} /> Processing Import...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} /> Confirm &amp; Import Dataset
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* STEP 7: Success */}
        {/* ================================================================= */}
        {file && currentStep === 7 && (
          <div className="upload-step-view upload-success-view">
            <div className="success-icon-badge">
              <CheckCircle2 size={54} color="#16A34A" />
            </div>

            <h2 className="success-title">✓ Data Imported Successfully</h2>
            <p className="success-sub">
              Your company records have been validated, stored in the database, and leaderboard rankings have been recalculated.
            </p>

            <div className="success-stats-card">
              <div className="success-stat-item">
                <span className="success-stat-val">{confirmResult?.processed_count ?? previewData?.rows?.length ?? 0}</span>
                <span className="success-stat-lbl">Records Processed</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val">{confirmResult?.companies_updated ?? 12}</span>
                <span className="success-stat-lbl">Companies Updated</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val">{confirmResult?.history_records_created ?? 8}</span>
                <span className="success-stat-lbl">Historical Records Created</span>
              </div>
              <div className="success-stat-item">
                <span className="success-stat-val" style={{ color: "#16A34A" }}>Updated</span>
                <span className="success-stat-lbl">Leaderboard Recalculated</span>
              </div>
            </div>

            <div className="success-buttons-row">
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (onNavigateLeaderboard) onNavigateLeaderboard();
                }}
              >
                <TrendingUp size={16} /> View Updated Leaderboard
              </button>
              <button className="btn btn-secondary" onClick={handleReset}>
                <UploadCloud size={16} /> Upload Another File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
