import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { ValidationError } from '../errors/AppError.js';

export interface StoredImageResult {
  filename: string;
  url: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  width: number;
  height: number;
}

export interface ImageStorageAdapter {
  saveImage(buffer: Buffer, declaredMimeType?: string): Promise<StoredImageResult>;
  readImage(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
}

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const MIN_DIM = 64;
const MAX_DIM = 2400;

function detectImageFormat(
  buf: Buffer
): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; ext: string; width: number; height: number } | null {
  if (buf.length < 24) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A, IHDR width/height at bytes 16..23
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
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    return { mimeType: 'image/png', ext: 'png', width, height };
  }

  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    const chunk = buf.subarray(12, 16).toString('ascii');
    if (chunk === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { mimeType: 'image/webp', ext: 'webp', width, height };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const width = buf.readUInt16LE(26) & 0x3fff;
      const height = buf.readUInt16LE(28) & 0x3fff;
      return { mimeType: 'image/webp', ext: 'webp', width, height };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      const width = (bits & 0x3fff) + 1;
      const height = ((bits >> 14) & 0x3fff) + 1;
      return { mimeType: 'image/webp', ext: 'webp', width, height };
    }
    return { mimeType: 'image/webp', ext: 'webp', width: 512, height: 512 };
  }

  // JPEG: FF D8 FF ... SOF0/SOF2
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) break;
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const height = buf.readUInt16BE(offset + 5);
        const width = buf.readUInt16BE(offset + 7);
        return { mimeType: 'image/jpeg', ext: 'jpg', width, height };
      }
      const len = buf.readUInt16BE(offset + 2);
      if (len < 2) break;
      offset += 2 + len;
    }
    return { mimeType: 'image/jpeg', ext: 'jpg', width: 512, height: 512 };
  }

  return null;
}

/**
 * Development-only local disk image storage adapter.
 * Production cloud storage (Supabase Storage / S3) will replace this in Phase 4.
 */
export class LocalDevImageStorage implements ImageStorageAdapter {
  private readonly baseDir: string;

  constructor(baseDir = path.resolve(process.cwd(), '.local-uploads', 'contact-lenses')) {
    this.baseDir = baseDir;
  }

  async saveImage(buffer: Buffer): Promise<StoredImageResult> {
    if (buffer.length === 0) {
      throw new ValidationError('Uploaded image file is empty.');
    }
    if (buffer.length > MAX_BYTES) {
      throw new ValidationError('Image exceeds maximum allowed size of 2 MB.');
    }

    const detected = detectImageFormat(buffer);
    if (!detected) {
      throw new ValidationError(
        'Unsupported or invalid image format. Only JPG, JPEG, PNG, and WebP images are allowed.'
      );
    }

    if (
      detected.width < MIN_DIM ||
      detected.height < MIN_DIM ||
      detected.width > MAX_DIM ||
      detected.height > MAX_DIM
    ) {
      throw new ValidationError(
        `Image dimensions must be between ${MIN_DIM}x${MIN_DIM} and ${MAX_DIM}x${MAX_DIM} pixels.`
      );
    }

    await fs.mkdir(this.baseDir, { recursive: true });
    const filename = `cl-img-${crypto.randomUUID()}.${detected.ext}`;
    await fs.writeFile(path.join(this.baseDir, filename), buffer);

    return {
      filename,
      url: `/api/v1/contact-lenses/uploads/${filename}`,
      mimeType: detected.mimeType,
      sizeBytes: buffer.length,
      width: detected.width,
      height: detected.height,
    };
  }

  async readImage(filename: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    if (!/^cl-img-[a-f0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      return null;
    }
    const target = path.join(this.baseDir, filename);
    try {
      const buffer = await fs.readFile(target);
      const mimeType = filename.endsWith('.png')
        ? 'image/png'
        : filename.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      return { buffer, mimeType };
    } catch {
      return null;
    }
  }
}

export const devImageStorage = new LocalDevImageStorage();
