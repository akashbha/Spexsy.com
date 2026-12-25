import crypto from 'node:crypto';
import { ValidationError } from '../errors/AppError.js';
import { getSupabaseServerConfig } from '../repositories/supabase/supabaseClient.js';
import type { ImageStorageAdapter, StoredImageResult } from './LocalDevImageStorage.js';

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const MIN_DIM = 64;
const MAX_DIM = 4096;

function detectImageFormat(
  buf: Buffer
): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string; width: number; height: number } | null {
  if (buf.length < 24) return null;

  // Reject SVG or executable signatures explicitly
  const head = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<svg') || head.startsWith('<?xml') || head.startsWith('mz')) {
    return null;
  }

  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return {
      mimeType: 'image/png',
      ext: 'png',
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }

  // WebP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp', width: 512, height: 512 };
  }

  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg', width: 512, height: 512 };
  }

  return null;
}

export class SupabaseProductImageStorage implements ImageStorageAdapter {
  private readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly bucket = 'product-images';

  constructor() {
    const cfg = getSupabaseServerConfig();
    this.baseUrl = cfg.url.replace(/\/$/, '');
    this.serviceRoleKey = cfg.serviceRoleKey;
  }

  async saveImage(buffer: Buffer, declaredMimeType?: string): Promise<StoredImageResult> {
    if (!buffer || buffer.length === 0) {
      throw new ValidationError('Uploaded image file is empty.');
    }
    if (buffer.length > MAX_BYTES) {
      throw new ValidationError('Image exceeds maximum allowed size of 5 MB.');
    }
    const detected = detectImageFormat(buffer);
    if (!detected) {
      throw new ValidationError('Unsupported or unsafe image format. Allowed: PNG, JPEG, WebP.');
    }
    if (declaredMimeType && declaredMimeType !== detected.mimeType) {
      throw new ValidationError(
        `Declared MIME type (${declaredMimeType}) does not match actual file signature (${detected.mimeType}).`
      );
    }
    if (
      detected.width < MIN_DIM ||
      detected.height < MIN_DIM ||
      detected.width > MAX_DIM ||
      detected.height > MAX_DIM
    ) {
      throw new ValidationError(`Image dimensions must be between ${MIN_DIM}px and ${MAX_DIM}px.`);
    }

    const filename = `products/${crypto.randomUUID()}.${detected.ext}`;
    const res = await fetch(`${this.baseUrl}/storage/v1/object/${this.bucket}/${filename}`, {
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
      throw new Error(`Supabase product image upload failed (${res.status}).`);
    }

    return {
      filename,
      url: `${this.baseUrl}/storage/v1/object/public/${this.bucket}/${filename}`,
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
      width: detected.width,
      height: detected.height,
    };
  }

  async readImage(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    if (!filename || filename.includes('..')) {
      throw new ValidationError('Invalid storage object path.');
    }
    const res = await fetch(`${this.baseUrl}/storage/v1/object/public/${this.bucket}/${filename}`, {
      method: 'GET',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    const mimeType = res.headers.get('content-type') || 'application/octet-stream';
    return { buffer: Buffer.from(arrayBuffer), mimeType };
  }

  async deleteImage(filename: string): Promise<void> {
    if (!filename || filename.includes('..')) {
      throw new ValidationError('Invalid storage object path.');
    }
    const res = await fetch(`${this.baseUrl}/storage/v1/object/${this.bucket}/${filename}`, {
      method: 'DELETE',
      headers: {
        apikey: this.serviceRoleKey,
        Authorization: `Bearer ${this.serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Supabase product image delete failed (${res.status}).`);
    }
  }
}
