import { runUpdateFields } from "./update-fields.mjs";

export async function runMarkStatus({ sheets, spreadsheetId, sheetName, rowNumber, status }) {
  const result = await runUpdateFields({
    sheets,
    spreadsheetId,
    sheetName,
    rowNumber,
    fields: { status }
  });

  return {
    ok: true,
    spreadsheet_id: result.spreadsheet_id,
    sheet: result.sheet,
    row_number: result.row_number,
    status
  };
}
