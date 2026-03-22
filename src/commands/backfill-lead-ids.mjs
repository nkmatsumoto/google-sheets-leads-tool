import { getSheetValues } from "../sheets-client.mjs";
import { backfillLeadIds } from "../utils/lead-id.mjs";

export async function runBackfillLeadIds({ sheets, spreadsheetId, sheetName }) {
  const values = await getSheetValues({ sheets, spreadsheetId, sheetName });
  const [headers = [], ...rows] = values;

  const updatedCount = await backfillLeadIds({
    sheets,
    spreadsheetId,
    sheetName,
    headers,
    rows
  });

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    updated_count: updatedCount
  };
}
