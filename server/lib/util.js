"use strict";

function parsePositiveInt(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function parseDate(value) {
  if (!value) {
    return null;
  }
  const needsUtcSuffix = typeof value === "string" && value.includes(" ") && !value.endsWith("Z");
  const normalized = needsUtcSuffix ? `${value}Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

module.exports = { parsePositiveInt, parseDate };
