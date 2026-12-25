import type { ServerConfig } from '../config/env.js';
import { LocalDevImageStorage, type ImageStorageAdapter } from './LocalDevImageStorage.js';
import { SupabasePrescriptionStorage } from './SupabasePrescriptionStorage.js';
import { SupabaseProductImageStorage } from './SupabaseProductImageStorage.js';

export function createProductImageStorage(config: ServerConfig): ImageStorageAdapter {
  if (config.supabaseConfigured && config.dataProvider === 'supabase') {
    return new SupabaseProductImageStorage();
  }
  return new LocalDevImageStorage();
}

export function createPrescriptionStorage(config: ServerConfig): SupabasePrescriptionStorage | null {
  if (config.supabaseConfigured) {
    return new SupabasePrescriptionStorage();
  }
  return null;
}
