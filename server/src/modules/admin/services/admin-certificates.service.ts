import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../../lib/prisma.js";
import { ConflictError, NotFoundError, ValidationError } from "../../../lib/errors.js";
import { LocalStorageService } from "../../../services/storage/local-storage.service.js";
import {
  CERTIFICATE_DOWNLOADABLE_STATUSES,
  type CertificateStatus,
} from "../../certificates/constants/index.js";
import { inspectCertificateFile } from "../../certificates/services/certificate-file.service.js";
import {
  CertificateRepository,
  mapTransfer,
} from "../../certificates/repositories/certificates.repository.js";
import type {
  CertificateFilters,
  CertificateWithHolding,
  EligibleHolding,
  OwnershipTransferRecord,
  PaginatedCertificates,
} from "../../certificates/types/index.js";

const storageService = new LocalStorageService();
const certificateRepository = new CertificateRepository();

const CERTIFICATE_SUBFOLDER = "certificates";

type AdminActor = { userId: string; email: string; role: string };

interface TransferInput {
  newOwnerId: string;
  transferType: "full" | "partial";
  quantity?: number;
  transferDate?: Date;
  reference?: string;
  notes?: string;
  idempotencyKey: string;
  assignmentNumber?: string;
}

interface UploadFileInput {
  buffer?: Buffer;
  size?: number;
  originalname?: string;
}

function decimalToNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

function generateCertificateNumber(prefix: "OWN" | "ASG"): string {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `SAK-${prefix}-${year}-${rand}`;
}

