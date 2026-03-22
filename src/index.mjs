import { createSheetsClient, resolveSheetName, resolveSpreadsheetId } from "./sheets-client.mjs";
import { runAppendCsv } from "./commands/append-csv.mjs";
import { runBackfillLeadIds } from "./commands/backfill-lead-ids.mjs";
import { runListNew } from "./commands/list-new.mjs";
import { runMarkStatus } from "./commands/mark-status.mjs";
import { runUpdateFields } from "./commands/update-fields.mjs";
import { createLogger } from "./utils/logger.mjs";

function printHelp() {
  const lines = [
    "Usage:",
    "  node src/index.mjs <command> [options]",
    "",
    "Commands:",
    "  list-new",
    "  update-fields (--lead-id <id> | --row <n>) --field key=value [--field key=value]",
    "  mark-status (--lead-id <id> | --row <n>) --status <value>",
    "  append-csv --file <path>",
    "  backfill-lead-ids",
    "",
    "Global options:",
    "  --lead-id <id>",
    "  --spreadsheet-id <id>",
    "  --sheet <tab-name>",
    "  --debug",
    "  --help"
  ];

  process.stdout.write(`${lines.join("\n")}\n`);
}

function parseArgs(argv) {
  const args = [...argv];
  const positionals = [];
  const options = {
    fields: []
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }

    if (arg === "--debug") {
      options.debug = true;
      continue;
    }

    if (arg === "--help") {
      options.help = true;
      continue;
    }

    const value = args[index + 1];
    if (value === undefined) {
      throw new Error(`Missing value for option ${arg}`);
    }

    if (arg === "--field") {
      options.fields.push(value);
      index += 1;
      continue;
    }

    if (arg === "--row") {
      options.row = value;
      index += 1;
      continue;
    }

    if (arg === "--status") {
      options.status = value;
      index += 1;
      continue;
    }

    if (arg === "--lead-id") {
      options.leadId = value;
      index += 1;
      continue;
    }

    if (arg === "--file") {
      options.file = value;
      index += 1;
      continue;
    }

    if (arg === "--sheet") {
      options.sheet = value;
      index += 1;
      continue;
    }

    if (arg === "--spreadsheet-id") {
      options.spreadsheetId = value;
      index += 1;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  const [command] = positionals;
  return { command, options };
}

function parseRowNumber(value) {
  const rowNumber = Number.parseInt(value, 10);
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("Row number must be an integer greater than or equal to 2.");
  }

  return rowNumber;
}

function parseFieldAssignments(assignments) {
  if (!assignments || assignments.length === 0) {
    throw new Error("At least one --field key=value assignment is required.");
  }

  const fields = {};

  for (const assignment of assignments) {
    const separator = assignment.indexOf("=");
    if (separator <= 0) {
      throw new Error(`Invalid field assignment: ${assignment}`);
    }

    const key = assignment.slice(0, separator).trim();
    const value = assignment.slice(separator + 1);

    if (!key) {
      throw new Error(`Invalid field assignment: ${assignment}`);
    }

    fields[key] = value;
  }

  return fields;
}

function normalizeDraftEmailValue(value) {
  return String(value).replace(/\\r\\n/g, "\n").replace(/\\r/g, "\n").replace(/\\n/g, "\n");
}

function normalizeFields(fields) {
  const normalizedFields = { ...fields };

  if (Object.hasOwn(normalizedFields, "draft_email")) {
    normalizedFields.draft_email = normalizeDraftEmailValue(normalizedFields.draft_email);
  }

  return normalizedFields;
}

function resolveTarget({ row, leadId }) {
  if (leadId) {
    return {
      leadId
    };
  }

  if (row) {
    return {
      rowNumber: parseRowNumber(row)
    };
  }

  throw new Error("Either --lead-id or --row is required.");
}

async function main() {
  const { command, options } = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  if (!command) {
    printHelp();
    process.exit(1);
  }

  const logger = createLogger({ debug: Boolean(options.debug) });
  const spreadsheetId = resolveSpreadsheetId(options.spreadsheetId);
  const sheetName = resolveSheetName(options.sheet);
  const { sheets } = await createSheetsClient({ logger });

  let result;

  if (command === "list-new") {
    result = await runListNew({ sheets, spreadsheetId, sheetName });
  } else if (command === "update-fields") {
    const target = resolveTarget({ row: options.row, leadId: options.leadId });
    const fields = normalizeFields(parseFieldAssignments(options.fields));
    result = await runUpdateFields({ sheets, spreadsheetId, sheetName, fields, logger, ...target });
  } else if (command === "mark-status") {
    const target = resolveTarget({ row: options.row, leadId: options.leadId });
    const status = String(options.status ?? "");
    if (!status.trim()) {
      throw new Error("A non-empty --status value is required.");
    }

    result = await runMarkStatus({ sheets, spreadsheetId, sheetName, status, logger, ...target });
  } else if (command === "append-csv") {
    if (!options.file) {
      throw new Error("A --file path is required.");
    }

    result = await runAppendCsv({
      sheets,
      spreadsheetId,
      sheetName,
      filePath: options.file,
      logger
    });
  } else if (command === "backfill-lead-ids") {
    result = await runBackfillLeadIds({ sheets, spreadsheetId, sheetName });
  } else {
    throw new Error(`Unknown command: ${command}`);
  }

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
