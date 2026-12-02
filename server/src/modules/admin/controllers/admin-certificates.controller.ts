import fs from "node:fs/promises";
import type { Request, Response } from "express";
import { sendSuccess } from "../../../common/responses/index.js";
import type { AuthenticatedUser } from "../../auth/types/index.js";
import { auditService } from "../../audit/controllers/audit.controller.js";
import { AuditActions } from "../../audit/constants/index.js";
import { ValidationError } from "../../../lib/errors.js";
import { CertificateService } from "../../certificates/services/certificates.service.js";
import { CertificateRepository } from "../../certificates/repositories/certificates.repository.js";
import type { CertificateWithHolding } from "../../certificates/types/index.js";
import { adminCertificateService } from "../services/admin-certificates.service.js";

const certificateRepository = new CertificateRepository();
const certificateService = new CertificateService(certificateRepository);

function getUser(req: Request): AuthenticatedUser {
  return (req as unknown as Record<string, unknown>).user as AuthenticatedUser;
}

function audit(
  req: Request,
  input: {
    action: string;
    entityType?: string;
    entityId?: string | null;
    oldValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    details?: Record<string, unknown> | null;
    success?: boolean;
    errorMessage?: string | null;
  },
): void {
  auditService.logFromRequest(req, {
    action: input.action,
    entityType: input.entityType ?? "certificate",
    entityId: input.entityId ?? null,
    oldValues: input.oldValues ?? null,
    newValues: input.newValues ?? null,
    details: input.details ?? null,
    success: input.success ?? true,
    errorMessage: input.errorMessage ?? null,
  });
}

function safeDownloadName(certificate: CertificateWithHolding): string {
  const base = (certificate.certificateNumber ?? certificate.id)
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `certificate-${base || certificate.id}.pdf`;
}

async function streamCertificate(
  res: Response,
  certificate: CertificateWithHolding,
  disposition: "attachment" | "inline",
): Promise<void> {
  const filePath = certificateService.getFilePath(certificate.filePath);
  const buffer = await fs.readFile(filePath);
  res.setHeader("Content-Type", certificate.mimeType ?? "application/pdf");
  res.setHeader("Content-Length", buffer.byteLength);
  res.setHeader(
    "Content-Disposition",
    `${disposition}; filename="${safeDownloadName(certificate)}"`,
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.send(buffer);
}

function paginationMeta(total: number, page: number, limit: number) {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
    hasNextPage: page * limit < total,
    hasPreviousPage: page > 1,
  };
}

export class AdminCertificateController {
  async list(req: Request, res: Response): Promise<void> {
    const query = req.query as Record<string, string | undefined>;
    const page = query.page ? parseInt(query.page, 10) : 1;
    const limit = query.limit ? parseInt(query.limit, 10) : 20;

    const result = await adminCertificateService.list({
      page,
      limit,
      search: query.search,
      investorId: query.investorId,
      landId: query.landId,
      projectId: query.projectId,
      status: query.status as never,
      type: query.type as never,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder as "asc" | "desc" | undefined,
    });

    sendSuccess(
      res,
      { data: result.data, pagination: paginationMeta(result.total, result.page, result.limit) },
      "Certificates retrieved",
    );
  }

  async stats(_req: Request, res: Response): Promise<void> {
    const stats = await adminCertificateService.stats();
    sendSuccess(res, stats, "Certificate statistics retrieved");
  }

  async get(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const certificate = await adminCertificateService.get(id);
    sendSuccess(res, certificate, "Certificate retrieved");
  }

  async download(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const certificate = await adminCertificateService.get(id);
    await streamCertificate(res, certificate, "attachment");
    audit(req, {
      action: AuditActions.CERTIFICATE_DOWNLOADED,
      entityId: certificate.id,
      details: { scope: "admin" },
    });
  }

  async preview(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const certificate = await adminCertificateService.get(id);
    await streamCertificate(res, certificate, "inline");
  }

  async issue(req: Request, res: Response): Promise<void> {
    const actor = getUser(req);
    const body = req.body as Record<string, string | undefined>;
    const file = req.file as Express.Multer.File | undefined;

    const certificate = await adminCertificateService.issue(
      {
        holdingId: body.holdingId as string,
        certificateNumber: body.certificateNumber,
        issuedAt: body.issuedAt ? new Date(body.issuedAt) : undefined,
        notes: body.notes,
        reference: body.reference,
      },
      { buffer: file?.buffer, size: file?.size, originalname: file?.originalname },
      actor,
    );

    audit(req, {
      action: AuditActions.CERTIFICATE_ISSUED,
      entityId: certificate.id,
      newValues: {
        certificateNumber: certificate.certificateNumber,
        investorId: certificate.userId,
        holdingId: certificate.holdingId,
        type: certificate.type,
      },
    });

    sendSuccess(res, certificate, "Certificate issued", 201);
  }

