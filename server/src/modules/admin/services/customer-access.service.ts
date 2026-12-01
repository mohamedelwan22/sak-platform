import { Prisma, type NotificationType } from "@prisma/client";
import { prisma } from "../../../lib/prisma.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../../lib/errors.js";
import { KycRepository } from "../../kyc/repositories/kyc.repository.js";
import { KycService } from "../../kyc/services/kyc.service.js";
import { PaymentAccountingService } from "../../payments/services/payment-accounting.service.js";
import { investmentRequestsService } from "../../investment-requests/services/investment-requests.service.js";
import { SupportService } from "../../support/services/support.service.js";
import { createNotificationIfPreferred } from "../../notifications/services/notification-preference.service.js";

const kycService = new KycService(new KycRepository());
const accountingService = new PaymentAccountingService(prisma);
const supportService = new SupportService();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NOTIFICATION_TYPES: NotificationType[] = [
  "system",
  "transaction",
  "kyc",
  "investment",
  "wallet",
  "profit",
  "affiliate",
  "security",
  "broadcast",
];

const PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "phone",
  "whatsappNumber",
  "countryCode",
  "stateCode",
  "cityName",
  "governorate",
  "streetAddress",
  "postalCode",
  "poBox",
  "fatherName",
  "nationality",
  "jobTitle",
  "employer",
  "educationLevel",
  "fieldOfStudy",
] as const;

const PROFILE_FIELD_MAX: Record<(typeof PROFILE_FIELDS)[number], number> = {
  firstName: 100,
  lastName: 100,
  phone: 30,
  whatsappNumber: 30,
  countryCode: 2,
  stateCode: 10,
  cityName: 100,
  governorate: 100,
  streetAddress: 255,
  postalCode: 20,
  poBox: 50,
  fatherName: 100,
  nationality: 100,
  jobTitle: 100,
  employer: 150,
  educationLevel: 50,
  fieldOfStudy: 100,
};

