import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../../lib/prisma.js";
import { NotFoundError, ValidationError } from "../../../lib/errors.js";
import {
  createAssetTypeSchema,
  createFieldDefinitionSchema,
  reorderFieldsSchema,
  setFieldValuesSchema,
  updateAssetTypeSchema,
  updateFieldDefinitionSchema,
} from "../validators/index.js";

// Prisma maps AssetType.id to a Postgres uuid column. Passing a slug to the
// unique id lookup makes Postgres reject the query before the slug lookup runs.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Convert validated Zod shapes into plain Prisma-compatible JSON values. */
function toJsonInput(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export class CMSService {
  private parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
    const result = schema.safeParse(data);
    if (!result.success) {
      const message = result.error.issues.map((issue) => issue.message).join("; ");
      throw new ValidationError(message || "Invalid input");
    }
    return result.data;
  }

  /**
   * Create asset type. Slug format, reserved namespaces and duplicates are
   * enforced here so every caller (CMS and phase-04 admin route) is protected.
   */
  async createAssetType(
    userId: string,
    data: {
      slug: string;
      nameEn: string;
      nameAr: string;
      descriptionEn?: string;
      descriptionAr?: string;
      sortOrder?: number;
    },
  ): Promise<any> {
    const input = this.parse(createAssetTypeSchema, data);

    const existing = await prisma.assetType.findUnique({ where: { slug: input.slug } });
    if (existing) {
      throw new ValidationError("Asset type with this slug already exists");
    }

    const assetType = await prisma.assetType.create({
      data: {
        slug: input.slug,
        nameEn: input.nameEn,
        nameAr: input.nameAr,
        descriptionEn: input.descriptionEn,
        descriptionAr: input.descriptionAr,
        sortOrder: input.sortOrder ?? 0,
        createdBy: userId,
        isSystem: false,
        isActive: true,
        isArchived: false,
      },
    });

    return this.formatAssetType(assetType);
  }

  /** Update an asset type. Slug and system flags are immutable. */
  async updateAssetType(_userId: string, id: string, data: Record<string, unknown>): Promise<any> {
    if ("slug" in data) {
      throw new ValidationError("Asset type slug cannot be changed");
    }
    const input = this.parse(updateAssetTypeSchema, data);
    const existing = await prisma.assetType.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Asset type not found");

    if (existing.isSystem) {
      const allowed = new Set(["isActive"]);
      if (Object.keys(input).some((key) => !allowed.has(key))) {
        throw new ValidationError("Cannot modify system asset types");
      }
    }

    const updateData: Record<string, unknown> = {};
    for (const key of [
      "nameEn",
      "nameAr",
      "descriptionEn",
      "descriptionAr",
      "sortOrder",
      "isActive",
      "isArchived",
    ] as const) {
      if (key in input) updateData[key] = (input as any)[key];
    }

    const updated = await prisma.assetType.update({ where: { id }, data: updateData as any });
    return this.formatAssetType(updated);
  }

  async setAssetTypeActive(userId: string, id: string, isActive: boolean): Promise<any> {
    return this.updateAssetType(userId, id, { isActive });
  }

  async archiveAssetType(_userId: string, id: string): Promise<any> {
    const existing = await prisma.assetType.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Asset type not found");
    if (existing.isSystem) throw new ValidationError("Cannot archive system asset types");

    const updated = await prisma.assetType.update({
      where: { id },
      data: { isArchived: true, isActive: false },
    });
    return this.formatAssetType(updated);
  }

  /** Add a field to a custom asset type. */
  async addAssetField(
    assetTypeId: string,
    data: {
      fieldKey: string;
      labelEn: string;
      labelAr: string;
      fieldType: string;
      isRequired?: boolean;
      isSearchable?: boolean;
      isFilterable?: boolean;
      isPublic?: boolean;
      options?: any[];
      validationRules?: any;
      placeholderEn?: string;
      placeholderAr?: string;
      descriptionEn?: string;
      descriptionAr?: string;
      sortOrder?: number;
    },
  ): Promise<any> {
    const input = this.parse(createFieldDefinitionSchema, data);

    const assetType = await prisma.assetType.findUnique({ where: { id: assetTypeId } });
    if (!assetType) throw new NotFoundError("Asset type not found");
    if (assetType.isSystem) throw new ValidationError("Cannot modify system asset types");

    const field = await prisma.assetFieldDefinition.create({
      data: {
        assetTypeId,
        fieldKey: input.fieldKey,
        labelEn: input.labelEn,
        labelAr: input.labelAr,
        fieldType: input.fieldType,
        isRequired: input.isRequired ?? false,
        isSearchable: input.isSearchable ?? false,
        isFilterable: input.isFilterable ?? false,
        isPublic: input.isPublic ?? true,
        options: toJsonInput(input.options),
        validationRules: toJsonInput(input.validationRules),
        placeholderEn: input.placeholderEn,
        placeholderAr: input.placeholderAr,
        descriptionEn: input.descriptionEn,
        descriptionAr: input.descriptionAr,
        sortOrder: input.sortOrder ?? 0,
        isArchived: false,
      },
    });

    return this.formatAssetField(field);
  }

  async updateFieldDefinition(
    _userId: string,
    fieldId: string,
    data: Record<string, unknown>,
  ): Promise<any> {
    if ("fieldKey" in data || "fieldType" in data) {
      throw new ValidationError("Field key and field type cannot be changed");
    }
    const input = this.parse(updateFieldDefinitionSchema, data);

    const existing = await prisma.assetFieldDefinition.findUnique({ where: { id: fieldId } });
    if (!existing) throw new NotFoundError("Field definition not found");

    const assetType = await prisma.assetType.findUnique({
      where: { id: (existing as any).assetTypeId },
    });
    if (!assetType) throw new NotFoundError("Asset type not found");
    if ((assetType as any).isSystem) {
      throw new ValidationError("Cannot modify fields on system asset types");
    }

    const updateData: Record<string, unknown> = {};
    for (const key of [
      "labelEn",
      "labelAr",
      "placeholderEn",
      "placeholderAr",
      "descriptionEn",
      "descriptionAr",
      "isRequired",
      "isSearchable",
      "isFilterable",
      "isPublic",
      "options",
      "validationRules",
      "sortOrder",
      "isArchived",
    ] as const) {
      if (key in input) {
        updateData[key] =
          key === "options" || key === "validationRules"
            ? toJsonInput((input as any)[key])
            : (input as any)[key];
      }
    }

    const updated = await prisma.assetFieldDefinition.update({
      where: { id: fieldId },
      data: updateData as any,
    });
    return this.formatAssetField(updated);
  }

  async archiveFieldDefinition(_userId: string, fieldId: string): Promise<any> {
    const existing = await prisma.assetFieldDefinition.findUnique({ where: { id: fieldId } });
    if (!existing) throw new NotFoundError("Field definition not found");

    const assetType = await prisma.assetType.findUnique({
      where: { id: (existing as any).assetTypeId },
    });
    if (assetType && (assetType as any).isSystem) {
      throw new ValidationError("Cannot archive fields on system asset types");
    }

    const updated = await prisma.assetFieldDefinition.update({
      where: { id: fieldId },
      data: { isArchived: true },
    });
    return this.formatAssetField(updated);
  }

  async reorderFields(
    _userId: string,
    assetTypeId: string,
    ordered: Array<{ id: string; sortOrder: number }>,
  ): Promise<Array<{ id: string; sortOrder: number }>> {
    const input = this.parse(reorderFieldsSchema, ordered);
    const existing = await prisma.assetFieldDefinition.findMany({
      where: { assetTypeId },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((field) => field.id));
    if (input.some((item) => !existingIds.has(item.id))) {
      throw new ValidationError("Reorder contains a field outside this asset type");
    }

    await prisma.$transaction(async (tx) => {
      for (const item of input) {
        await tx.assetFieldDefinition.update({
          where: { id: item.id },
          data: { sortOrder: item.sortOrder },
        });
      }
    });

    return input.map((item) => ({ id: item.id, sortOrder: item.sortOrder }));
  }

  /**
   * Get asset type with fields. Accepts either an ID (UUID) or a slug string.
   */
  async getAssetType(
    assetTypeIdOrSlug: string,
    opts: { publicOnly?: boolean; includeArchived?: boolean } = {},
  ): Promise<any> {
    const fieldWhere: Record<string, boolean> = {};
    if (opts.publicOnly) fieldWhere.isPublic = true;
    if (!opts.includeArchived) fieldWhere.isArchived = false;
    const include = {
      fieldDefs: {
        where: Object.keys(fieldWhere).length > 0 ? fieldWhere : undefined,
        orderBy: { sortOrder: "asc" as const },
      },
      _count: { select: { lands: true } },
    };

    let assetType: any = null;
    if (UUID_PATTERN.test(assetTypeIdOrSlug)) {
      assetType = await prisma.assetType.findUnique({
        where: { id: assetTypeIdOrSlug },
        include,
      });
    }
    if (!assetType) {
      assetType = await prisma.assetType.findUnique({
        where: { slug: assetTypeIdOrSlug },
        include,
      });
    }
    if (!assetType) throw new NotFoundError("Asset type not found");
    if (opts.publicOnly && ((assetType as any).isArchived || !(assetType as any).isActive)) {
      throw new NotFoundError("Asset type not found");
    }

    const fieldDefs = ((assetType as any).fieldDefs ?? []).filter(
      (field: any) => !opts.publicOnly || field.isPublic,
    );

    return {
      ...this.formatAssetType(assetType),
      fields: fieldDefs.map((field: any) => this.formatAssetField(field)),
    };
  }

  async getAssetTypes(
    filters: { isActive?: boolean; page?: number; limit?: number; includeArchived?: boolean } = {},
  ): Promise<any> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));

    const where: any = {};
    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (!filters.includeArchived) where.isArchived = false;

    const [total, assetTypes] = await Promise.all([
      prisma.assetType.count({ where }),
      prisma.assetType.findMany({
        where,
        orderBy: { sortOrder: "asc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          fieldDefs: {
            where: filters.includeArchived ? undefined : { isArchived: false },
            orderBy: { sortOrder: "asc" },
          },
          _count: { select: { lands: true } },
        },
      }),
    ]);

    return {
      data: assetTypes.map((at) => ({
        ...this.formatAssetType(at),
        fieldCount: at.fieldDefs.length,
        fields: at.fieldDefs.map((field: unknown) => this.formatAssetField(field)),
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateHomepageConfig(userId: string, data: any): Promise<any> {
    let config = await prisma.homepageConfig.findFirst();

    if (!config) {
      config = await prisma.homepageConfig.create({ data: { ...data, updatedBy: userId } });
    } else {
      config = await prisma.homepageConfig.update({
        where: { id: config.id },
        data: { ...data, updatedBy: userId, updatedAt: new Date() },
      });
    }

    return config;
  }

  async getHomepageConfig(): Promise<any> {
    let config = await prisma.homepageConfig.findFirst();

    if (!config) {
      config = await prisma.homepageConfig.create({
        data: {
          heroTitleEn: "Welcome to SAK100",
          heroTitleAr: "مرحبا بك في سك 100",
          heroSubtitleEn: "Invest in Real Estate",
          heroSubtitleAr: "استثمر في العقارات",
          heroDescEn: "Fractional real estate investment backed by gold",
          heroDescAr: "استثمار عقاري كسري مدعوم بالذهب",
          heroCtaUrl: "/projects",
          sections: [],
        },
      });
    }

    return config;
  }

  /**
   * List field definitions for an asset type. Admin-facing by default (includes
   * private/non-public flags) so the builder can render and edit them. Filtered
   * by the resolved asset type ID to prevent cross-type leakage.
   */
  async getAssetFields(
    assetTypeIdOrSlug: string,
    opts: { includeArchived?: boolean } = {},
  ): Promise<any[]> {
    const whereType: { id?: string; slug?: string } = UUID_PATTERN.test(assetTypeIdOrSlug)
      ? { id: assetTypeIdOrSlug }
      : { slug: assetTypeIdOrSlug };

    let assetType = await prisma.assetType.findUnique({
      where: whereType as any,
      select: { id: true, slug: true, isArchived: true, isActive: true },
    });
    if (!assetType && UUID_PATTERN.test(assetTypeIdOrSlug)) {
      assetType = await prisma.assetType.findUnique({
        where: { slug: assetTypeIdOrSlug },
        select: { id: true, slug: true, isArchived: true, isActive: true },
      });
    }
    if (!assetType) throw new NotFoundError("Asset type not found");

    const fieldWhere: Record<string, unknown> = { assetTypeId: assetType.id };
    if (!opts.includeArchived) fieldWhere.isArchived = false;

    const fields = await prisma.assetFieldDefinition.findMany({
      where: fieldWhere as any,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    return fields.map((field) => this.formatAssetField(field));
  }

  /**
   * Persist validated dynamic field values for a land/asset.
   * Archived definitions are ignored for new writes but their values are kept.
   */
  async setAssetFieldValues(
    landId: string,
    values: Record<string, unknown>,
  ): Promise<{ landId: string; values: any[] }> {
    const input = this.parse(setFieldValuesSchema, values);

    const land = await prisma.land.findUnique({
      where: { id: landId },
      select: { id: true, assetType: true },
    });
    if (!land) throw new NotFoundError("Asset not found");

    const type = await prisma.assetType.findUnique({
      where: { slug: (land as any).assetType },
      include: { fieldDefs: true },
    });
    if (!type) throw new ValidationError("No field definitions exist for this asset type");

    const allDefs = (type as any).fieldDefs as any[];
    const activeDefs = allDefs.filter((def) => !def.isArchived);
    if (activeDefs.length === 0) {
      throw new ValidationError("No field definitions exist for this asset type");
    }

    const defByKey = new Map(activeDefs.map((def) => [def.fieldKey, def]));
    const archivedKeys = new Set(
      allDefs.filter((def) => def.isArchived).map((def) => def.fieldKey),
    );
    const providedKeys = Object.keys(input);

    for (const key of providedKeys) {
      if (archivedKeys.has(key)) continue;
      if (!defByKey.has(key)) throw new ValidationError(`Unknown field: ${key}`);
    }
    for (const def of activeDefs) {
      if (def.isRequired && !(def.fieldKey in input)) {
        throw new ValidationError(`Required field missing: ${def.fieldKey}`);
      }
      const raw = input[def.fieldKey];
      if (raw === null || raw === undefined) continue;
      this.validateFieldValue(def, raw);
    }

    const saved: any[] = [];
    for (const def of activeDefs) {
      const raw = input[def.fieldKey];
      if (raw === undefined || raw === null) continue;

      const data: any = {};
      if (def.fieldType === "number" || def.fieldType === "decimal") {
        data.valueNumber = Number(raw);
        data.valueText = null;
        data.valueJson = null;
      } else if (
        def.fieldType === "boolean" ||
        def.fieldType === "select" ||
        def.fieldType === "multi_select" ||
        def.fieldType === "date"
      ) {
        data.valueJson = raw;
        data.valueText = null;
        data.valueNumber = null;
      } else {
        data.valueText = String(raw);
        data.valueJson = null;
        data.valueNumber = null;
      }

      await prisma.assetFieldValue.upsert({
        where: { landId_fieldDefId: { landId, fieldDefId: def.id } },
        update: data,
        create: { landId, fieldDefId: def.id, ...data },
      });
      saved.push({ fieldKey: def.fieldKey, value: raw });
    }

    return { landId, values: saved };
  }

  /**
   * Read dynamic field values for a land/asset, joined with field metadata.
   * publicOnly is enforced on both the definition query and the return map.
   */
  async getAssetFieldValues(
    landId: string,
    opts: { publicOnly?: boolean; includeArchived?: boolean } = {},
  ): Promise<any[]> {
    const land = await prisma.land.findUnique({
      where: { id: landId },
      select: { assetType: true },
    });
    if (!land) throw new NotFoundError("Asset not found");

    const fieldWhere: Record<string, boolean> = {};
    if (opts.publicOnly) fieldWhere.isPublic = true;
    if (!opts.includeArchived) fieldWhere.isArchived = false;

    const type = await prisma.assetType.findUnique({
      where: { slug: (land as any).assetType },
      include: {
        fieldDefs: {
          where: Object.keys(fieldWhere).length > 0 ? fieldWhere : undefined,
          orderBy: { sortOrder: "asc" },
        },
      },
    });
    if (!type) return [];

    const fieldDefs = ((type as any).fieldDefs as any[]).filter(
      (def) => !opts.publicOnly || def.isPublic,
    );
    const fieldDefIds = fieldDefs.map((def) => def.id);

    const valueRows = await prisma.assetFieldValue.findMany({
      where: { landId, fieldDefId: { in: fieldDefIds } },
    });
    const valueByDef = new Map(valueRows.map((value) => [(value as any).fieldDefId, value]));

    return fieldDefs.map((def) => {
      const row = valueByDef.get(def.id) as any;
      let value: unknown = null;
      if (row) {
        if (row.valueText !== null) value = row.valueText;
        else if (row.valueNumber !== null) {
          value =
            typeof row.valueNumber?.toNumber === "function"
              ? row.valueNumber.toNumber()
              : row.valueNumber;
        } else if (row.valueJson !== null) value = row.valueJson;
      }
      return {
        fieldKey: def.fieldKey,
        labelEn: def.labelEn,
        labelAr: def.labelAr,
        placeholderEn: def.placeholderEn ?? null,
        placeholderAr: def.placeholderAr ?? null,
        descriptionEn: def.descriptionEn ?? null,
        descriptionAr: def.descriptionAr ?? null,
        fieldType: def.fieldType,
        isRequired: def.isRequired,
        isPublic: def.isPublic,
        isArchived: def.isArchived ?? false,
        options: def.options,
        value,
      };
    });
  }

  private validateFieldValue(def: any, raw: unknown): void {
    switch (def.fieldType) {
      case "number":
      case "decimal": {
        const num = typeof raw === "number" ? raw : Number(raw);
        if (!Number.isFinite(num)) {
          throw new ValidationError(`Field ${def.fieldKey} must be a valid number`);
        }
        const rules = (def.validationRules as any) ?? null;
        if (rules && typeof rules.max === "number" && num > rules.max) {
          throw new ValidationError(`Field ${def.fieldKey} exceeds maximum ${rules.max}`);
        }
        if (rules && typeof rules.min === "number" && num < rules.min) {
          throw new ValidationError(`Field ${def.fieldKey} is below minimum ${rules.min}`);
        }
        break;
      }
      case "boolean": {
        if (
          typeof raw !== "boolean" &&
          raw !== "true" &&
          raw !== "false" &&
          raw !== 0 &&
          raw !== 1
        ) {
          throw new ValidationError(`Field ${def.fieldKey} must be a boolean`);
        }
        break;
      }
      case "date": {
        const date = new Date(String(raw));
        if (Number.isNaN(date.getTime())) {
          throw new ValidationError(`Field ${def.fieldKey} must be a valid date`);
        }
        break;
      }
      case "select": {
        const options = (def.options as any[]) ?? [];
        if (options.length > 0 && !options.some((option) => option.value === raw)) {
          throw new ValidationError(`Field ${def.fieldKey} has an invalid selection`);
        }
        break;
      }
      case "multi_select": {
        if (
          !Array.isArray(raw) ||
          raw.some(
            (item) => !((def.options as any[]) ?? []).some((option) => option.value === item),
          )
        ) {
          throw new ValidationError(`Field ${def.fieldKey} has invalid selections`);
        }
        break;
      }
      case "url":
      case "image":
      case "document": {
        if (typeof raw !== "string") {
          throw new ValidationError(`Field ${def.fieldKey} must be a string URL`);
        }
        try {
          const url = new URL(raw);
          if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new Error("Invalid protocol");
          }
        } catch {
          throw new ValidationError(`Field ${def.fieldKey} must be a valid HTTP(S) URL`);
        }
        break;
      }
      default: {
        if (typeof raw !== "string") {
          throw new ValidationError(`Field ${def.fieldKey} must be a string`);
        }
      }
    }
  }

  private formatAssetType(assetType: any) {
    return {
      id: assetType.id,
      slug: assetType.slug,
      nameEn: assetType.nameEn,
      nameAr: assetType.nameAr,
      descriptionEn: assetType.descriptionEn,
      descriptionAr: assetType.descriptionAr,
      isSystem: assetType.isSystem,
      isActive: assetType.isActive,
      isArchived: assetType.isArchived ?? false,
      sortOrder: assetType.sortOrder,
      createdAt: assetType.createdAt,
      assetCount: assetType._count?.lands ?? assetType.assetCount ?? 0,
    };
  }

  private formatAssetField(field: any) {
    return {
      id: field.id,
      fieldKey: field.fieldKey,
      labelEn: field.labelEn,
      labelAr: field.labelAr,
      placeholderEn: field.placeholderEn ?? null,
      placeholderAr: field.placeholderAr ?? null,
      descriptionEn: field.descriptionEn ?? null,
      descriptionAr: field.descriptionAr ?? null,
      fieldType: field.fieldType,
      isRequired: field.isRequired,
      isSearchable: field.isSearchable,
      isFilterable: field.isFilterable,
      isPublic: field.isPublic,
      isArchived: field.isArchived ?? false,
      options: field.options,
      validationRules: field.validationRules,
      sortOrder: field.sortOrder,
    };
  }
}

export const cmsService = new CMSService();
