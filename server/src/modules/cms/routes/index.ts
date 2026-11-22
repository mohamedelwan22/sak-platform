import { Router } from "express";
import { authenticate } from "../../auth/middleware/index.js";
import { requireRole, requirePermission } from "../../permissions/middleware/index.js";
import { Permissions } from "../../permissions/constants/index.js";
import { cmsController } from "../controllers/cms.controller.js";

const router = Router();

// Public routes. Field values are forced to publicOnly in the controller.
router.get("/homepage", (req, res) => cmsController.getHomepage(req, res));
router.get("/asset-types", (req, res) => cmsController.getAssetTypes(req, res));
router.get("/asset-types/:id", (req, res) => cmsController.getAssetType(req, res));
router.get("/asset-field-values/:landId", (req, res) =>
  cmsController.getAssetFieldValues(req, res),
);

// Admin routes — identical middleware to the pre-existing CMS writes.
router.post(
  "/asset-types",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.createAssetType(req, res),
);
router.patch(
  "/asset-types/:id",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.updateAssetType(req, res),
);
router.post(
  "/asset-types/:id/activate",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.setAssetTypeActive(req, res),
);
router.post(
  "/asset-types/:id/archive",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.archiveAssetType(req, res),
);
router.get(
  "/asset-types/:typeId/fields",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.getAssetFields(req, res),
);
router.post(
  "/asset-types/:typeId/fields",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.addAssetField(req, res),
);
router.post(
  "/asset-types/:typeId/fields/reorder",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.reorderFields(req, res),
);
router.patch(
  "/fields/:fieldId",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.updateFieldDefinition(req, res),
);
router.post(
  "/fields/:fieldId/archive",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.archiveFieldDefinition(req, res),
);
router.put(
  "/asset-field-values/:landId",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.setAssetFieldValues(req, res),
);
router.get(
  "/admin/asset-field-values/:landId",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.getAdminAssetFieldValues(req, res),
);
router.patch(
  "/homepage",
  authenticate,
  requireRole("admin", "super_admin"),
  requirePermission(Permissions.CMS_UPDATE),
  (req, res) => cmsController.updateHomepage(req, res),
);

export default router;
