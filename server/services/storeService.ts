import type { PublicAppointmentService, PublicStore } from '../../shared/contracts/api.js';
import { NotFoundError } from '../errors/AppError.js';
import type { RepositoryRegistry } from '../repositories/interfaces/index.js';

export const storeService = {
  async listStores(repos: RepositoryRegistry): Promise<PublicStore[]> {
    return repos.stores.listStores();
  },

  async getStoreBySlug(repos: RepositoryRegistry, slug: string): Promise<PublicStore> {
    const store = await repos.stores.findStoreBySlug(slug);
    if (!store) {
      throw new NotFoundError(`Store "${slug}" was not found.`);
    }
    return store;
  },

  async getStoreServices(
    repos: RepositoryRegistry,
    slug: string
  ): Promise<{ store: PublicStore; services: PublicAppointmentService[] }> {
    const store = await this.getStoreBySlug(repos, slug);
    const allServices = await repos.appointments.listServices();
    const services = allServices.filter((s) => store.availableServiceIds.includes(s.id));
    return { store, services };
  },
};
