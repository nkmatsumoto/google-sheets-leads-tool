import { randomUUID } from "node:crypto";

import { buildCellRange, updateCells } from "../sheets-client.mjs";
import { buildHeaderMap, getHeaderInfo, validateRequiredHeaders } from "./headers.mjs";
import { mapRows } from "./row-map.mjs";

export function generateLeadId() {
  return `lead_${randomUUID()}`;
}

function normalizeLeadId(value) {
  return String(value ?? "").trim();
}

function buildLeadIdIndex(mappedRows) {
  const index = new Map();

  for (const row of mappedRows) {
    const leadId = normalizeLeadId(row.lead_id);
    if (!leadId) {
      continue;
    }

    const matches = index.get(leadId) ?? [];
    matches.push(row);
    index.set(leadId, matches);
  }

  return index;
}

export function assertUniqueLeadIds(mappedRows) {
  const leadIdIndex = buildLeadIdIndex(mappedRows);
  const duplicates = [];

  for (const [leadId, matches] of leadIdIndex.entries()) {
    if (matches.length > 1) {
      duplicates.push(leadId);
    }
  }

  if (duplicates.length > 0) {
    throw new Error(`Duplicate lead_id values found: ${duplicates.join(", ")}`);
  }
}

export function resolveRowTarget({ headers, rows, rowNumber, leadId }) {
  const headerMap = buildHeaderMap(headers);
  const mappedRows = mapRows(headers, rows);

  if (leadId) {
    validateRequiredHeaders(headerMap, ["lead_id"]);
    assertUniqueLeadIds(mappedRows);

    const matches = mappedRows.filter((row) => normalizeLeadId(row.lead_id) === normalizeLeadId(leadId));
    if (matches.length === 0) {
      throw new Error(`No row found for lead_id ${leadId}.`);
    }

    if (matches.length > 1) {
      throw new Error(`Multiple rows found for lead_id ${leadId}.`);
    }

    return {
      rowNumber: matches[0].row_number,
      leadId: matches[0].lead_id
    };
  }

  if (!rowNumber) {
    throw new Error("Either --lead-id or --row is required.");
  }

  if (rowNumber > rows.length + 1) {
    throw new Error(`Row number ${rowNumber} does not exist in sheet.`);
  }

  const row = mappedRows.find((item) => item.row_number === rowNumber);
  return {
    rowNumber,
    leadId: row?.lead_id ? normalizeLeadId(row.lead_id) : undefined
  };
}

export function buildUniqueLeadIdSet(mappedRows) {
  const ids = new Set();

  for (const row of mappedRows) {
    const leadId = normalizeLeadId(row.lead_id);
    if (!leadId) {
      continue;
    }

    if (ids.has(leadId)) {
      throw new Error(`Duplicate lead_id values found: ${leadId}`);
    }

    ids.add(leadId);
  }

  return ids;
}

export async function backfillLeadIds({ sheets, spreadsheetId, sheetName, headers, rows }) {
  const headerMap = buildHeaderMap(headers);
  validateRequiredHeaders(headerMap, ["lead_id"]);

  const mappedRows = mapRows(headers, rows);
  assertUniqueLeadIds(mappedRows);

  const leadIdHeader = getHeaderInfo(headerMap, "lead_id");
  const existingIds = buildUniqueLeadIdSet(mappedRows);
  const updates = [];

  for (const row of mappedRows) {
    if (normalizeLeadId(row.lead_id)) {
      continue;
    }

    let generatedId = generateLeadId();
    while (existingIds.has(generatedId)) {
      generatedId = generateLeadId();
    }

    existingIds.add(generatedId);
    updates.push({
      range: buildCellRange(sheetName, row.row_number, leadIdHeader.index),
      value: generatedId
    });
  }

  if (updates.length > 0) {
    await updateCells({ sheets, spreadsheetId, updates });
  }

  return updates.length;
}
