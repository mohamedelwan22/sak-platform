import { apiClient } from "@/api/client";

export interface MarketplaceBuyInput {
  landId: string;
  sakAmount: number;
}

export interface MarketplaceSellInput {
  sakAmount: string;
  method?: string;
  holdingId?: string | null;
}

export interface MarketplaceConvertInput {
  direction: "buy" | "sell";
  landId?: string;
  sakAmount: string | number;
  method?: string;
  holdingId?: string | null;
}

export interface GoldUnitCatalogue {
  units: Array<{
    key: string;
    weight_grams: number;
    price_usd: string;
    sak_equivalent: string | null;
  }>;
  sak_price_usd: string;
  gram_price_usd: string;
  purchase_discount_percent: number;
  gold_unit_premium_percent: number;
  source: string;
  price_timestamp: string;
  is_stale: boolean;
}

export interface GoldUnitPurchaseResult {
  order: { id: string; status: string };
  payment_request: { id: string; status: string; amount: string | number };
  gold_unit: { key: string; weight_grams: number; price_usd: string };
  amount_usd: string;
  purchase_discount_percent: number;
  purchase_discount_usd: string;
  net_usd: string;
  sak_equivalent: string;
  sak_price_usd: string;
}

export const marketplaceApi = {
  getCatalog: () => apiClient.get("/marketplace/catalog"),

  getMyOrders: (params?: { status?: string; page?: number; limit?: number }) =>
    apiClient.get("/marketplace/orders", { params }),

  buySak: (input: MarketplaceBuyInput) =>
    apiClient.post("/marketplace/buy", {
      landId: input.landId,
      sakAmount: input.sakAmount,
    }),

  sellSak: (input: MarketplaceSellInput) =>
    apiClient.post("/marketplace/sell", {
      sakAmount: String(input.sakAmount),
      method: input.method ?? "bank_transfer",
      holdingId: input.holdingId ?? null,
    }),

  getGoldUnits: () => apiClient.get<{ data: GoldUnitCatalogue }>("/marketplace/gold-units"),

  purchaseGoldUnit: (input: { unit: string; amountUsd: number }) =>
    apiClient.post<{ data: GoldUnitPurchaseResult }>("/marketplace/gold-units/purchase", input),

  convert: (input: MarketplaceConvertInput) =>
    apiClient.post("/marketplace/convert", {
      direction: input.direction,
      landId: input.landId,
      sakAmount: String(input.sakAmount),
      method: input.method ?? "bank_transfer",
      holdingId: input.holdingId ?? null,
    }),
};