  async transfer(req: Request, res: Response): Promise<void> {
    const actor = getUser(req);
    const { id } = req.params as { id: string };
    const body = req.body as Record<string, string | undefined>;
    const file = req.file as Express.Multer.File | undefined;

    if (!file?.buffer) {
      throw new ValidationError("The signed assignment certificate is required for a transfer");
    }

    const result = await adminCertificateService.transfer(
      id,
      {
        newOwnerId: body.newOwnerId as string,
        transferType: body.transferType as "full" | "partial",
        quantity: body.quantity ? Number(body.quantity) : undefined,
        transferDate: body.transferDate ? new Date(body.transferDate) : undefined,
        reference: body.reference,
        notes: body.notes,
        idempotencyKey: body.idempotencyKey as string,
        assignmentNumber: body.assignmentNumber,
      },
      { buffer: file.buffer, size: file.size, originalname: file.originalname },
      actor,
    );

    audit(req, {
      action: AuditActions.CERTIFICATE_TRANSFER_COMPLETED,
      entityId: id,
      newValues: {
        transferId: result.transfer.id,
        transferType: result.transfer.transferType,
        transferredQuantity: result.transfer.transferredQuantity,
        remainingQuantity: result.transfer.remainingQuantity,
        previousOwnerId: result.transfer.previousOwnerId,
        newOwnerId: result.transfer.newOwnerId,
        assignmentCertificateId: result.transfer.assignmentCertificateId,
      },
    });

    sendSuccess(res, result, "Ownership transfer recorded", 201);
  }

  async uploadAssignment(req: Request, res: Response): Promise<void> {
    const actor = getUser(req);
    const { id } = req.params as { id: string };
    const body = req.body as Record<string, string | undefined>;
    const file = req.file as Express.Multer.File | undefined;

    const certificate = await adminCertificateService.uploadAssignment(
      id,
      { reference: body.reference, notes: body.notes, assignmentNumber: body.assignmentNumber },
      { buffer: file?.buffer, size: file?.size, originalname: file?.originalname },
      actor,
    );

    audit(req, {
      action: AuditActions.CERTIFICATE_ASSIGNMENT_UPLOADED,
      entityId: certificate.id,
      newValues: {
        originalCertificateId: id,
        certificateNumber: certificate.certificateNumber,
        newOwnerId: certificate.userId,
      },
    });

    sendSuccess(res, certificate, "Assignment certificate uploaded", 201);
  }

  async changeStatus(req: Request, res: Response): Promise<void> {
    const { id } = req.params as { id: string };
    const { status, reason } = req.body as { status: never; reason: string };

    const before = await adminCertificateService.get(id);
    const certificate = await adminCertificateService.changeStatus(id, status, reason);

    audit(req, {
      action: AuditActions.CERTIFICATE_STATUS_CHANGED,
      entityId: id,
      oldValues: { status: before.status },
      newValues: { status: certificate.status, reason },
    });

    sendSuccess(res, certificate, "Certificate status updated");
  }

  async eligibleHoldings(req: Request, res: Response): Promise<void> {
    const { investorId } = req.query as { investorId: string };
    const holdings = await adminCertificateService.eligibleHoldings(investorId);
    sendSuccess(res, holdings, "Eligible holdings retrieved");
  }

  async searchRecipients(req: Request, res: Response): Promise<void> {
    const { search, limit } = req.query as { search?: string; limit?: string };
    const recipients = await adminCertificateService.searchRecipients(
      search,
      limit ? parseInt(limit, 10) : 20,
    );
    sendSuccess(res, recipients, "Recipients retrieved");
  }

  async listTransfers(req: Request, res: Response): Promise<void> {
    const query = req.query as Record<string, string | undefined>;
    const result = await adminCertificateService.listTransfers({
      investorId: query.investorId,
      certificateId: query.certificateId,
      page: query.page ? parseInt(query.page, 10) : 1,
      limit: query.limit ? parseInt(query.limit, 10) : 20,
    });
    sendSuccess(
      res,
      {
        data: result.data,
        pagination: paginationMeta(result.total, result.page, result.limit),
      },
      "Ownership transfers retrieved",
    );
  }
}
