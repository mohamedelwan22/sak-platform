import { apiClient } from "./client";

export type CertificateType = "ownership" | "assignment";
export type CertificateStatus =
  "draft" | "active" | "transferred" | "superseded" | "revoked" | "archived";

export interface CertificateLandSummary {
  id: string;
  titleEn: string;
  titleAr: string;
  country: string;
  city: string;
  assetType: string;
  areaM2: number;
  project: { id: string; titleEn: string; titleAr: string } | null;
}

export interface CertificateTransferSummary {
  id: string;
  transferType: "full" | "partial";
  transferredQuantity: number;
  remainingQuantity: number;
  transferDate: string;
  previousOwnerId: string;
  newOwnerId: string;
  assignmentCertificateId: string | null;
  reference: string | null;
}

export interface Certificate {
  id: string;
  userId: string;
  holdingId: string;
  filePath: string;
  generatedAt: string;
  createdAt: string;
  updatedAt: string;
  type: CertificateType;
  status: CertificateStatus;
  certificateNumber: string | null;
  issuedAt: string | null;
  issuedBy: string | null;
  originalCertificateId: string | null;
  version: number;
  mimeType: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  originalName: string | null;
  metadata: Record<string, unknown> | null;
  notes: string | null;
  canDownload: boolean;
  transfer: CertificateTransferSummary | null;
  holding: {
    id: string;
    sakOwned: number;
    purchasePricePerSakUsd: number;
    purchaseDate: string;
    maturityDate: string;
    status: string;
    land: CertificateLandSummary;
  };
}

export interface CertificateStats {
  total: number;
  activeOwnership: number;
  transferred: number;
  fullTransfers: number;
  partialTransfers: number;
  recentlyIssued: number;
  assignments: number;
}

export interface EligibleHolding {
  id: string;
  sakOwned: number;
  purchasePricePerSakUsd: number;
  purchaseDate: string;
  maturityDate: string;
  status: string;
  land: CertificateLandSummary;
  activeCertificateId: string | null;
}

export interface RecipientInvestor {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  accountNumber: string;
}

export interface OwnershipTransfer {
  id: string;
  originalCertificateId: string;
  assignmentCertificateId: string | null;
  previousOwnerId: string;
  newOwnerId: string;
  sourceHoldingId: string;
  resultingHoldingId: string | null;
  landId: string;
  transferType: "full" | "partial";
  transferredQuantity: number;
  remainingQuantity: number;
  transferDate: string;
  adminId: string;
  reference: string | null;
  notes: string | null;
  createdAt: string;
  previousOwner?: { id: string; firstName: string; lastName: string; email: string };
  newOwner?: { id: string; firstName: string; lastName: string; email: string };
  admin?: { id: string; firstName: string; lastName: string; email: string };
  land?: { id: string; titleEn: string; titleAr: string };
}

export interface CertificateListResult {
  rows: Certificate[];
  total: number;
  page: number;
  limit: number;
}

type Envelope<T> = { data?: { data?: T } };

function unwrap<T>(res: Envelope<T>): T {
  return (res.data?.data ?? null) as T;
}

/** Parse the `{ data: { data, pagination } }` list envelope without inventing rows. */
export function parseCertificateList(
  res: Envelope<{ data?: Certificate[]; pagination?: Record<string, number> }>,
): CertificateListResult {
  const payload = res.data?.data;
  const pagination = payload?.pagination ?? {};
  return {
    rows: Array.isArray(payload?.data) ? payload.data : [],
    total: Number(pagination.total ?? 0),
    page: Number(pagination.page ?? 1),
    limit: Number(pagination.limit ?? 20),
  };
}

const parseList = parseCertificateList;

function toFormData(
  values: Record<string, string | number | undefined | null>,
  file?: File | null,
) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") form.append(key, String(value));
  }
  if (file) form.append("file", file);
  return form;
}

