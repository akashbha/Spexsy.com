import { DEFAULT_TIME_SLOTS, STUDIO_SERVICES } from '../../../src/data/storesData.js';
import type {
  PublicAppointmentService,
  PublicStore,
  StoreAvailabilityResult,
} from '../../../shared/contracts/api.js';
import type { AppointmentRepository } from '../interfaces/index.js';

export class MemoryAppointmentRepository implements AppointmentRepository {
  private readonly services: PublicAppointmentService[];

  constructor() {
    this.services = STUDIO_SERVICES.filter((s) => s.active).map((s) => ({
      id: s.id,
      name: s.name,
      durationMins: s.durationMins,
      summary: s.summary,
      inStoreOnly: s.inStoreOnly,
    }));
  }

  async listServices(): Promise<PublicAppointmentService[]> {
    return this.services;
  }

  async findServiceById(serviceId: string): Promise<PublicAppointmentService | null> {
    return this.services.find((s) => s.id === serviceId) || null;
  }

  async getSyntheticAvailability(
    store: PublicStore,
    dateIst: string,
    serviceId: string | null
  ): Promise<StoreAvailabilityResult> {
    const slots = DEFAULT_TIME_SLOTS.map((timeSlot, idx) => {
      // Deterministic synthetic fixture: mark one slot unavailable per store parity
      const isSyntheticBusy =
        (store.id === 'spexsy-kengeri' && idx === 1) ||
        (store.id === 'spexsy-mallathalli' && idx === 2);
      const capacity = 1;
      const remainingCapacity = isSyntheticBusy ? 0 : 1;

      return {
        timeSlot,
        available: remainingCapacity > 0,
        capacity,
        remainingCapacity,
      };
    });

    return {
      storeId: store.id,
      storeSlug: store.slug,
      serviceId,
      dateIst,
      timezone: 'Asia/Kolkata',
      isDevelopmentFixture: true,
      note: 'Development availability fixture only. Does not reflect live studio slot reservations.',
      slots,
    };
  }
}
