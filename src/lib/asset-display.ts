/**
 * Pure display helpers shared by investor-facing asset pages. These helpers
 * intentionally contain no React or network code so category labels, section
 * visibility and card metrics stay unit-testable independently of the UI.
 */

import { selectLocalizedLabel } from "./asset-builder";

export interface AssetTypeLike {
  slug?: string | null;
  nameEn?: string | null;
  nameAr?: string | null;
  nameByLocale?: { en?: string | null; ar?: string | null } | null;
}

export interface DisplayAsset {
  assetType?: string | AssetTypeLike | null;
  asset_type?: string | AssetTypeLike | null;
  areaM2?: number | string | null;
  area_m2?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  gallery?: unknown[] | null;
  documents?: unknown[] | null;
  googleMapsUrl?: string | null;
  google_maps_url?: string | null;
  status?: string | null;
  availableSak?: number | string | null;
  available_sak?: number | string | null;
  totalSakInventory?: number | string | null;
  total_sak_inventory?: number | string | null;
  unitPriceSak?: number | string | null;
  unit_price_sak?: number | string | null;
  availableUnits?: number | string | null;
  available_units?: number | string | null;
  expectedRoi?: number | string | null;
  expected_roi?: number | string | null;
  riskLevel?: string | null;
  risk_level?: string | null;
}

export interface DisplayPublicField {
  fieldKey: string;
  labelEn?: string | null;
  labelAr?: string | null;
  field_type?: string | null;
  fieldType?: string | null;
  value?: unknown;
  isPublic?: boolean;
  options?: Array<Record<string, unknown>> | null;
}

export type AssetSection =
  "gallery" | "documents" | "area" | "map" | "specifications" | "customFields";

export interface CardMetrics {
  status: string;
  canInvest: boolean;
  progress: number;
  unitPriceSak?: number;
  roi?: number;
  availableUnits?: number;
  risk?: string;
}

const LAND_LIKE_TYPES = new Set([
  "agricultural",
  "commercial",
  "farm",
  "hotel",
  "industrial",
  "land",
  "mall",
  "property",
  "real-estate",
  "real_estate",
  "residential",
  "resort",
  "villa",
  "warehouse",
]);

const INVESTABLE_STATUSES = new Set(["active", "partially_sold"]);

function slugOf(assetType: DisplayAsset["assetType"]): string {
  if (typeof assetType === "string") return assetType.trim().toLowerCase();
  return assetType?.slug?.trim().toLowerCase() ?? "";
}

function prettifySlug(slug: string): string {
  if (!slug) return "";
  return slug
    .replace(/[-_]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** CMS labels win; embedded labels and a prettified slug are safe fallbacks. */
export function categoryLabel(
  locale: string | undefined | null,
  assetType: DisplayAsset["assetType"],
  assetTypes: readonly AssetTypeLike[] = [],
): string {
  const slug = slugOf(assetType);
  const match = assetTypes.find((type) => type.slug?.trim().toLowerCase() === slug);

  if (match) {
    const preferred = locale === "ar" ? match.nameByLocale?.ar : match.nameByLocale?.en;
    const label = preferred || selectLocalizedLabel(locale, match.nameEn, match.nameAr, "");
    if (label.trim()) return label;
  }

  if (assetType && typeof assetType !== "string") {
    const embedded =
      locale === "ar"
        ? assetType.nameByLocale?.ar || assetType.nameAr
        : assetType.nameByLocale?.en || assetType.nameEn;
    if (embedded?.trim()) return embedded;
  }

  return prettifySlug(slug);
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Resolve a select/multi-select stored value to its bilingual option label. */
export function optionLabel(
  field: Pick<DisplayPublicField, "options"> & {
    options?: Array<Record<string, unknown>> | null;
  },
  value: unknown,
  locale: string | undefined | null,
): string {
  const raw = String(value ?? "");
  const option = (field.options ?? []).find((item) => String(item?.value ?? "") === raw) as
    { labelEn?: string | null; labelAr?: string | null } | undefined;
  if (!option) return raw;
  return selectLocalizedLabel(locale, option.labelEn, option.labelAr, raw);
}

function fieldTypeOf(field: DisplayPublicField): string {
  return (field.fieldType ?? field.field_type ?? "").toLowerCase();
}

/** Return only sections the current asset can actually populate. */
export function visibleSections(
  asset: DisplayAsset,
  publicFields: readonly DisplayPublicField[] = [],
): AssetSection[] {
  const slug = slugOf(asset.assetType ?? asset.asset_type);
  const landLike = LAND_LIKE_TYPES.has(slug);
  const sections: AssetSection[] = [];

  const valueFields = publicFields.filter((field) => hasValue(field.value));
  const galleryFromFields = valueFields.some((field) => fieldTypeOf(field) === "image");
  const documentsFromFields = valueFields.some((field) => fieldTypeOf(field) === "document");

  if ((asset.gallery?.length ?? 0) > 0 || galleryFromFields) sections.push("gallery");
  if ((asset.documents?.length ?? 0) > 0 || documentsFromFields) sections.push("documents");

  if (landLike) {
    if ((numeric(asset.areaM2 ?? asset.area_m2) ?? 0) > 0) sections.push("area");
    const hasCoordinates = numeric(asset.lat) !== null && numeric(asset.lng) !== null;
    if (hasCoordinates || hasValue(asset.googleMapsUrl ?? asset.google_maps_url)) {
      sections.push("map");
    }
    if (valueFields.length) sections.push("customFields");
  } else if (valueFields.length) {
    sections.push("specifications");
  }

  return sections;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/** Card-level metrics with unavailable values omitted. */
export function cardMetrics(asset: DisplayAsset): CardMetrics {
  const status = String(asset.status ?? "")
    .trim()
    .toLowerCase();
  const available = numeric(asset.availableSak ?? asset.available_sak);
  const total = numeric(asset.totalSakInventory ?? asset.total_sak_inventory);
  const price = numeric(asset.unitPriceSak ?? asset.unit_price_sak);
  const roi = numeric(asset.expectedRoi ?? asset.expected_roi);
  const declaredUnits = numeric(asset.availableUnits ?? asset.available_units);

  let availableUnits: number | undefined;
  if (declaredUnits !== null && declaredUnits > 0) {
    availableUnits = declaredUnits;
  } else if (available !== null && price !== null && price > 0 && available > 0) {
    availableUnits = available / price;
  }

  const risk = String(asset.riskLevel ?? asset.risk_level ?? "").trim();

  return {
    status,
    canInvest: INVESTABLE_STATUSES.has(status),
    progress:
      available !== null && total !== null && total > 0
        ? clampPercent((available / total) * 100)
        : 0,
    ...(price !== null && price > 0 ? { unitPriceSak: price } : {}),
    ...(roi !== null ? { roi } : {}),
    ...(availableUnits !== undefined ? { availableUnits } : {}),
    ...(risk ? { risk } : {}),
  };
}
