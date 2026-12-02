import type { CertificateType, CertificateStatus, TransferType } from "../constants/index.js";

export interface CertificateData {
  id: string;
  userId: string;
  holdingId: string;
  filePath: string;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  type: CertificateType;
  status: CertificateStatus;
  certificateNumber: string | null;
  issuedAt: Date | null;
  issuedBy: string | null;
  originalCertificateId: string | null;
  version: number;
  mimeType: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  originalName: string | null;
  metadata: unknown;
  notes: string | null;
  deletedAt: Date | null;
}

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
  transferType: TransferType;
  transferredQuantity: number;
  remainingQuantity: number;
  transferDate: Date;
  previousOwnerId: string;
  newOwnerId: string;
  assignmentCertificateId: string | null;
  reference: string | null;
}

export interface CertificateWithHolding extends CertificateData {
  holding: {
    id: string;
    sakOwned: number;
    purchasePricePerSakUsd: number;
    purchaseDate: Date;
    maturityDate: Date;
    status: string;
    land: CertificateLandSummary;
  };
  /** True only when the requester may fetch the protected document. */
  canDownload: boolean;
  /** Populated for certificates that were transferred away from their owner. */
  transfer: CertificateTransferSummary | null;
}

export interface CreateCertificateInput {
  userId: string;
  holdingId: string;
  filePath: string;
  type?: CertificateType;
  status?: CertificateStatus;
  certificateNumber?: string | null;
  issuedAt?: Date | null;
  issuedBy?: string | null;
  originalCertificateId?: string | null;
  version?: number;
  mimeType?: string | null;
  sizeBytes?: number | null;
  sha256?: string | null;
  originalName?: string | null;
  metadata?: unknown;
  notes?: string | null;
}

export interface CertificateFilters {
  userId?: string;
  holdingId?: string;
  type?: CertificateType;
  status?: CertificateStatus;
  search?: string;
  investorId?: string;
  landId?: string;
  projectId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface PaginatedCertificates {
  data: CertificateWithHolding[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface OwnershipTransferRecord {
  id: string;
  originalCertificateId: string;
  assignmentCertificateId: string | null;
  previousOwnerId: string;
  newOwnerId: string;
  sourceHoldingId: string;
  resultingHoldingId: string | null;
  landId: string;
  transferType: TransferType;
  transferredQuantity: number;
  remainingQuantity: number;
  transferDate: Date;
  adminId: string;
  reference: string | null;
  notes: string | null;
  createdAt: Date;
  previousOwner?: { id: string; firstName: string; lastName: string; email: string };
  newOwner?: { id: string; firstName: string; lastName: string; email: string };
  admin?: { id: string; firstName: string; lastName: string; email: string };
  land?: { id: string; titleEn: string; titleAr: string };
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
  purchaseDate: Date;
  maturityDate: Date;
  status: string;
  land: CertificateLandSummary;
  activeCertificateId: string | null;
}
