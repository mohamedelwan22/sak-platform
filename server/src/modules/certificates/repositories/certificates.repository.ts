import type { Prisma } from "@prisma/client";
import { prisma } from "../../../lib/prisma.js";
import { CERTIFICATE_SORTABLE_FIELDS } from "../constants/index.js";
import type { ICertificateRepository } from "../interfaces/index.js";
import type {
  CertificateData,
  CertificateFilters,
  CertificateStats,
  CertificateWithHolding,
  CreateCertificateInput,
  OwnershipTransferRecord,
  PaginatedCertificates,
} from "../types/index.js";

const transferSelect = {
  id: true,
  transferType: true,
  transferredQuantity: true,
  remainingQuantity: true,
  transferDate: true,
  previousOwnerId: true,
  newOwnerId: true,
  assignmentCertificateId: true,
  reference: true,
} satisfies Prisma.OwnershipTransferSelect;

const certificateSelect = {
  id: true,
  userId: true,
  holdingId: true,
  filePath: true,
  generatedAt: true,
  createdAt: true,
  updatedAt: true,
  type: true,
  status: true,
  certificateNumber: true,
  issuedAt: true,
  issuedBy: true,
  originalCertificateId: true,
  version: true,
  mimeType: true,
  sizeBytes: true,
  sha256: true,
  originalName: true,
  metadata: true,
  notes: true,
  deletedAt: true,
  holding: {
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
    },
  },
  transferAsOriginal: { orderBy: { transferDate: "desc" }, take: 1, select: transferSelect },
  transferAsAssignment: { select: transferSelect },
} satisfies Prisma.CertificateSelect;

type CertificateRow = Prisma.CertificateGetPayload<{ select: typeof certificateSelect }>;

function decimalToNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return Number(value);
}

export class CertificateRepository implements ICertificateRepository {
  async findAll(filters: CertificateFilters): Promise<PaginatedCertificates> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const skip = (page - 1) * limit;
    const where = this.buildWhereClause(filters);
    const orderBy = this.buildOrderBy(filters);

