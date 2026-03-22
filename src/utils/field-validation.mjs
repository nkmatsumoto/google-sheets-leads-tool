const ALLOWED_VALUES = {
  language: new Set(["en", "fr"]),
  status: new Set(["new", "researching", "drafted", "reviewed", "contacted", "replied", "closed"]),
  draft_status: new Set(["needs_review", "approved", "sent"]),
  priority: new Set(["low", "medium", "high"]),
  next_action: new Set([
    "research_contact",
    "draft_email",
    "review_draft",
    "send_outreach",
    "wait_for_reply",
    "follow_up",
    "close_lead"
  ]),
  reply_status: new Set(["no_reply", "replied", "interested", "not_interested"])
};

function normalizeEnumValue(value) {
  return String(value ?? "").trim().toLowerCase();
}

function isExplicitNull(value) {
  return typeof value === "string" && value.trim() === "null";
}

function validateEnumField(fieldName, value) {
  const allowedValues = ALLOWED_VALUES[fieldName];
  const normalizedValue = normalizeEnumValue(value);

  if (!normalizedValue) {
    throw new Error(`Invalid ${fieldName} value: must be one of [${Array.from(allowedValues).join(", ")}]`);
  }

  if (!allowedValues.has(normalizedValue)) {
    throw new Error(`Invalid ${fieldName} value: must be one of [${Array.from(allowedValues).join(", ")}]`);
  }

  return normalizedValue;
}

export function validateFields(fields) {
  const validatedFields = { ...fields };
  const clearedFields = new Set();

  for (const [fieldName, value] of Object.entries(validatedFields)) {
    if (isExplicitNull(value)) {
      validatedFields[fieldName] = "";
      clearedFields.add(fieldName);
    }
  }

  for (const fieldName of Object.keys(ALLOWED_VALUES)) {
    if (Object.hasOwn(validatedFields, fieldName)) {
      if (clearedFields.has(fieldName)) {
        continue;
      }

      validatedFields[fieldName] = validateEnumField(fieldName, validatedFields[fieldName]);
    }
  }

  return {
    fields: validatedFields,
    clearedFields
  };
}

export function currentTimestamp() {
  return new Date().toISOString().slice(0, 19);
}

export { ALLOWED_VALUES };
