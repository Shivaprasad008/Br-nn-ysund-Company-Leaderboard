# Uploaded Documents & Datasets Repository

This directory is the dedicated storage location for all user-uploaded datasets, spreadsheets, accounts, and documentation files processed by the Norway Financial Insights platform.

## Directory Structure

```
uploads/
├── documents/       # Uploaded files saved at runtime (CSV, XLSX, XLS, JSON, PDF)
│   └── .gitkeep     # Preserved in git while data files are ignored
├── samples/         # Reference sample datasets for testing & demonstration
│   ├── sample_company_filings.csv
│   └── sample_financials.json
├── .gitignore       # Prevents accidental commit of uploaded user data
└── README.md        # Documentation for uploads module
```

## Security & Storage Policy

1. **Deterministic Naming**: Files saved to `uploads/documents/` are prefixed with their unique database import ID (e.g. `import_42_q4_filings.csv`).
2. **Path Sanitization**: Filenames are verified with `os.path.basename` and regex whitelist `[A-Za-z0-9][A-Za-z0-9._ -]{0,180}` to prevent directory traversal attacks.
3. **MIME & Extension Whitelist**: Only `.csv`, `.xlsx`, `.xls`, `.json`, and `.pdf` files up to 25 MiB are accepted.
4. **Git Exclusion**: User-uploaded documents in `uploads/documents/*` are excluded via `.gitignore` to maintain privacy and repository cleanliness.
