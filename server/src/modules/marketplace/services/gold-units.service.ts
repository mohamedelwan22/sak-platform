import { Prisma } from "@prisma/client";
import { prisma } from "../../../lib/prisma.js";
import { AppError, NotFoundError, ValidationError } from "../../../lib/errors.js";
import { floorMoney, roundMoney, toDecimal } from "../../../lib/money.js";
import { goldPriceService } from "../../../services/gold-price.service.js";
import { PaymentAccountingService } from "../../payments/services/payment-accounting.service.js";
import { PAYMENT_TYPES } from "../../payments/constants/index.js";

/**
 * Sellable gold units, expressed as pure gold content in grams.
 * 6.61 g is the pure-gold content of the 7.216 g 22k Ottoman lira.
 */
export const GOLD_UNIT_WEIGHTS = [
  { key: "lira", weightGrams: 6.61 },
  { key: "half_ounce", weightGrams: 15.55 },
  { key: "ounce", weightGrams: 31.1 },
  { key: "half_kilo", weightGrams: 500 },
  { key: "kilo", weightGrams: 1000 },
] as const;

export type GoldUnitKey = (typeof GOLD_UNIT_WEIGHTS)[number]["key"];

/** Used when the active sak_config row has no value for these columns. */
export const DEFAULT_PURCHASE_DISCOUNT_PERCENT = 2;
export const DEFAULT_GOLD_UNIT_PREMIUM_PERCENT = 0;

export function resolveGoldUnit(unit: string): { key: GoldUnitKey; weightGrams: number } {
  const found = GOLD_UNIT_WEIGHTS.find((candidate) => candidate.key === unit);
  if (!found) {
    throw new ValidationError(`Unknown gold unit: ${unit}`);
  }
  return { key: found.key, weightGrams: found.weightGrams };
}

/** Unit price = weight in grams × spot gram price × (1 + premium%). */
export function priceGoldUnit(
  weightGrams: number,
  pricePerGramUsd: Prisma.Decimal | number | string,
  premiumPercent: number = DEFAULT_GOLD_UNIT_PREMIUM_PERCENT,
): Prisma.Decimal {
  const spot = toDecimal(pricePerGramUsd);
  const premiumFactor = toDecimal(1).add(toDecimal(premiumPercent).div(100));
  return roundMoney(spot.mul(toDecimal(weightGrams)).mul(premiumFactor), 8);
}

/** Splits an entered USD amount into the purchase discount and the net amount. */
export function applyPurchaseDiscount(
  amountUsd: Prisma.Decimal | number | string,
  discountPercent: number = DEFAULT_PURCHASE_DISCOUNT_PERCENT,
): { amountUsd: Prisma.Decimal; discountUsd: Prisma.Decimal; netUsd: Prisma.Decimal } {
  const amount = toDecimal(amountUsd);
  if (!amount.greaterThan(0)) {
    throw new ValidationError("Amount must be greater than zero");
  }
  const discountUsd = roundMoney(amount.mul(toDecimal(discountPercent)).div(100), 8);
  return { amountUsd: amount, discountUsd, netUsd: roundMoney(amount.sub(discountUsd), 8) };
}

/** SAK credited for a net USD amount at a given SAK price, rounded down. */
export function sakEquivalentFor(
  netUsd: Prisma.Decimal | number | string,
  sakPriceUsd: Prisma.Decimal | number | string,
): Prisma.Decimal {
  const price = toDecimal(sakPriceUsd);
  if (!price.greaterThan(0)) {
    throw new AppError("SAK price is not available", 503, true, "PRICE_UNAVAILABLE");
  }
  return floorMoney(toDecimal(netUsd).div(price), 4);
}

export class GoldUnitsService {
  private readonly accountingService = new PaymentAccountingService(prisma);

  private async readConfig(): Promise<{
    purchaseDiscountPercent: number;
    goldUnitPremiumPercent: number;
    sakToGoldRatio: number | null;
  }> {
    const config = await prisma.sakConfig.findFirst({
      where: { effectiveFrom: { lte: new Date() } },
      orderBy: { effectiveFrom: "desc" },
    });
    return {
      purchaseDiscountPercent:
        config?.purchaseDiscountPercent != null
          ? Number(config.purchaseDiscountPercent)
          : DEFAULT_PURCHASE_DISCOUNT_PERCENT,
      goldUnitPremiumPercent:
        config?.goldUnitPremiumPercent != null
          ? Number(config.goldUnitPremiumPercent)
          : DEFAULT_GOLD_UNIT_PREMIUM_PERCENT,
      sakToGoldRatio: config ? Number(config.sakToGoldRatio) : null,
    };
  }

