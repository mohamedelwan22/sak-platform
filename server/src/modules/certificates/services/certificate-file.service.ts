import crypto from "node:crypto";
import path from "node:path";
import { ValidationError } from "../../../lib/errors.js";
import {
  CERTIFICATE_ALLOWED_MIME_TYPES,
  CERTIFICATE_EXTENSION_BY_MIME,
  CERTIFICATE_MAX_FILE_BYTES,
  type CertificateMimeType,
} from "../constants/index.js";

export interface InspectedCertificateFile {
  mimeType: CertificateMimeType;
  extension: string;
  sha256: string;
  sizeBytes: number;
  originalName: string;
}

function startsWith(buffer: Buffer, bytes: number[], offset = 0): boolean {
  if (buffer.length < offset + bytes.length) return false;
  for (let i = 0; i < bytes.length; i++) {
    if (buffer[offset + i] !== bytes[i]) return false;
  }
  return true;
}

/**
 * Determines the real document type from magic bytes. Browser-supplied MIME
 * types and filenames are deliberately ignored: both are attacker-controlled.
 */
export function detectCertificateMime(buffer: Buffer): CertificateMimeType | null {
  if (buffer.length >= 5 && startsWith(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf"; // %PDF-
  }
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  // RIFF....WEBP
  if (
    startsWith(buffer, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(buffer, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  return null;
}

/** Keeps only a display-safe base name; never used to build a storage path. */
export function sanitizeOriginalName(originalName: string | undefined): string {
  const base = path.basename(String(originalName ?? "certificate")).replace(/[\u0000-\u001f]/g, "");
  return base.slice(0, 255) || "certificate";
}

/**
 * Validates an uploaded certificate document. Rejects unsupported formats,
 * SVG/HTML/scripts/executables and oversized payloads.
 */
export function inspectCertificateFile(file: {
  buffer?: Buffer;
  size?: number;
  originalname?: string;
}): InspectedCertificateFile {
  const buffer = file.buffer;
  if (!buffer || buffer.length === 0) {
    throw new ValidationError("The uploaded certificate file is empty");
  }
  if (buffer.length > CERTIFICATE_MAX_FILE_BYTES) {
    throw new ValidationError("Certificate file exceeds the 15 MB limit");
  }

  const mimeType = detectCertificateMime(buffer);
  if (!mimeType || !CERTIFICATE_ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw new ValidationError(
      "Unsupported certificate format. Upload a PDF, PNG, JPG or WebP file.",
    );
  }

  return {
    mimeType,
    extension: CERTIFICATE_EXTENSION_BY_MIME[mimeType],
    sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    sizeBytes: buffer.length,
    originalName: sanitizeOriginalName(file.originalname),
  };
}
