import type {
  CertificateData,
  CertificateFilters,
  CertificateStats,
  CertificateWithHolding,
  CreateCertificateInput,
  OwnershipTransferRecord,
  PaginatedCertificates,
} from "../types/index.js";

export interface ICertificateRepository {
  findAll(filters: CertificateFilters): Promise<PaginatedCertificates>;
  findById(id: string): Promise<CertificateWithHolding | null>;
  findByIdForUser(id: string, userId: string): Promise<CertificateWithHolding | null>;
  findByUserIdAndHoldingId(userId: string, holdingId: string): Promise<CertificateData | null>;
  findActiveOwnershipByHolding(holdingId: string): Promise<CertificateWithHolding | null>;
  create(data: CreateCertificateInput): Promise<CertificateData>;
  updateStatus(id: string, status: string): Promise<CertificateData>;
  countForUser(userId: string): Promise<number>;
  stats(): Promise<CertificateStats>;
  findTransfers(filters: {
    previousOwnerId?: string;
    newOwnerId?: string;
    certificateId?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: OwnershipTransferRecord[]; total: number; page: number; limit: number }>;
}
