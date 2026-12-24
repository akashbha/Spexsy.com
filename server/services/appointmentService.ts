import type {
  PublicAppointmentService,
  StoreAvailabilityResult,
} from '../../shared/contracts/api.js';
import { NotFoundError, ValidationError } from '../errors/AppError.js';
import type { RepositoryRegistry } from '../repositories/interfaces/index.js';

export function getTodayIstDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function isValidCalendarDate(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export const appointmentService = {
  async listServices(repos: RepositoryRegistry): Promise<PublicAppointmentService[]> {
    return repos.appointments.listServices();
  },

  async getStoreAvailability(
    repos: RepositoryRegistry,
    storeSlug: string,
    dateParam?: string,
    serviceIdParam?: string
  ): Promise<StoreAvailabilityResult> {
    const store = await repos.stores.findStoreBySlug(storeSlug);
    if (!store) {
      throw new NotFoundError(`Store "${storeSlug}" was not found.`);
    }

    const todayIst = getTodayIstDateString();
    const targetDate = dateParam || todayIst;

    if (!isValidCalendarDate(targetDate)) {
      throw new ValidationError('Invalid calendar date.', {
        date: ['Please provide a valid YYYY-MM-DD calendar date.'],
      });
    }

    if (targetDate < todayIst) {
      throw new ValidationError('Past dates cannot be queried for availability.', {
        date: [`Date must be ${todayIst} (IST) or later.`],
      });
    }

    let validatedServiceId: string | null = null;
    if (serviceIdParam) {
      const svc = await repos.appointments.findServiceById(serviceIdParam);
      if (!svc || !store.availableServiceIds.includes(svc.id)) {
        throw new ValidationError('Invalid appointment service for this studio.', {
          serviceId: [`Service "${serviceIdParam}" is not available at ${store.name}.`],
        });
      }
      validatedServiceId = svc.id;
    }

    return repos.appointments.getSyntheticAvailability(store, targetDate, validatedServiceId);
  },
};
