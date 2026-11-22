import { Prisma } from "@prisma/client";
import { ValidationError } from "../../../lib/errors.js";
import { toDecimal } from "../../../lib/money.js";

type AssetLike = Record<string, unknown>;

function decimal(value: unknown, fallback: string): Prisma.Decimal {
  if (value === null || value === undefined || value === "") return new Prisma.Decimal(fallback);
  try {
    return toDecimal(value as string | number | Prisma.Decimal);
  } catch {
    throw new ValidationError("Invalid decimal asset configuration value");
  }
}

/** Additive API fields for non-real-estate assets; never mutates the input. */
export function mapAssetLand(land: AssetLike) {
  const unitPriceSak = decimal(land.unitPriceSak, "1");
  const totalSakInventory = decimal(land.totalSakInventory, "0");
  const availableSak = decimal(land.availableSak, totalSakInventory.toString());
  const unitCount = decimal(
    land.unitCount,
    unitPriceSak.greaterThan(0) ? totalSakInventory.dividedBy(unitPriceSak).toString() : "0",
  );
  const minInvestmentUnits = decimal(land.minInvestmentUnits, "1");
  const availableUnits = unitPriceSak.greaterThan(0)
    ? availableSak.dividedBy(unitPriceSak)
    : new Prisma.Decimal(0);

  return {
    asset_type_id: land.assetTypeId ?? null,
    unit_count: unitCount.toString(),
    unit_price_sak: unitPriceSak.toString(),
    min_investment_units: minInvestmentUnits.toString(),
    pricing_strategy: land.pricingStrategy ?? "sak_per_unit",
    financial_config_state: land.financialConfigState ?? "unconfigured",
    investment_start_date: land.investmentStartDate ?? null,
    investment_closing_date: land.investmentClosingDate ?? null,
    investment_status: land.investmentStatus ?? "draft",
    available_units: availableUnits.toString(),
  };
}

export interface FinancialConfigInput {
  unitPriceSak?: unknown;
  unitCount?: unknown;
  minInvestmentUnits?: unknown;
  totalSakInventory?: unknown;
  availableSak?: unknown;
  investmentStartDate?: unknown;
  investmentClosingDate?: unknown;
}

/** Decimal-safe validation shared by land create/update before persistence. */
export function validateFinancialConfig(input: FinancialConfigInput): void {
  const unitPriceSak = decimal(input.unitPriceSak, "1");
  const unitCount = decimal(input.unitCount, "0");
  const minInvestmentUnits = decimal(input.minInvestmentUnits, "1");
  const totalSakInventory = decimal(input.totalSakInventory, "0");
  const availableSak = decimal(input.availableSak, totalSakInventory.toString());

  if (!unitPriceSak.greaterThan(0)) {
    throw new ValidationError("unitPriceSak must be greater than zero");
  }
  if (unitCount.lessThan(0)) {
    throw new ValidationError("unitCount cannot be negative");
  }
  if (minInvestmentUnits.lessThan(1)) {
    throw new ValidationError("minInvestmentUnits must be at least 1");
  }
  if (availableSak.greaterThan(totalSakInventory)) {
    throw new ValidationError("availableSak cannot exceed totalSakInventory");
  }

  if (input.investmentStartDate && input.investmentClosingDate) {
    const start = new Date(String(input.investmentStartDate));
    const closing = new Date(String(input.investmentClosingDate));
    if (Number.isNaN(start.getTime()) || Number.isNaN(closing.getTime())) {
      throw new ValidationError("Invalid investment date");
    }
    if (closing.getTime() < start.getTime()) {
      throw new ValidationError("investmentClosingDate must be after investmentStartDate");
    }
  }
}
