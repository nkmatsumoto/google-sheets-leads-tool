import { buildCellRange, getRowSliceValues, getSheetValues, updateCells } from "../sheets-client.mjs";
import { buildHeaderMap, getHeaderInfo, validateRequiredHeaders } from "../utils/headers.mjs";
import { currentTimestamp, validateFields } from "../utils/field-validation.mjs";
import { resolveRowTarget } from "../utils/lead-id.mjs";
import { normalizeRow } from "../utils/normalize-row.mjs";
import { mapRow } from "../utils/row-map.mjs";

export async function runUpdateFields({
  sheets,
  spreadsheetId,
  sheetName,
  rowNumber,
  leadId,
  fields,
  logger,
  skipNormalization = false
}) {
  const values = await getSheetValues({ sheets, spreadsheetId, sheetName });
  const [headers = [], ...rows] = values;
  const headerMap = buildHeaderMap(headers);
  const { fields: validatedFields } = validateFields(fields);

  if (headerMap.has("updated_at")) {
    validatedFields.updated_at = currentTimestamp();
  }

  if (headerMap.has("updated_by") && !Object.hasOwn(validatedFields, "updated_by")) {
    validatedFields.updated_by = "orion";
  }

  const fieldNames = Object.keys(validatedFields);

  validateRequiredHeaders(headerMap, fieldNames);

  const resolvedTarget = resolveRowTarget({ headers, rows, rowNumber, leadId });

  const updates = fieldNames.map((fieldName) => {
    const headerInfo = getHeaderInfo(headerMap, fieldName);
    return {
      range: buildCellRange(sheetName, resolvedTarget.rowNumber, headerInfo.index),
      value: validatedFields[fieldName]
    };
  });

  await updateCells({ sheets, spreadsheetId, updates });

  let normalizationFields = {};
  if (!skipNormalization) {
    const updatedRowValues = await getRowSliceValues({
      sheets,
      spreadsheetId,
      sheetName,
      startRowNumber: resolvedTarget.rowNumber,
      endRowNumber: resolvedTarget.rowNumber
    });
    const updatedRow = mapRow(headers, updatedRowValues[0] ?? [], resolvedTarget.rowNumber);
    normalizationFields = normalizeRow(updatedRow, headers);

    if (Object.keys(normalizationFields).length > 0) {
      logger?.debug(`Normalization applied: [${Object.keys(normalizationFields).join(", ")}]`);
      await runUpdateFields({
        sheets,
        spreadsheetId,
        sheetName,
        leadId: resolvedTarget.leadId,
        rowNumber: resolvedTarget.leadId ? undefined : resolvedTarget.rowNumber,
        fields: normalizationFields,
        logger,
        skipNormalization: true
      });
    } else {
      logger?.debug("Normalization skipped: no changes");
    }
  }

  return {
    ok: true,
    spreadsheet_id: spreadsheetId,
    sheet: sheetName,
    row_number: resolvedTarget.rowNumber,
    lead_id: resolvedTarget.leadId,
    updated_fields: fieldNames,
    normalized_fields: Object.keys(normalizationFields)
  };
}
