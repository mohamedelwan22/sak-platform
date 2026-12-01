/**
 * Admin customer console integration tests.
 *
 * These tests exercise the admin-scoped `/admin/customers/:id/*` API end to
 * end: authentication, granular permission checks, object-level isolation,
 * safe serialization, pagination and audited mutations.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { prisma } from "../../lib/prisma.js";
import customerRoutes from "./routes/customer-routes.js";
import { errorHandler } from "../../middlewares/error.middleware.js";
import { generateAccessToken } from "../auth/utils/index.js";
import { AuditActions } from "../audit/constants/index.js";
import { Permissions } from "../permissions/constants/index.js";

let dbUp = false;
try {
  await prisma.$queryRaw`SELECT 1`;
  dbUp = true;
} catch {
  dbUp = false;
}

const describeDb = dbUp ? describe : describe.skip;

type ApiBody = {
  success: boolean;
  data?: any;
  error?: { code: string; message: string };
};

const CUSTOMER_PERMISSIONS = [
  Permissions.CUSTOMERS_READ,
  Permissions.CUSTOMERS_UPDATE,
  Permissions.INVESTMENTS_READ,
  Permissions.INVESTMENTS_UPDATE,
  Permissions.WALLETS_READ,
  Permissions.TRANSACTIONS_READ,
  Permissions.PAYMENTS_READ,
  Permissions.PAYMENTS_UPDATE,
  Permissions.KYC_READ,
  Permissions.KYC_UPDATE,
  Permissions.NOTIFICATIONS_READ,
  Permissions.NOTIFICATIONS_CREATE,
  Permissions.AUDIT_READ,
  Permissions.PROFIT_DISTRIBUTIONS_READ,
  Permissions.CERTIFICATES_READ,
];

function tokenFor(userId: string, role: string, email: string): string {
  return generateAccessToken({ userId, email, role, tokenVersion: 0 });
}

describeDb("Admin customer console", () => {
  let server: Server;
  let url: string;

  let adminRoleId: string;
  let investorRoleId: string;
  let limitedRoleId: string;
  let adminId: string;
  let adminToken: string;
  let limitedAdminId: string;
  let limitedAdminToken: string;
  let investorAId: string;
  let investorBId: string;
  let investorCId: string;
  let landId: string;
  let holdingAId: string;
  let paymentAId: string;
  let kycAId: string;
  let supportAId: string;
  let certificateAId: string;
  let investmentAId: string;
  let profitDistributionId: string;
  let profitPayoutAId: string;
  let orderAId: string;
  let notificationAId: string;
  let mutationKycId: string;
  let mutationPaymentId: string;
  let mutationInvestmentId: string;
  let mutationTicketId: string;

  async function call(method: string, path: string, token?: string, body?: unknown) {
    const res = await fetch(url + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: ApiBody | null = null;
    try {
      json = text ? (JSON.parse(text) as ApiBody) : null;
    } catch {
      json = null;
    }
    return { status: res.status, json };
  }

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use("/api/v1/admin/customers", customerRoutes);
    app.use(errorHandler);
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("no server address");
    url = `http://127.0.0.1:${address.port}/api/v1/admin/customers`;

    let adminRole = await prisma.role.findUnique({ where: { name: "admin" } });
    if (!adminRole) {
      adminRole = await prisma.role.create({ data: { name: "admin", description: "test admin" } });
    }
    adminRoleId = adminRole.id;

    let investorRole = await prisma.role.findUnique({ where: { name: "investor" } });
    if (!investorRole) {
      investorRole = await prisma.role.create({
        data: { name: "investor", description: "test investor" },
      });
    }
    investorRoleId = investorRole.id;

    const limitedRole = await prisma.role.create({
      data: { name: `customer_limited_${Date.now()}`, description: "no customer permissions" },
    });
    limitedRoleId = limitedRole.id;

    for (const name of CUSTOMER_PERMISSIONS) {
      const permission = await prisma.permission.upsert({
        where: { name },
        create: {
          name,
          description: `test permission ${name}`,
          type: name.includes(".read") ? "read" : "write",
          resource: name.split(".")[0],
        },
        update: { isActive: true, deletedAt: null },
      });
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: adminRoleId, permissionId: permission.id },
        },
        create: { roleId: adminRoleId, permissionId: permission.id },
        update: {},
      });
    }

    const suffix = `${Date.now()}${Math.floor(Math.random() * 100_000)}`;
    const accountPrefix: Record<string, string> = { a: "1", b: "2", c: "3", d: "4", e: "5" };
    const baseUser = (kind: string, roleId: string) => ({
      email: `customer-console-${kind}-${suffix}@sak100.invalid`,
      accountNumber: `${accountPrefix[kind]}${String(
        Math.floor(Math.random() * 100_000_000),
      ).padStart(8, "0")}`,
      firstName: "Customer",
      lastName: kind.toUpperCase(),
      roleId,
      status: "active" as const,
      emailVerified: true,
      phone: "+201000000000",
      countryCode: "EG",
      cityName: "Cairo",
    });

    const [admin, limitedAdmin, investorA, investorB, investorC] = await Promise.all([
      prisma.user.create({ data: baseUser("a", adminRoleId) }),
      prisma.user.create({ data: baseUser("b", limitedRoleId) }),
      prisma.user.create({ data: baseUser("c", investorRoleId) }),
      prisma.user.create({ data: baseUser("d", investorRoleId) }),
      prisma.user.create({ data: baseUser("e", investorRoleId) }),
    ]);
    adminId = admin.id;
    limitedAdminId = limitedAdmin.id;
    investorAId = investorA.id;
    investorBId = investorB.id;
    investorCId = investorC.id;
    adminToken = tokenFor(adminId, "admin", admin.email);
    limitedAdminToken = tokenFor(limitedAdminId, "admin", limitedAdmin.email);

    const [walletA, walletB, walletC] = await Promise.all([
      prisma.wallet.create({
        data: { userId: investorAId, balance: 1250.5, frozenBalance: 100, status: "active" },
      }),
      prisma.wallet.create({
        data: { userId: investorBId, balance: 99999, frozenBalance: 0, status: "active" },
      }),
      prisma.wallet.create({
        data: { userId: investorCId, balance: 500, frozenBalance: 0, status: "active" },
      }),
    ]);

    const land = await prisma.land.create({
      data: {
        titleEn: "Console Test Land",
        titleAr: "أرض اختبار",
        country: "EG",
        city: "Cairo",
        totalSakInventory: 1000,
        availableSak: 900,
        maturityMonths: 12,
        status: "active",
      },
    });
    landId = land.id;

    const holdingA = await prisma.holding.create({
      data: {
        userId: investorAId,
        landId,
        sakOwned: 10,
        purchasePricePerSakUsd: 20,
        purchaseDate: new Date("2025-01-01T00:00:00.000Z"),
        maturityDate: new Date("2026-01-01T00:00:00.000Z"),
        status: "active",
      },
    });
    holdingAId = holdingA.id;

    await Promise.all([
      prisma.holding.create({
        data: {
          userId: investorBId,
          landId,
          sakOwned: 500,
          purchasePricePerSakUsd: 20,
          purchaseDate: new Date("2025-02-01T00:00:00.000Z"),
          maturityDate: new Date("2026-02-01T00:00:00.000Z"),
          status: "active",
        },
      }),
      prisma.transaction.create({
        data: {
          walletId: walletA.id,
          type: "deposit",
          amount: 1250.5,
          status: "completed",
          description: "Customer A deposit",
          direction: "credit",
          unit: "USD",
        },
      }),
      prisma.transaction.create({
        data: {
          walletId: walletB.id,
          type: "deposit",
          amount: 99999,
          status: "completed",
          description: "Customer B deposit",
          direction: "credit",
          unit: "USD",
        },
      }),
    ]);

    const [paymentA, mutationPayment] = await Promise.all([
      prisma.paymentRequest.create({
        data: {
          userId: investorAId,
          type: "deposit",
          amount: 1250.5,
          currency: "USD",
          status: "approved",
          method: "bank_transfer",
          processedAt: new Date("2025-03-01T00:00:00.000Z"),
        },
      }),
      prisma.paymentRequest.create({
        data: {
          userId: investorCId,
          type: "deposit",
          amount: 50,
          currency: "USD",
          status: "pending",
          method: "bank_transfer",
        },
      }),
    ]);
    paymentAId = paymentA.id;
    mutationPaymentId = mutationPayment.id;

    await prisma.paymentRequest.create({
      data: {
        userId: investorBId,
        type: "withdrawal",
        amount: 99999,
        currency: "USD",
        status: "pending",
        method: "bank_transfer",
      },
    });

    const kycA = await prisma.kycSubmission.create({
      data: {
        userId: investorAId,
        documentType: "national_id",
        frontImagePath: "kyc/a-front.jpg",
        backImagePath: "kyc/a-back.jpg",
        status: "pending",
      },
    });
    kycAId = kycA.id;

    const mutationKyc = await prisma.kycSubmission.create({
      data: {
        userId: investorCId,
        documentType: "passport",
        frontImagePath: "kyc/c-front.jpg",
        status: "pending",
      },
    });
    mutationKycId = mutationKyc.id;

    await prisma.kycSubmission.create({
      data: {
        userId: investorBId,
        documentType: "national_id",
        status: "rejected",
        adminNotes: "B private",
      },
    });

    const notification = await prisma.notification.create({
      data: {
        userId: investorAId,
        title: "A notification",
        message: "Only customer A should see this",
        type: "system",
      },
    });
    notificationAId = notification.id;

    await prisma.notification.create({
      data: {
        userId: investorBId,
        title: "B notification",
        message: "Only customer B should see this",
        type: "system",
      },
    });

    const ticket = await prisma.supportTicket.create({
      data: {
        userId: investorAId,
        ticketNumber: `TKT-${suffix.slice(-8)}`,
        category: "general",
        subject: "A support ticket",
        status: "open",
        priority: "medium",
      },
    });
    supportAId = ticket.id;
    await prisma.supportMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: investorAId,
        senderRole: "investor",
        body: "A question",
      },
    });

    const mutationTicket = await prisma.supportTicket.create({
      data: {
        userId: investorCId,
        ticketNumber: `TKM-${suffix.slice(-8)}`,
        category: "general",
        subject: "C support ticket",
        status: "open",
        priority: "medium",
      },
    });
    mutationTicketId = mutationTicket.id;

    const certificate = await prisma.certificate.create({
      data: {
        userId: investorAId,
        holdingId: holdingAId,
        filePath: "certificates/a.pdf",
      },
    });
    certificateAId = certificate.id;

    const profitDistribution = await prisma.profitDistribution.create({
      data: {
        landId,
        totalProfitUsd: 100,
        periodStart: new Date("2025-01-01T00:00:00.000Z"),
        periodEnd: new Date("2025-02-01T00:00:00.000Z"),
        distributedBy: adminId,
      },
    });
    profitDistributionId = profitDistribution.id;
    const profitPayout = await prisma.profitPayout.create({
      data: {
        distributionId: profitDistribution.id,
        userId: investorAId,
        holdingId: holdingAId,
        ownershipPercent: 10,
        payoutUsd: 10,
        payoutSak: 0.5,
        status: "completed",
      },
    });
    profitPayoutAId = profitPayout.id;

    const order = await prisma.order.create({
      data: {
        userId: investorAId,
        landId,
        walletId: walletA.id,
        type: "buy",
        status: "completed",
        direction: "buy",
        sakQuantity: 10,
        unitPriceUsd: 20,
        subtotalUsd: 200,
        feeSak: 0,
        feeUsd: 0,
        totalUsd: 200,
      },
    });
    orderAId = order.id;

    const investment = await prisma.investmentRequest.create({
      data: {
        userId: investorAId,
        landId,
        amountUsd: 200,
        units: 10,
        unitPriceSakSnapshot: 20,
        status: "submitted",
        paymentStatus: "payment_pending",
      },
    });
    investmentAId = investment.id;

    const mutationInvestment = await prisma.investmentRequest.create({
      data: {
        userId: investorCId,
        landId,
        amountUsd: 100,
        units: 5,
        unitPriceSakSnapshot: 20,
        status: "submitted",
        paymentStatus: "payment_pending",
      },
    });
    mutationInvestmentId = mutationInvestment.id;

    // Keep references alive for cleanup assertions and future debugging.
    void walletB;
    void walletC;
  }, 60_000);

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }

    const userIds = [adminId, limitedAdminId, investorAId, investorBId, investorCId].filter(Boolean);
    const resourceIds = [
      landId,
      holdingAId,
      paymentAId,
      kycAId,
      supportAId,
      certificateAId,
      investmentAId,
      profitDistributionId,
      profitPayoutAId,
      orderAId,
      notificationAId,
      mutationKycId,
      mutationPaymentId,
      mutationInvestmentId,
      mutationTicketId,
    ].filter(Boolean);

    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityId: { in: [...userIds, ...resourceIds] } },
        ],
      },
    });
    await prisma.certificate.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.profitPayout.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.profitDistribution.deleteMany({ where: { distributedBy: { in: userIds } } });
    await prisma.order.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.investmentRequest.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.transaction.deleteMany({
      where: { wallet: { userId: { in: userIds } } },
    });
    await prisma.paymentRequest.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.kycSubmission.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.supportTicket.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.holding.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.wallet.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (landId) await prisma.land.deleteMany({ where: { id: landId } });
    if (limitedRoleId) {
      // A failed fixture setup can leave users behind before their IDs are
      // captured; remove this test-only role's users before dropping the role.
      await prisma.user.deleteMany({ where: { roleId: limitedRoleId } });
      await prisma.role.deleteMany({ where: { id: limitedRoleId } });
    }
  }, 60_000);

  it("rejects an unauthenticated request", async () => {
    const res = await call("GET", `/${investorAId}`);
    expect(res.status).toBe(401);
  });

  it("rejects a non-admin caller", async () => {
    const investorToken = tokenFor(investorAId, "investor", "investor@test.invalid");
    const res = await call("GET", `/${investorAId}`, investorToken);
    expect(res.status).toBe(403);
  });

  it("rejects an admin without the customers.read permission", async () => {
    const res = await call("GET", `/${investorAId}`, limitedAdminToken);
    expect(res.status).toBe(403);
  });

  it("returns 404 for an unknown customer", async () => {
    const res = await call("GET", "/00000000-0000-4000-8000-000000000000", adminToken);
    expect(res.status).toBe(404);
  });

  it("never exposes an admin or staff account as a customer", async () => {
    const res = await call("GET", `/${adminId}`, adminToken);
    expect(res.status).toBe(404);
  });

  it("returns a safe overview with real financials", async () => {
    const res = await call("GET", `/${investorAId}`, adminToken);
    expect(res.status).toBe(200);
    const data = res.json!.data;
    expect(data.customer.id).toBe(investorAId);
    expect(data.customer.accountNumber).toBeTruthy();
    expect(data.customer.email).toContain("customer-console");
    expect(data.customer.passwordHash).toBeUndefined();
    expect(data.customer.tokenVersion).toBeUndefined();
    expect(data.wallet.balance).toBe(1250.5);
    expect(data.wallet.frozenBalance).toBe(100);
    expect(data.financials.availableBalance).toBe(1150.5);
    expect(data.financials.totalSakOwned).toBe(10);
    expect(data.financials.totalInvestedUsd).toBe(200);
    expect(data.financials.totalDepositsUsd).toBe(1250.5);
    expect(data.financials.totalProfitReceivedUsd).toBe(10);
    expect(data.financials.pendingInvestmentRequests).toBe(1);
  });

  it("scopes holdings to the requested customer and paginates", async () => {
    const res = await call("GET", `/${investorAId}/holdings?page=1&limit=1`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data).toHaveLength(1);
    expect(res.json!.data.data[0].userId).toBe(investorAId);
    expect(res.json!.data.pagination.total).toBe(1);
    expect(res.json!.data.data[0].asset.titleEn).toBe("Console Test Land");

    const other = await call("GET", `/${investorBId}/holdings`, adminToken);
    expect(other.status).toBe(200);
    expect(other.json!.data.data.every((h: any) => h.userId === investorBId)).toBe(true);
  });

  it("returns only the target customer's wallet", async () => {
    const res = await call("GET", `/${investorAId}/wallet`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.wallet.balance).toBe(1250.5);
    expect(res.json!.data.wallet.userId).toBe(investorAId);
  });

  it("scopes transactions to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/transactions`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data).toHaveLength(1);
    expect(res.json!.data.data[0].description).toBe("Customer A deposit");
  });

  it("scopes payment requests to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/payment-requests`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data.every((r: any) => r.userId === investorAId)).toBe(true);
    expect(res.json!.data.data[0].amount).toBe(1250.5);
  });

  it("returns KYC metadata without leaking raw private storage paths", async () => {
    const res = await call("GET", `/${investorAId}/kyc`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data[0].id).toBe(kycAId);
    expect(res.json!.data.data[0].frontImagePath).toBeUndefined();
    expect(res.json!.data.data[0].documents.front).toBe(true);

    const doc = await call("GET", `/${investorAId}/kyc/${kycAId}/document/front`, adminToken);
    expect(doc.status).toBe(200);
    expect(doc.json!.data.url).toContain("/api/v1/admin/files/");
  });

  it("does not return another customer's KYC document", async () => {
    const res = await call("GET", `/${investorBId}/kyc/${kycAId}/document/front`, adminToken);
    expect(res.status).toBe(404);
  });

  it("scopes notifications to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/notifications`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data).toHaveLength(1);
    expect(res.json!.data.data[0].title).toBe("A notification");
  });

  it("scopes support tickets to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/support-tickets`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data).toHaveLength(1);
    expect(res.json!.data.data[0].id).toBe(supportAId);

    const detail = await call("GET", `/${investorAId}/support-tickets/${supportAId}`, adminToken);
    expect(detail.status).toBe(200);
    expect(detail.json!.data.messages[0].body).toBe("A question");
  });

  it("scopes certificates to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/certificates`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data.some((c: any) => c.id === certificateAId)).toBe(true);
    expect(res.json!.data.data.every((c: any) => c.userId === investorAId)).toBe(true);
  });

  it("scopes orders to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/orders`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data.some((o: any) => o.id === orderAId)).toBe(true);
    expect(res.json!.data.data.every((o: any) => o.userId === investorAId)).toBe(true);
  });

  it("scopes profit payouts to the target customer", async () => {
    const res = await call("GET", `/${investorAId}/profit-payouts`, adminToken);
    expect(res.status).toBe(200);
    expect(res.json!.data.data.some((p: any) => p.id === profitPayoutAId)).toBe(true);
    expect(res.json!.data.data.every((p: any) => p.userId === investorAId)).toBe(true);
  });

  it("records customer reads in the audit trail", async () => {
    const res = await call("GET", `/${investorAId}/audit-trail`, adminToken);
    expect(res.status).toBe(200);
    const actions = res.json!.data.data.map((row: any) => row.action);
    expect(actions).toContain(AuditActions.CUSTOMER_VIEWED);
    expect(res.json!.data.data.every((row: any) => row.entityId !== investorBId)).toBe(true);
  });

  it("updates customer status only for investors and records old/new values", async () => {
    const res = await call("PATCH", `/${investorAId}/status`, adminToken, {
      status: "suspended",
      reason: "risk review",
    });
    expect(res.status).toBe(200);
    expect(res.json!.data.status).toBe("suspended");

    const log = await prisma.auditLog.findFirst({
      where: {
        action: AuditActions.CUSTOMER_STATUS_UPDATED,
        entityId: investorAId,
        actorId: adminId,
      },
      orderBy: { createdAt: "desc" },
    });
    expect(log).toBeTruthy();
    expect((log!.oldValues as any).status).toBe("active");
    expect((log!.newValues as any).status).toBe("suspended");

    const staff = await call("PATCH", `/${adminId}/status`, adminToken, { status: "suspended" });
    expect(staff.status).toBe(404);
  });

  it("updates only whitelisted profile fields", async () => {
    const res = await call("PATCH", `/${investorAId}/profile`, adminToken, {
      firstName: "Updated",
      lastName: "Name",
      reason: "customer request",
    });
    expect(res.status).toBe(200);
    expect(res.json!.data.firstName).toBe("Updated");

    const rejected = await call("PATCH", `/${investorAId}/profile`, adminToken, {
      email: "attacker@example.com",
    });
    expect(rejected.status).toBe(422);
  });

  it("approves KYC only inside the requested customer", async () => {
    const wrong = await call(
      "POST",
      `/${investorAId}/kyc/${mutationKycId}/approve`,
      adminToken,
      { reason: "checked" },
    );
    expect(wrong.status).toBe(404);

    const res = await call("POST", `/${investorCId}/kyc/${mutationKycId}/approve`, adminToken, {
      reason: "documents verified",
    });
    expect(res.status).toBe(200);
    expect(res.json!.data.status).toBe("approved");
  });

  it("rejects a payment request with a required reason", async () => {
    const missing = await call(
      "POST",
      `/${investorCId}/payment-requests/${mutationPaymentId}/reject`,
      adminToken,
      {},
    );
    expect(missing.status).toBe(422);

    const res = await call(
      "POST",
      `/${investorCId}/payment-requests/${mutationPaymentId}/reject`,
      adminToken,
      { reason: "invalid transfer receipt" },
    );
    expect(res.status).toBe(200);
    expect(res.json!.data.status).toBe("rejected");
  });

  it("rejects an investment request with a required note", async () => {
    const missing = await call(
      "PATCH",
      `/${investorCId}/investment-requests/${mutationInvestmentId}/status`,
      adminToken,
      { status: "rejected" },
    );
    expect(missing.status).toBe(422);

    const res = await call(
      "PATCH",
      `/${investorCId}/investment-requests/${mutationInvestmentId}/status`,
      adminToken,
      { status: "rejected", note: "source of funds unclear" },
    );
    expect(res.status).toBe(200);
    expect(res.json!.data.status).toBe("rejected");
  });

  it("sends a customer-scoped notification and audits the action", async () => {
    const res = await call("POST", `/${investorAId}/notifications`, adminToken, {
      title: "Account notice",
      message: "Your account was reviewed.",
      type: "system",
      reason: "manual support follow-up",
    });
    expect(res.status).toBe(201);
    expect(res.json!.data.userId).toBe(investorAId);

    const log = await prisma.auditLog.findFirst({
      where: { action: AuditActions.CUSTOMER_NOTIFICATION_SENT, entityId: investorAId },
      orderBy: { createdAt: "desc" },
    });
    expect(log).toBeTruthy();
  });

  it("replies to and advances only the target customer's support ticket", async () => {
    const reply = await call(
      "POST",
      `/${investorCId}/support-tickets/${mutationTicketId}/replies`,
      adminToken,
      { message: "We are reviewing this." },
    );
    expect(reply.status).toBe(201);

    const status = await call(
      "PATCH",
      `/${investorCId}/support-tickets/${mutationTicketId}/status`,
      adminToken,
      { status: "in_progress", reason: "assigned" },
    );
    expect(status.status).toBe(200);
    expect(status.json!.data.status).toBe("in_progress");

    const wrong = await call(
      "PATCH",
      `/${investorAId}/support-tickets/${mutationTicketId}/status`,
      adminToken,
      { status: "resolved" },
    );
    expect(wrong.status).toBe(404);
  });
});
