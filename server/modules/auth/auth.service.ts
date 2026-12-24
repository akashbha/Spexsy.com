import type {
  AuthSessionData,
  AuthSuccessData,
  OtpChallengeStartData,
  PublicCustomerProfile,
} from '../../../shared/contracts/auth.js';
import type { ServerConfig } from '../../config/env.js';
import {
  ConfigurationError,
  ValidationError,
} from '../../errors/AppError.js';
import { DevelopmentAuthProvider } from '../../providers/auth/DevelopmentAuthProvider.js';
import { maskIndianMobile } from '../../repositories/memory/MemoryCustomerRepository.js';
import type { RepositoryRegistry } from '../../repositories/interfaces/index.js';
import { normalizeEmail, normalizeIndianMobile } from './auth.schemas.js';

const cachedDevProviders = new WeakMap<ServerConfig, DevelopmentAuthProvider>();
let defaultDevProvider: DevelopmentAuthProvider | null = null;

export function getAuthProvider(config: ServerConfig): DevelopmentAuthProvider {
  if (config.appEnv === 'production' && config.authProvider === 'development') {
    throw new ConfigurationError(
      'Development authentication provider is strictly disabled in production.'
    );
  }
  if (config.authProvider === 'supabase') {
    if (!config.supabaseConfigured || !config.authConfigured) {
      throw new ConfigurationError(
        'Supabase authentication is selected but required credentials are not configured.'
      );
    }
    throw new ConfigurationError(
      'Supabase Auth provider will be enabled in Phase 3.3.'
    );
  }
  if (config.authProvider !== 'development') {
    throw new ConfigurationError(`Unsupported auth provider: ${String(config.authProvider)}`);
  }

  // Keep a deterministic provider instance per ServerConfig (or singleton for default env)
  const existing = cachedDevProviders.get(config);
  if (existing) return existing;
  if (!defaultDevProvider) {
    defaultDevProvider = new DevelopmentAuthProvider(config);
  }
  cachedDevProviders.set(config, defaultDevProvider);
  return defaultDevProvider;
}

export function createIsolatedAuthServiceForConfig(config: ServerConfig): DevelopmentAuthProvider {
  const provider = new DevelopmentAuthProvider(config);
  cachedDevProviders.set(config, provider);
  return provider;
}

