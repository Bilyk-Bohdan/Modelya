/**
 * Normalize a Merise name (possibly containing French accents, spaces, hyphens, or camelCase)
 * into a clean relational identifier.
 */
export function normalizeIdentifier(raw: string, snakeCase = true): string {
  const withoutDiacritics = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

  if (!withoutDiacritics) {
    return "unnamed";
  }

  if (!snakeCase) {
    const cleaned = withoutDiacritics
      .replace(/[^A-Za-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    return cleaned || "unnamed";
  }

  const snake = withoutDiacritics
    // Split camelCase / PascalCase boundaries (e.g. ClientParticulier -> Client_Particulier, IDClient -> ID_Client)
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();

  return snake || "unnamed";
}

export function isCardinalityMany(max: string): boolean {
  const normalized = max.trim().toLowerCase();
  if (normalized === "n" || normalized === "*") {
    return true;
  }
  const parsed = Number(normalized);
  return Number.isInteger(parsed) && parsed > 1;
}

export function isCardinalityValid(min: string, max: string): boolean {
  const minTrim = min.trim();
  const maxTrim = max.trim().toLowerCase();

  if (!/^\d+$/.test(minTrim)) {
    return false;
  }
  const minVal = Number(minTrim);
  if (minVal < 0) {
    return false;
  }

  if (maxTrim === "n" || maxTrim === "*") {
    return true;
  }

  if (!/^\d+$/.test(maxTrim)) {
    return false;
  }
  const maxVal = Number(maxTrim);
  return maxVal >= 1 && maxVal >= minVal;
}

export function ensureUniqueName(
  desired: string,
  existing: Set<string>,
): string {
  if (!existing.has(desired)) {
    existing.add(desired);
    return desired;
  }
  let suffix = 2;
  while (existing.has(`${desired}_${suffix}`)) {
    suffix += 1;
  }
  const unique = `${desired}_${suffix}`;
  existing.add(unique);
  return unique;
}