async function uniqueCertificateNumber(prefix: "OWN" | "ASG"): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = generateCertificateNumber(prefix);
    const existing = await prisma.certificate.findUnique({
      where: { certificateNumber: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new ConflictError("Could not allocate a unique certificate number");
}

/**
 * Persists a validated certificate document and returns the metadata that must
 * be recorded alongside it. The original filename is never used for storage.
 */
async function persistDocument(file: UploadFileInput) {
  const inspected = inspectCertificateFile(file);
  const uploaded = await storageService.uploadBuffer(
    file.buffer as Buffer,
    CERTIFICATE_SUBFOLDER,
    inspected.extension,
  );
  return { inspected, uploaded };
}

async function removeQuietly(relativePath: string): Promise<void> {
  try {
    await storageService.delete(relativePath);
  } catch {
    // Orphan cleanup is best-effort; the DB record is the source of truth.
  }
}

interface LockedHolding {
  id: string;
  user_id: string;
  land_id: string;
  sak_owned: unknown;
  purchase_price_per_sak_usd: unknown;
  purchase_date: Date;
  maturity_date: Date;
  status: string;
  broker_id: string | null;
}

const transferInclude = {
  previousOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
  newOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
  admin: { select: { id: true, firstName: true, lastName: true, email: true } },
  land: { select: { id: true, titleEn: true, titleAr: true } },
} satisfies Prisma.OwnershipTransferInclude;

type TransferRow = Prisma.OwnershipTransferGetPayload<{ include: typeof transferInclude }>;

export class AdminCertificateService {
  async list(query: CertificateFilters): Promise<PaginatedCertificates> {
    return certificateRepository.findAll(query);
  }

  async stats() {
    return certificateRepository.stats();
  }

  async get(id: string): Promise<CertificateWithHolding> {
    const certificate = await certificateRepository.findById(id);
    if (!certificate) throw new NotFoundError("Certificate not found");
    return { ...certificate, canDownload: true };
  }

  /** Investors eligible to hold a certificate: active, non-staff, existing. */
  async assertActiveInvestor(userId: string): Promise<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  }> {
    const user = await prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        status: true,
        role: { select: { name: true } },
      },
    });
    if (!user) throw new NotFoundError("Recipient investor not found");
    if (user.status !== "active") {
      throw new ValidationError("The recipient must be an active investor");
    }
    if (user.role.name !== "investor") {
      throw new ValidationError("The recipient must be an investor account");
    }
    return { id: user.id, firstName: user.firstName, lastName: user.lastName, email: user.email };
  }

  async eligibleHoldings(investorId: string): Promise<EligibleHolding[]> {
    await this.assertActiveInvestor(investorId);

    const holdings = await prisma.holding.findMany({
      where: { userId: investorId, status: "active", sakOwned: { gt: 0 } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        sakOwned: true,
        purchasePricePerSakUsd: true,
        purchaseDate: true,
        maturityDate: true,
        status: true,
        land: {
          select: {
            id: true,
            titleEn: true,
            titleAr: true,
            country: true,
            city: true,
            assetType: true,
            areaM2: true,
            project: { select: { id: true, titleEn: true, titleAr: true } },
          },
        },
        certificates: {
          where: { type: "ownership", status: "active", deletedAt: null },
          select: { id: true },
          take: 1,
        },
      },
    });

    return holdings.map((holding) => ({
      id: holding.id,
      sakOwned: decimalToNumber(holding.sakOwned),
      purchasePricePerSakUsd: decimalToNumber(holding.purchasePricePerSakUsd),
      purchaseDate: holding.purchaseDate,
      maturityDate: holding.maturityDate,
      status: holding.status,
      land: {
        id: holding.land.id,
        titleEn: holding.land.titleEn,
        titleAr: holding.land.titleAr,
        country: holding.land.country,
        city: holding.land.city,
        assetType: holding.land.assetType,
        areaM2: decimalToNumber(holding.land.areaM2),
        project: holding.land.project,
      },
      activeCertificateId: holding.certificates[0]?.id ?? null,
    }));
  }

  async searchRecipients(search: string | undefined, limit = 20) {
    const term = search?.trim();
    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        status: "active",
        role: { name: "investor" },
        ...(term
          ? {
              OR: [
                { firstName: { contains: term, mode: "insensitive" as const } },
                { lastName: { contains: term, mode: "insensitive" as const } },
                { email: { contains: term, mode: "insensitive" as const } },
                { accountNumber: { contains: term, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 50),
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        accountNumber: true,
      },
    });
    return users;
  }

  /**
   * Issues an ownership certificate for an existing holding. The file is
   * validated by magic bytes, stored under a random server filename, and the
   * holding is re-checked so a certificate can never be attached to a foreign
   * or inactive investment.
   */
  async issue(
    input: {
      holdingId: string;
      certificateNumber?: string;
      issuedAt?: Date;
      notes?: string;
      reference?: string;
    },
    file: UploadFileInput,
    actor: AdminActor,
  ): Promise<CertificateWithHolding> {
    const holding = await prisma.holding.findFirst({
      where: { id: input.holdingId, status: "active", sakOwned: { gt: 0 } },
      select: { id: true, userId: true, landId: true },
    });
    if (!holding) {
      throw new ValidationError("The selected holding is not an active investment");
    }
    await this.assertActiveInvestor(holding.userId);

    const existing = await prisma.certificate.findFirst({
      where: {
        holdingId: holding.id,
        type: "ownership",
        status: { in: ["active", "draft"] },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictError("This holding already has an active ownership certificate");
    }

    const certificateNumber =
      input.certificateNumber?.trim() || (await uniqueCertificateNumber("OWN"));

    const { inspected, uploaded } = await persistDocument(file);

    try {
      const created = await prisma.certificate.create({
        data: {
          userId: holding.userId,
          holdingId: holding.id,
          filePath: uploaded.path,
          type: "ownership",
          status: "active",
          certificateNumber,
          issuedAt: input.issuedAt ?? new Date(),
          issuedBy: actor.userId,
          mimeType: inspected.mimeType,
          sizeBytes: inspected.sizeBytes,
          sha256: inspected.sha256,
          originalName: inspected.originalName,
          notes: input.notes ?? null,
          metadata: input.reference ? { reference: input.reference } : undefined,
        },
        select: { id: true },
      });
      return this.get(created.id);
    } catch (error) {
      await removeQuietly(uploaded.path);
      throw error;
    }
  }

  /**
   * Full or partial ownership transfer.
   *
   * Runs inside a single database transaction and takes a row-level lock on the
   * source holding (`SELECT … FOR UPDATE`) before reading its quantity, so two
   * concurrent transfers can never oversell the same units. The transfer itself
   * is idempotent through a unique client key: replaying the same request
   * returns the original record instead of moving ownership twice.
   */
  async transfer(
    certificateId: string,
    input: TransferInput,
    file: UploadFileInput,
    actor: AdminActor,
  ): Promise<{ transfer: OwnershipTransferRecord; certificate: CertificateWithHolding }> {
    const replay = await this.findTransferByIdempotencyKey(input.idempotencyKey);
    if (replay) {
      return { transfer: replay, certificate: await this.get(certificateId) };
    }

    if (input.newOwnerId === actor.userId) {
      throw new ValidationError("An administrator cannot be the recipient of a transfer");
    }
    await this.assertActiveInvestor(input.newOwnerId);

    const { inspected, uploaded } = await persistDocument(file);

    try {
      const result = await prisma.$transaction(
        async (tx) => {
          const original = await tx.certificate.findFirst({
            where: { id: certificateId, deletedAt: null },
            select: {
              id: true,
              userId: true,
              holdingId: true,
              type: true,
              status: true,
              certificateNumber: true,
            },
          });
          if (!original) throw new NotFoundError("Certificate not found");
          if (original.type !== "ownership") {
            throw new ValidationError("Only ownership certificates can be transferred");
          }
          if (original.status !== "active") {
            throw new ConflictError("Only an active certificate can be transferred");
          }
          if (original.userId === input.newOwnerId) {
            throw new ValidationError("The recipient already owns this certificate");
          }

          const locked = await tx.$queryRaw<LockedHolding[]>`
            SELECT id, user_id, land_id, sak_owned, purchase_price_per_sak_usd,
                   purchase_date, maturity_date, status, broker_id
            FROM holdings
            WHERE id = ${original.holdingId}::uuid
            FOR UPDATE
          `;
          const holding = locked[0];
          if (!holding) throw new NotFoundError("Source holding not found");
          if (holding.status !== "active") {
            throw new ConflictError("The source holding is no longer active");
          }

          const available = decimalToNumber(holding.sak_owned);
          if (available <= 0) {
            throw new ConflictError("There is no remaining ownership to transfer");
          }

          const isFull = input.transferType === "full";
          const quantity = isFull ? available : Number(input.quantity);
          if (!Number.isFinite(quantity) || quantity <= 0) {
            throw new ValidationError("Transferred quantity must be greater than zero");
          }
          if (quantity > available) {
            throw new ValidationError(
              `Transferred quantity cannot exceed the available ${available} SAK`,
            );
          }
          if (!isFull && quantity >= available) {
            throw new ValidationError(
              "A partial transfer must leave some ownership behind. Use a full transfer instead.",
            );
          }

          const remaining = isFull ? 0 : Number((available - quantity).toFixed(4));
          const effectiveType: "full" | "partial" = isFull ? "full" : "partial";

          const recipientHolding = await tx.holding.create({
            data: {
              userId: input.newOwnerId,
              landId: holding.land_id,
              brokerId: holding.broker_id,
              sakOwned: quantity,
              purchasePricePerSakUsd: String(holding.purchase_price_per_sak_usd),
              purchaseDate: holding.purchase_date,
              maturityDate: holding.maturity_date,
              status: "active",
            },
            select: { id: true },
          });

          await tx.holding.update({
            where: { id: holding.id },
            data: isFull ? { sakOwned: 0, status: "transferred" } : { sakOwned: remaining },
          });

          const assignmentNumber =
            input.assignmentNumber?.trim() || (await uniqueCertificateNumber("ASG"));

          const assignmentCertificate = await tx.certificate.create({
            data: {
              userId: input.newOwnerId,
              holdingId: recipientHolding.id,
              filePath: uploaded.path,
              type: "assignment",
              status: "active",
              certificateNumber: assignmentNumber,
              issuedAt: input.transferDate ?? new Date(),
              issuedBy: actor.userId,
              originalCertificateId: original.id,
              mimeType: inspected.mimeType,
              sizeBytes: inspected.sizeBytes,
              sha256: inspected.sha256,
              originalName: inspected.originalName,
              notes: input.notes ?? null,
              metadata: {
                transferType: effectiveType,
                transferredQuantity: quantity,
                remainingQuantity: remaining,
                reference: input.reference ?? null,
                sourceCertificateNumber: original.certificateNumber,
              },
            },
            select: { id: true },
          });

          // The previous owner keeps an active certificate for the units that
          // remain; a full transfer retires the document but preserves the row.
          await tx.certificate.update({
            where: { id: original.id },
            data: { status: isFull ? "transferred" : "active" },
          });

          const transfer = await tx.ownershipTransfer.create({
            data: {
              originalCertificateId: original.id,
              assignmentCertificateId: assignmentCertificate.id,
              previousOwnerId: original.userId,
              newOwnerId: input.newOwnerId,
              sourceHoldingId: holding.id,
              resultingHoldingId: recipientHolding.id,
              landId: holding.land_id,
              transferType: effectiveType,
              transferredQuantity: quantity,
              remainingQuantity: remaining,
              transferDate: input.transferDate ?? new Date(),
              adminId: actor.userId,
              reference: input.reference ?? null,
              notes: input.notes ?? null,
              idempotencyKey: input.idempotencyKey,
            },
            include: transferInclude,
          });

          return { transfer, assignmentCertificateId: assignmentCertificate.id };
        },
        { timeout: 20_000, maxWait: 10_000 },
      );

      return {
        transfer: mapTransfer(result.transfer as TransferRow),
        certificate: await this.get(result.assignmentCertificateId),
      };
    } catch (error) {
      await removeQuietly(uploaded.path);
      // A concurrent duplicate request may have won the unique idempotency key.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const existing = await this.findTransferByIdempotencyKey(input.idempotencyKey);
        if (existing) {
          return { transfer: existing, certificate: await this.get(certificateId) };
        }
      }
      throw error;
    }
  }

  /** Uploads the signed assignment (waiver) certificate for an existing transfer. */
  async uploadAssignment(
    certificateId: string,
    input: { reference?: string; notes?: string; assignmentNumber?: string },
    file: UploadFileInput,
    actor: AdminActor,
  ): Promise<CertificateWithHolding> {
    const original = await prisma.certificate.findFirst({
      where: { id: certificateId, deletedAt: null },
      select: { id: true, userId: true, holdingId: true, type: true, certificateNumber: true },
    });
    if (!original) throw new NotFoundError("Certificate not found");
    if (original.type !== "ownership") {
      throw new ValidationError("Assignment documents attach to ownership certificates");
    }

    const transfer = await prisma.ownershipTransfer.findFirst({
      where: { originalCertificateId: original.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        newOwnerId: true,
        resultingHoldingId: true,
        assignmentCertificateId: true,
      },
    });
    if (!transfer) {
      throw new ConflictError("Record a transfer before uploading its assignment certificate");
    }
    if (!transfer.resultingHoldingId) {
      throw new ConflictError("The transfer has no recipient holding");
    }

    const { inspected, uploaded } = await persistDocument(file);

    try {
      const certificateNumber =
        input.assignmentNumber?.trim() || (await uniqueCertificateNumber("ASG"));

      const created = await prisma.$transaction(async (tx) => {
        const certificate = await tx.certificate.create({
          data: {
            userId: transfer.newOwnerId,
            holdingId: transfer.resultingHoldingId as string,
            filePath: uploaded.path,
            type: "assignment",
            status: "active",
            certificateNumber,
            issuedAt: new Date(),
            issuedBy: actor.userId,
            originalCertificateId: original.id,
            mimeType: inspected.mimeType,
            sizeBytes: inspected.sizeBytes,
            sha256: inspected.sha256,
            originalName: inspected.originalName,
            notes: input.notes ?? null,
            metadata: { reference: input.reference ?? null },
          },
          select: { id: true },
        });

        await tx.ownershipTransfer.update({
          where: { id: transfer.id },
          data: { assignmentCertificateId: certificate.id },
        });

        return certificate;
      });

      return this.get(created.id);
    } catch (error) {
      await removeQuietly(uploaded.path);
      throw error;
    }
  }

  async changeStatus(
    certificateId: string,
    status: CertificateStatus,
    reason: string,
  ): Promise<CertificateWithHolding> {
    const certificate = await prisma.certificate.findFirst({
      where: { id: certificateId, deletedAt: null },
      select: { id: true, status: true, metadata: true },
    });
    if (!certificate) throw new NotFoundError("Certificate not found");
    if (certificate.status === status) {
      throw new ConflictError("The certificate already has this status");
    }

    const metadata =
      certificate.metadata && typeof certificate.metadata === "object"
        ? (certificate.metadata as Record<string, unknown>)
        : {};
    const history = Array.isArray(metadata.statusHistory) ? metadata.statusHistory : [];

    await prisma.certificate.update({
      where: { id: certificate.id },
      data: {
        status,
        metadata: {
          ...metadata,
          statusHistory: [
            ...history,
            { from: certificate.status, to: status, reason, at: new Date().toISOString() },
          ],
        } as Prisma.InputJsonValue,
      },
    });

    return this.get(certificate.id);
  }

  async listTransfers(query: {
    investorId?: string;
    certificateId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: OwnershipTransferRecord[]; total: number; page: number; limit: number }> {
    return certificateRepository.findTransfers({
      previousOwnerId: query.investorId,
      newOwnerId: query.investorId,
      certificateId: query.certificateId,
      page: query.page,
      limit: query.limit,
    });
  }

  private async findTransferByIdempotencyKey(
    idempotencyKey: string,
  ): Promise<OwnershipTransferRecord | null> {
    const row = await prisma.ownershipTransfer.findUnique({
      where: { idempotencyKey },
      include: transferInclude,
    });
    return row ? mapTransfer(row as TransferRow) : null;
  }

  /**
   * Confirms that a certificate document may be streamed. Staff can read any
   * non-deleted certificate; investors only their own active/superseded one.
   */
  assertCanRead(certificate: CertificateWithHolding, requesterId: string, isStaff: boolean): void {
    if (isStaff) return;
    if (certificate.userId !== requesterId) throw new NotFoundError("Certificate not found");
    if (!CERTIFICATE_DOWNLOADABLE_STATUSES.includes(certificate.status)) {
      throw new NotFoundError("Certificate document is no longer available");
    }
  }
}

export const adminCertificateService = new AdminCertificateService();