export const authService = {
  async startRegistration(
    repos: RepositoryRegistry,
    config: ServerConfig,
    input: {
      fullName: string;
      mobileNumber: string;
      email: string;
      preferredStoreId?: string;
      birthMonth?: string;
    }
  ): Promise<OtpChallengeStartData> {
    const provider = getAuthProvider(config);
    const normalizedMobile = normalizeIndianMobile(input.mobileNumber);
    const normalizedEmail = normalizeEmail(input.email);

    const existingMobile = await repos.customers.findByMobile(normalizedMobile);
    const existingEmail = await repos.customers.findByEmail(normalizedEmail);
    if (existingMobile || existingEmail) {
      throw new ValidationError(
        'An account with this mobile number or email is already registered. Please sign in instead.',
        {
          mobileNumber: ['If you already have an account, please sign in using mobile OTP.'],
        }
      );
    }

    const storeId = input.preferredStoreId || 'spexsy-kengeri';
    const stores = await repos.stores.listStores();
    if (!stores.some((s) => s.id === storeId)) {
      throw new ValidationError('Invalid preferred studio selected.', {
        preferredStoreId: ['Please select a valid SPEXSY Bengaluru studio.'],
      });
    }

    const issued = await provider.startChallenge({
      normalizedMobile,
      purpose: 'register',
      pendingRegistration: {
        fullName: input.fullName.trim(),
        normalizedMobile,
        normalizedEmail,
        preferredStoreId: storeId,
        birthMonth: input.birthMonth?.trim() || undefined,
      },
    });

    return {
      challengeId: issued.challengeId,
      purpose: issued.purpose,
      maskedDestination: maskIndianMobile(normalizedMobile),
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
      devNotice:
        'Development mode: OTP is delivered only to the localhost test delivery helper, never via SMS.',
    };
  },

  async verifyRegistration(
    repos: RepositoryRegistry,
    config: ServerConfig,
    input: { challengeId: string; otp: string },
    existingSessionToken?: string
  ): Promise<{ data: AuthSuccessData; sessionToken: string }> {
    const provider = getAuthProvider(config);
    const verified = await provider.verifyChallenge({
      challengeId: input.challengeId,
      otp: input.otp,
      expectedPurpose: 'register',
    });

    if (!verified.pendingRegistration) {
      throw new ValidationError('Registration details missing from challenge.');
    }

    const dupMobile = await repos.customers.findByMobile(
      verified.pendingRegistration.normalizedMobile
    );
    if (dupMobile) {
      throw new ValidationError('This mobile number is already registered. Please sign in.');
    }

    const customer = await repos.customers.createVerifiedCustomer(
      verified.pendingRegistration
    );
    const session = await repos.sessions.rotateSession(
      existingSessionToken || '',
      customer.customerId,
      config.sessionTtlSeconds
    );

    return {
      data: {
        customer: repos.customers.toPublicProfile(customer),
        message: 'Account verified and signed in.',
      },
      sessionToken: session.token,
    };
  },

  async startLogin(
    repos: RepositoryRegistry,
    config: ServerConfig,
    input: { mobileNumber: string },
    purpose: 'login' | 'recover' = 'login'
  ): Promise<OtpChallengeStartData> {
    const provider = getAuthProvider(config);
    const normalizedMobile = normalizeIndianMobile(input.mobileNumber);
    const existing = await repos.customers.findByMobile(normalizedMobile);

    // Issue challenge uniformly even if unknown to prevent account enumeration;
    // verification will fail cleanly if no registered customer exists.
    const issued = await provider.startChallenge({
      normalizedMobile,
      purpose,
      existingCustomerId: existing?.customerId,
    });

    return {
      challengeId: issued.challengeId,
      purpose: issued.purpose,
      maskedDestination: maskIndianMobile(normalizedMobile),
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
      devNotice:
        'Development mode: OTP is delivered only to the localhost test delivery helper, never via SMS.',
    };
  },

  async verifyLoginOrRecover(
    repos: RepositoryRegistry,
    config: ServerConfig,
    input: { challengeId: string; otp: string },
    expectedPurpose: 'login' | 'recover',
    existingSessionToken?: string
  ): Promise<{ data: AuthSuccessData; sessionToken: string }> {
    const provider = getAuthProvider(config);
    const verified = await provider.verifyChallenge({
      challengeId: input.challengeId,
      otp: input.otp,
      expectedPurpose,
    });

    const customer = verified.existingCustomerId
      ? await repos.customers.findById(verified.existingCustomerId)
      : await repos.customers.findByMobile(verified.normalizedMobile);

    if (!customer) {
      throw new ValidationError(
        'No registered SPEXSY account was found for this mobile number. Please create an account first.',
        { mobileNumber: ['Account not found.'] }
      );
    }

    const session = await repos.sessions.rotateSession(
      existingSessionToken || '',
      customer.customerId,
      config.sessionTtlSeconds
    );

    return {
      data: {
        customer: repos.customers.toPublicProfile(customer),
        message:
          expectedPurpose === 'recover'
            ? 'Mobile ownership verified. You are now signed in.'
            : 'Signed in successfully.',
      },
      sessionToken: session.token,
    };
  },

  async resendOtp(
    config: ServerConfig,
    challengeId: string
  ): Promise<OtpChallengeStartData> {
    const provider = getAuthProvider(config);
    const issued = await provider.resendChallenge(challengeId);
    return {
      challengeId: issued.challengeId,
      purpose: issued.purpose,
      maskedDestination: 'Registered mobile',
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
      devNotice:
        'Development mode: A new OTP was generated and old codes were invalidated.',
    };
  },

  async getSessionState(
    repos: RepositoryRegistry,
    config: ServerConfig,
    customerId: string | null
  ): Promise<AuthSessionData> {
    if (!customerId) {
      return {
        authenticated: false,
        customer: null,
        authProvider: config.authProvider,
        environment: config.appEnv,
      };
    }

    const record = await repos.customers.findById(customerId);
    if (!record) {
      return {
        authenticated: false,
        customer: null,
        authProvider: config.authProvider,
        environment: config.appEnv,
      };
    }

    return {
      authenticated: true,
      customer: repos.customers.toPublicProfile(record),
      authProvider: config.authProvider,
      environment: config.appEnv,
    };
  },

  async getMyProfile(
    repos: RepositoryRegistry,
    customerId: string
  ): Promise<PublicCustomerProfile> {
    const record = await repos.customers.findById(customerId);
    if (!record) {
      throw new ValidationError('Customer profile not found.');
    }
    return repos.customers.toPublicProfile(record);
  },

  async logout(repos: RepositoryRegistry, sessionToken: string | undefined): Promise<void> {
    if (sessionToken) {
      await repos.sessions.deleteSession(sessionToken);
    }
  },
};
