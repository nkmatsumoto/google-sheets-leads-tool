export const DEFAULT_SHEET_NAME = "FirepumpLeads_RAW";

export function normalizeHeader(value) {
  return String(value ?? "").trim().toLowerCase();
}

export function buildHeaderMap(headers) {
  const map = new Map();

  headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    if (normalized) {
      map.set(normalized, {
        header: String(header).trim(),
        index
      });
    }
  });

  return map;
}

export function validateRequiredHeaders(headerMap, requiredHeaders) {
  const missing = requiredHeaders.filter((header) => !headerMap.has(normalizeHeader(header)));

  if (missing.length > 0) {
    throw new Error(`Missing required headers: ${missing.join(", ")}`);
  }
}

export function getHeaderInfo(headerMap, headerName) {
  const info = headerMap.get(normalizeHeader(headerName));
  if (!info) {
    throw new Error(`Header not found: ${headerName}`);
  }

  return info;
}