    const [data, total] = await Promise.all([
      prisma.certificate.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: certificateSelect,
      }),
      prisma.certificate.count({ where }),
    ]);

    return {
      data: data.map((row) => this.mapCertificate(row)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    };
  }

  async findById(id: string): Promise<CertificateWithHolding | null> {
    const row = await prisma.certificate.findFirst({
      where: { id, deletedAt: null },
      select: certificateSelect,
    });
    return row ? this.mapCertificate(row) : null;
  }

  async findByIdForUser(id: string, userId: string): Promise<CertificateWithHolding | null> {
    const row = await prisma.certificate.findFirst({
      where: { id, userId, deletedAt: null },
      select: certificateSelect,
    });
    return row ? this.mapCertificate(row) : null;
  }

  async findByUserIdAndHoldingId(
    userId: string,
    holdingId: string,
  ): Promise<CertificateData | null> {
    const row = await prisma.certificate.findFirst({
      where: { userId, holdingId, deletedAt: null },
      select: certificateSelect,
    });
    return row ? this.mapCertificate(row) : null;
  }

  async findActiveOwnershipByHolding(holdingId: string): Promise<CertificateWithHolding | null> {
    const row = await prisma.certificate.findFirst({
      where: {
        holdingId,
        type: "ownership",
        status: "active",
        deletedAt: null,
      },
      select: certificateSelect,
    });
    return row ? this.mapCertificate(row) : null;
  }

  async create(data: CreateCertificateInput): Promise<CertificateData> {
    const created = await prisma.certificate.create({
      data: {
        userId: data.userId,
        holdingId: data.holdingId,
        filePath: data.filePath,
        type: data.type ?? "ownership",
        status: data.status ?? "active",
        certificateNumber: data.certificateNumber ?? null,
        issuedAt: data.issuedAt ?? null,
        issuedBy: data.issuedBy ?? null,
        originalCertificateId: data.originalCertificateId ?? null,
        version: data.version ?? 1,
        mimeType: data.mimeType ?? null,
        sizeBytes: data.sizeBytes ?? null,
        sha256: data.sha256 ?? null,
        originalName: data.originalName ?? null,
        metadata: (data.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
        notes: data.notes ?? null,
      },
      select: certificateSelect,
    });
    return this.mapCertificate(created);
  }

  async updateStatus(id: string, status: string): Promise<CertificateData> {
    const updated = await prisma.certificate.update({
      where: { id },
      data: { status },
      select: certificateSelect,
    });
    return this.mapCertificate(updated);
  }

  async countForUser(userId: string): Promise<number> {
    return prisma.certificate.count({ where: { userId, deletedAt: null } });
  }

  async stats(): Promise<CertificateStats> {
    const [
      total,
      activeOwnership,
      transferred,
      assignments,
      fullTransfers,
      partialTransfers,
      recentlyIssued,
    ] = await Promise.all([
      prisma.certificate.count({ where: { deletedAt: null } }),
      prisma.certificate.count({
        where: { type: "ownership", status: "active", deletedAt: null },
      }),
      prisma.certificate.count({ where: { status: "transferred", deletedAt: null } }),
      prisma.certificate.count({ where: { type: "assignment", deletedAt: null } }),
      prisma.ownershipTransfer.count({ where: { transferType: "full" } }),
      prisma.ownershipTransfer.count({ where: { transferType: "partial" } }),
      prisma.certificate.count({
        where: {
          deletedAt: null,
          issuedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    return {
      total,
      activeOwnership,
      transferred,
      fullTransfers,
      partialTransfers,
      recentlyIssued,
      assignments,
    };
  }

  async findTransfers(filters: {
    previousOwnerId?: string;
    newOwnerId?: string;
    certificateId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: OwnershipTransferRecord[]; total: number; page: number; limit: number }> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const where: Prisma.OwnershipTransferWhereInput = {};
    if (filters.previousOwnerId) where.previousOwnerId = filters.previousOwnerId;
    if (filters.newOwnerId) where.newOwnerId = filters.newOwnerId;
    if (filters.certificateId) where.originalCertificateId = filters.certificateId;

    const [rows, total] = await Promise.all([
      prisma.ownershipTransfer.findMany({
        where,
        orderBy: { transferDate: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          previousOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
          newOwner: { select: { id: true, firstName: true, lastName: true, email: true } },
          admin: { select: { id: true, firstName: true, lastName: true, email: true } },
          land: { select: { id: true, titleEn: true, titleAr: true } },
        },
      }),
      prisma.ownershipTransfer.count({ where }),
    ]);

    return { data: rows.map(mapTransfer), total, page, limit };
  }

  private buildWhereClause(filters: CertificateFilters): Prisma.CertificateWhereInput {
    const where: Prisma.CertificateWhereInput = { deletedAt: null };
    if (filters.userId) where.userId = filters.userId;
    if (filters.investorId) where.userId = filters.investorId;
    if (filters.holdingId) where.holdingId = filters.holdingId;
    if (filters.type) where.type = filters.type;
    if (filters.status) where.status = filters.status;
    const holdingWhere: Prisma.HoldingWhereInput = {};
    if (filters.landId) holdingWhere.landId = filters.landId;
    if (filters.projectId) holdingWhere.land = { projectId: filters.projectId };
    if (filters.landId || filters.projectId) where.holding = holdingWhere;
    if (filters.search) {
      where.OR = [
        { certificateNumber: { contains: filters.search, mode: "insensitive" } },
        { notes: { contains: filters.search, mode: "insensitive" } },
        {
          user: {
            OR: [
              { firstName: { contains: filters.search, mode: "insensitive" } },
              { lastName: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } },
            ],
          },
        },
        { holding: { land: { titleEn: { contains: filters.search, mode: "insensitive" } } } },
        { holding: { land: { titleAr: { contains: filters.search, mode: "insensitive" } } } },
      ];
    }
    if (filters.dateFrom || filters.dateTo) {
      const issuedAt: Prisma.DateTimeNullableFilter = {};
      if (filters.dateFrom) issuedAt.gte = new Date(filters.dateFrom);
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(23, 59, 59, 999);
        issuedAt.lte = to;
      }
      where.issuedAt = issuedAt;
    }
    return where;
  }

  private buildOrderBy(filters: CertificateFilters): Prisma.CertificateOrderByWithRelationInput {
    const field = CERTIFICATE_SORTABLE_FIELDS.includes(
      filters.sortBy as (typeof CERTIFICATE_SORTABLE_FIELDS)[number],
    )
      ? filters.sortBy!
      : "issuedAt";
    return { [field]: filters.sortOrder ?? "desc" };
  }

  private mapCertificate(row: CertificateRow): CertificateWithHolding {
    const transferRow = row.transferAsOriginal[0] ?? row.transferAsAssignment ?? null;
    return {
      id: row.id,
      userId: row.userId,
      holdingId: row.holdingId,
      filePath: row.filePath,
      generatedAt: row.generatedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      type: row.type as CertificateWithHolding["type"],
      status: row.status as CertificateWithHolding["status"],
      certificateNumber: row.certificateNumber,
      issuedAt: row.issuedAt,
      issuedBy: row.issuedBy,
      originalCertificateId: row.originalCertificateId,
      version: row.version,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      sha256: row.sha256,
      originalName: row.originalName,
      metadata: row.metadata,
      notes: row.notes,
      deletedAt: row.deletedAt,
      canDownload: false,
      transfer: transferRow
        ? {
            id: transferRow.id,
            transferType: transferRow.transferType as "full" | "partial",
            transferredQuantity: decimalToNumber(transferRow.transferredQuantity),
            remainingQuantity: decimalToNumber(transferRow.remainingQuantity),
            transferDate: transferRow.transferDate,
            previousOwnerId: transferRow.previousOwnerId,
            newOwnerId: transferRow.newOwnerId,
            assignmentCertificateId: transferRow.assignmentCertificateId,
            reference: transferRow.reference,
          }
        : null,
      holding: {
        id: row.holding.id,
        sakOwned: decimalToNumber(row.holding.sakOwned),
        purchasePricePerSakUsd: decimalToNumber(row.holding.purchasePricePerSakUsd),
        purchaseDate: row.holding.purchaseDate,
        maturityDate: row.holding.maturityDate,
        status: row.holding.status,
        land: {
          id: row.holding.land.id,
          titleEn: row.holding.land.titleEn,
          titleAr: row.holding.land.titleAr,
          country: row.holding.land.country,
          city: row.holding.land.city,
          assetType: row.holding.land.assetType,
          areaM2: decimalToNumber(row.holding.land.areaM2),
          project: row.holding.land.project
            ? {
                id: row.holding.land.project.id,
                titleEn: row.holding.land.project.titleEn,
                titleAr: row.holding.land.project.titleAr,
              }
            : null,
        },
      },
    };
  }
}

export function mapTransfer(row: {
  id: string;
  originalCertificateId: string;
  assignmentCertificateId: string | null;
  previousOwnerId: string;
  newOwnerId: string;
  sourceHoldingId: string;
  resultingHoldingId: string | null;
  landId: string;
  transferType: string;
  transferredQuantity: unknown;
  remainingQuantity: unknown;
  transferDate: Date;
  adminId: string;
  reference: string | null;
  notes: string | null;
  createdAt: Date;
  previousOwner?: { id: string; firstName: string; lastName: string; email: string };
  newOwner?: { id: string; firstName: string; lastName: string; email: string };
  admin?: { id: string; firstName: string; lastName: string; email: string };
  land?: { id: string; titleEn: string; titleAr: string };
}): OwnershipTransferRecord {
  return {
    id: row.id,
    originalCertificateId: row.originalCertificateId,
    assignmentCertificateId: row.assignmentCertificateId,
    previousOwnerId: row.previousOwnerId,
    newOwnerId: row.newOwnerId,
    sourceHoldingId: row.sourceHoldingId,
    resultingHoldingId: row.resultingHoldingId,
    landId: row.landId,
    transferType: row.transferType as "full" | "partial",
    transferredQuantity: decimalToNumber(row.transferredQuantity),
    remainingQuantity: decimalToNumber(row.remainingQuantity),
    transferDate: row.transferDate,
    adminId: row.adminId,
    reference: row.reference,
    notes: row.notes,
    createdAt: row.createdAt,
    previousOwner: row.previousOwner,
    newOwner: row.newOwner,
    admin: row.admin,
    land: row.land,
  };
}
