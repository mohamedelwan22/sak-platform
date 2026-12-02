-- Ownership Certificates Management + Ownership Transfers
--
-- Additive and backward-compatible only. Every new column is nullable or has a
-- default, so existing certificate rows and all existing investor records are
-- preserved. No table is dropped or recreated, no upload is touched.

-- ─────────────────────────────────────────────
-- 1. Certificate metadata (additive)
-- ─────────────────────────────────────────────
ALTER TABLE "certificates"
  ADD COLUMN "type" VARCHAR(30) NOT NULL DEFAULT 'ownership',
  ADD COLUMN "status" VARCHAR(30) NOT NULL DEFAULT 'active',
  ADD COLUMN "certificate_number" VARCHAR(60),
  ADD COLUMN "issued_at" TIMESTAMP(3),
  ADD COLUMN "issued_by" UUID,
  ADD COLUMN "original_certificate_id" UUID,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "mime_type" VARCHAR(100),
  ADD COLUMN "size_bytes" INTEGER,
  ADD COLUMN "sha256" VARCHAR(64),
  ADD COLUMN "original_name" VARCHAR(255),
  ADD COLUMN "metadata" JSONB,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "deleted_at" TIMESTAMP(3);

-- Existing certificates were generated PDFs. Give them a stable number and an
-- issuance timestamp so the historical record remains queryable.
UPDATE "certificates"
SET "issued_at" = "generated_at",
    "mime_type" = 'application/pdf',
    "certificate_number" = 'CERT-' || UPPER(REPLACE("id"::text, '-', ''))
WHERE "certificate_number" IS NULL;

ALTER TABLE "certificates" ALTER COLUMN "updated_at" DROP DEFAULT;

CREATE UNIQUE INDEX "certificates_certificate_number_key"
  ON "certificates"("certificate_number");
CREATE INDEX "certificates_user_id_status_type_idx"
  ON "certificates"("user_id", "status", "type");
CREATE INDEX "certificates_holding_id_status_idx"
  ON "certificates"("holding_id", "status");
CREATE INDEX "certificates_type_status_idx"
  ON "certificates"("type", "status");
CREATE INDEX "certificates_issued_at_idx"
  ON "certificates"("issued_at");
CREATE INDEX "certificates_issued_by_idx"
  ON "certificates"("issued_by");
CREATE INDEX "certificates_original_certificate_id_idx"
  ON "certificates"("original_certificate_id");

ALTER TABLE "certificates"
  ADD CONSTRAINT "certificates_issued_by_fkey"
    FOREIGN KEY ("issued_by") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "certificates_original_certificate_id_fkey"
    FOREIGN KEY ("original_certificate_id") REFERENCES "certificates"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- ─────────────────────────────────────────────
-- 2. Ownership transfers (immutable history)
-- ─────────────────────────────────────────────
CREATE TABLE "ownership_transfers" (
  "id" UUID NOT NULL,
  "original_certificate_id" UUID NOT NULL,
  "assignment_certificate_id" UUID,
  "previous_owner_id" UUID NOT NULL,
  "new_owner_id" UUID NOT NULL,
  "source_holding_id" UUID NOT NULL,
  "resulting_holding_id" UUID,
  "land_id" UUID NOT NULL,
  "transfer_type" VARCHAR(20) NOT NULL,
  "transferred_quantity" DECIMAL(20,4) NOT NULL,
  "remaining_quantity" DECIMAL(20,4) NOT NULL DEFAULT 0,
  "transfer_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "admin_id" UUID NOT NULL,
  "reference" VARCHAR(120),
  "notes" TEXT,
  "idempotency_key" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ownership_transfers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ownership_transfers_assignment_certificate_id_key"
  ON "ownership_transfers"("assignment_certificate_id");
CREATE UNIQUE INDEX "ownership_transfers_idempotency_key_key"
  ON "ownership_transfers"("idempotency_key");
CREATE INDEX "ownership_transfers_previous_owner_id_idx"
  ON "ownership_transfers"("previous_owner_id");
CREATE INDEX "ownership_transfers_new_owner_id_idx"
  ON "ownership_transfers"("new_owner_id");
CREATE INDEX "ownership_transfers_source_holding_id_idx"
  ON "ownership_transfers"("source_holding_id");
CREATE INDEX "ownership_transfers_resulting_holding_id_idx"
  ON "ownership_transfers"("resulting_holding_id");
CREATE INDEX "ownership_transfers_original_certificate_id_idx"
  ON "ownership_transfers"("original_certificate_id");
CREATE INDEX "ownership_transfers_land_id_idx"
  ON "ownership_transfers"("land_id");
CREATE INDEX "ownership_transfers_transfer_date_idx"
  ON "ownership_transfers"("transfer_date");

ALTER TABLE "ownership_transfers"
  ADD CONSTRAINT "ownership_transfers_original_certificate_id_fkey"
    FOREIGN KEY ("original_certificate_id") REFERENCES "certificates"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_assignment_certificate_id_fkey"
    FOREIGN KEY ("assignment_certificate_id") REFERENCES "certificates"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_previous_owner_id_fkey"
    FOREIGN KEY ("previous_owner_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_new_owner_id_fkey"
    FOREIGN KEY ("new_owner_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_source_holding_id_fkey"
    FOREIGN KEY ("source_holding_id") REFERENCES "holdings"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_resulting_holding_id_fkey"
    FOREIGN KEY ("resulting_holding_id") REFERENCES "holdings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_land_id_fkey"
    FOREIGN KEY ("land_id") REFERENCES "lands"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ownership_transfers_admin_id_fkey"
    FOREIGN KEY ("admin_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

-- ─────────────────────────────────────────────
-- 3. Certificate permissions (idempotent)
-- ─────────────────────────────────────────────
INSERT INTO "permissions" ("id", "name", "description", "type", "resource", "is_active", "created_at", "updated_at")
VALUES
  (gen_random_uuid(), 'certificates.upload',   'Upload ownership certificates',            'write', 'certificates', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'certificates.manage',   'Manage certificate lifecycle and status',  'admin', 'certificates', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'certificates.transfer', 'Perform full and partial ownership transfers', 'write', 'certificates', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'certificates.assign',   'Upload assignment (waiver) certificates',  'write', 'certificates', TRUE, NOW(), NOW()),
  (gen_random_uuid(), 'certificates.download', 'Download own active certificate documents', 'read', 'certificates', TRUE, NOW(), NOW())
ON CONFLICT ("name") DO NOTHING;

-- Staff roles receive the full certificate-management surface.
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
JOIN "permissions" p
  ON p."name" IN (
    'certificates.upload',
    'certificates.manage',
    'certificates.transfer',
    'certificates.assign',
    'certificates.download'
  )
WHERE r."name" IN ('super_admin', 'admin')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Investors may read/download only their own active certificates.
INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
SELECT gen_random_uuid(), r."id", p."id", NOW()
FROM "roles" r
JOIN "permissions" p ON p."name" = 'certificates.download'
WHERE r."name" = 'investor'
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

-- Investors must never mint ownership certificates themselves.
DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."role_id" = r."id"
  AND rp."permission_id" = p."id"
  AND r."name" = 'investor'
  AND p."name" = 'certificates.create';