  /** Live catalogue: every unit priced from the same gold feed the SAK price uses. */
  async getUnits() {
    const [quote, config] = await Promise.all([
      goldPriceService.getCurrentMarketQuote(),
      this.readConfig(),
    ]);

    const units = GOLD_UNIT_WEIGHTS.map((unit) => {
      const priceUsd = priceGoldUnit(
        unit.weightGrams,
        quote.pricePerGram,
        config.goldUnitPremiumPercent,
      );
      const sakEquivalent =
        config.sakToGoldRatio != null && config.sakToGoldRatio > 0
          ? floorMoney(toDecimal(unit.weightGrams).div(toDecimal(config.sakToGoldRatio)), 4)
          : null;
      return {
        key: unit.key,
        weight_grams: unit.weightGrams,
        price_usd: priceUsd.toFixed(2),
        sak_equivalent: sakEquivalent ? sakEquivalent.toFixed(2) : null,
      };
    });

    return {
      units,
      sak_price_usd: quote.sakPriceUsd.toFixed(4),
      gram_price_usd: quote.pricePerGram.toFixed(4),
      purchase_discount_percent: config.purchaseDiscountPercent,
      gold_unit_premium_percent: config.goldUnitPremiumPercent,
      source: quote.source,
      price_timestamp: (quote.sourceUpdatedAt ?? quote.fetchedAt).toISOString(),
      is_stale: quote.isStale,
    };
  }

  /**
   * Creates a gold-unit purchase: the order records the unit and the price
   * snapshot, and the USD payment goes through the existing deposit payment
   * request flow (admin approval credits SAK).
   */
  async purchase(userId: string, input: { unit?: string; amountUsd?: number | string }) {
    if (!input.unit) {
      throw new ValidationError("Gold unit is required");
    }
    const unit = resolveGoldUnit(input.unit);
    const amount = toDecimal(input.amountUsd ?? 0);
    if (!amount.greaterThan(0)) {
      throw new ValidationError("Amount must be greater than zero");
    }

    const [quote, config] = await Promise.all([
      goldPriceService.getCurrentMarketQuote(),
      this.readConfig(),
    ]);

    const unitPriceUsd = priceGoldUnit(
      unit.weightGrams,
      quote.pricePerGram,
      config.goldUnitPremiumPercent,
    );
    const { discountUsd, netUsd } = applyPurchaseDiscount(amount, config.purchaseDiscountPercent);

    if (netUsd.lessThan(unitPriceUsd)) {
      throw new AppError(
        `Net amount ${netUsd.toFixed(2)} USD is below the ${unit.key} unit price ${unitPriceUsd.toFixed(2)} USD`,
        400,
        true,
        "BELOW_MINIMUM_UNIT",
      );
    }

    const wallet = await prisma.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!wallet) {
      throw new NotFoundError("Wallet not found");
    }

    const sakEquivalent = sakEquivalentFor(netUsd, quote.sakPriceUsd);
    const priceSnapshot = {
      ...goldPriceService.buildPriceSnapshot(quote, sakEquivalent),
      goldUnit: {
        key: unit.key,
        weightGrams: unit.weightGrams,
        priceUsd: unitPriceUsd.toFixed(2),
        premiumPercent: config.goldUnitPremiumPercent,
      },
      purchaseDiscountPercent: config.purchaseDiscountPercent,
      purchaseDiscountUsd: discountUsd.toFixed(2),
      netUsd: netUsd.toFixed(2),
    };

    const order = await prisma.order.create({
      data: {
        userId,
        walletId: wallet.id,
        type: "buy",
        status: "pending",
        direction: "buy",
        sakQuantity: sakEquivalent,
        unitPriceUsd: quote.sakPriceUsd,
        subtotalUsd: netUsd,
        feeSak: toDecimal(0),
        // The purchase discount withheld from the entered amount.
        feeUsd: discountUsd,
        totalUsd: netUsd,
        priceSnapshot,
      },
    });

    const paymentRequest = await this.accountingService.createPaymentRequest({
      userId,
      type: PAYMENT_TYPES.DEPOSIT,
      amount: netUsd.toFixed(2),
      currency: "USD",
    });

    await prisma.paymentRequest.update({
      where: { id: paymentRequest.id },
      data: { orderId: order.id },
    });

    return {
      order,
      payment_request: paymentRequest,
      gold_unit: {
        key: unit.key,
        weight_grams: unit.weightGrams,
        price_usd: unitPriceUsd.toFixed(2),
      },
      amount_usd: amount.toFixed(2),
      purchase_discount_percent: config.purchaseDiscountPercent,
      purchase_discount_usd: discountUsd.toFixed(2),
      net_usd: netUsd.toFixed(2),
      sak_equivalent: sakEquivalent.toFixed(4),
      sak_price_usd: quote.sakPriceUsd.toFixed(4),
    };
  }
}

export const goldUnitsService = new GoldUnitsService();
