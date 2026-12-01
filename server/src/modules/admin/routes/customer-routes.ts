import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { authenticate } from "../../auth/middleware/index.js";
import type { AuthenticatedUser } from "../../auth/types/index.js";
import { ForbiddenError } from "../../../lib/errors.js";
import { requireRole, requirePermission } from "../../permissions/middleware/index.js";
import { Permissions } from "../../permissions/constants/index.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { customerController } from "../controllers/customer.controller.js";
import {
  customerIdParamsSchema,
  customerInvestmentParamsSchema,
  customerKycDecisionParamsSchema,
  customerKycDocumentParamsSchema,
  customerPaymentParamsSchema,
  customerProfileSchema,
  customerStatusSchema,
  customerTicketParamsSchema,
  investmentDecisionSchema,
  investmentPaymentDecisionSchema,
  kycDecisionSchema,
  kycRejectSchema,
  notificationCreateSchema,
  paginationQuerySchema,
  paymentDecisionSchema,
  paymentRejectSchema,
  supportReplySchema,
  supportStatusSchema,
} from "../validators/customer.validators.js";

const router = Router();

/** Customer-console access must use a real staff session, never an impersonation token. */
function requireOriginalAdmin(req: Request, _res: Response, next: NextFunction): void {
  const user = (req as unknown as Record<string, unknown>).user as AuthenticatedUser | undefined;
  if (!user) throw new ForbiddenError("Authentication required");
  if (user.actor) {
    throw new ForbiddenError("Customer console cannot be used while impersonating");
  }
  next();
}

router.use(authenticate);
router.use(requireRole("admin", "super_admin"));
router.use(requireOriginalAdmin);

const P = Permissions;

// ── Workspace reads ───────────────────────────────────────────────────────────
router.get(
  "/:id",
  validate(customerIdParamsSchema, "params"),
  requirePermission(P.CUSTOMERS_READ),
  (req, res) => customerController.getOverview(req, res),
);

router.get(
  "/:id/wallet",
  validate(customerIdParamsSchema, "params"),
  requirePermission(P.WALLETS_READ),
  (req, res) => customerController.getWallet(req, res),
);

router.get(
  "/:id/holdings",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.INVESTMENTS_READ),
  (req, res) => customerController.getHoldings(req, res),
);

router.get(
  "/:id/transactions",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.TRANSACTIONS_READ),
  (req, res) => customerController.getTransactions(req, res),
);

router.get(
  "/:id/payment-requests",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.PAYMENTS_READ),
  (req, res) => customerController.getPaymentRequests(req, res),
);

router.get(
  "/:id/investment-requests",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.INVESTMENTS_READ),
  (req, res) => customerController.getInvestmentRequests(req, res),
);

router.get(
  "/:id/kyc",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.KYC_READ),
  (req, res) => customerController.getKyc(req, res),
);

router.get(
  "/:id/kyc/:kycId/document/:kind",
  validate(customerKycDocumentParamsSchema, "params"),
  requirePermission(P.KYC_READ),
  (req, res) => customerController.getKycDocument(req, res),
);

router.get(
  "/:id/payment-requests/:paymentId/proof",
  validate(customerPaymentParamsSchema, "params"),
  requirePermission(P.PAYMENTS_READ),
  (req, res) => customerController.getPaymentProof(req, res),
);

router.get(
  "/:id/investment-requests/:requestId/proof",
  validate(customerInvestmentParamsSchema, "params"),
  requirePermission(P.INVESTMENTS_READ),
  (req, res) => customerController.getInvestmentProof(req, res),
);

router.get(
  "/:id/profit-payouts",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.PROFIT_DISTRIBUTIONS_READ),
  (req, res) => customerController.getProfitPayouts(req, res),
);

router.get(
  "/:id/notifications",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.NOTIFICATIONS_READ),
  (req, res) => customerController.getNotifications(req, res),
);

router.get(
  "/:id/support-tickets",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.CUSTOMERS_READ),
  (req, res) => customerController.getSupportTickets(req, res),
);

router.get(
  "/:id/support-tickets/:ticketId",
  validate(customerTicketParamsSchema, "params"),
  requirePermission(P.CUSTOMERS_READ),
  (req, res) => customerController.getSupportTicket(req, res),
);

