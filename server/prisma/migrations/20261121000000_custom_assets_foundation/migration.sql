-- Custom Assets foundation (additive only).
-- Preserves every existing Land, Holding, Order, InvestmentRequest, Transaction
-- and historical price snapshot. No columns or rows are removed.

-- Asset type and product configuration on lands.
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "asset_type_id" UUID;
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "unit_count" DECIMAL(20, 4);
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "unit_price_sak" DECIMAL(20, 4) DEFAULT 1;
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "min_investment_units" DECIMAL(20, 4) DEFAULT 1;
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "pricing_strategy" VARCHAR(40) DEFAULT 'sak_per_unit';
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "financial_config_state" VARCHAR(20) DEFAULT 'unconfigured';
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "investment_start_date" TIMESTAMP(3);
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "investment_closing_date" TIMESTAMP(3);
ALTER TABLE "lands" ADD COLUMN IF NOT EXISTS "investment_status" VARCHAR(20) DEFAULT 'draft';

-- CMS soft-archive and bilingual field metadata.
ALTER TABLE "asset_types" ADD COLUMN IF NOT EXISTS "is_archived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "asset_field_definitions" ADD COLUMN IF NOT EXISTS "is_archived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "asset_field_definitions" ADD COLUMN IF NOT EXISTS "placeholder_en" VARCHAR(150);
ALTER TABLE "asset_field_definitions" ADD COLUMN IF NOT EXISTS "placeholder_ar" VARCHAR(150);
ALTER TABLE "asset_field_definitions" ADD COLUMN IF NOT EXISTS "description_en" VARCHAR(500);
ALTER TABLE "asset_field_definitions" ADD COLUMN IF NOT EXISTS "description_ar" VARCHAR(500);

-- Immutable per-asset investment snapshots on existing request records.
ALTER TABLE "investment_requests" ADD COLUMN IF NOT EXISTS "units" DECIMAL(20, 4);
ALTER TABLE "investment_requests" ADD COLUMN IF NOT EXISTS "unit_price_sak_snapshot" DECIMAL(20, 4) DEFAULT 1;
ALTER TABLE "investment_requests" ADD COLUMN IF NOT EXISTS "asset_pricing_snapshot" JSONB;

-- Backfill legacy assets: 1 SAK = 1 investment unit, preserving all existing
-- SAK quantities, holdings, profit shares and price snapshots.
UPDATE "lands"
SET
  "unit_price_sak" = 1,
  "unit_count" = "total_sak_inventory",
  "min_investment_units" = 1,
  "pricing_strategy" = 'sak_per_unit',
  "financial_config_state" = 'configured',
  "investment_status" = CASE
    WHEN "status" IN ('active', 'partially_sold', 'sold_out') THEN 'active'
    ELSE 'draft'
  END;

-- Link existing string asset types to CMS types where a matching slug exists.
UPDATE "lands"
SET "asset_type_id" = "asset_types"."id"
FROM "asset_types"
WHERE "asset_types"."slug" = "lands"."asset_type";

-- Legacy requests had an implicit 1 SAK per unit.
UPDATE "investment_requests" SET "unit_price_sak_snapshot" = 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'lands_asset_type_id_fkey'
  ) THEN
    ALTER TABLE "lands"
      ADD CONSTRAINT "lands_asset_type_id_fkey"
      FOREIGN KEY ("asset_type_id") REFERENCES "asset_types"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "lands_asset_type_id_idx" ON "lands"("asset_type_id");
CREATE INDEX IF NOT EXISTS "asset_types_is_active_sort_order_idx" ON "asset_types"("is_active", "sort_order");
