import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { authenticateWithDbVerification } from "../../auth/middleware/index.js";
import { requireRole, requirePermission } from "../../permissions/middleware/index.js";
import { Permissions } from "../../permissions/constants/index.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { ForbiddenError } from "../../../lib/errors.js";
import type { AuthenticatedUser } from "../../auth/types/index.js";
import { AdminCertificateController } from "../controllers/admin-certificates.controller.js";
import {
  adminCertificateListQuerySchema,
  assignmentUploadSchema,
  certificateIdParamsSchema,
  certificateStatusSchema,
  eligibleHoldingsQuerySchema,
  issueCertificateSchema,
  recipientSearchQuerySchema,
  transferCertificateSchema,
  transferListQuerySchema,
} from "../../certificates/validators/index.js";

const router = Router();
const controller = new AdminCertificateController();
const P = Permissions;

/**
 * Certificate management must use a real staff session, never an impersonation
 * token: an admin acting "as" an investor cannot mint or move ownership.
 */
function requireOriginalAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = (req as unknown as Record<string, unknown>).user as AuthenticatedUser | undefined;
  if (!user) throw new ForbiddenError("Authentication required");
  if (user.actor) {
    throw new ForbiddenError("Certificate management cannot be used while impersonating");
  }
  next();
}

// Files are held in memory so their magic bytes can be inspected before a single
// byte reaches disk. The hard cap mirrors the service-side validation.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});

router.use(authenticateWithDbVerification);
router.use(requireRole("admin", "super_admin"));
router.use(requireOriginalAdmin);

// ── Reads ─────────────────────────────────────────────────────────────────────
router.get(
  "/",
  validate(adminCertificateListQuerySchema, "query"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => controller.list(req, res),
);

router.get("/stats", requirePermission(P.CERTIFICATES_READ), (req, res) =>
  controller.stats(req, res),
);

router.get(
  "/transfers",
  validate(transferListQuerySchema, "query"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => controller.listTransfers(req, res),
);

router.get(
  "/eligible-holdings",
  validate(eligibleHoldingsQuerySchema, "query"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => controller.eligibleHoldings(req, res),
);

router.get(
  "/recipients",
  validate(recipientSearchQuerySchema, "query"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => controller.searchRecipients(req, res),
);

router.get(
  "/:id",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => controller.get(req, res),
);

router.get(
  "/:id/download",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_DOWNLOAD),
  (req, res) => controller.download(req, res),
);

router.get(
  "/:id/preview",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_DOWNLOAD),
  (req, res) => controller.preview(req, res),
);

// ── Writes ────────────────────────────────────────────────────────────────────
router.post(
  "/",
  requirePermission(P.CERTIFICATES_UPLOAD),
  upload.single("file"),
  validate(issueCertificateSchema),
  (req, res) => controller.issue(req, res),
);

router.post(
  "/:id/transfer",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_TRANSFER),
  upload.single("file"),
  validate(transferCertificateSchema),
  (req, res) => controller.transfer(req, res),
);

router.post(
  "/:id/assignment",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_ASSIGN),
  upload.single("file"),
  validate(assignmentUploadSchema),
  (req, res) => controller.uploadAssignment(req, res),
);

router.patch(
  "/:id/status",
  validate(certificateIdParamsSchema, "params"),
  requirePermission(P.CERTIFICATES_MANAGE),
  validate(certificateStatusSchema),
  (req, res) => controller.changeStatus(req, res),
);

export default router;
