/**
 * Pure helpers shared by the admin asset builder. These functions deliberately
 * contain no React or network code so the publish rules and decimal conversion
 * can be unit-tested independently of the UI.
 */

const DECIMAL_SCALE = 18;
const SCALE_FACTOR = 10n ** BigInt(DECIMAL_SCALE);

export interface FinancialFormValues {
  unitCount: string | number;
  unitPriceSak: string | number;
  minimumUnits: string | number;
  totalSakInventory?: string | number;
  availableSak?: string | number;
}

export interface PublishableAsset {
  assetType:
    | string
    | {
        slug?: string | null;
        isActive?: boolean;
        isArchived?: boolean;
      }
    | null
    | undefined;
  unitPriceSak?: string | number | null;
  unitCount?: string | number | null;
  totalSakInventory?: string | number | null;
  availableSak?: string | number | null;
  requiredFieldValues?: Record<string, unknown>;
}

/** Locale-aware label with bilingual fallback (never renders a raw key). */
export function selectLocalizedLabel(
  locale: string | undefined | null,
  en?: string | null,
  ar?: string | null,
  fallback = "",
): string {
  const preferred = locale === "ar" ? ar || en : en || ar;
  return preferred?.trim() ? preferred : fallback;
}

function parseDecimal(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  const match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(raw);
  if (!match) return null;

  const [, sign, integer = "", fraction = ""] = match;
  if (!integer && !fraction) return null;

  const scaled = BigInt(
    `${integer || "0"}${fraction.padEnd(DECIMAL_SCALE, "0").slice(0, DECIMAL_SCALE)}`,
  );
  return sign === "-" ? -scaled : scaled;
}

function formatScaled(value: bigint): string {
  const negative = value < 0n;
  const digits = (negative ? -value : value).toString().padStart(DECIMAL_SCALE + 1, "0");
  const integer = digits.slice(0, -DECIMAL_SCALE);
  const fraction = digits.slice(-DECIMAL_SCALE).replace(/0+$/, "");
  return `${negative ? "-" : ""}${integer}${fraction ? `.${fraction}` : ""}`;
}

function decimalString(value: string | number | null | undefined, fallback = "0"): string {
  return formatScaled(parseDecimal(value) ?? 0n) || fallback;
}

function multiplyDecimals(a: string | number, b: string | number): string {
  const left = parseDecimal(a);
  const right = parseDecimal(b);
  if (left === null || right === null) return "0";
  return formatScaled((left * right) / SCALE_FACTOR);
}

/** Convert the financial-step form into the decimal strings expected by the API. */
export function buildFinancialPayload(form: FinancialFormValues) {
  const totalSakInventory =
    form.totalSakInventory !== undefined
      ? decimalString(form.totalSakInventory)
      : multiplyDecimals(form.unitCount, form.unitPriceSak);
  const availableSak =
    form.availableSak !== undefined ? decimalString(form.availableSak) : totalSakInventory;

  return {
    totalSakInventory,
    availableSak,
    unitCount: decimalString(form.unitCount),
    unitPriceSak: decimalString(form.unitPriceSak),
    minInvestmentUnits: decimalString(form.minimumUnits),
    pricingStrategy: "sak_per_unit",
    financialConfigState: "configured",
  };
}

function isEmptyRequiredValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/** Publish gate used by the final step of the asset workflow. */
export function isPublishable(asset: PublishableAsset): boolean {
  const slug =
    typeof asset.assetType === "string" ? asset.assetType : asset.assetType?.slug?.trim();
  if (!slug) return false;
  if (typeof asset.assetType === "object" && asset.assetType) {
    if (asset.assetType.isActive === false || asset.assetType.isArchived) return false;
  }

  const price = parseDecimal(asset.unitPriceSak);
  const units = parseDecimal(asset.unitCount);
  const total = parseDecimal(asset.totalSakInventory);
  const available = parseDecimal(asset.availableSak);

  if (price === null || price <= 0n) return false;
  if (units === null || units <= 0n) return false;
  if (total === null || available === null) return false;
  if (available > total) return false;

  const requiredValues = Object.values(asset.requiredFieldValues ?? {});
  return !requiredValues.some(isEmptyRequiredValue);
}
