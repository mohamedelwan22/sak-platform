/** Public document links are additive and never include private field values. */
export function mapPublicLandDocuments(land: Record<string, unknown>): string[] {
  const raw = land.documents;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
}
