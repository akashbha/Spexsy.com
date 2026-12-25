import crypto from 'node:crypto';
import { ValidationError } from '../errors/AppError.js';
import { getSupabaseServerConfig } from '../repositories/supabase/supabaseClient.js';

const MAX_PRESCRIPTION_BYTES = 10 * 1024 * 1024; // 10 MB

export type PrescriptionMimeType = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

export interface StoredPrescriptionResult {
  objectPath: string;
  mimeType: PrescriptionMimeType;
  sizeBytes: number;
}

function detectPrescriptionFormat(
  buf: Buffer
): { mimeType: PrescriptionMimeType; ext: string } | null {
  if (buf.length < 8) return null;

  // PDF: %PDF-
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { mimeType: 'application/pdf', ext: 'pdf' };
  }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mimeType: 'image/png', ext: 'png' };
  }
  // WebP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }
  return null;
}

export class SupabasePrescriptionStorage {
  private readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly bucket = 'prescriptions';

  constructor() {
    const cfg = getSupabaseServerConfig();
    this.baseUrl = cfg.url.replace(/\/$/, '');
    this.serviceRoleKey = cfg.serviceRoleKey;
  }

  async savePrescription(
    buffer: Buffer,
    customerId: string,
    declaredMimeType?: string
  ): Promise<StoredPrescriptionResult> {
    if (!customerId || customerId.includes('..') || customerId.includes('/')) {
      throw new ValidationError('Invalid customer identifier for prescription storage.');
    }
    if (!buffer || buffer.length === 0) {
      throw new ValidationError('Uploaded prescription file is empty.');
    }
    if (buffer.length > MAX_PRESCRIPTION_BYTES) {
      throw new ValidationError('Prescription file exceeds maximum allowed size of 10 MB.');
    }
    const detected = detectPrescriptionFormat(buffer);
    if (!detected) {
      throw new ValidationError('Unsupported prescription format. Allowed: PDF, PNG, JPEG, WebP.');
    }
    if (declaredMimeType && declaredMimeType !== detected.mimeType) {
      throw new ValidationError('Declared MIME type does not match actual file signature.');
    }

    const objectPath = `${customerId}/${crypto.randomUUID()}.${detected.ext}`;
    const res = await fetch(`${this.baseUrl}/storage/v1/object/${this.bucket}/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: this.serviceRoleKey,
        Authorization: `Bearer ${this.serviceRoleKey}`,
        'Content-Type': detected.mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(buffer),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      throw new Error(`Supabase prescription upload failed (${res.status}).`);
    }

    return {
      objectPath,
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
    };
  }

  async createSignedUrl(objectPath: string, expiresInSeconds = 300): Promise<string> {
    if (!objectPath || objectPath.includes('..')) {
      throw new ValidationError('Invalid prescription object path.');
    }
    const res = await fetch(`${this.baseUrl}/storage/v1/object/sign/${this.bucket}/${objectPath}`, {
      method: 'POST',
      headers: {
        apikey: this.serviceRoleKey,
        Authorization: `Bearer ${this.serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`Failed to create signed prescription URL (${res.status}).`);
    }
    const data = (await res.json()) as { signedURL: string };
    return `${this.baseUrl}/storage/v1${data.signedURL}`;
  }

  async deletePrescription(objectPath: string): Promise<void> {
    if (!objectPath || objectPath.includes('..')) {
      throw new ValidationError('Invalid prescription object path.');
    }
    const res = await fetch(`${this.baseUrl}/storage/v1/object/${this.bucket}/${objectPath}`, {
      method: 'DELETE',
      headers: {
        apikey: this.serviceRoleKey,
        Authorization: `Bearer ${this.serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Supabase prescription delete failed (${res.status}).`);
    }
  }
}
