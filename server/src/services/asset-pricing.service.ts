import { Prisma } from "@prisma/client";
import { AppError, ValidationError } from "../lib/errors.js";
import { toDecimal } from "../lib/money.js";

type AssetLike = Record<string, unknown>;

export interface AssetPricing {
  unitPriceSak: Prisma.Decimal;
  totalUnits: Prisma.Decimal;
  availableUnits: Prisma.Decimal;
  minInvestmentUnits: Prisma.Decimal;
  minInvestmentSak: Prisma.Decimal;
  pricingStrategy: string;
}

function decimal(value: unknown, fallback: string): Prisma.Decimal {
  if (value === null || value === undefined || value === "") return new Prisma.Decimal(fallback);
  try {
    return toDecimal(value as string | number | Prisma.Decimal);
  } catch {
    throw new ValidationError("Invalid asset pricing value");
  }
}

function parseDate(value: unknown, field: string): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`${field} is invalid`);
  }
  return date;
}

/** Read-only pricing view for one asset. Never calls gold pricing. */
export function getAssetPricing(land: AssetLike): AssetPricing {
  const unitPriceSak = decimal(land.unitPriceSak, "1");
  const totalSakInventory = decimal(land.totalSakInventory, "0");
  const availableSak = decimal(land.availableSak, totalSakInventory.toString());
  const totalUnits = decimal(
    land.unitCount,
    unitPriceSak.greaterThan(0) ? totalSakInventory.dividedBy(unitPriceSak).toString() : "0",
  );
  const availableUnits = unitPriceSak.greaterThan(0)
    ? availableSak.dividedBy(unitPriceSak)
    : new Prisma.Decimal(0);
  const minInvestmentUnits = decimal(land.minInvestmentUnits, "1");

  return {
    unitPriceSak,
    totalUnits,
    availableUnits,
    minInvestmentUnits,
    minInvestmentSak: minInvestmentUnits.times(unitPriceSak),
    pricingStrategy: String(land.pricingStrategy ?? "sak_per_unit"),
  };
}

/** Convert a unit count to SAK using this asset's immutable unit price. */
export function unitsToSak(
  units: string | number | Prisma.Decimal,
  land: AssetLike,
): Prisma.Decimal {
  return decimal(units, "0").times(getAssetPricing(land).unitPriceSak);
}

export interface UnitValidation {
  requiredSak: Prisma.Decimal;
  availableUnits: Prisma.Decimal;
}

/**
 * Full pre-write validation. Callers MUST re-run this inside their transaction
 * and combine it with an atomic conditional inventory decrement.
 */
export function validateUnits(
  land: AssetLike,
  units: string | number | Prisma.Decimal,
  now: Date = new Date(),
): UnitValidation {
  const status = String(land.status ?? "draft");
  if (!["active", "partially_sold"].includes(status)) {
    throw new ValidationError("Asset is not open for investment");
  }

  const investmentStatus = land.investmentStatus;
  if (investmentStatus != null && investmentStatus !== "" && investmentStatus !== "active") {
    throw new ValidationError("Asset investment configuration is not active");
  }

  const startDate = parseDate(land.investmentStartDate, "investmentStartDate");
  const closingDate = parseDate(land.investmentClosingDate, "investmentClosingDate");
  if (startDate && startDate.getTime() > now.getTime()) {
    throw new ValidationError("Asset investment period has not started");
  }
  if (closingDate && closingDate.getTime() < now.getTime()) {
    throw new ValidationError("Asset investment period has closed");
  }

  const pricing = getAssetPricing(land);
  const unitsDecimal = decimal(units, "0");
  if (!unitsDecimal.greaterThan(0)) {
    throw new ValidationError("Units must be greater than zero");
  }
  if (unitsDecimal.lessThan(pricing.minInvestmentUnits)) {
    throw new ValidationError(
      `Minimum investment is ${pricing.minInvestmentUnits.toString()} units`,
    );
  }

  const requiredSak = unitsDecimal.times(pricing.unitPriceSak);
  const availableSak = decimal(land.availableSak, decimal(land.totalSakInventory, "0").toString());
  if (requiredSak.greaterThan(availableSak)) {
    throw new AppError("Insufficient asset inventory", 409, true, "INSUFFICIENT_INVENTORY");
  }

  return { requiredSak, availableUnits: pricing.availableUnits };
}

/** Flat, string-only metadata to add to existing price snapshots. */
export function buildAssetPricingSnapshot(
  land: AssetLike,
  units: string | number | Prisma.Decimal,
  requiredSak: string | number | Prisma.Decimal,
): Record<string, string> {
  const pricing = getAssetPricing(land);
  return {
    assetTypeSlug: String(land.assetType ?? "land"),
    unitPriceSak: pricing.unitPriceSak.toString(),
    units: decimal(units, "0").toString(),
    requiredSak: decimal(requiredSak, "0").toString(),
    minInvestmentUnits: pricing.minInvestmentUnits.toString(),
    pricingStrategy: pricing.pricingStrategy,
    totalUnits: pricing.totalUnits.toString(),
    availableUnitsBefore: pricing.availableUnits.toString(),
  };
}

export const assetPricingService = {
  getAssetPricing,
  unitsToSak,
  validateUnits,
  buildAssetPricingSnapshot,
};
