import { z } from "zod";

export const FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "decimal",
  "boolean",
  "date",
  "select",
  "multi_select",
  "url",
  "image",
  "document",
] as const;

export const RESERVED_ASSET_TYPE_SLUGS = [
  "admin",
  "api",
  "assets",
  "auth",
  "cms",
  "health",
  "media",
  "public",
  "system",
  "uploads",
  "user",
  "users",
  "wallet",
] as const;

export const RESERVED_FIELD_KEYS = [
  "assetType",
  "asset_type",
  "availableSak",
  "available_sak",
  "createdAt",
  "created_at",
  "expectedRoi",
  "expected_roi",
  "id",
  "landId",
  "land_id",
  "maturityMonths",
  "maturity_months",
  "minInvestmentUnits",
  "min_investment_units",
  "purchasePricePerSakUsd",
  "purchase_price_per_sak_usd",
  "riskLevel",
  "risk_level",
  "sakOwned",
  "sak_owned",
  "status",
  "totalSakInventory",
  "total_sak_inventory",
  "unitPriceSak",
  "unit_price_sak",
  "updatedAt",
  "updated_at",
  "userId",
  "user_id",
] as const;

const reservedSlugs: readonly string[] = RESERVED_ASSET_TYPE_SLUGS;
const reservedKeys: readonly string[] = RESERVED_FIELD_KEYS;

export const assetTypeSlugSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid asset type slug")
  .refine((slug) => !reservedSlugs.includes(slug), "Reserved asset type slug");

export const fieldKeySchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z][a-zA-Z0-9_]*$/, "Invalid field key")
  .refine((key) => !reservedKeys.includes(key), "Reserved field key");

const localizedText = z.string().min(1).max(150);
const optionalLocalizedText = z.string().max(150).optional();

const fieldOptionSchema = z
  .object({
    value: z.string().min(1),
    labelEn: z.string().min(1),
    labelAr: z.string().min(1),
  })
  .passthrough();

const validationRulesSchema = z
  .object({
    min: z.number().optional(),
    max: z.number().optional(),
    pattern: z.string().optional(),
  })
  .passthrough();

const fieldCommonSchema = z.object({
  labelEn: localizedText,
  labelAr: localizedText,
  placeholderEn: optionalLocalizedText,
  placeholderAr: optionalLocalizedText,
  descriptionEn: z.string().max(500).optional(),
  descriptionAr: z.string().max(500).optional(),
  isRequired: z.boolean().optional().default(false),
  isSearchable: z.boolean().optional().default(false),
  isFilterable: z.boolean().optional().default(false),
  isPublic: z.boolean().optional().default(true),
  options: z.array(fieldOptionSchema).optional(),
  validationRules: validationRulesSchema.optional(),
  sortOrder: z.number().int().min(0).optional().default(0),
});

export const createAssetTypeSchema = z.object({
  slug: assetTypeSlugSchema,
  nameEn: z.string().min(1).max(100),
  nameAr: z.string().min(1).max(100),
  descriptionEn: z.string().max(1000).optional(),
  descriptionAr: z.string().max(1000).optional(),
  sortOrder: z.number().int().min(0).optional().default(0),
});

export const updateAssetTypeSchema = z
  .object({
    nameEn: z.string().min(1).max(100).optional(),
    nameAr: z.string().min(1).max(100).optional(),
    descriptionEn: z.string().max(1000).nullable().optional(),
    descriptionAr: z.string().max(1000).nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    slug: z.never().optional(),
    isSystem: z.never().optional(),
  })
  .strict();

export const createFieldDefinitionSchema = z
  .object({
    fieldKey: fieldKeySchema,
    fieldType: z.enum(FIELD_TYPES),
  })
  .merge(fieldCommonSchema)
  .superRefine((data, ctx) => {
    if (
      (data.fieldType === "select" || data.fieldType === "multi_select") &&
      (!data.options || data.options.length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "select and multi_select fields require at least one option",
      });
    }
  });

export const updateFieldDefinitionSchema = fieldCommonSchema
  .partial()
  .extend({
    isArchived: z.boolean().optional(),
    fieldKey: z.never().optional(),
    fieldType: z.never().optional(),
  })
  .strict();

export const reorderFieldsSchema = z.array(
  z.object({
    id: z.string().min(1),
    sortOrder: z.number().int().min(0),
  }),
);

export const setFieldValuesSchema = z
  .record(z.unknown())
  .refine((value) => !Array.isArray(value), "values must be an object");

export type CreateAssetTypeInput = z.infer<typeof createAssetTypeSchema>;
export type UpdateAssetTypeInput = z.infer<typeof updateAssetTypeSchema>;
export type CreateFieldDefinitionInput = z.infer<typeof createFieldDefinitionSchema>;
export type UpdateFieldDefinitionInput = z.infer<typeof updateFieldDefinitionSchema>;
export type ReorderFieldsInput = z.infer<typeof reorderFieldsSchema>;
