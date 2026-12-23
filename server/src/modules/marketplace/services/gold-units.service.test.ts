import { describe, expect, it } from "vitest";
import {
  GOLD_UNIT_WEIGHTS,
  applyPurchaseDiscount,
  priceGoldUnit,
  resolveGoldUnit,
  sakEquivalentFor,
} from "./gold-units.service.js";

describe("gold unit pricing", () => {
  it("prices a unit from the spot gram price", () => {
    expect(priceGoldUnit(6.61, "100").toFixed(2)).toBe("661.00");
    expect(priceGoldUnit(31.1, "100").toFixed(2)).toBe("3110.00");
    expect(priceGoldUnit(1000, "132.8").toFixed(2)).toBe("132800.00");
  });

  it("applies the premium over spot", () => {
    expect(priceGoldUnit(6.61, "100", 0).toFixed(2)).toBe("661.00");
    expect(priceGoldUnit(6.61, "100", 5).toFixed(2)).toBe("694.05");
  });

  it("follows the live gram price instead of a fixed number", () => {
    const low = priceGoldUnit(6.61, "100");
    const high = priceGoldUnit(6.61, "120");
    expect(high.greaterThan(low)).toBe(true);
  });

  it("exposes the five sellable units with their pure-gold weights", () => {
    expect(GOLD_UNIT_WEIGHTS.map((unit) => unit.key)).toEqual([
      "lira",
      "half_ounce",
      "ounce",
      "half_kilo",
      "kilo",
    ]);
    expect(resolveGoldUnit("lira").weightGrams).toBe(6.61);
    expect(resolveGoldUnit("kilo").weightGrams).toBe(1000);
    expect(() => resolveGoldUnit("nugget")).toThrow();
  });
});

describe("purchase discount", () => {
  it("takes the configured percentage off the entered amount", () => {
    const result = applyPurchaseDiscount(500, 2);
    expect(result.discountUsd.toFixed(2)).toBe("10.00");
    expect(result.netUsd.toFixed(2)).toBe("490.00");
  });

  it("supports a zero discount", () => {
    expect(applyPurchaseDiscount("1200", 0).netUsd.toFixed(2)).toBe("1200.00");
  });

  it("rejects a non-positive amount", () => {
    expect(() => applyPurchaseDiscount(0, 2)).toThrow();
    expect(() => applyPurchaseDiscount(-5, 2)).toThrow();
  });
});

describe("below-minimum rejection", () => {
  it("rejects a net amount under the cheapest unit and accepts one that covers it", () => {
    const liraPrice = priceGoldUnit(6.61, "132.8");
    const short = applyPurchaseDiscount(500, 2).netUsd;
    const enough = applyPurchaseDiscount(1200, 2).netUsd;

    expect(short.lessThan(liraPrice)).toBe(true);
    expect(enough.lessThan(liraPrice)).toBe(false);
  });
});

describe("SAK credit amount", () => {
  it("converts the net USD amount at the SAK price and rounds down", () => {
    expect(sakEquivalentFor("876.48", "13.28").toFixed(4)).toBe("66.0000");
    expect(sakEquivalentFor("490", "13.28").toFixed(4)).toBe("36.8975");
  });

  it("refuses to credit without a usable price", () => {
    expect(() => sakEquivalentFor(100, 0)).toThrow();
  });
});
