# Google Sheets Leads Tool

Small local Node.js CLI for reading and updating the `Fire Pump Leads` Google Sheet without storing credentials inside the OpenClaw workspace.

## Location

- Tool: `/Users/nkmatsumoto/.openclaw/workspace/tools/google-sheets-leads`
- Skill: `/Users/nkmatsumoto/.openclaw/workspace/skills/google_sheets_leads/SKILL.md`
- Default credentials: `~/.openclaw/credentials/google-sheets.json`

## Requirements

- Node.js 20+
- A Google service account JSON file stored outside the workspace
- The target spreadsheet shared with the service account email

## Installation

```bash
cd /Users/nkmatsumoto/.openclaw/workspace/tools/google-sheets-leads
npm install
```

## Environment

Required:

- `GOOGLE_SHEETS_SPREADSHEET_ID`

Optional:

- `GOOGLE_SHEETS_SHEET_NAME`
- `GOOGLE_APPLICATION_CREDENTIALS`
- `GOOGLE_SHEETS_CREDENTIALS_PATH`

Credential resolution order:

1. `GOOGLE_APPLICATION_CREDENTIALS`
2. `GOOGLE_SHEETS_CREDENTIALS_PATH`
3. `~/.openclaw/credentials/google-sheets.json`

Default sheet tab:

- `Fire Pump Leads`

## Commands

All successful commands print JSON to stdout. Logs and errors go to stderr.

### `list-new`

Returns rows where `status == "new"` after trimming and lowercasing.

```bash
node src/index.mjs list-new
node src/index.mjs list-new --sheet "Fire Pump Leads"
```

### `update-fields`

Updates one or more named columns on a specific row number.

```bash
node src/index.mjs update-fields \
  --row 14 \
  --field contact_name="Jane Smith" \
  --field draft_subject="Portable pump fit for rural coverage"
```

### `mark-status`

Updates only the `status` column.

```bash
node src/index.mjs mark-status --row 14 --status drafted
```

### `append-csv`

Appends rows from a CSV file. CSV headers must exist in the target sheet. Missing sheet columns are left blank.

```bash
node src/index.mjs append-csv \
  --file /Users/nkmatsumoto/.openclaw/workspace/fire_pump_leads_initial.csv
```

## Expected Sheet Headers

The tool is tolerant of partial schema evolution, but the target command will fail if the headers it needs are missing.

Canonical headers:

- `organization_name`
- `location`
- `organization_type`
- `website`
- `contact_page`
- `email`
- `phone`
- `relevance_notes`
- `source_url`
- `contact_name`
- `contact_title`
- `contact_email`
- `contact_type`
- `personalization_notes`
- `outreach_angle`
- `draft_subject`
- `draft_email`
- `draft_status`
- `status`
- `priority`
- `notes`

## Manual Validation

1. Confirm `~/.openclaw/credentials/google-sheets.json` exists.
2. Share the target sheet with the service account email.
3. Export `GOOGLE_SHEETS_SPREADSHEET_ID`.
4. Run:

```bash
node src/index.mjs list-new
```

5. Test a safe single-row write:

```bash
node src/index.mjs update-fields --row 2 --field notes="test"
node src/index.mjs mark-status --row 2 --status drafted
```

6. Test CSV import with a small sample file:

```bash
node src/index.mjs append-csv --file /absolute/path/to/sample.csv
```

## Safety Notes

- Credentials stay outside the workspace.
- Do not print or copy credential contents.
- `update-fields` only updates explicitly named columns.
- `mark-status` is preferred for status-only transitions.
- `append-csv` is append-only and does not deduplicate in v1.
