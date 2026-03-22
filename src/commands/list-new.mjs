import { buildHeaderMap, validateRequiredHeaders } from "../utils/headers.mjs";
import { mapRows } from "../utils/row-map.mjs";
import { getSheetValues } from "../sheets-client.mjs";

export async function runListNew({ sheets, spreadsheetId, sheetName }) {
  const values = await getSheetValues({ sheets, spreadsheetId, sheetName });
  const [headers = [], ...rows] = values;
  const headerMap = buildHeaderMap(headers);

  validateRequiredHeaders(headerMap, ["status"]);

  const mappedRows = mapRows(headers, rows);
  const filteredRows = mappedRows.filter(
    (row) => String(row.status ?? "").trim().toLowerCase() === "new"
  );

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    count: filteredRows.length,
    rows: filteredRows
  };
}
