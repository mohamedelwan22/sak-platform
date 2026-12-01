import type { Request, Response } from "express";
import { auditService } from "../../audit/controllers/audit.controller.js";
import { AuditActions } from "../../audit/constants/index.js";
import { sendSuccess } from "../../../common/responses/index.js";
import { HttpStatus } from "../../../common/responses/http-status.js";
import { customerAccessService } from "../services/customer-access.service.js";
import type { AuthenticatedUser } from "../../auth/types/index.js";

function getUser(req: Request): AuthenticatedUser {
  return (req as unknown as Record<string, unknown>).user as AuthenticatedUser;
}

function auditRead(
  req: Request,
  action: string,
  entityType: string,
  entityId: string,
  details?: Record<string, unknown>,
): void {
  auditService.logFromRequest(req, {
    action,
    entityType,
    entityId,
    details,
    success: true,
  });
}

function auditAction(
  req: Request,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    oldValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    details?: Record<string, unknown> | null;
    success?: boolean;
    errorMessage?: string | null;
  },
): void {
  auditService.logFromRequest(req, {
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    oldValues: input.oldValues ?? null,
    newValues: input.newValues ?? null,
    details: input.details ?? null,
    success: input.success ?? true,
    errorMessage: input.errorMessage ?? null,
  });
}

