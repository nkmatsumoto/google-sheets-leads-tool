import fs from "node:fs";
import path from "node:path";

import { parse } from "csv-parse/sync";

import { appendRows, getSheetValues } from "../sheets-client.mjs";
import { buildHeaderMap, normalizeHeader, validateRequiredHeaders } from "../utils/headers.mjs";

export async function runAppendCsv({ sheets, spreadsheetId, sheetName, filePath, logger }) {
  const absolutePath = path.resolve(filePath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`CSV file not found: ${absolutePath}`);
  }

  const content = fs.readFileSync(absolutePath, "utf8");
  const records = parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: false
  });

  if (records.length === 0) {
    return {
      ok: true,
      spreadsheet_id: spreadsheetId,
      sheet: sheetName,
      file: absolutePath,
      appended_count: 0
    };
  }

  const csvHeaders = Object.keys(records[0]);
  const values = await getSheetValues({ sheets, spreadsheetId, sheetName });
  const [sheetHeaders = []] = values;
  const headerMap = buildHeaderMap(sheetHeaders);
  const normalizedSheetHeaders = new Set(sheetHeaders.map((header) => normalizeHeader(header)));

  const supportedCsvHeaders = [];
  const ignoredCsvHeaders = [];

  for (const header of csvHeaders) {
    const normalized = normalizeHeader(header);
    if (normalizedSheetHeaders.has(normalized)) {
      supportedCsvHeaders.push(header);
    } else {
      ignoredCsvHeaders.push(header);
    }
  }

  if (supportedCsvHeaders.length === 0) {
    throw new Error("None of the CSV headers match the target sheet headers.");
  }

  validateRequiredHeaders(headerMap, supportedCsvHeaders);

  for (const ignored of ignoredCsvHeaders) {
    logger.warn(`Ignoring CSV column not found in sheet: ${ignored}`);
  }

  const rows = records.map((record) =>
    sheetHeaders.map((sheetHeader) => {
      const normalizedSheetHeader = normalizeHeader(sheetHeader);
      const csvHeader = supportedCsvHeaders.find(
        (header) => normalizeHeader(header) === normalizedSheetHeader
      );
      if (!csvHeader) {
        return "";
      }

      return record[csvHeader] ?? "";
    })
  );

  await appendRows({ sheets, spreadsheetId, sheetName, rows });

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    file: absolutePath,
    appended_count: rows.length,
    ignored_columns: ignoredCsvHeaders
  };
}