const customerSafeSelect = {
  id: true,
  accountNumber: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  avatarUrl: true,
  status: true,
  emailVerified: true,
  isLocked: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  countryCode: true,
  stateCode: true,
  cityName: true,
  whatsappNumber: true,
  whatsappSameAsPhone: true,
  telegramUsername: true,
  governorate: true,
  streetAddress: true,
  postalCode: true,
  poBox: true,
  employmentStatus: true,
  jobTitle: true,
  employer: true,
  educationLevel: true,
  fieldOfStudy: true,
  fatherName: true,
  dateOfBirth: true,
  nationality: true,
  countryCallingCode: true,
  role: { select: { name: true } },
  country: { select: { id: true, name: true, code: true, iso2: true } },
  city: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

const walletSafeSelect = {
  id: true,
  userId: true,
  balance: true,
  frozenBalance: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WalletSelect;

function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function requireUuid(value: string, label = "Customer ID"): string {
  if (!isUuid(value)) throw new ValidationError(`Invalid ${label}`);
  return value;
}

function pagination(pageRaw: unknown, limitRaw: unknown, maxLimit = 100) {
  const page = Math.max(1, Number(pageRaw) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(limitRaw) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

function envelope<T>(data: T[], total: number, page: number, limit: number) {
  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

function dateRange(fromRaw: unknown, toRaw: unknown): Prisma.DateTimeFilter | undefined {
  const from = typeof fromRaw === "string" && fromRaw ? new Date(fromRaw) : null;
  const to = typeof toRaw === "string" && toRaw ? new Date(toRaw) : null;
  if (from && Number.isNaN(from.getTime())) throw new ValidationError("Invalid from date");
  if (to && Number.isNaN(to.getTime())) throw new ValidationError("Invalid to date");
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: from } : {}),
    ...(to ? { lte: to } : {}),
  };
}

function orderBy(
  sortByRaw: unknown,
  sortOrderRaw: unknown,
  allowed: string[],
  fallback = "createdAt",
): Record<string, "asc" | "desc"> {
  const sortBy = typeof sortByRaw === "string" && allowed.includes(sortByRaw) ? sortByRaw : fallback;
  const sortOrder = sortOrderRaw === "asc" ? "asc" : "desc";
  return { [sortBy]: sortOrder };
}

function mapWallet(wallet: Prisma.WalletGetPayload<{ select: typeof walletSafeSelect }> | null) {
  if (!wallet) return null;
  const balance = toNumber(wallet.balance);
  const frozenBalance = toNumber(wallet.frozenBalance);
  return {
    ...wallet,
    balance,
    frozenBalance,
    availableBalance: Math.max(0, balance - frozenBalance),
  };
}

function safeFileNameSegments(filePath: string, bucket: string): string {
  const normalized = filePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const withoutBucket = normalized.startsWith(`${bucket}/`)
    ? normalized.slice(bucket.length + 1)
    : normalized;
  return withoutBucket
    .split("/")
    .filter(Boolean)
    .map((part) => encodeURIComponent(part))
    .join("/");
}

function adminFileUrl(bucket: string, filePath: string): string {
  return `/api/v1/admin/files/${bucket}/${safeFileNameSegments(filePath, bucket)}`;
}

function mapHolding(
  holding: {
    id: string;
    userId: string;
    landId: string;
    sakOwned: unknown;
    purchasePricePerSakUsd: unknown;
    purchaseDate: Date;
    maturityDate: Date;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    land: {
      id: string;
      titleEn: string;
      titleAr: string;
      assetType: string;
      coverImageUrl: string | null;
      country: string;
      city: string;
      areaM2: unknown;
    };
  },
  currentSakPrice: number,
) {
  const sakOwned = toNumber(holding.sakOwned);
  const purchasePricePerSakUsd = toNumber(holding.purchasePricePerSakUsd);
  const investedUsd = sakOwned * purchasePricePerSakUsd;
  return {
    id: holding.id,
    userId: holding.userId,
    landId: holding.landId,
    sakOwned,
    purchasePricePerSakUsd,
    investedUsd,
    currentValueUsd: sakOwned * currentSakPrice,
    purchaseDate: holding.purchaseDate,
    maturityDate: holding.maturityDate,
    status: holding.status,
    createdAt: holding.createdAt,
    updatedAt: holding.updatedAt,
    asset: {
      id: holding.land.id,
      titleEn: holding.land.titleEn,
      titleAr: holding.land.titleAr,
      assetType: holding.land.assetType,
      coverImageUrl: holding.land.coverImageUrl,
      country: holding.land.country,
      city: holding.land.city,
      areaM2: toNumber(holding.land.areaM2),
    },
  };
}

function mapKyc(row: {
  id: string;
  userId: string;
  documentType: string;
  status: string;
  adminNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  frontImagePath: string | null;
  backImagePath: string | null;
  selfieImagePath: string | null;
  reviewer?: { id: string; firstName: string; lastName: string; email: string } | null;
}) {
  return {
    id: row.id,
    userId: row.userId,
    documentType: row.documentType,
    status: row.status,
    adminNotes: row.adminNotes,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    documents: {
      front: Boolean(row.frontImagePath),
      back: Boolean(row.backImagePath),
      selfie: Boolean(row.selfieImagePath),
    },
    reviewer: row.reviewer
      ? {
          id: row.reviewer.id,
          name: `${row.reviewer.firstName} ${row.reviewer.lastName}`.trim(),
          email: row.reviewer.email,
        }
      : null,
  };
}

function mapPaymentRequest(row: {
  id: string;
  userId: string;
  type: string;
  amount: unknown;
  currency: string;
  status: string;
  method: string;
  adminNotes: string | null;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  processedAt: Date | null;
  rateUsedAtRequest: unknown;
  rateUsedAtApproval: unknown;
  sakAmount: unknown;
  orderId: string | null;
  proofPath: string | null;
  createdAt: Date;
  updatedAt: Date;
  reviewer?: { id: string; firstName: string; lastName: string; email: string } | null;
  paymentMethod?: { id: string; type: string } | null;
}) {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type,
    amount: toNumber(row.amount),
    currency: row.currency,
    status: row.status,
    method: row.method,
    adminNotes: row.adminNotes,
    rejectionReason: row.rejectionReason,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt,
    processedAt: row.processedAt,
    rateUsedAtRequest: row.rateUsedAtRequest == null ? null : toNumber(row.rateUsedAtRequest),
    rateUsedAtApproval:
      row.rateUsedAtApproval == null ? null : toNumber(row.rateUsedAtApproval),
    sakAmount: row.sakAmount == null ? null : toNumber(row.sakAmount),
    orderId: row.orderId,
    hasProof: Boolean(row.proofPath),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    reviewer: row.reviewer
      ? {
          id: row.reviewer.id,
          name: `${row.reviewer.firstName} ${row.reviewer.lastName}`.trim(),
          email: row.reviewer.email,
        }
      : null,
    paymentMethod: row.paymentMethod,
  };
}

function mapInvestmentRequest(row: {
  id: string;
  userId: string;
  landId: string;
  brokerId: string | null;
  amountUsd: unknown;
  units: unknown;
  unitPriceSakSnapshot: unknown;
  source: string;
  status: string;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentProofPath: string | null;
  paymentProofUploadedAt: Date | null;
  paymentReviewedBy: string | null;
  paymentReviewedAt: Date | null;
  paymentNote: string | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  land: {
    id: string;
    titleEn: string;
    titleAr: string;
    coverImageUrl: string | null;
    country: string;
    city: string;
  };
  broker?: { id: string; displayName: string; company: string | null } | null;
}) {
  return {
    id: row.id,
    userId: row.userId,
    landId: row.landId,
    brokerId: row.brokerId,
    amountUsd: toNumber(row.amountUsd),
    units: row.units == null ? null : toNumber(row.units),
    unitPriceSakSnapshot:
      row.unitPriceSakSnapshot == null ? null : toNumber(row.unitPriceSakSnapshot),
    source: row.source,
    status: row.status,
    reviewNote: row.reviewNote,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt,
    paymentStatus: row.paymentStatus,
    paymentMethod: row.paymentMethod,
    hasPaymentProof: Boolean(row.paymentProofPath),
    paymentProofUploadedAt: row.paymentProofUploadedAt,
    paymentReviewedBy: row.paymentReviewedBy,
    paymentReviewedAt: row.paymentReviewedAt,
    paymentNote: row.paymentNote,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    land: row.land,
    broker: row.broker ?? null,
  };
}

export class CustomerAccessService {
  async assertCustomer(customerId: string) {
    requireUuid(customerId);
    const customer = await prisma.user.findFirst({
      where: {
        id: customerId,
        deletedAt: null,
        role: { name: "investor" },
      },
      select: { id: true, email: true, firstName: true, lastName: true },
    });
    if (!customer) throw new NotFoundError("Customer not found");
    return customer;
  }

  private async currentSakPrice(): Promise<number> {
    const [gold, config] = await Promise.all([
      prisma.goldPriceHistory.findFirst({
        orderBy: { createdAt: "desc" },
        select: { gramPriceUsd: true },
      }),
      prisma.sakConfig.findFirst({
        where: { effectiveFrom: { lte: new Date() } },
        orderBy: { effectiveFrom: "desc" },
        select: { sakToGoldRatio: true },
      }),
    ]);
    if (!gold) return 0;
    return toNumber(gold.gramPriceUsd) * (config ? toNumber(config.sakToGoldRatio) : 1);
  }

  async getOverview(customerId: string) {
    await this.assertCustomer(customerId);

    const [
      customer,
      wallet,
      holdings,
      totalSak,
      profitAgg,
      depositAgg,
      withdrawalAgg,
      pendingPayments,
      pendingInvestmentRequests,
      latestKyc,
      openTickets,
      unreadNotifications,
      currentSakPrice,
    ] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: customerId }, select: customerSafeSelect }),
      prisma.wallet.findUnique({ where: { userId: customerId }, select: walletSafeSelect }),
      prisma.holding.findMany({
        where: { userId: customerId },
        select: {
          sakOwned: true,
          purchasePricePerSakUsd: true,
          status: true,
        },
      }),
      prisma.holding.aggregate({
        where: { userId: customerId },
        _sum: { sakOwned: true },
        _count: { _all: true },
      }),
      prisma.profitPayout.aggregate({
        where: { userId: customerId, status: "completed" },
        _sum: { payoutUsd: true },
      }),
      prisma.paymentRequest.aggregate({
        where: { userId: customerId, type: "deposit", status: "approved" },
        _sum: { amount: true },
      }),
      prisma.paymentRequest.aggregate({
        where: { userId: customerId, type: "withdrawal", status: "approved" },
        _sum: { amount: true },
      }),
      prisma.paymentRequest.count({ where: { userId: customerId, status: "pending" } }),
      prisma.investmentRequest.count({
        where: { userId: customerId, status: { in: ["submitted", "under_review"] } },
      }),
      prisma.kycSubmission.findFirst({
        where: { userId: customerId },
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, reviewedAt: true, createdAt: true },
      }),
      prisma.supportTicket.count({
        where: { userId: customerId, status: { in: ["open", "in_progress", "waiting_for_investor"] } },
      }),
      prisma.notification.count({ where: { userId: customerId, isRead: false } }),
      this.currentSakPrice(),
    ]);

    const totalInvestedUsd = holdings.reduce(
      (sum, holding) =>
        sum + toNumber(holding.sakOwned) * toNumber(holding.purchasePricePerSakUsd),
      0,
    );
    const totalSakOwned = toNumber(totalSak._sum.sakOwned);
    const mappedWallet = mapWallet(wallet);

    return {
      customer: {
        ...customer,
        name: `${customer.firstName} ${customer.lastName}`.trim(),
      },
      wallet: mappedWallet,
      financials: {
        walletBalance: mappedWallet?.balance ?? 0,
        availableBalance: mappedWallet?.availableBalance ?? 0,
        frozenBalance: mappedWallet?.frozenBalance ?? 0,
        totalInvestedUsd,
        totalSakOwned,
        currentSakPrice,
        portfolioValueUsd: totalSakOwned * currentSakPrice,
        totalDepositsUsd: toNumber(depositAgg._sum.amount),
        totalWithdrawalsUsd: toNumber(withdrawalAgg._sum.amount),
        totalProfitReceivedUsd: toNumber(profitAgg._sum.payoutUsd),
        pendingPayments,
        pendingInvestmentRequests,
        holdingsCount: totalSak._count._all,
        openSupportTickets: openTickets,
        unreadNotifications,
      },
      kyc: latestKyc
        ? {
            status: latestKyc.status,
            submissionId: latestKyc.id,
            submittedAt: latestKyc.createdAt,
            reviewedAt: latestKyc.reviewedAt,
          }
        : {
            status: "not_submitted",
            submissionId: null,
            submittedAt: null,
            reviewedAt: null,
          },
    };
  }

  async getWallet(customerId: string) {
    await this.assertCustomer(customerId);
    const wallet = await prisma.wallet.findUnique({
      where: { userId: customerId },
      select: walletSafeSelect,
    });
    return { wallet: mapWallet(wallet) };
  }

  async getHoldings(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.HoldingWhereInput = { userId: customerId };
    if (typeof query.status === "string" && query.status) where.status = query.status;

    const [total, rows, currentSakPrice] = await Promise.all([
      prisma.holding.count({ where }),
      prisma.holding.findMany({
        where,
        include: {
          land: {
            select: {
              id: true,
              titleEn: true,
              titleAr: true,
              assetType: true,
              coverImageUrl: true,
              country: true,
              city: true,
              areaM2: true,
            },
          },
        },
        orderBy: orderBy(query.sortBy, query.sortOrder, [
          "createdAt",
          "purchaseDate",
          "maturityDate",
          "sakOwned",
          "purchasePricePerSakUsd",
        ]),
        skip,
        take: limit,
      }),
      this.currentSakPrice(),
    ]);

    return envelope(
      rows.map((holding) => mapHolding(holding, currentSakPrice)),
      total,
      page,
      limit,
    );
  }

  async getTransactions(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const wallet = await prisma.wallet.findUnique({
      where: { userId: customerId },
      select: { id: true },
    });
    if (!wallet) return envelope([], 0, 1, Math.min(100, Math.max(1, Number(query.limit) || 20)));
    const { page, limit, skip } = pagination(query.page, query.limit);

    const where: Prisma.TransactionWhereInput = { walletId: wallet.id };
    if (typeof query.type === "string" && query.type) where.type = query.type as never;
    if (typeof query.status === "string" && query.status) where.status = query.status as never;
    const createdAt = dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [total, rows] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy: { createdAt: query.sortOrder === "asc" ? "asc" : "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          walletId: true,
          type: true,
          amount: true,
          status: true,
          description: true,
          referenceId: true,
          rejectionReason: true,
          approvedAt: true,
          direction: true,
          unit: true,
          usdAmount: true,
          sakAmount: true,
          pricePerSakUsd: true,
          feesUsd: true,
          feesSak: true,
          paymentRequestId: true,
          holdingId: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    return envelope(
      rows.map((row) => ({
        ...row,
        amount: toNumber(row.amount),
        usdAmount: row.usdAmount == null ? null : toNumber(row.usdAmount),
        sakAmount: row.sakAmount == null ? null : toNumber(row.sakAmount),
        pricePerSakUsd: row.pricePerSakUsd == null ? null : toNumber(row.pricePerSakUsd),
        feesUsd: row.feesUsd == null ? null : toNumber(row.feesUsd),
        feesSak: row.feesSak == null ? null : toNumber(row.feesSak),
      })),
      total,
      page,
      limit,
    );
  }

  async getPaymentRequests(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.PaymentRequestWhereInput = { userId: customerId };
    if (typeof query.type === "string" && query.type) where.type = query.type;
    if (typeof query.status === "string" && query.status) where.status = query.status;
    const createdAt = dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [total, rows] = await Promise.all([
      prisma.paymentRequest.count({ where }),
      prisma.paymentRequest.findMany({
        where,
        orderBy: { createdAt: query.sortOrder === "asc" ? "asc" : "desc" },
        skip,
        take: limit,
        include: {
          reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
          paymentMethod: { select: { id: true, type: true } },
        },
      }),
    ]);

    return envelope(
      rows.map((row) => mapPaymentRequest(row)),
      total,
      page,
      limit,
    );
  }

  async getInvestmentRequests(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.InvestmentRequestWhereInput = { userId: customerId };
    if (typeof query.status === "string" && query.status) where.status = query.status;
    if (typeof query.paymentStatus === "string" && query.paymentStatus) {
      where.paymentStatus = query.paymentStatus;
    }

    const [total, rows] = await Promise.all([
      prisma.investmentRequest.count({ where }),
      prisma.investmentRequest.findMany({
        where,
        orderBy: { createdAt: query.sortOrder === "asc" ? "asc" : "desc" },
        skip,
        take: limit,
        include: {
          land: {
            select: {
              id: true,
              titleEn: true,
              titleAr: true,
              coverImageUrl: true,
              country: true,
              city: true,
            },
          },
          broker: { select: { id: true, displayName: true, company: true } },
        },
      }),
    ]);

    return envelope(
      rows.map((row) => mapInvestmentRequest(row)),
      total,
      page,
      limit,
    );
  }

  async getKyc(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.KycSubmissionWhereInput = { userId: customerId };
    if (typeof query.status === "string" && query.status) where.status = query.status;

    const [total, rows] = await Promise.all([
      prisma.kycSubmission.count({ where }),
      prisma.kycSubmission.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    return envelope(
      rows.map((row) => mapKyc(row)),
      total,
      page,
      limit,
    );
  }

  async getKycDocument(customerId: string, kycId: string, kind: string) {
    await this.assertCustomer(customerId);
    requireUuid(kycId, "KYC submission ID");
    if (!["front", "back", "selfie"].includes(kind)) {
      throw new ValidationError("Invalid document type");
    }
    const submission = await prisma.kycSubmission.findFirst({
      where: { id: kycId, userId: customerId },
      select: { frontImagePath: true, backImagePath: true, selfieImagePath: true },
    });
    if (!submission) throw new NotFoundError("KYC submission not found");
    const filePath =
      kind === "front"
        ? submission.frontImagePath
        : kind === "back"
          ? submission.backImagePath
          : submission.selfieImagePath;
    if (!filePath) throw new NotFoundError("Document not found");
    return { url: adminFileUrl("kyc", filePath), kind };
  }

  async getPaymentProof(customerId: string, paymentId: string) {
    await this.assertCustomer(customerId);
    requireUuid(paymentId, "Payment request ID");
    const request = await prisma.paymentRequest.findFirst({
      where: { id: paymentId, userId: customerId },
      select: { proofPath: true },
    });
    if (!request) throw new NotFoundError("Payment request not found");
    if (!request.proofPath) throw new NotFoundError("Payment proof not found");
    return { url: adminFileUrl("payments", request.proofPath) };
  }

  async getInvestmentProof(customerId: string, requestId: string) {
    await this.assertCustomer(customerId);
    requireUuid(requestId, "Investment request ID");
    const request = await prisma.investmentRequest.findFirst({
      where: { id: requestId, userId: customerId },
      select: { paymentProofPath: true },
    });
    if (!request) throw new NotFoundError("Investment request not found");
    if (!request.paymentProofPath) throw new NotFoundError("Payment proof not found");
    return { url: adminFileUrl("payments", request.paymentProofPath) };
  }

  async getProfitPayouts(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.ProfitPayoutWhereInput = { userId: customerId };
    if (typeof query.status === "string" && query.status) where.status = query.status as never;
    const createdAt = dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [total, rows] = await Promise.all([
      prisma.profitPayout.count({ where }),
      prisma.profitPayout.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          distribution: {
            select: {
              id: true,
              totalProfitUsd: true,
              periodStart: true,
              periodEnd: true,
              distributedAt: true,
              land: {
                select: {
                  id: true,
                  titleEn: true,
                  titleAr: true,
                  coverImageUrl: true,
                  country: true,
                  city: true,
                },
              },
            },
          },
          holding: { select: { id: true, sakOwned: true, status: true } },
        },
      }),
    ]);

    return envelope(
      rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        distributionId: row.distributionId,
        holdingId: row.holdingId,
        ownershipPercent: toNumber(row.ownershipPercent),
        payoutUsd: toNumber(row.payoutUsd),
        payoutSak: toNumber(row.payoutSak),
        status: row.status,
        createdAt: row.createdAt,
        distribution: {
          ...row.distribution,
          totalProfitUsd: toNumber(row.distribution.totalProfitUsd),
        },
        holding: {
          ...row.holding,
          sakOwned: toNumber(row.holding.sakOwned),
        },
      })),
      total,
      page,
      limit,
    );
  }

  async getNotifications(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.NotificationWhereInput = { userId: customerId };
    if (typeof query.type === "string" && query.type) where.type = query.type as never;
    if (query.isRead === "true") where.isRead = true;
    if (query.isRead === "false") where.isRead = false;

    const [total, rows] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          userId: true,
          title: true,
          titleEn: true,
          message: true,
          messageEn: true,
          linkUrl: true,
          type: true,
          isRead: true,
          readAt: true,
          createdAt: true,
        },
      }),
    ]);

    return envelope(rows, total, page, limit);
  }

  async getSupportTickets(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit } = pagination(query.page, query.limit, 50);
    const result = await supportService.listTickets({
      scopeUserId: customerId,
      status: typeof query.status === "string" ? (query.status as never) : undefined,
      priority: typeof query.priority === "string" ? (query.priority as never) : undefined,
      category: typeof query.category === "string" ? (query.category as never) : undefined,
      search: typeof query.search === "string" ? query.search : undefined,
      page,
      limit,
    });
    return envelope(result.data, result.total, result.page, result.limit);
  }

  async getSupportTicket(customerId: string, ticketId: string) {
    await this.assertCustomer(customerId);
    requireUuid(ticketId, "Support ticket ID");
    const ticket = await prisma.supportTicket.findFirst({
      where: { id: ticketId, userId: customerId },
      select: { id: true },
    });
    if (!ticket) throw new NotFoundError("Support ticket not found");
    return supportService.getTicket(ticketId, { userId: customerId, isStaff: true });
  }

  async getCertificates(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.CertificateWhereInput = { userId: customerId };
    const [total, rows] = await Promise.all([
      prisma.certificate.count({ where }),
      prisma.certificate.findMany({
        where,
        orderBy: { generatedAt: "desc" },
        skip,
        take: limit,
        include: {
          holding: {
            select: {
              id: true,
              sakOwned: true,
              status: true,
              land: { select: { id: true, titleEn: true, titleAr: true } },
            },
          },
        },
      }),
    ]);
    return envelope(
      rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        holdingId: row.holdingId,
        generatedAt: row.generatedAt,
        createdAt: row.createdAt,
        downloadUrl: adminFileUrl("certificates", row.filePath),
        holding: {
          ...row.holding,
          sakOwned: toNumber(row.holding.sakOwned),
        },
      })),
      total,
      page,
      limit,
    );
  }

  async getOrders(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.OrderWhereInput = { userId: customerId };
    if (typeof query.status === "string" && query.status) where.status = query.status as never;
    if (typeof query.type === "string" && query.type) where.type = query.type as never;

    const [total, rows] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          land: { select: { id: true, titleEn: true, titleAr: true, coverImageUrl: true } },
          paymentRequest: { select: { id: true, status: true, type: true } },
        },
      }),
    ]);

    return envelope(
      rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        landId: row.landId,
        walletId: row.walletId,
        holdingId: row.holdingId,
        type: row.type,
        status: row.status,
        direction: row.direction,
        sakQuantity: toNumber(row.sakQuantity),
        unitPriceUsd: toNumber(row.unitPriceUsd),
        subtotalUsd: toNumber(row.subtotalUsd),
        feeSak: toNumber(row.feeSak),
        feeUsd: toNumber(row.feeUsd),
        totalUsd: toNumber(row.totalUsd),
        completedAt: row.completedAt,
        cancelledAt: row.cancelledAt,
        rejectionReason: row.rejectionReason,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        land: row.land,
        paymentRequest: row.paymentRequest,
      })),
      total,
      page,
      limit,
    );
  }

  async getAuditTrail(customerId: string, query: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const { page, limit, skip } = pagination(query.page, query.limit);
    const where: Prisma.AuditLogWhereInput = {
      OR: [{ entityId: customerId }, { actorId: customerId }],
    };
    if (typeof query.action === "string" && query.action) where.action = query.action;
    if (typeof query.entityType === "string" && query.entityType) {
      where.entityType = query.entityType;
    }
    const createdAt = dateRange(query.from, query.to);
    if (createdAt) where.createdAt = createdAt;

    const [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          actorId: true,
          actorEmail: true,
          actorRole: true,
          action: true,
          entityType: true,
          entityId: true,
          details: true,
          oldValues: true,
          newValues: true,
          success: true,
          ipAddress: true,
          createdAt: true,
        },
      }),
    ]);

    return envelope(rows, total, page, limit);
  }

  async updateStatus(
    customerId: string,
    status: "active" | "inactive" | "suspended",
    reason?: string,
  ) {
    const before = await prisma.user.findFirst({
      where: { id: customerId, deletedAt: null, role: { name: "investor" } },
      select: { id: true, status: true },
    });
    if (!before) throw new NotFoundError("Customer not found");
    if (before.status === status) throw new ConflictError("Customer already has this status");

    const after = await prisma.user.update({
      where: { id: customerId },
      data: { status },
      select: { id: true, status: true, updatedAt: true },
    });
    return { before, after, reason: reason ?? null };
  }

  async updateProfile(customerId: string, patch: Record<string, unknown>) {
    await this.assertCustomer(customerId);
    const keys = Object.keys(patch).filter((key) => key !== "reason");
    if (keys.length === 0) throw new ValidationError("No profile fields supplied");
    const unknown = keys.filter((key) => !(PROFILE_FIELDS as readonly string[]).includes(key));
    if (unknown.length > 0) {
      throw new ValidationError("Unsupported profile fields", {
        fields: unknown.join(", "),
      });
    }

    const data: Record<string, string | null> = {};
    for (const key of keys as (typeof PROFILE_FIELDS)[number][]) {
      const raw = patch[key];
      if (raw === null) {
        data[key] = null;
        continue;
      }
      if (typeof raw !== "string") {
        throw new ValidationError(`${key} must be a string`);
      }
      const value = raw.trim();
      if (value.length > PROFILE_FIELD_MAX[key]) {
        throw new ValidationError(`${key} is too long`);
      }
      data[key] = value || null;
    }

    const before = await prisma.user.findUniqueOrThrow({
      where: { id: customerId },
      select: customerSafeSelect,
    });
    const after = await prisma.user.update({
      where: { id: customerId },
      data,
      select: customerSafeSelect,
    });
    return { before, after, changedFields: keys };
  }

  async approveKyc(customerId: string, kycId: string, actorId: string, reason?: string) {
    await this.assertCustomer(customerId);
    requireUuid(kycId, "KYC submission ID");
    const before = await prisma.kycSubmission.findFirst({
      where: { id: kycId, userId: customerId },
      select: { id: true, userId: true, status: true, adminNotes: true },
    });
    if (!before) throw new NotFoundError("KYC submission not found");

    const submission = await kycService.approve(kycId, actorId);
    await createNotificationIfPreferred(prisma, {
      userId: customerId,
      title: "تم اعتماد هويتك",
      message:
        "تمت مراجعة وثائق التحقق من الهوية واعتمادها بنجاح. يمكنك الآن الإيداع والاستثمار.",
      type: "kyc",
    });
    return { before, after: mapKyc(submission as never), reason: reason ?? null };
  }

  async rejectKyc(customerId: string, kycId: string, actorId: string, reason: string) {
    await this.assertCustomer(customerId);
    requireUuid(kycId, "KYC submission ID");
    if (!reason?.trim()) throw new ValidationError("Rejection reason is required");
    const before = await prisma.kycSubmission.findFirst({
      where: { id: kycId, userId: customerId },
      select: { id: true, userId: true, status: true, adminNotes: true },
    });
    if (!before) throw new NotFoundError("KYC submission not found");

    const submission = await kycService.reject(kycId, {
      status: "rejected",
      adminNotes: reason.trim().slice(0, 1000),
      reviewedBy: actorId,
    });
    await createNotificationIfPreferred(prisma, {
      userId: customerId,
      title: "تم رفض طلب التحقق من الهوية",
      message: `تم رفض طلب التحقق من الهوية. السبب: ${reason.trim().slice(0, 300)}`,
      type: "kyc",
    });
    return { before, after: mapKyc(submission as never), reason: reason.trim() };
  }

  async decidePayment(
    customerId: string,
    paymentId: string,
    decision: "approve" | "reject",
    actorId: string,
    reason?: string,
  ) {
    await this.assertCustomer(customerId);
    requireUuid(paymentId, "Payment request ID");
    const before = await prisma.paymentRequest.findFirst({
      where: { id: paymentId, userId: customerId },
      select: { id: true, userId: true, type: true, status: true, amount: true },
    });
    if (!before) throw new NotFoundError("Payment request not found");
    if (decision === "reject" && !reason?.trim()) {
      throw new ValidationError("Rejection reason is required");
    }

    const request =
      decision === "approve"
        ? await accountingService.approvePaymentRequest(paymentId, actorId)
        : await accountingService.rejectPaymentRequest(
            paymentId,
            actorId,
            reason?.trim() ?? null,
          );
    return {
      before: { ...before, amount: toNumber(before.amount) },
      after: mapPaymentRequest(request as never),
      reason: reason?.trim() ?? null,
    };
  }

  async decideInvestment(
    customerId: string,
    requestId: string,
    decision: "status" | "confirm_payment" | "reject_payment",
    actorId: string,
    payload: { status?: string; note?: string },
  ) {
    await this.assertCustomer(customerId);
    requireUuid(requestId, "Investment request ID");
    const before = await prisma.investmentRequest.findFirst({
      where: { id: requestId, userId: customerId },
      select: { id: true, userId: true, status: true, paymentStatus: true },
    });
    if (!before) throw new NotFoundError("Investment request not found");

    let updated;
    if (decision === "confirm_payment") {
      updated = await investmentRequestsService.confirmPayment(
        "admin",
        actorId,
        requestId,
        payload.note,
      );
    } else if (decision === "reject_payment") {
      updated = await investmentRequestsService.rejectPayment(
        "admin",
        actorId,
        requestId,
        payload.note,
      );
    } else {
      if (!payload.status) throw new ValidationError("Status is required");
      updated = await investmentRequestsService.transition("admin", actorId, requestId, {
        status: payload.status,
        note: payload.note,
      });
    }
    return { before, after: mapInvestmentRequest(updated as never), reason: payload.note ?? null };
  }

  async sendNotification(
    customerId: string,
    input: { title: string; message: string; type?: string; linkUrl?: string },
  ) {
    await this.assertCustomer(customerId);
    const title = input.title?.trim();
    const message = input.message?.trim();
    if (!title || title.length > 255) throw new ValidationError("Title is required (max 255)");
    if (!message) throw new ValidationError("Message is required");
    const type = (input.type ?? "system") as NotificationType;
    if (!NOTIFICATION_TYPES.includes(type)) throw new ValidationError("Invalid notification type");

    const notification = await createNotificationIfPreferred(prisma, {
      userId: customerId,
      title,
      message,
      type,
      linkUrl: input.linkUrl,
    });
    if (!notification) {
      throw new ConflictError("Customer has disabled this notification type");
    }
    return notification;
  }

  async replySupportTicket(
    customerId: string,
    ticketId: string,
    actorId: string,
    actorRole: string,
    message: string,
    auditReq: Parameters<typeof supportService.replyToTicket>[1],
  ) {
    await this.assertCustomer(customerId);
    requireUuid(ticketId, "Support ticket ID");
    const ticket = await prisma.supportTicket.findFirst({
      where: { id: ticketId, userId: customerId },
      select: { id: true },
    });
    if (!ticket) throw new NotFoundError("Support ticket not found");

    return supportService.replyToTicket(
      {
        senderId: actorId,
        senderRole: actorRole,
        ticketId,
        message,
      },
      auditReq,
    );
  }

  async changeSupportStatus(
    customerId: string,
    ticketId: string,
    actorId: string,
    actorRole: string,
    status: string,
    auditReq: Parameters<typeof supportService.changeStatus>[3],
  ) {
    await this.assertCustomer(customerId);
    requireUuid(ticketId, "Support ticket ID");
    const ticket = await prisma.supportTicket.findFirst({
      where: { id: ticketId, userId: customerId },
      select: { id: true, status: true },
    });
    if (!ticket) throw new NotFoundError("Support ticket not found");
    if (ticket.status === status) {
      return supportService.getTicket(ticketId, { userId: customerId, isStaff: true });
    }

    return supportService.changeStatus(
      ticketId,
      { userId: actorId, role: actorRole },
      status as never,
      auditReq,
    );
  }
}

export const customerAccessService = new CustomerAccessService();
