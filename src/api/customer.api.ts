import { apiClient } from "./client";

// ── shared types ─────────────────────────────────────────────────────────────

export interface CustomerPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CustomerListResult<T> {
  rows: T[];
  pagination: CustomerPagination;
}

type Envelope<T> = { data?: { data?: T } };

function unwrap<T>(res: Envelope<T>): T {
  return (res.data?.data ?? null) as T;
}

/** Parse the API list envelope `{ data, pagination }` without losing the paging facts. */
export function parseCustomerListResult<T>(
  res: Envelope<{ data?: T[]; pagination?: CustomerPagination }>,
): CustomerListResult<T> {
  const payload = res.data?.data;
  return {
    rows: Array.isArray(payload?.data) ? payload.data : [],
    pagination: payload?.pagination ?? { page: 1, limit: 0, total: 0, totalPages: 0 },
  };
}

function unwrapList<T>(
  res: Envelope<{ data?: T[]; pagination?: CustomerPagination }>,
): CustomerListResult<T> {
  return parseCustomerListResult<T>(res);
}

export interface CustomerWallet {
  id: string;
  userId: string;
  balance: number;
  frozenBalance: number;
  availableBalance: number;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CustomerProfile {
  id: string;
  accountNumber: string;
  email: string;
  firstName: string;
  lastName: string;
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  status: string;
  emailVerified: boolean;
  isLocked?: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  countryCode?: string | null;
  stateCode?: string | null;
  cityName?: string | null;
  whatsappNumber?: string | null;
  whatsappSameAsPhone?: boolean | null;
  telegramUsername?: string | null;
  governorate?: string | null;
  streetAddress?: string | null;
  postalCode?: string | null;
  poBox?: string | null;
  employmentStatus?: string | null;
  jobTitle?: string | null;
  employer?: string | null;
  educationLevel?: string | null;
  fieldOfStudy?: string | null;
  fatherName?: string | null;
  dateOfBirth?: string | null;
  nationality?: string | null;
  countryCallingCode?: string | null;
  role?: { name: string } | null;
  country?: { id: string; name: string; code: string; iso2?: string | null } | null;
  city?: { id: string; name: string } | null;
}

export interface CustomerFinancials {
  walletBalance: number;
  availableBalance: number;
  frozenBalance: number;
  totalInvestedUsd: number;
  totalSakOwned: number;
  currentSakPrice: number;
  portfolioValueUsd: number;
  totalDepositsUsd: number;
  totalWithdrawalsUsd: number;
  totalProfitReceivedUsd: number;
  pendingPayments: number;
  pendingInvestmentRequests: number;
  holdingsCount: number;
  openSupportTickets: number;
  unreadNotifications: number;
}

export interface CustomerOverview {
  customer: CustomerProfile;
  wallet: CustomerWallet | null;
  financials: CustomerFinancials;
  kyc: {
    status: string;
    submissionId: string | null;
    submittedAt: string | null;
    reviewedAt: string | null;
  };
}

export interface CustomerHolding {
  id: string;
  userId: string;
  landId: string;
  sakOwned: number;
  purchasePricePerSakUsd: number;
  investedUsd: number;
  currentValueUsd: number;
  purchaseDate: string;
  maturityDate: string;
  status: string;
  asset: {
    id: string;
    titleEn: string;
    titleAr: string;
    assetType: string;
    coverImageUrl?: string | null;
    country: string;
    city: string;
    areaM2: number;
  };
}

export interface CustomerInvestmentRequest {
  id: string;
  userId: string;
  landId: string;
  brokerId: string | null;
  amountUsd: number;
  units: number | null;
  unitPriceSakSnapshot: number | null;
  source: string;
  status: string;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  paymentStatus: string;
  paymentMethod: string | null;
  hasPaymentProof: boolean;
  paymentProofUploadedAt: string | null;
  paymentReviewedBy: string | null;
  paymentReviewedAt: string | null;
  paymentNote: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  land: { id: string; titleEn: string; titleAr: string; country: string; city: string };
  broker?: { id: string; displayName: string; company?: string | null } | null;
}

export interface CustomerTransaction {
  id: string;
  walletId: string;
  type: string;
  amount: number;
  status: string;
  description: string | null;
  direction: string;
  unit: string;
  usdAmount: number | null;
  sakAmount: number | null;
  pricePerSakUsd: number | null;
  feesUsd: number | null;
  feesSak: number | null;
  referenceId: string | null;
  rejectionReason: string | null;
  approvedAt: string | null;
  paymentRequestId: string | null;
  holdingId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPaymentRequest {
  id: string;
  userId: string;
  type: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  adminNotes: string | null;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  processedAt: string | null;
  rateUsedAtRequest: number | null;
  rateUsedAtApproval: number | null;
  sakAmount: number | null;
  orderId: string | null;
  hasProof: boolean;
  createdAt: string;
  updatedAt: string;
  reviewer?: { id: string; name: string; email: string } | null;
  paymentMethod?: { id: string; type: string } | null;
}

export interface CustomerKyc {
  id: string;
  userId: string;
  documentType: string;
  status: string;
  adminNotes: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  documents: { front: boolean; back: boolean; selfie: boolean };
  reviewer?: { id: string; name: string; email: string } | null;
}

export interface CustomerProfitPayout {
  id: string;
  userId: string;
  distributionId: string;
  holdingId: string;
  ownershipPercent: number;
  payoutUsd: number;
  payoutSak: number;
  status: string;
  createdAt: string;
  distribution: {
    id: string;
    totalProfitUsd: number;
    periodStart: string;
    periodEnd: string;
    distributedAt: string | null;
    land: {
      id: string;
      titleEn: string;
      titleAr: string;
      coverImageUrl?: string | null;
      country: string;
      city: string;
    };
  };
  holding: { id: string; sakOwned: number; status: string };
}

export interface CustomerNotification {
  id: string;
  userId: string;
  title: string;
  titleEn: string | null;
  message: string;
  messageEn: string | null;
  linkUrl: string | null;
  type: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface CustomerSupportTicketSummary {
  id: string;
  ticket_number: string;
  category: string;
  subject: string;
  status: string;
  priority: string;
  assigned_to: CustomerSupportPerson | null;
  user: CustomerSupportPerson | null;
  message_count: number;
  attachment_count: number;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerSupportPerson {
  id: string;
  name: string;
  email?: string;
}

export interface CustomerSupportAttachment {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  url: string;
  created_at: string;
}

export interface CustomerSupportMessage {
  id: string;
  body: string;
  sender_role: string;
  sender: CustomerSupportPerson | null;
  attachments: CustomerSupportAttachment[];
  created_at: string;
  edited_at: string | null;
}

export interface CustomerSupportTicketDetail extends CustomerSupportTicketSummary {
  assigned_to: CustomerSupportPerson | null;
  assigned_by: { id: string; name: string } | null;
  user: CustomerSupportPerson | null;
  resolved_at: string | null;
  closed_at: string | null;
  messages: CustomerSupportMessage[];
}

export interface CustomerCertificate {
  id: string;
  userId: string;
  holdingId: string;
  generatedAt: string;
  createdAt: string;
  downloadUrl: string;
  holding: {
    id: string;
    sakOwned: number;
    status: string;
    land: { id: string; titleEn: string; titleAr: string };
  };
}

export interface CustomerOrder {
  id: string;
  userId: string;
  landId: string;
  walletId: string | null;
  holdingId: string | null;
  type: string;
  status: string;
  direction: string;
  sakQuantity: number;
  unitPriceUsd: number;
  subtotalUsd: number;
  feeSak: number;
  feeUsd: number;
  totalUsd: number;
  completedAt: string | null;
  cancelledAt: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  land?: { id: string; titleEn: string; titleAr: string; coverImageUrl?: string | null } | null;
  paymentRequest?: { id: string; status: string; type: string } | null;
}

export interface CustomerActivity {
  id: string;
  actorId: string | null;
  actorEmail: string;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  details: Record<string, unknown> | null;
  success: boolean;
  ipAddress: string | null;
  createdAt: string;
}

export type CustomerListParams = {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  isRead?: "true" | "false";
  search?: string;
  paymentStatus?: string;
  priority?: string;
  category?: string;
  action?: string;
  entityType?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
};

// ── API ──────────────────────────────────────────────────────────────────────

const base = (id: string) => `/admin/customers/${id}`;

export const customerApi = {
  overview: (id: string) => apiClient.get(base(id)).then((r) => unwrap<CustomerOverview>(r)),
  wallet: (id: string) =>
    apiClient
      .get(`${base(id)}/wallet`)
      .then((r) => unwrap<{ wallet: CustomerWallet | null }>(r).wallet),

  holdings: (id: string, params?: CustomerListParams) =>
    apiClient.get(`${base(id)}/holdings`, { params }).then((r) => unwrapList<CustomerHolding>(r)),

  investmentRequests: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/investment-requests`, { params })
      .then((r) => unwrapList<CustomerInvestmentRequest>(r)),

  transactions: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/transactions`, { params })
      .then((r) => unwrapList<CustomerTransaction>(r)),

  paymentRequests: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/payment-requests`, { params })
      .then((r) => unwrapList<CustomerPaymentRequest>(r)),

  kyc: (id: string, params?: CustomerListParams) =>
    apiClient.get(`${base(id)}/kyc`, { params }).then((r) => unwrapList<CustomerKyc>(r)),

  kycDocument: (id: string, kycId: string, kind: "front" | "back" | "selfie") =>
    apiClient
      .get(`${base(id)}/kyc/${kycId}/document/${kind}`)
      .then((r) => unwrap<{ url: string; kind: string }>(r)),

  paymentProof: (id: string, paymentId: string) =>
    apiClient
      .get(`${base(id)}/payment-requests/${paymentId}/proof`)
      .then((r) => unwrap<{ url: string }>(r)),

  investmentProof: (id: string, requestId: string) =>
    apiClient
      .get(`${base(id)}/investment-requests/${requestId}/proof`)
      .then((r) => unwrap<{ url: string }>(r)),

  profitPayouts: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/profit-payouts`, { params })
      .then((r) => unwrapList<CustomerProfitPayout>(r)),

