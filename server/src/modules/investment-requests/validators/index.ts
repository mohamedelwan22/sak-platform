import { z } from "zod";

/**
 * Investment requests accept either the legacy USD amount or a unit count.
 * SAK quantity is derived from `units × unitPriceSak`; `amountUsd` remains a
 * backward-compatible display value based on the current gold-linked price.
 */
export const createInvestmentRequestSchema = z
  .object({
    landId: z.string().min(1),
    amountUsd: z.coerce.number().finite().positive().optional(),
    units: z.coerce.number().finite().positive().optional(),
    brokerId: z.string().min(1).nullable().optional(),
    source: z.enum(["platform", "marketplace", "broker"]).optional(),
  })
  .refine((value) => (value.amountUsd === undefined) !== (value.units === undefined), {
    message: "Provide exactly one of amountUsd or units",
    path: ["units"],
  });

export type CreateInvestmentRequestInput = z.infer<typeof createInvestmentRequestSchema>;