export interface CertificateListParams {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
  search?: string;
  investorId?: string;
  landId?: string;
  projectId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

/** Investor-facing endpoints — read-only by design. */
export const certificatesApi = {
  list: (params?: CertificateListParams) =>
    apiClient.get("/certificates", { params }).then((r) => parseList(r)),

  count: () =>
    apiClient.get("/certificates/count").then((r) => unwrap<{ total: number }>(r)?.total ?? 0),

  get: (id: string) => apiClient.get(`/certificates/${id}`).then((r) => unwrap<Certificate>(r)),

  download: (id: string) => apiClient.get(`/certificates/${id}/download`, { responseType: "blob" }),

  preview: (id: string) => apiClient.get(`/certificates/${id}/preview`, { responseType: "blob" }),
};

/** Staff-only certificate management endpoints. */
export const adminCertificatesApi = {
  list: (params?: CertificateListParams) =>
    apiClient.get("/admin/certificates", { params }).then((r) => parseList(r)),

  stats: () => apiClient.get("/admin/certificates/stats").then((r) => unwrap<CertificateStats>(r)),

  get: (id: string) =>
    apiClient.get(`/admin/certificates/${id}`).then((r) => unwrap<Certificate>(r)),

  eligibleHoldings: (investorId: string) =>
    apiClient
      .get("/admin/certificates/eligible-holdings", { params: { investorId } })
      .then((r) => unwrap<EligibleHolding[]>(r) ?? []),

  recipients: (search?: string) =>
    apiClient
      .get("/admin/certificates/recipients", { params: { search } })
      .then((r) => unwrap<RecipientInvestor[]>(r) ?? []),

  transfers: (params?: {
    investorId?: string;
    certificateId?: string;
    page?: number;
    limit?: number;
  }) =>
    apiClient
      .get("/admin/certificates/transfers", { params })
      .then((r) => unwrap<{ data: OwnershipTransfer[]; pagination: Record<string, number> }>(r)),

  issue: (values: {
    holdingId: string;
    certificateNumber?: string;
    issuedAt?: string;
    notes?: string;
    reference?: string;
    file: File;
  }) => {
    const { file, ...rest } = values;
    return apiClient
      .post("/admin/certificates", toFormData(rest, file), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => unwrap<Certificate>(r));
  },

  transfer: (
    id: string,
    values: {
      newOwnerId: string;
      transferType: "full" | "partial";
      quantity?: number;
      transferDate?: string;
      reference?: string;
      notes?: string;
      idempotencyKey: string;
      assignmentNumber?: string;
      file: File;
    },
  ) => {
    const { file, ...rest } = values;
    return apiClient
      .post(`/admin/certificates/${id}/transfer`, toFormData(rest, file), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => unwrap<{ transfer: OwnershipTransfer; certificate: Certificate }>(r));
  },

  uploadAssignment: (
    id: string,
    values: { reference?: string; notes?: string; assignmentNumber?: string; file: File },
  ) => {
    const { file, ...rest } = values;
    return apiClient
      .post(`/admin/certificates/${id}/assignment`, toFormData(rest, file), {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => unwrap<Certificate>(r));
  },

  changeStatus: (id: string, values: { status: CertificateStatus; reason: string }) =>
    apiClient.patch(`/admin/certificates/${id}/status`, values).then((r) => unwrap<Certificate>(r)),

  download: (id: string) =>
    apiClient.get(`/admin/certificates/${id}/download`, { responseType: "blob" }),

  preview: (id: string) =>
    apiClient.get(`/admin/certificates/${id}/preview`, { responseType: "blob" }),
};

/**
 * Opens a protected certificate document. The endpoint requires the bearer
 * token, so a plain window.open would 401; instead fetch through axios (which
 * attaches auth/refresh) and open the resulting object URL.
 */
export async function openCertificateDocument(
  request: () => Promise<{ data: Blob }>,
  fileName = "certificate.pdf",
): Promise<void> {
  const response = await request();
  const blob = response.data;
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank", "noopener,noreferrer");
  if (!win) {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
