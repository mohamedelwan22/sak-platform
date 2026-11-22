import type { Request, Response } from "express";
import { sendSuccess, sendError, sendNotFound } from "../../../common/responses/index.js";
import { HttpStatus } from "../../../common/responses/http-status.js";
import { NotFoundError, ValidationError } from "../../../lib/errors.js";
import { auditService } from "../../audit/controllers/audit.controller.js";
import { cmsService } from "../services/cms.service.js";

type AuditInput = Parameters<typeof auditService.logFromRequest>[1];

function requireUserId(req: Request, res: Response): string | null {
  const userId = req.user?.userId;
  if (!userId) {
    sendNotFound(res, "User not found");
    return null;
  }
  return userId;
}

function pick(body: unknown, keys: readonly string[]): Record<string, unknown> {
  const source = (body ?? {}) as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(source, key)) result[key] = source[key];
  }
  return result;
}

function audit(req: Request, input: AuditInput): void {
  void auditService.logFromRequest(req, input);
}

function handleError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof ValidationError) {
    sendError(res, err.message, 400, "VALIDATION_ERROR");
    return;
  }
  if (err instanceof NotFoundError) {
    sendNotFound(res, err.message);
    return;
  }
  sendError(res, fallback);
}

export class CMSController {
  async createAssetType(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const data = pick(req.body, [
        "slug",
        "nameEn",
        "nameAr",
        "descriptionEn",
        "descriptionAr",
        "sortOrder",
      ]);
      if (!data.slug || !data.nameEn || !data.nameAr) {
        sendError(res, "slug, nameEn, and nameAr are required", 400, "VALIDATION_ERROR");
        return;
      }

      const assetType = await cmsService.createAssetType(userId, data as any);
      audit(req, {
        action: "cms.asset_type.created",
        entityType: "asset_type",
        entityId: assetType?.id ?? null,
        newValues: assetType,
        success: true,
      });
      sendSuccess(res, assetType, "Asset type created", HttpStatus.CREATED);
    } catch (err) {
      handleError(res, err, "Failed to create asset type");
    }
  }

  async updateAssetType(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const id = String(req.params.id);
      const data = pick(req.body, [
        "nameEn",
        "nameAr",
        "descriptionEn",
        "descriptionAr",
        "sortOrder",
        "isActive",
        "isArchived",
      ]);
      const assetType = await cmsService.updateAssetType(userId, id, data);
      audit(req, {
        action: "cms.asset_type.updated",
        entityType: "asset_type",
        entityId: id,
        newValues: assetType,
        success: true,
      });
      sendSuccess(res, assetType, "Asset type updated");
    } catch (err) {
      handleError(res, err, "Failed to update asset type");
    }
  }

  async setAssetTypeActive(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const id = String(req.params.id);
      const value = (req.body ?? {}) as Record<string, unknown>;
      if (typeof value.isActive !== "boolean") {
        sendError(res, "isActive must be a boolean", 400, "VALIDATION_ERROR");
        return;
      }

      const assetType = await cmsService.setAssetTypeActive(userId, id, value.isActive);
      audit(req, {
        action: value.isActive ? "cms.asset_type.activated" : "cms.asset_type.deactivated",
        entityType: "asset_type",
        entityId: id,
        newValues: assetType,
        success: true,
      });
      sendSuccess(res, assetType, "Asset type status updated");
    } catch (err) {
      handleError(res, err, "Failed to update asset type status");
    }
  }

  async archiveAssetType(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const id = String(req.params.id);
      const assetType = await cmsService.archiveAssetType(userId, id);
      audit(req, {
        action: "cms.asset_type.archived",
        entityType: "asset_type",
        entityId: id,
        newValues: assetType,
        success: true,
      });
      sendSuccess(res, assetType, "Asset type archived");
    } catch (err) {
      handleError(res, err, "Failed to archive asset type");
    }
  }

  async getAssetFields(req: Request, res: Response): Promise<void> {
    try {
      const typeId = String(req.params.typeId);
      const includeArchived = String(req.query.includeArchived ?? "") === "true";
      const fields = await cmsService.getAssetFields(typeId, { includeArchived });
      sendSuccess(res, fields, "Asset fields retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve asset fields");
    }
  }

  async addAssetField(req: Request, res: Response): Promise<void> {
    try {
      const typeId = String(req.params.typeId);
      const data = pick(req.body, [
        "fieldKey",
        "labelEn",
        "labelAr",
        "fieldType",
        "isRequired",
        "isSearchable",
        "isFilterable",
        "isPublic",
        "options",
        "validationRules",
        "placeholderEn",
        "placeholderAr",
        "descriptionEn",
        "descriptionAr",
        "sortOrder",
      ]);

      if (!data.fieldKey || !data.labelEn || !data.labelAr || !data.fieldType) {
        sendError(
          res,
          "fieldKey, labelEn, labelAr, and fieldType are required",
          400,
          "VALIDATION_ERROR",
        );
        return;
      }

      const field = await cmsService.addAssetField(typeId, data as any);
      audit(req, {
        action: "cms.field.created",
        entityType: "asset_field_definition",
        entityId: field?.id ?? null,
        newValues: field,
        success: true,
      });
      sendSuccess(res, field, "Asset field added", HttpStatus.CREATED);
    } catch (err) {
      handleError(res, err, "Failed to add asset field");
    }
  }

  async updateFieldDefinition(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const fieldId = String(req.params.fieldId);
      const data = pick(req.body, [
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
      ]);
      const field = await cmsService.updateFieldDefinition(userId, fieldId, data);
      audit(req, {
        action: "cms.field.updated",
        entityType: "asset_field_definition",
        entityId: fieldId,
        newValues: field,
        success: true,
      });
      sendSuccess(res, field, "Asset field updated");
    } catch (err) {
      handleError(res, err, "Failed to update asset field");
    }
  }

  async archiveFieldDefinition(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const fieldId = String(req.params.fieldId);
      const field = await cmsService.archiveFieldDefinition(userId, fieldId);
      audit(req, {
        action: "cms.field.archived",
        entityType: "asset_field_definition",
        entityId: fieldId,
        newValues: field,
        success: true,
      });
      sendSuccess(res, field, "Asset field archived");
    } catch (err) {
      handleError(res, err, "Failed to archive asset field");
    }
  }

  async reorderFields(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const typeId = String(req.params.typeId);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const ordered = Array.isArray(req.body) ? req.body : body.fields;
      if (!Array.isArray(ordered)) {
        sendError(res, "fields must be an array", 400, "VALIDATION_ERROR");
        return;
      }

      const result = await cmsService.reorderFields(userId, typeId, ordered);
      audit(req, {
        action: "cms.field.reordered",
        entityType: "asset_type",
        entityId: typeId,
        newValues: { fields: result },
        success: true,
      });
      sendSuccess(res, result, "Asset fields reordered");
    } catch (err) {
      handleError(res, err, "Failed to reorder asset fields");
    }
  }

  async getAssetTypes(req: Request, res: Response): Promise<void> {
    try {
      const { isActive, page, limit } = req.query;

      const result = await cmsService.getAssetTypes({
        isActive: isActive ? isActive === "true" : undefined,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      sendSuccess(res, result, "Asset types retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve asset types");
    }
  }

  async getAssetType(req: Request, res: Response): Promise<void> {
    try {
      const id = String(req.params.id);

      const assetType = await cmsService.getAssetType(id);
      sendSuccess(res, assetType, "Asset type retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve asset type");
    }
  }

  async updateHomepage(req: Request, res: Response): Promise<void> {
    try {
      const userId = requireUserId(req, res);
      if (!userId) return;

      const config = await cmsService.updateHomepageConfig(userId, req.body);
      audit(req, {
        action: "cms.homepage.updated",
        entityType: "homepage_config",
        entityId: config?.id ?? null,
        newValues: config,
        success: true,
      });
      sendSuccess(res, config, "Homepage config updated");
    } catch (err) {
      handleError(res, err, "Failed to update homepage config");
    }
  }

  async getHomepage(_req: Request, res: Response): Promise<void> {
    try {
      const config = await cmsService.getHomepageConfig();
      sendSuccess(res, config, "Homepage config retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve homepage config");
    }
  }

  async setAssetFieldValues(req: Request, res: Response): Promise<void> {
    try {
      if (!requireUserId(req, res)) return;
      const landId = String(req.params.landId);
      const { values } = req.body;
      if (!values || typeof values !== "object" || Array.isArray(values)) {
        sendError(res, "values must be an object", 400, "VALIDATION_ERROR");
        return;
      }

      const result = await cmsService.setAssetFieldValues(
        landId,
        values as Record<string, unknown>,
      );
      audit(req, {
        action: "cms.field_values.updated",
        entityType: "land",
        entityId: landId,
        newValues: result,
        success: true,
      });
      sendSuccess(res, result, "Asset field values saved");
    } catch (err) {
      handleError(res, err, "Failed to save asset field values");
    }
  }

  async getAssetFieldValues(req: Request, res: Response): Promise<void> {
    try {
      const landId = String(req.params.landId);
      const result = await cmsService.getAssetFieldValues(landId, { publicOnly: true });
      sendSuccess(res, result, "Asset field values retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve asset field values");
    }
  }

  async getAdminAssetFieldValues(req: Request, res: Response): Promise<void> {
    try {
      const landId = String(req.params.landId);
      const result = await cmsService.getAssetFieldValues(landId, { includeArchived: true });
      sendSuccess(res, result, "Asset field values retrieved");
    } catch (err) {
      handleError(res, err, "Failed to retrieve asset field values");
    }
  }
}

export const cmsController = new CMSController();
