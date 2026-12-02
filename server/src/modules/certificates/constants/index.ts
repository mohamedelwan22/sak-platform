export const CERTIFICATE_TYPES = ["ownership", "assignment"] as const;
export type CertificateType = (typeof CERTIFICATE_TYPES)[number];

export const CERTIFICATE_STATUSES = [
  "draft",
  "active",
  "transferred",
  "superseded",
  "revoked",
  "archived",
] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

/** Statuses whose protected document may still be downloaded by the owner. */
export const CERTIFICATE_DOWNLOADABLE_STATUSES: CertificateStatus[] = ["active", "superseded"];

export const TRANSFER_TYPES = ["full", "partial"] as const;
export type TransferType = (typeof TRANSFER_TYPES)[number];

export const CERTIFICATE_SORTABLE_FIELDS = [
  "issuedAt",
  "generatedAt",
  "createdAt",
  "certificateNumber",
  "status",
] as const;

export const CERTIFICATE_SEARCH_FIELDS = ["certificateNumber", "notes", "reference"] as const;

export const CERTIFICATE_MAX_FILE_BYTES = 15 * 1024 * 1024;

/** Canonical MIME types accepted for certificate documents. */
export const CERTIFICATE_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;
export type CertificateMimeType = (typeof CERTIFICATE_ALLOWED_MIME_TYPES)[number];

export const CERTIFICATE_EXTENSION_BY_MIME: Record<CertificateMimeType, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};
