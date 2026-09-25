# Dedicated Upload Directory (`upload/documents`)

This directory is the dedicated storage location for all user-uploaded documents, spreadsheets, annual account PDFs, and JSON datasets in the Norway Financial Insights platform.

## Directory Structure

```
upload/
├── documents/       # Runtime storage for uploaded user files [.gitignored]
│   └── .gitkeep     # Keeps directory tracked in version control
├── samples/         # Pre-configured sample datasets for testing & demonstration
│   ├── sample_company_filings.csv
│   └── sample_financials.json
├── .gitignore       # Excludes uploaded user documents from git commits
└── README.md        # Documentation and storage policies
```

## Storage & Sanitization Policies

1. **Deterministic Naming**: Every file stored in `upload/documents/` is prefixed with the database import ID (e.g. `import_12_q4_accounts.csv`).
2. **Directory Traversal Protection**: All incoming filenames are strictly sanitized to prevent path traversal attacks (`..`, slashes, backslashes).
3. **MIME Whitelisting**: Supported formats include `.csv`, `.xlsx`, `.xls`, `.json`, and `.pdf` up to 25 MiB.
4. **Git Isolation**: User-uploaded documents in `upload/documents/` are excluded via `.gitignore` to prevent leaking private financial data into source control.
