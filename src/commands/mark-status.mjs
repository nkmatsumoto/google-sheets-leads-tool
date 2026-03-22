import { runUpdateFields } from "./update-fields.mjs";

export async function runMarkStatus({ sheets, spreadsheetId, sheetName, rowNumber, leadId, status, logger }) {
  const result = await runUpdateFields({
    sheets,
    spreadsheetId,
    sheetName,
    rowNumber,
    leadId,
    fields: { status },
    logger
  });

  return {
    ok: true,
    spreadsheet_id: result.spreadsheet_id,
    sheet: result.sheet,
    row_number: result.row_number,
    lead_id: result.lead_id,
    status,
    normalized_fields: result.normalized_fields
  };
}