  notifications: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/notifications`, { params })
      .then((r) => unwrapList<CustomerNotification>(r)),

  supportTickets: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/support-tickets`, { params })
      .then((r) => unwrapList<CustomerSupportTicketSummary>(r)),

  supportTicket: (id: string, ticketId: string) =>
    apiClient
      .get(`${base(id)}/support-tickets/${ticketId}`)
      .then((r) => unwrap<CustomerSupportTicketDetail>(r)),

  certificates: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/certificates`, { params })
      .then((r) => unwrapList<CustomerCertificate>(r)),

  orders: (id: string, params?: CustomerListParams) =>
    apiClient.get(`${base(id)}/orders`, { params }).then((r) => unwrapList<CustomerOrder>(r)),

  activity: (id: string, params?: CustomerListParams) =>
    apiClient
      .get(`${base(id)}/audit-trail`, { params })
      .then((r) => unwrapList<CustomerActivity>(r)),

  updateStatus: (id: string, status: string, reason?: string) =>
    apiClient
      .patch(`${base(id)}/status`, { status, reason })
      .then((r) => unwrap<CustomerProfile>(r)),

  updateProfile: (id: string, data: Record<string, unknown>) =>
    apiClient.patch(`${base(id)}/profile`, data).then((r) => unwrap<CustomerProfile>(r)),

  approveKyc: (id: string, kycId: string, reason?: string) =>
    apiClient
      .post(`${base(id)}/kyc/${kycId}/approve`, { reason })
      .then((r) => unwrap<CustomerKyc>(r)),

  rejectKyc: (id: string, kycId: string, reason: string) =>
    apiClient
      .post(`${base(id)}/kyc/${kycId}/reject`, { reason })
      .then((r) => unwrap<CustomerKyc>(r)),

  approvePayment: (id: string, paymentId: string, reason?: string) =>
    apiClient
      .post(`${base(id)}/payment-requests/${paymentId}/approve`, { reason })
      .then((r) => unwrap<CustomerPaymentRequest>(r)),

  rejectPayment: (id: string, paymentId: string, reason: string) =>
    apiClient
      .post(`${base(id)}/payment-requests/${paymentId}/reject`, { reason })
      .then((r) => unwrap<CustomerPaymentRequest>(r)),

  decideInvestment: (id: string, requestId: string, status: string, note?: string) =>
    apiClient
      .patch(`${base(id)}/investment-requests/${requestId}/status`, { status, note })
      .then((r) => unwrap<CustomerInvestmentRequest>(r)),

  confirmInvestmentPayment: (id: string, requestId: string, note?: string) =>
    apiClient
      .post(`${base(id)}/investment-requests/${requestId}/confirm-payment`, { note })
      .then((r) => unwrap<CustomerInvestmentRequest>(r)),

  rejectInvestmentPayment: (id: string, requestId: string, note: string) =>
    apiClient
      .post(`${base(id)}/investment-requests/${requestId}/reject-payment`, { note })
      .then((r) => unwrap<CustomerInvestmentRequest>(r)),

  sendNotification: (
    id: string,
    data: { title: string; message: string; type?: string; reason?: string },
  ) =>
    apiClient.post(`${base(id)}/notifications`, data).then((r) => unwrap<CustomerNotification>(r)),

  replySupport: (id: string, ticketId: string, message: string) =>
    apiClient
      .post(`${base(id)}/support-tickets/${ticketId}/replies`, { message })
      .then((r) => unwrap<{ message: { id: string; body: string }; ticket: unknown }>(r)),

  updateSupportStatus: (id: string, ticketId: string, status: string, reason?: string) =>
    apiClient
      .patch(`${base(id)}/support-tickets/${ticketId}/status`, { status, reason })
      .then((r) => unwrap<CustomerSupportTicketDetail>(r)),
};

/**
 * Admin file URLs require the staff bearer token, so they cannot be opened with
 * a plain window.open. Fetch through axios (which attaches auth/refresh) and
 * open the resulting object URL instead.
 */
export async function openProtectedDocument(apiPath: string): Promise<void> {
  const path = apiPath.replace(/^\/api\/v1/, "");
  const res = await apiClient.get(path, { responseType: "blob" });
  const objectUrl = URL.createObjectURL(res.data as Blob);
  window.open(objectUrl, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}
