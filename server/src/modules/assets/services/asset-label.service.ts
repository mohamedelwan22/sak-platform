import { prisma } from "../../../lib/prisma.js";

/** Bilingual display labels for asset categories; never used for financial logic. */
export interface AssetLabel {
  en: string;
  ar: string;
}

/**
 * Wording used before the CMS existed. Kept verbatim so existing certificates,
 * reports and notifications do not change for legacy land investments.
 */
const LEGACY_LABELS: Record<string, AssetLabel> = {
  land: { en: "Land", ar: "أرض" },
  agricultural: { en: "Agricultural land", ar: "أرض زراعية" },
  residential: { en: "Residential land", ar: "أرض سكنية" },
  commercial: { en: "Commercial land", ar: "أرض تجارية" },
  villa: { en: "Residential villa", ar: "فيلا سكنية" },
};

const NEUTRAL_LABEL: AssetLabel = { en: "Investment Asset", ar: "أصل استثماري" };

export function fallbackAssetLabel(assetType: string | null | undefined): AssetLabel {
  const slug = String(assetType ?? "")
    .trim()
    .toLowerCase();
  if (!slug) return NEUTRAL_LABEL;
  return LEGACY_LABELS[slug] ?? NEUTRAL_LABEL;
}

/**
 * Resolve display labels for multiple holdings with one query. Archived CMS
 * types are included because historical holdings may reference them.
 */
export async function resolveAssetLabels(
  locale: string,
  assetTypes: Array<string | null | undefined>,
): Promise<Map<string, AssetLabel>> {
  void locale;
  const slugs = [...new Set(assetTypes.map((value) => String(value ?? "").trim()).filter(Boolean))];
  const result = new Map<string, AssetLabel>(slugs.map((slug) => [slug, fallbackAssetLabel(slug)]));

  if (slugs.length === 0) return result;

  const rows = await prisma.assetType.findMany({
    where: { slug: { in: slugs } },
    select: { slug: true, nameEn: true, nameAr: true },
  });

  for (const row of rows) {
    const fallback = result.get(row.slug) ?? NEUTRAL_LABEL;
    result.set(row.slug, {
      en: row.nameEn?.trim() || fallback.en,
      ar: row.nameAr?.trim() || fallback.ar,
    });
  }

  return result;
}

export async function resolveAssetLabel(
  locale: string,
  assetType: string | null | undefined,
): Promise<AssetLabel> {
  const slug = String(assetType ?? "").trim();
  if (!slug) return NEUTRAL_LABEL;
  const labels = await resolveAssetLabels(locale, [slug]);
  return labels.get(slug) ?? NEUTRAL_LABEL;
}

export function localizedAssetLabel(locale: string, label: AssetLabel): string {
  return locale === "ar" ? label.ar : label.en;
}
