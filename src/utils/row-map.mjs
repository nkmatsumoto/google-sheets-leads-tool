export function mapRows(headers, rows, startRowNumber = 2) {
  return rows.map((row, offset) => mapRow(headers, row, startRowNumber + offset));
}

export function mapRow(headers, row, rowNumber) {
  const padded = [...row];
  while (padded.length < headers.length) {
    padded.push("");
  }

  const mapped = { row_number: rowNumber };

  headers.forEach((header, index) => {
    const key = String(header ?? "").trim();
    if (!key) {
      return;
    }

    mapped[key] = padded[index] ?? "";
  });

  return mapped;
}
