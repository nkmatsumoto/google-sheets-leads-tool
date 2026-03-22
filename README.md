# Google Sheets Leads Tool

Small local Node.js CLI for reading and updating the `FirepumpLeads_RAW` Google Sheet without storing credentials inside the OpenClaw workspace.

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

Default sheet tab for manual/operator use:

- `FirepumpLeads_RAW`

Orion-facing runs should use explicit flags instead of relying on defaults:

- `--spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso"`
- `--sheet "FirepumpLeads_RAW"`

## Commands

All successful commands print JSON to stdout. Logs and errors go to stderr.

Operationally, prefer `--lead-id` for writes. `--row` remains supported as a temporary backward-compatible fallback.

Validated enum fields:

- `language`: `en`, `fr`
- `status`: `new`, `researching`, `drafted`, `reviewed`, `contacted`, `replied`, `closed`
- `draft_status`: `needs_review`, `approved`, `sent`
- `priority`: `low`, `medium`, `high`
- `next_action`: `research_contact`, `draft_email`, `review_draft`, `send_outreach`, `wait_for_reply`, `follow_up`, `close_lead`
- `reply_status`: `no_reply`, `replied`, `interested`, `not_interested`

### `list-new`

Returns rows where `status == "new"` after trimming and lowercasing.

```bash
node src/index.mjs list-new
node src/index.mjs list-new \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW"
```

### `update-fields`

Updates one or more named columns on a specific lead. Prefer `--lead-id`; `--row` remains available as a temporary fallback.

```bash
node src/index.mjs update-fields \
  --lead-id "lead_12345678-1234-1234-1234-123456789abc" \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW" \
  --field contact_name="Jane Smith" \
  --field city="Montreal" \
  --field province_state="Quebec" \
  --field country="Canada" \
  --field draft_subject="Portable pump fit for rural coverage" \
  --field draft_email="Bonjour,\n\nJe vous contacte au sujet..."
```

`draft_email` is normalized narrowly at the CLI write path. Literal `\n`, `\r\n`, and `\r` sequences passed to `draft_email` are converted into real multi-line plain text before the value is written to Google Sheets. Other fields are left unchanged.

Every `update-fields` write automatically updates `updated_at` in `YYYY-MM-DDTHH:mm:ss` format when the header exists. If `updated_by` exists and is not provided, the tool sets it to `orion`.

To clear a field, use:

```bash
node src/index.mjs update-fields \
  --lead-id "lead_12345678-1234-1234-1234-123456789abc" \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW" \
  --field draft_status=null
```

Explicit `null` clears the field and bypasses enum validation. Empty string values remain invalid for validated enum fields.

### `mark-status`

Updates only the `status` column.

```bash
node src/index.mjs mark-status \
  --lead-id "lead_12345678-1234-1234-1234-123456789abc" \
  --status drafted \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW"
```

### `append-csv`

Appends rows from a CSV file. CSV headers must exist in the target sheet. Missing sheet columns are left blank.

```bash
node src/index.mjs append-csv \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW" \
  --file /Users/nkmatsumoto/.openclaw/workspace/fire_pump_leads_initial.csv
```

Prefer source CSVs that already match the final schema, including `city`, `province_state`, `country`, `lead_source`, `assigned_to`, `next_action`, `reply_status`, `last_contacted`, `follow_up_date`, `updated_at`, and `updated_by`.

During `append-csv`, `created_at` is auto-set in `YYYY-MM-DDTHH:mm:ss` format when the header exists and the incoming value is empty.

### Migration Commands

```bash
node src/index.mjs backfill-lead-ids \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW"
```

`backfill-location-fields` is obsolete and removed because the finalized schema no longer includes `location`.

## Expected Sheet Headers

The tool is tolerant of partial schema evolution, but the target command will fail if the headers it needs are missing.

Canonical headers:

- `lead_id`
- `organization_name`
- `organization_type`
- `city`
- `province_state`
- `country`
- `language`
- `website`
- `contact_page`
- `email`
- `phone`
- `lead_source`
- `assigned_to`
- `relevance_notes`
- `contact_name`
- `contact_title`
- `contact_type`
- `personalization_notes`
- `outreach_angle`
- `draft_subject`
- `draft_email`
- `draft_status`
- `status`
- `priority`
- `next_action`
- `reply_status`
- `last_contacted`
- `follow_up_date`
- `notes`
- `created_at`
- `updated_at`
- `updated_by`

## Language Policy

- Quebec leads should default to fully French outreach drafts.
- Use professional municipal French.
- Do not literally translate from English.
- Do not mix English and French in one `draft_email`.
- Use the explicit `language` field for outreach language decisions.

## Validation Behavior

- Invalid enum values fail fast before any sheet write occurs.
- Example rejection:
  - `Invalid status value: must be one of [new, researching, drafted, reviewed, contacted, replied, closed]`
- `mark-status` uses the same status validation as `update-fields`.

## Manual Validation

1. Confirm `~/.openclaw/credentials/google-sheets.json` exists.
2. Share the target sheet with the service account email.
3. Export `GOOGLE_SHEETS_SPREADSHEET_ID`.
4. Run:

```bash
node src/index.mjs list-new \
  --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" \
  --sheet "FirepumpLeads_RAW"
```

5. Test a safe single-lead write using a returned `lead_id` from `list-new`:

```bash
node src/index.mjs update-fields --lead-id "lead_12345678-1234-1234-1234-123456789abc" --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" --sheet "FirepumpLeads_RAW" --field notes="test"
node src/index.mjs update-fields --lead-id "lead_12345678-1234-1234-1234-123456789abc" --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" --sheet "FirepumpLeads_RAW" --field draft_email="Bonjour,\n\nMerci."
node src/index.mjs mark-status --lead-id "lead_12345678-1234-1234-1234-123456789abc" --status drafted --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" --sheet "FirepumpLeads_RAW"
```

6. Test CSV import with a small sample file:

```bash
node src/index.mjs append-csv --spreadsheet-id "1Nmnc9DTePiI94ZVRdYyDOldmq3lQ-G1TxhpSwM_5zso" --sheet "FirepumpLeads_RAW" --file /absolute/path/to/sample.csv
```

## Safety Notes

- Credentials stay outside the workspace.
- Do not print or copy credential contents.
- `update-fields` only updates explicitly named columns.
- `mark-status` is preferred for status-only transitions.
- `append-csv` is append-only and does not deduplicate in v1.
