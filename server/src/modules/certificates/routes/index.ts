import { Router } from "express";
import { CertificateController } from "../controllers/certificates.controller.js";
import { authenticateWithDbVerification } from "../../auth/middleware/index.js";
import { requirePermission } from "../../permissions/middleware/index.js";
import { Permissions } from "../../permissions/constants/index.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { certificateIdParamsSchema, certificateListQuerySchema } from "../validators/index.js";

const router = Router();
const controller = new CertificateController();

/**
 * Investor-facing certificate surface. Read-only by design: ownership
 * certificates are issued exclusively by staff through `/admin/certificates`.
 */
router.use(authenticateWithDbVerification);

router.get(
  "/",
  validate(certificateListQuerySchema, "query"),
  requirePermission(Permissions.CERTIFICATES_READ),
  (req, res) => controller.findAll(req, res),
);

// `/count` must be declared before `/:id` so it is never captured as an id.
router.get("/count", requirePermission(Permissions.CERTIFICATES_READ), (req, res) =>
  controller.count(req, res),
);

router.get(
  "/:id",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(Permissions.CERTIFICATES_READ),
  (req, res) => controller.findById(req, res),
);

router.get(
  "/:id/download",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(Permissions.CERTIFICATES_DOWNLOAD),
  (req, res) => controller.download(req, res),
);

router.get(
  "/:id/preview",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(Permissions.CERTIFICATES_DOWNLOAD),
  (req, res) => controller.preview(req, res),
);

export default router;