export class CustomerController {
  async getOverview(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getOverview(id);
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "user", id, { scope: "overview" });
    sendSuccess(res, data, "Customer overview retrieved");
  }

  async getWallet(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getWallet(id);
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "wallet", id, { scope: "wallet" });
    sendSuccess(res, data, "Customer wallet retrieved");
  }

  async getHoldings(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getHoldings(id, req.query as Record<string, unknown>);
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "holding", id, { scope: "holdings" });
    sendSuccess(res, data, "Customer holdings retrieved");
  }

  async getTransactions(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getTransactions(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "transaction", id, {
      scope: "transactions",
    });
    sendSuccess(res, data, "Customer transactions retrieved");
  }

  async getPaymentRequests(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getPaymentRequests(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "payment_request", id, {
      scope: "payment_requests",
    });
    sendSuccess(res, data, "Customer payment requests retrieved");
  }

  async getInvestmentRequests(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getInvestmentRequests(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "investment_request", id, {
      scope: "investment_requests",
    });
    sendSuccess(res, data, "Customer investment requests retrieved");
  }

  async getKyc(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getKyc(id, req.query as Record<string, unknown>);
    auditRead(req, AuditActions.CUSTOMER_KYC_VIEWED, "kyc_submission", id, { scope: "kyc" });
    sendSuccess(res, data, "Customer KYC retrieved");
  }

  async getKycDocument(req: Request, res: Response): Promise<void> {
    const { id, kycId, kind } = req.params as { id: string; kycId: string; kind: string };
    const data = await customerAccessService.getKycDocument(id, kycId, kind);
    auditRead(req, AuditActions.CUSTOMER_DOCUMENT_ACCESSED, "kyc_submission", kycId, {
      customerId: id,
      kind,
    });
    sendSuccess(res, data, "KYC document URL generated");
  }

  async getPaymentProof(req: Request, res: Response): Promise<void> {
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const data = await customerAccessService.getPaymentProof(id, paymentId);
    auditRead(req, AuditActions.CUSTOMER_DOCUMENT_ACCESSED, "payment_request", paymentId, {
      customerId: id,
      kind: "payment_proof",
    });
    sendSuccess(res, data, "Payment proof URL generated");
  }

  async getInvestmentProof(req: Request, res: Response): Promise<void> {
    const { id, requestId } = req.params as { id: string; requestId: string };
    const data = await customerAccessService.getInvestmentProof(id, requestId);
    auditRead(req, AuditActions.CUSTOMER_DOCUMENT_ACCESSED, "investment_request", requestId, {
      customerId: id,
      kind: "investment_payment_proof",
    });
    sendSuccess(res, data, "Investment payment proof URL generated");
  }

  async getProfitPayouts(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getProfitPayouts(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "profit_payout", id, {
      scope: "profit_payouts",
    });
    sendSuccess(res, data, "Customer profit payouts retrieved");
  }

  async getNotifications(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getNotifications(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "notification", id, { scope: "notifications" });
    sendSuccess(res, data, "Customer notifications retrieved");
  }

  async getSupportTickets(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getSupportTickets(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "support_ticket", id, { scope: "support" });
    sendSuccess(res, data, "Customer support tickets retrieved");
  }

  async getSupportTicket(req: Request, res: Response): Promise<void> {
    const { id, ticketId } = req.params as { id: string; ticketId: string };
    const data = await customerAccessService.getSupportTicket(id, ticketId);
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "support_ticket", ticketId, { customerId: id });
    sendSuccess(res, data, "Customer support ticket retrieved");
  }

  async getCertificates(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getCertificates(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "certificate", id, { scope: "certificates" });
    sendSuccess(res, data, "Customer certificates retrieved");
  }

  async getOrders(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getOrders(id, req.query as Record<string, unknown>);
    auditRead(req, AuditActions.CUSTOMER_FINANCIAL_VIEWED, "order", id, { scope: "orders" });
    sendSuccess(res, data, "Customer orders retrieved");
  }

  async getAuditTrail(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const data = await customerAccessService.getAuditTrail(
      id,
      req.query as Record<string, unknown>,
    );
    auditRead(req, AuditActions.CUSTOMER_VIEWED, "audit_log", id, { scope: "audit_trail" });
    sendSuccess(res, data, "Customer audit trail retrieved");
  }

  async updateStatus(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const body = req.body as { status: "active" | "inactive" | "suspended"; reason?: string };
    const result = await customerAccessService.updateStatus(id, body.status, body.reason);
    auditAction(req, {
      action: AuditActions.CUSTOMER_STATUS_UPDATED,
      entityType: "user",
      entityId: id,
      oldValues: { status: result.before.status },
      newValues: { status: result.after.status },
      details: { reason: result.reason },
    });
    sendSuccess(res, result.after, "Customer status updated");
  }

  async updateProfile(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const body = req.body as Record<string, unknown>;
    const result = await customerAccessService.updateProfile(id, body);
    auditAction(req, {
      action: AuditActions.CUSTOMER_PROFILE_UPDATED,
      entityType: "user",
      entityId: id,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: {
        changedFields: result.changedFields,
        reason: typeof body.reason === "string" ? body.reason : null,
      },
    });
    sendSuccess(res, result.after, "Customer profile updated");
  }

  async approveKyc(req: Request, res: Response): Promise<void> {
    const { id, kycId } = req.params as { id: string; kycId: string };
    const actor = getUser(req);
    const body = req.body as { reason?: string };
    const result = await customerAccessService.approveKyc(id, kycId, actor.userId, body.reason);
    auditAction(req, {
      action: AuditActions.CUSTOMER_KYC_DECIDED,
      entityType: "kyc_submission",
      entityId: kycId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "approved", reason: result.reason },
    });
    sendSuccess(res, result.after, "KYC submission approved");
  }

  async rejectKyc(req: Request, res: Response): Promise<void> {
    const { id, kycId } = req.params as { id: string; kycId: string };
    const actor = getUser(req);
    const body = req.body as { reason: string };
    const result = await customerAccessService.rejectKyc(id, kycId, actor.userId, body.reason);
    auditAction(req, {
      action: AuditActions.CUSTOMER_KYC_DECIDED,
      entityType: "kyc_submission",
      entityId: kycId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "rejected", reason: result.reason },
    });
    sendSuccess(res, result.after, "KYC submission rejected");
  }

  async approvePayment(req: Request, res: Response): Promise<void> {
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const actor = getUser(req);
    const body = req.body as { reason?: string };
    const result = await customerAccessService.decidePayment(
      id,
      paymentId,
      "approve",
      actor.userId,
      body.reason,
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_PAYMENT_DECIDED,
      entityType: "payment_request",
      entityId: paymentId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "approved", reason: result.reason },
    });
    sendSuccess(res, result.after, "Payment request approved");
  }

  async rejectPayment(req: Request, res: Response): Promise<void> {
    const { id, paymentId } = req.params as { id: string; paymentId: string };
    const actor = getUser(req);
    const body = req.body as { reason: string };
    const result = await customerAccessService.decidePayment(
      id,
      paymentId,
      "reject",
      actor.userId,
      body.reason,
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_PAYMENT_DECIDED,
      entityType: "payment_request",
      entityId: paymentId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "rejected", reason: result.reason },
    });
    sendSuccess(res, result.after, "Payment request rejected");
  }

  async decideInvestment(req: Request, res: Response): Promise<void> {
    const { id, requestId } = req.params as { id: string; requestId: string };
    const actor = getUser(req);
    const body = req.body as { status: string; note?: string };
    const result = await customerAccessService.decideInvestment(id, requestId, "status", actor.userId, {
      status: body.status,
      note: body.note,
    });
    auditAction(req, {
      action: AuditActions.CUSTOMER_INVESTMENT_DECIDED,
      entityType: "investment_request",
      entityId: requestId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: body.status, reason: result.reason },
    });
    sendSuccess(res, result.after, "Investment request updated");
  }

  async confirmInvestmentPayment(req: Request, res: Response): Promise<void> {
    const { id, requestId } = req.params as { id: string; requestId: string };
    const actor = getUser(req);
    const body = req.body as { note?: string };
    const result = await customerAccessService.decideInvestment(
      id,
      requestId,
      "confirm_payment",
      actor.userId,
      { note: body.note },
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_INVESTMENT_DECIDED,
      entityType: "investment_request",
      entityId: requestId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "confirm_payment", reason: result.reason },
    });
    sendSuccess(res, result.after, "Investment payment confirmed");
  }

  async rejectInvestmentPayment(req: Request, res: Response): Promise<void> {
    const { id, requestId } = req.params as { id: string; requestId: string };
    const actor = getUser(req);
    const body = req.body as { note?: string };
    const result = await customerAccessService.decideInvestment(
      id,
      requestId,
      "reject_payment",
      actor.userId,
      { note: body.note },
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_INVESTMENT_DECIDED,
      entityType: "investment_request",
      entityId: requestId,
      oldValues: result.before as unknown as Record<string, unknown>,
      newValues: result.after as unknown as Record<string, unknown>,
      details: { customerId: id, decision: "reject_payment", reason: result.reason },
    });
    sendSuccess(res, result.after, "Investment payment rejected");
  }

  async sendNotification(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const body = req.body as { title: string; message: string; type?: string; linkUrl?: string; reason?: string };
    const notification = await customerAccessService.sendNotification(id, body);
    auditAction(req, {
      action: AuditActions.CUSTOMER_NOTIFICATION_SENT,
      entityType: "notification",
      entityId: id,
      details: {
        customerId: id,
        notificationId: notification.id,
        type: notification.type,
        reason: body.reason ?? null,
      },
    });
    sendSuccess(res, notification, "Notification sent", HttpStatus.CREATED);
  }

  async replySupport(req: Request, res: Response): Promise<void> {
    const { id, ticketId } = req.params as { id: string; ticketId: string };
    const actor = getUser(req);
    const body = req.body as { message: string };
    const result = await customerAccessService.replySupportTicket(
      id,
      ticketId,
      actor.userId,
      actor.role,
      body.message,
      req,
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_SUPPORT_ACTION,
      entityType: "support_ticket",
      entityId: ticketId,
      details: { customerId: id, action: "reply" },
    });
    sendSuccess(res, result, "Support reply sent", HttpStatus.CREATED);
  }

  async changeSupportStatus(req: Request, res: Response): Promise<void> {
    const { id, ticketId } = req.params as { id: string; ticketId: string };
    const actor = getUser(req);
    const body = req.body as { status: string; reason?: string };
    const result = await customerAccessService.changeSupportStatus(
      id,
      ticketId,
      actor.userId,
      actor.role,
      body.status,
      req,
    );
    auditAction(req, {
      action: AuditActions.CUSTOMER_SUPPORT_ACTION,
      entityType: "support_ticket",
      entityId: ticketId,
      details: { customerId: id, action: "status_change", status: body.status, reason: body.reason ?? null },
    });
    sendSuccess(res, result, "Support ticket updated");
  }
}

export const customerController = new CustomerController();
