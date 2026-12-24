import type { CreateEnquiryInput, EnquirySubmissionResult } from '../../shared/contracts/api.js';
import type { ServerConfig } from '../config/env.js';
import { ConfigurationError, ValidationError } from '../errors/AppError.js';
import type { RepositoryRegistry } from '../repositories/interfaces/index.js';

export const enquiryService = {
  async submitEnquiry(
    repos: RepositoryRegistry,
    config: ServerConfig,
    input: CreateEnquiryInput
  ): Promise<EnquirySubmissionResult> {
    // Explicit guard: temporary memory writes must never execute in production
    if (config.appEnv === 'production' || config.dataProvider !== 'memory') {
      throw new ConfigurationError(
        'Enquiry persistence requires a configured production database (Phase 3.2).'
      );
    }

    if (input.preferredStoreSlug) {
      const store = await repos.stores.findStoreBySlug(input.preferredStoreSlug);
      if (!store) {
        throw new ValidationError('Invalid store preference.', {
          preferredStoreSlug: [`Unknown store "${input.preferredStoreSlug}".`],
        });
      }
    }

    // Never log enquiry contents, phone numbers, or emails
    return repos.enquiries.createEnquiry({
      ...input,
      email: input.email ? input.email : undefined,
    });
  },
};
