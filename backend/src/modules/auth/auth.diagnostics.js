const IDENTIFIER_PATTERN =
  /^[A-Za-z_][A-Za-z0-9_$]*(?:\.[A-Za-z_][A-Za-z0-9_$]*)?$/;
const RELATION_ERROR_PATTERN =
  /^relation "((?:[^"]|"")+)" does not exist$/i;
const POSTGRES_CODE_PATTERN = /^[0-9A-Z]{5}$/;

function getSafeRelationName(error) {
  if (
    error &&
    typeof error.table === "string" &&
    IDENTIFIER_PATTERN.test(error.table)
  ) {
    return error.table;
  }

  if (!error || typeof error.message !== "string") {
    return "unavailable";
  }

  const match = RELATION_ERROR_PATTERN.exec(error.message);
  if (!match) {
    return "unavailable";
  }

  const relation = match[1].replace(/""/g, '"');
  return IDENTIFIER_PATTERN.test(relation) ? relation : "unavailable";
}

function logAuthDatabaseError(operation, error) {
  const code =
    typeof error?.code === "string" && POSTGRES_CODE_PATTERN.test(error.code)
      ? error.code
      : "unknown";
  const details = { operation, code };

  if (code === "42P01") {
    details.relation = getSafeRelationName(error);
  }

  console.error("Authentication request failed", details);
}

module.exports = { logAuthDatabaseError };