router.get(
  "/:id/certificates",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.CERTIFICATES_READ),
  (req, res) => customerController.getCertificates(req, res),
);

router.get(
  "/:id/orders",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.INVESTMENTS_READ),
  (req, res) => customerController.getOrders(req, res),
);

router.get(
  "/:id/audit-trail",
  validate(customerIdParamsSchema, "params"),
  validate(paginationQuerySchema, "query"),
  requirePermission(P.AUDIT_READ),
  (req, res) => customerController.getAuditTrail(req, res),
);

// ── Audited customer actions ──────────────────────────────────────────────────
router.patch(
  "/:id/status",
  validate(customerIdParamsSchema, "params"),
  validate(customerStatusSchema, "body"),
  requirePermission(P.CUSTOMERS_UPDATE),
  (req, res) => customerController.updateStatus(req, res),
);

router.patch(
  "/:id/profile",
  validate(customerIdParamsSchema, "params"),
  validate(customerProfileSchema, "body"),
  requirePermission(P.CUSTOMERS_UPDATE),
  (req, res) => customerController.updateProfile(req, res),
);

router.post(
  "/:id/kyc/:kycId/approve",
  validate(customerKycDecisionParamsSchema, "params"),
  validate(kycDecisionSchema, "body"),
  requirePermission(P.KYC_UPDATE),
  (req, res) => customerController.approveKyc(req, res),
);

router.post(
  "/:id/kyc/:kycId/reject",
  validate(customerKycDecisionParamsSchema, "params"),
  validate(kycRejectSchema, "body"),
  requirePermission(P.KYC_UPDATE),
  (req, res) => customerController.rejectKyc(req, res),
);

router.post(
  "/:id/payment-requests/:paymentId/approve",
  validate(customerPaymentParamsSchema, "params"),
  validate(paymentDecisionSchema, "body"),
  requirePermission(P.PAYMENTS_UPDATE),
  (req, res) => customerController.approvePayment(req, res),
);

router.post(
  "/:id/payment-requests/:paymentId/reject",
  validate(customerPaymentParamsSchema, "params"),
  validate(paymentRejectSchema, "body"),
  requirePermission(P.PAYMENTS_UPDATE),
  (req, res) => customerController.rejectPayment(req, res),
);

router.patch(
  "/:id/investment-requests/:requestId/status",
  validate(customerInvestmentParamsSchema, "params"),
  validate(investmentDecisionSchema, "body"),
  requirePermission(P.INVESTMENTS_UPDATE),
  (req, res) => customerController.decideInvestment(req, res),
);

router.post(
  "/:id/investment-requests/:requestId/confirm-payment",
  validate(customerInvestmentParamsSchema, "params"),
  validate(investmentPaymentDecisionSchema, "body"),
  requirePermission(P.INVESTMENTS_UPDATE),
  (req, res) => customerController.confirmInvestmentPayment(req, res),
);

router.post(
  "/:id/investment-requests/:requestId/reject-payment",
  validate(customerInvestmentParamsSchema, "params"),
  validate(investmentPaymentDecisionSchema, "body"),
  requirePermission(P.INVESTMENTS_UPDATE),
  (req, res) => customerController.rejectInvestmentPayment(req, res),
);

router.post(
  "/:id/notifications",
  validate(customerIdParamsSchema, "params"),
  validate(notificationCreateSchema, "body"),
  requirePermission(P.NOTIFICATIONS_CREATE),
  (req, res) => customerController.sendNotification(req, res),
);

router.post(
  "/:id/support-tickets/:ticketId/replies",
  validate(customerTicketParamsSchema, "params"),
  validate(supportReplySchema, "body"),
  requirePermission(P.CUSTOMERS_UPDATE),
  (req, res) => customerController.replySupport(req, res),
);

router.patch(
  "/:id/support-tickets/:ticketId/status",
  validate(customerTicketParamsSchema, "params"),
  validate(supportStatusSchema, "body"),
  requirePermission(P.CUSTOMERS_UPDATE),
  (req, res) => customerController.changeSupportStatus(req, res),
);

export default router;
