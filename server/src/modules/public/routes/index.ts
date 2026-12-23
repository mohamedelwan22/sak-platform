import { Router } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { prisma } from "../../../lib/prisma.js";
import { sendSuccess, sendNotFound } from "../../../common/responses/index.js";
import { goldPriceService } from "../../../services/gold-price.service.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { broadcastService } from "../../broadcast/services/broadcast.service.js";
import { assetTypeSlugSchema } from "../../cms/validators/index.js";
import { assertAssetTypeAllowed } from "../../lands/services/asset-type-resolver.js";
import { mapAssetLand } from "../../lands/mappers/asset-land.mapper.js";
import { mapPublicLandDocuments } from "../mappers/public-land.mapper.js";
import { publicAssetsService } from "../services/public-assets.service.js";
import { NotFoundError } from "../../../lib/errors.js";

const router = Router();

// ── Phase F: PUBLIC announcement ticker (above the navbar, all visitors) ────
const publicTickerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: "TOO_MANY_REQUESTS", message: "Too many requests. Try again shortly." },
    timestamp: new Date().toISOString(),
  },
});

router.get("/ticker", publicTickerLimiter, async (req, res) => {
  const lang = req.query.lang === "ar" ? "ar" : "en";
  const items = await broadcastService.getPublicTicker(lang);
  sendSuccess(res, items, "Public ticker announcements retrieved");
});

function mapLand(land: Record<string, unknown>, pricePerSakUsd: number | null) {
  return {
    id: land.id,
    project_id: land.projectId,
    title_ar: land.titleAr,
    title_en: land.titleEn,
    description_ar: land.descriptionAr,
    description_en: land.descriptionEn,
    country: land.country,
    city: land.city,
    asset_type: land.assetType,
    area_m2: land.areaM2,
    expected_roi: land.expectedRoi,
    maturity_months: land.maturityMonths,
    total_sak_inventory: land.totalSakInventory,
    available_sak: land.availableSak,
    price_per_sak_usd: pricePerSakUsd,
    cover_image_url: land.coverImageUrl,
    gallery: land.gallery ?? [],
    documents: mapPublicLandDocuments(land),
    lat: land.lat,
    lng: land.lng,
    status: land.status,
    use_type: land.useType ?? null,
    cultivation_status: land.cultivationStatus ?? null,
    acquisition_date: land.acquisitionDate ?? null,
    public_details_url: land.publicDetailsUrl ?? null,
    google_maps_url: land.googleMapsUrl ?? null,
    risk_level: land.riskLevel,
    created_at: land.createdAt,
    updated_at: land.updatedAt,
    ...mapAssetLand(land),
  };
}

function mapProject(project: Record<string, unknown>) {
  return {
    id: project.id,
    title_ar: project.titleAr,
    title_en: project.titleEn,
    description_ar: project.descriptionAr,
    country: project.country,
    city: project.city,
    cover_image_url: project.coverImageUrl ?? null,
    expected_roi: project.expectedRoi,
    sort_order: project.sortOrder,
    risk_level: project.riskLevel,
    status: project.status,
    created_at: project.createdAt,
  };
}

// --- Public query schemas ---

