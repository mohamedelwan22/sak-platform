import { z } from "zod";
import { CERTIFICATE_STATUSES, CERTIFICATE_TYPES, TRANSFER_TYPES } from "../constants/index.js";

export const certificateIdParamsSchema = z.object({
  id: z.string().uuid("Invalid certificate id"),
});

export const certificateListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(CERTIFICATE_STATUSES).optional(),
  type: z.enum(CERTIFICATE_TYPES).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
});

export const adminCertificateListQuerySchema = certificateListQuerySchema.extend({
  search: z.string().trim().max(200).optional(),
  investorId: z.string().uuid().optional(),
  landId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

export const issueCertificateSchema = z.object({
  holdingId: z.string().uuid("A holding is required"),
  certificateNumber: z.string().trim().min(1).max(60).optional(),
  issuedAt: z.coerce.date().optional(),
  notes: z.string().trim().max(2000).optional(),
  reference: z.string().trim().max(120).optional(),
});

export const transferCertificateSchema = z
  .object({
    newOwnerId: z.string().uuid("A registered recipient is required"),
    transferType: z.enum(TRANSFER_TYPES),
    quantity: z.coerce
      .number()
      .positive("Transferred quantity must be greater than zero")
      .optional(),
    transferDate: z.coerce.date().optional(),
    reference: z.string().trim().max(120).optional(),
    notes: z.string().trim().max(2000).optional(),
    idempotencyKey: z.string().trim().min(8).max(120),
    assignmentNumber: z.string().trim().min(1).max(60).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.transferType === "partial" && (value.quantity === undefined || value.quantity <= 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: "A positive quantity is required for a partial transfer",
      });
    }
    if (value.transferType === "full" && value.quantity !== undefined && value.quantity <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["quantity"],
        message: "Transferred quantity must be greater than zero",
      });
    }
  });

export const assignmentUploadSchema = z.object({
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  assignmentNumber: z.string().trim().min(1).max(60).optional(),
});

export const certificateStatusSchema = z.object({
  status: z.enum(CERTIFICATE_STATUSES),
  reason: z.string().trim().min(3, "A reason is required").max(500),
});

export const eligibleHoldingsQuerySchema = z.object({
  investorId: z.string().uuid("An investor is required"),
});

export const recipientSearchQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export const transferListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  investorId: z.string().uuid().optional(),
  certificateId: z.string().uuid().optional(),
});
