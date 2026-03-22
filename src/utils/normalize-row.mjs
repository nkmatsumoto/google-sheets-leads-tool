function isEmpty(value) {
  return String(value ?? "").trim() === "";
}

function hasHeader(headers, name) {
  return headers.includes(name);
}

function includesKeyword(value, keywords) {
  const text = String(value ?? "").toLowerCase();
  return keywords.some((keyword) => text.includes(keyword));
}

function inferPriority(row) {
  const keywords = ["rural", "forest", "wildfire", "remote", "lake", "water access"];
  return includesKeyword(row.relevance_notes, keywords) ? "high" : "medium";
}

function inferNextAction(row) {
  if (String(row.status ?? "").trim().toLowerCase() === "contacted") {
    return "wait_for_reply";
  }

  if (isEmpty(row.email)) {
    return "research_contact";
  }

  if (isEmpty(row.draft_email)) {
    return "draft_email";
  }

  if (!isEmpty(row.draft_email) && isEmpty(row.draft_status)) {
    return "review_draft";
  }

  if (String(row.draft_status ?? "").trim().toLowerCase() === "approved") {
    return "send_outreach";
  }

  return "";
}

export function normalizeRow(row, headers) {
  const updates = {};

  if (hasHeader(headers, "lead_source") && isEmpty(row.lead_source)) {
    updates.lead_source = "manual";
  }

  if (hasHeader(headers, "assigned_to") && isEmpty(row.assigned_to)) {
    updates.assigned_to = "orion";
  }

  if (hasHeader(headers, "reply_status") && isEmpty(row.reply_status)) {
    updates.reply_status = "no_reply";
  }

  if (hasHeader(headers, "priority") && isEmpty(row.priority)) {
    updates.priority = inferPriority(row);
  }

  if (hasHeader(headers, "next_action") && isEmpty(row.next_action)) {
    const nextAction = inferNextAction(row);
    if (nextAction) {
      updates.next_action = nextAction;
    }
  }

  return updates;
}