const publicProjectsQuerySchema = z.object({
  country: z.string().max(255).optional(),
  type: assetTypeSlugSchema.optional(),
  risk: z.enum(["low", "medium", "high"]).optional(),
  sort: z
    .enum([
      "sort_order_asc",
      "sort_order_desc",
      "created_at_asc",
      "created_at_desc",
      "expected_roi_desc",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  per_page: z.coerce.number().int().min(1).max(50).optional(),
});

const publicLandsQuerySchema = z.object({
  country: z.string().max(255).optional(),
  assetType: assetTypeSlugSchema.optional(),
  risk: z.enum(["low", "medium", "high"]).optional(),
  status: z.enum(["active", "partially_sold", "sold_out"]).optional(),
  sort: z
    .enum(["created_at_asc", "created_at_desc", "expected_roi_desc", "expected_roi_asc"])
    .optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  per_page: z.coerce.number().int().min(1).max(50).optional(),
});

// --- Endpoints ---

router.get("/gold-price", async (_req, res) => {
  try {
    const quote = await goldPriceService.getCurrentGoldPrice();
    sendSuccess(
      res,
      {
        gram_price_usd: quote.gold.pricePerGram,
        price_per_ounce: quote.gold.pricePerOunce,
        price_per_gram: quote.gold.pricePerGram,
        currency: quote.gold.currency,
        source: quote.source,
        is_stale: quote.isStale,
        updated_at: quote.updatedAt,
        fetched_at: quote.fetchedAt,
        created_at: quote.fetchedAt,
      },
      "Gold price retrieved",
    );
  } catch {
    sendSuccess(res, null, "Gold price retrieved");
  }
});

router.get("/sak-config", async (_req, res) => {
  const now = new Date();
  const config = await prisma.sakConfig.findFirst({
    where: { effectiveFrom: { lte: now } },
    orderBy: { effectiveFrom: "desc" },
    select: {
      sakToGoldRatio: true,
      sellFeePercent: true,
      purchaseDiscountPercent: true,
      goldUnitPremiumPercent: true,
      effectiveFrom: true,
    },
  });
  sendSuccess(
    res,
    config
      ? {
          sak_to_gold_ratio: config.sakToGoldRatio,
          sell_fee_percent: config.sellFeePercent,
          purchase_discount_percent: config.purchaseDiscountPercent,
          gold_unit_premium_percent: config.goldUnitPremiumPercent,
          effective_from: config.effectiveFrom,
        }
      : null,
    "SAK config retrieved",
  );
});

router.get("/sak-price", async (_req, res) => {
  try {
    const quote = await goldPriceService.getCurrentSAKPrice();
    sendSuccess(
      res,
      {
        sak_price_usd: quote.sak.priceUSD,
        gold_price_per_ounce_usd: quote.gold.pricePerOunce,
        gram_price_usd: quote.gold.pricePerGram,
        sak_to_gold_ratio: quote.sak.goldWeightGrams,
        gold_weight_grams: quote.sak.goldWeightGrams,
        sell_fee_percent: quote.sak.sellFeePercent,
        source: quote.source,
        is_stale: quote.isStale,
        effective_from: null,
        gold_updated_at: quote.updatedAt,
        updated_at: quote.updatedAt,
        fetched_at: quote.fetchedAt,
      },
      "SAK price retrieved",
    );
  } catch {
    sendSuccess(res, null, "SAK price retrieved");
  }
});

router.get("/projects", validate(publicProjectsQuerySchema, "query"), async (req, res) => {
  const { country, type, risk, sort, page, limit, per_page } = req.query;

  const pageNum = page ? Math.max(1, Number(page)) : 1;
  const limitNum = (limit ?? per_page) ? Math.min(50, Math.max(1, Number(limit ?? per_page))) : 50;
  const skip = (pageNum - 1) * limitNum;

  const where: Record<string, unknown> = { status: "active" };
  if (country) where.country = String(country);
  if (risk) where.riskLevel = String(risk);
  if (type) {
    const resolved = await assertAssetTypeAllowed(String(type));
    where.lands = { some: { assetType: resolved.slug } };
  }

  // Sorting
  let orderBy: Record<string, string> = { sortOrder: "asc" };
  if (sort === "sort_order_desc") orderBy = { sortOrder: "desc" };
  else if (sort === "created_at_asc") orderBy = { createdAt: "asc" };
  else if (sort === "created_at_desc") orderBy = { createdAt: "desc" };
  else if (sort === "expected_roi_desc") orderBy = { expectedRoi: "desc" };

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      orderBy,
      skip,
      take: limitNum,
    }),
    prisma.project.count({ where }),
  ]);

  sendSuccess(
    res,
    {
      data: projects.map((p) => mapProject(p as unknown as Record<string, unknown>)),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
    "Projects retrieved",
  );
});

router.get("/lands", validate(publicLandsQuerySchema, "query"), async (req, res) => {
  const { country, assetType, risk, status, sort, page, limit, per_page } = req.query;

  const pageNum = page ? Math.max(1, Number(page)) : 1;
  const limitNum = (limit ?? per_page) ? Math.min(50, Math.max(1, Number(limit ?? per_page))) : 50;
  const skip = (pageNum - 1) * limitNum;

  const where: Record<string, unknown> = {
    status: status ? String(status) : { in: ["active", "partially_sold", "sold_out"] },
  };
  if (country) where.country = String(country);
  if (assetType) {
    const resolved = await assertAssetTypeAllowed(String(assetType));
    where.assetType = resolved.slug;
  }
  if (risk) where.riskLevel = String(risk);

  let orderBy: Record<string, string> = { createdAt: "desc" };
  if (sort === "created_at_asc") orderBy = { createdAt: "asc" };
  else if (sort === "expected_roi_desc") orderBy = { expectedRoi: "desc" };
  else if (sort === "expected_roi_asc") orderBy = { expectedRoi: "asc" };

  const [lands, total, quote] = await Promise.all([
    prisma.land.findMany({
      where,
      orderBy,
      skip,
      take: limitNum,
    }),
    prisma.land.count({ where }),
    goldPriceService.getCurrentMarketQuote().catch(() => null),
  ]);

  const pricePerSakUsd = quote ? quote.sakPriceUsd.toNumber() : null;
  sendSuccess(
    res,
    {
      data: lands.map((land) =>
        mapLand(land as unknown as Record<string, unknown>, pricePerSakUsd),
      ),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
    "Lands retrieved",
  );
});

router.get("/asset-types", async (_req, res) => {
  const assetTypes = await publicAssetsService.getPublicAssetTypes();
  sendSuccess(res, assetTypes, "Asset types retrieved");
});

router.get("/lands/:id", async (req, res) => {
  try {
    const [metadata, quote] = await Promise.all([
      publicAssetsService.getPublicAssetDetail(String(req.params.id)),
      goldPriceService.getCurrentMarketQuote().catch(() => null),
    ]);
    const pricePerSakUsd = quote ? quote.sakPriceUsd.toNumber() : null;
    sendSuccess(
      res,
      {
        ...mapLand(metadata.land, pricePerSakUsd),
        asset_type: metadata.assetType,
        public_fields: metadata.publicFields,
        financial: metadata.financial,
      },
      "Land retrieved",
    );
  } catch (error) {
    if (error instanceof NotFoundError) {
      sendNotFound(res, "Land not found");
      return;
    }
    throw error;
  }
});

export default router;
