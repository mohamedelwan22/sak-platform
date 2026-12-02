import fs from "node:fs/promises";
import type { Request, Response } from "express";
import { sendSuccess } from "../../../common/responses/index.js";
import type { AuthenticatedUser } from "../../auth/types/index.js";
import { auditService } from "../../audit/controllers/audit.controller.js";
import { AuditActions } from "../../audit/constants/index.js";
import { CertificateService } from "../services/certificates.service.js";
import { CertificateRepository } from "../repositories/certificates.repository.js";
import type { CertificateWithHolding } from "../types/index.js";

const certificateRepository = new CertificateRepository();
const certificateService = new CertificateService(certificateRepository);

function getUser(req: Request): AuthenticatedUser {
  return (req as unknown as Record<string, unknown>).user as AuthenticatedUser;
}

function isStaff(user: AuthenticatedUser): boolean {
  return user.role === "admin" || user.role === "super_admin";
}

/**
 * Builds a safe, header-injection-free download name. The stored certificate
 * number is admin-controlled but still stripped to an ASCII-safe slug.
 */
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
  res.setHeader("Pragma", "no-cache");
  res.send(buffer);
}

export class CertificateController {
  async findAll(req: Request, res: Response): Promise<void> {
    const user = getUser(req);
    const { page, limit, status, type, sortBy, sortOrder } = req.query as Record<
      string,
      string | undefined
    >;

    const result = await certificateService.findAll({
      userId: user.userId,
      status: status as never,
      type: type as never,
      sortBy,
      sortOrder: sortOrder as "asc" | "desc" | undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });

    sendSuccess(
      res,
      {
        data: result.data,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
          hasNextPage: result.hasNextPage,
          hasPreviousPage: result.hasPreviousPage,
        },
      },
      "Certificates retrieved",
    );
  }

  async findById(req: Request, res: Response): Promise<void> {
    const user = getUser(req);
    const { id } = req.params as { id: string };

    // Investors can only ever resolve their own rows: an unknown or foreign id
    // is reported as 404 so the endpoint cannot be used to enumerate ids.
    const certificate = isStaff(user)
      ? await certificateService.findByIdForAdmin(id)
      : await certificateService.findByIdForUser(id, user.userId);

    if (!isStaff(user)) {
      auditService.logFromRequest(req, {
        action: AuditActions.CERTIFICATE_VIEWED,
        entityType: "certificate",
        entityId: certificate.id,
        success: true,
      });
    }

    sendSuccess(res, certificate, "Certificate retrieved");
  }

  async download(req: Request, res: Response): Promise<void> {
    const user = getUser(req);
    const { id } = req.params as { id: string };

    const certificate = isStaff(user)
      ? await certificateService.findByIdForAdmin(id)
      : await certificateService.findByIdForUser(id, user.userId);

    certificateService.assertCanReadDocument(certificate, user.userId, isStaff(user));

    await streamCertificate(res, certificate, "attachment");

    auditService.logFromRequest(req, {
      action: AuditActions.CERTIFICATE_DOWNLOADED,
      entityType: "certificate",
      entityId: certificate.id,
      success: true,
    });
  }

  /**
   * Inline preview for the investor's own active certificate. Same ownership
   * and status policy as download; a transferred certificate stays invisible.
   */
  async preview(req: Request, res: Response): Promise<void> {
    const user = getUser(req);
    const { id } = req.params as { id: string };

    const certificate = isStaff(user)
      ? await certificateService.findByIdForAdmin(id)
      : await certificateService.findByIdForUser(id, user.userId);

    certificateService.assertCanReadDocument(certificate, user.userId, isStaff(user));

    await streamCertificate(res, certificate, "inline");
  }

  async count(req: Request, res: Response): Promise<void> {
    const user = getUser(req);
    const total = await certificateService.countForUser(user.userId);
    sendSuccess(res, { total }, "Certificate count retrieved");
  }
}
