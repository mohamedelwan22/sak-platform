-- Gold unit purchase configuration
--
-- Additive only: both columns are NOT NULL with a default, so every existing
-- sak_config row keeps working and the public sak-config response gains the two
-- values without a breaking change.

ALTER TABLE "sak_config"
  ADD COLUMN "purchase_discount_percent" DECIMAL(5, 2) NOT NULL DEFAULT 2,
  ADD COLUMN "gold_unit_premium_percent" DECIMAL(5, 2) NOT NULL DEFAULT 0;
