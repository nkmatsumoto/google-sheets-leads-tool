import fs from "node:fs";
import path from "node:path";

import { parse } from "csv-parse/sync";

import { appendRows, getRowSliceValues, getSheetValues } from "../sheets-client.mjs";
import { currentTimestamp, validateFields } from "../utils/field-validation.mjs";
import { buildUniqueLeadIdSet, generateLeadId } from "../utils/lead-id.mjs";
import { buildHeaderMap, normalizeHeader, validateRequiredHeaders } from "../utils/headers.mjs";
import { mapRows } from "../utils/row-map.mjs";
import { normalizeRow } from "../utils/normalize-row.mjs";
import { runUpdateFields } from "./update-fields.mjs";

function parseUpdatedRangeRowBounds(updatedRange) {
  const match = /!(?:[A-Z]+)(\d+):(?:[A-Z]+)(\d+)$/i.exec(String(updatedRange ?? ""));
  if (!match) {
    return null;
  }

  return {
    startRowNumber: Number.parseInt(match[1], 10),
    endRowNumber: Number.parseInt(match[2], 10)
  };
}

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
  const existingLeadIds = normalizedSheetHeaders.has("lead_id")
    ? buildUniqueLeadIdSet(mapRows(sheetHeaders, values.slice(1)))
    : new Set();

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

  const incomingLeadIds = new Set();
  const rows = records.map((record) => {
    const { fields: validatedRecord, clearedFields } = validateFields(record);

    if (normalizedSheetHeaders.has("created_at")) {
      const createdAtHeader = supportedCsvHeaders.find((header) => normalizeHeader(header) === "created_at");
      const createdAtValue = createdAtHeader ? String(validatedRecord[createdAtHeader] ?? "").trim() : "";
      if (!createdAtValue && !clearedFields.has("created_at")) {
        validatedRecord.created_at = currentTimestamp();
      }
    }

    return sheetHeaders.map((sheetHeader) => {
      const normalizedSheetHeader = normalizeHeader(sheetHeader);
      const csvHeader = supportedCsvHeaders.find(
        (header) => normalizeHeader(header) === normalizedSheetHeader
      );

      if (normalizedSheetHeader === "lead_id") {
        const explicitLeadId = csvHeader ? String(record[csvHeader] ?? "").trim() : "";

        if (explicitLeadId) {
          if (existingLeadIds.has(explicitLeadId) || incomingLeadIds.has(explicitLeadId)) {
            throw new Error(`Duplicate lead_id detected during append: ${explicitLeadId}`);
          }

          incomingLeadIds.add(explicitLeadId);
          return explicitLeadId;
        }

        let generatedLeadId = generateLeadId();
        while (existingLeadIds.has(generatedLeadId) || incomingLeadIds.has(generatedLeadId)) {
          generatedLeadId = generateLeadId();
        }

        incomingLeadIds.add(generatedLeadId);
        return generatedLeadId;
      }

      if (!csvHeader) {
        if (normalizedSheetHeader === "created_at" && Object.hasOwn(validatedRecord, "created_at")) {
          return validatedRecord.created_at;
        }

        return "";
      }

      return validatedRecord[csvHeader] ?? "";
    });
  });

  const appendResult = await appendRows({ sheets, spreadsheetId, sheetName, rows });
  const rowBounds = parseUpdatedRangeRowBounds(appendResult?.updates?.updatedRange);
  const normalizedFieldNames = new Set();

  if (rowBounds) {
    const appendedRowValues = await getRowSliceValues({
      sheets,
      spreadsheetId,
      sheetName,
      startRowNumber: rowBounds.startRowNumber,
      endRowNumber: rowBounds.endRowNumber
    });
    const appendedRows = mapRows(sheetHeaders, appendedRowValues, rowBounds.startRowNumber);

    for (const row of appendedRows) {
      const normalizationFields = normalizeRow(row, sheetHeaders);
      if (Object.keys(normalizationFields).length === 0) {
        logger.debug("Normalization skipped: no changes");
        continue;
      }

      logger.debug(`Normalization applied: [${Object.keys(normalizationFields).join(", ")}]`);
      const result = await runUpdateFields({
        sheets,
        spreadsheetId,
        sheetName,
        leadId: row.lead_id ? String(row.lead_id).trim() : undefined,
        rowNumber: row.lead_id ? undefined : row.row_number,
        fields: normalizationFields,
        logger,
        skipNormalization: true
      });

      for (const field of result.updated_fields) {
        normalizedFieldNames.add(field);
      }
    }
  }

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    file: absolutePath,
    appended_count: rows.length,
    ignored_columns: ignoredCsvHeaders,
    normalized_fields: Array.from(normalizedFieldNames)
  };
}
