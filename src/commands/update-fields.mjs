import { buildCellRange, getSheetValues, updateCells } from "../sheets-client.mjs";
import { buildHeaderMap, getHeaderInfo, validateRequiredHeaders } from "../utils/headers.mjs";

export async function runUpdateFields({ sheets, spreadsheetId, sheetName, rowNumber, fields }) {
  const values = await getSheetValues({ sheets, spreadsheetId, sheetName });
  const [headers = []] = values;
  const headerMap = buildHeaderMap(headers);
  const fieldNames = Object.keys(fields);

  validateRequiredHeaders(headerMap, fieldNames);

  if (rowNumber > values.length) {
    throw new Error(`Row number ${rowNumber} does not exist in sheet ${sheetName}.`);
  }

  const updates = fieldNames.map((fieldName) => {
    const headerInfo = getHeaderInfo(headerMap, fieldName);
    return {
      range: buildCellRange(sheetName, rowNumber, headerInfo.index),
      value: fields[fieldName]
    };
  });

  await updateCells({ sheets, spreadsheetId, updates });

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    row_number: rowNumber,
    updated_fields: fieldNames
  };
}
