import { z } from "zod";

const uuidSchema = z.string().regex(
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  "Invalid ID format",
);

export const customerIdParamsSchema = z.object({
  id: uuidSchema,
});

export const customerKycDocumentParamsSchema = customerIdParamsSchema.extend({
  kycId: uuidSchema,
  kind: z.enum(["front", "back", "selfie"]),
});

export const customerKycDecisionParamsSchema = customerIdParamsSchema.extend({
  kycId: uuidSchema,
});

export const customerPaymentParamsSchema = customerIdParamsSchema.extend({
  paymentId: uuidSchema,
});

export const customerInvestmentParamsSchema = customerIdParamsSchema.extend({
  requestId: uuidSchema,
});

export const customerTicketParamsSchema = customerIdParamsSchema.extend({
  ticketId: uuidSchema,
});

export const customerStatusSchema = z.object({
  status: z.enum(["active", "inactive", "suspended"]),
  reason: z.string().trim().min(1).max(500).optional(),
});

export const customerProfileSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).optional(),
    lastName: z.string().trim().min(1).max(100).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    whatsappNumber: z.string().trim().max(30).optional().nullable(),
    countryCode: z.string().trim().max(2).optional().nullable(),
    stateCode: z.string().trim().max(10).optional().nullable(),
    cityName: z.string().trim().max(100).optional().nullable(),
    governorate: z.string().trim().max(100).optional().nullable(),
    streetAddress: z.string().trim().max(255).optional().nullable(),
    postalCode: z.string().trim().max(20).optional().nullable(),
    poBox: z.string().trim().max(50).optional().nullable(),
    fatherName: z.string().trim().max(100).optional().nullable(),
    nationality: z.string().trim().max(100).optional().nullable(),
    jobTitle: z.string().trim().max(100).optional().nullable(),
    employer: z.string().trim().max(150).optional().nullable(),
    educationLevel: z.string().trim().max(50).optional().nullable(),
    fieldOfStudy: z.string().trim().max(100).optional().nullable(),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const kycDecisionSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
});

export const kycRejectSchema = z.object({
  reason: z.string().trim().min(1, "Rejection reason is required").max(1000),
});

export const paymentDecisionSchema = z.object({
  reason: z.string().trim().min(1).max(1000).optional(),
});

export const paymentRejectSchema = z.object({
  reason: z.string().trim().min(1, "Rejection reason is required").max(1000),
});

export const investmentDecisionSchema = z
  .object({
    status: z.enum(["under_review", "approved", "rejected", "cancelled", "invested", "failed"]),
    note: z.string().trim().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status === "rejected" && !value.note?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["note"],
        message: "Rejection reason is required",
      });
    }
  });

export const investmentPaymentDecisionSchema = z.object({
  note: z.string().trim().max(500).optional(),
});

export const notificationCreateSchema = z.object({
  title: z.string().trim().min(1).max(255),
  message: z.string().trim().min(1),
  type: z
    .enum([
      "system",
      "transaction",
      "kyc",
      "investment",
      "wallet",
      "profit",
      "affiliate",
      "security",
      "broadcast",
    ])
    .optional(),
  linkUrl: z.string().url().max(2048).optional(),
  reason: z.string().trim().min(1).max(500).optional(),
});

export const supportReplySchema = z.object({
  message: z.string().trim().min(1).max(8000),
});

export const supportStatusSchema = z.object({
  status: z.enum(["open", "in_progress", "waiting_for_investor", "resolved", "closed"]),
  reason: z.string().trim().max(500).optional(),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.string().optional(),
  type: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
  search: z.string().optional(),
  isRead: z.enum(["true", "false"]).optional(),
  paymentStatus: z.string().optional(),
  priority: z.string().optional(),
  category: z.string().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
});
