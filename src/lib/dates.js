const TZ_SUFFIX_REGEX = /([zZ]|[+-]\d{2}:\d{2})$/;

function normalizeToIsoString(sqlDate) {
  const trimmed = sqlDate.trim();
  if (!trimmed) {
    return "";
  }
  const withT = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  if (TZ_SUFFIX_REGEX.test(withT)) {
    return withT;
  }
  return `${withT}Z`;
}

export function parseSqlDate(sqlDate) {
  if (typeof sqlDate !== "string") {
    return null;
  }
  const isoCandidate = normalizeToIsoString(sqlDate);
  if (!isoCandidate) {
    return null;
  }
  const date = new Date(isoCandidate);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatSqlDateAsLocal(sqlDate, options) {
  const date = parseSqlDate(sqlDate);
  if (!date) {
    return "";
  }
  return date.toLocaleString(undefined, options);
}
