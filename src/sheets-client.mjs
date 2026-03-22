import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { google } from "googleapis";

import { DEFAULT_SHEET_NAME } from "./utils/headers.mjs";

const SHEETS_SCOPE = ["https://www.googleapis.com/auth/spreadsheets"];

function expandHome(filePath) {
  if (!filePath) {
    return filePath;
  }

  if (filePath === "~") {
    return os.homedir();
  }

  if (filePath.startsWith("~/")) {
    return path.join(os.homedir(), filePath.slice(2));
  }

  return filePath;
}

export function resolveCredentialsPath() {
  const candidate =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    process.env.GOOGLE_SHEETS_CREDENTIALS_PATH ||
    "~/.openclaw/credentials/google-sheets.json";

  return path.resolve(expandHome(candidate));
}

export function resolveSpreadsheetId(overrideId) {
  const spreadsheetId = overrideId || process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!spreadsheetId) {
    throw new Error("Missing spreadsheet id. Set GOOGLE_SHEETS_SPREADSHEET_ID or pass --spreadsheet-id.");
  }

  return spreadsheetId;
}

export function resolveSheetName(overrideName) {
  return overrideName || process.env.GOOGLE_SHEETS_SHEET_NAME || DEFAULT_SHEET_NAME;
}

export async function createSheetsClient({ logger }) {
  const credentialsPath = resolveCredentialsPath();

  if (!fs.existsSync(credentialsPath)) {
    throw new Error(`Credential file not found at ${credentialsPath}`);
  }

  logger.debug(`Using credentials from ${credentialsPath}`);

  const auth = new google.auth.GoogleAuth({
    keyFile: credentialsPath,
    scopes: SHEETS_SCOPE
  });

  const authClient = await auth.getClient();
  const sheets = google.sheets({
    version: "v4",
    auth: authClient
  });

  return {
    credentialsPath,
    sheets
  };
}

function quoteSheetName(sheetName) {
  const escaped = String(sheetName).replace(/'/g, "''");
  return `'${escaped}'`;
}

export function columnIndexToLetter(index) {
  let value = index + 1;
  let result = "";

  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }

  return result;
}

export function buildCellRange(sheetName, rowNumber, columnIndex) {
  const columnLetter = columnIndexToLetter(columnIndex);
  return `${quoteSheetName(sheetName)}!${columnLetter}${rowNumber}`;
}

export function buildRowRange(sheetName) {
  return `${quoteSheetName(sheetName)}`;
}

export function buildRowSliceRange(sheetName, startRowNumber, endRowNumber = startRowNumber) {
  return `${quoteSheetName(sheetName)}!${startRowNumber}:${endRowNumber}`;
}

export async function getSheetValues({ sheets, spreadsheetId, sheetName }) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: buildRowRange(sheetName)
  });

  return response.data.values ?? [];
}

export async function getRowSliceValues({ sheets, spreadsheetId, sheetName, startRowNumber, endRowNumber }) {
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: buildRowSliceRange(sheetName, startRowNumber, endRowNumber)
  });

  return response.data.values ?? [];
}

export async function updateCells({ sheets, spreadsheetId, updates }) {
  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId,
    requestBody: {
      valueInputOption: "RAW",
      data: updates.map((item) => ({
        range: item.range,
        values: [[item.value]]
      }))
    }
  });
}

export async function appendRows({ sheets, spreadsheetId, sheetName, rows }) {
  const response = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: buildRowRange(sheetName),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: {
      values: rows
    }
  });

  return response.data;
}
