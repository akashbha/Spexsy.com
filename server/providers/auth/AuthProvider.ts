import type { OtpPurpose } from '../../../shared/contracts/auth.js';

export interface PendingRegistrationPayload {
  fullName: string;
  normalizedMobile: string;
  normalizedEmail: string;
  preferredStoreId: string;
  birthMonth?: string;
}

export interface IssuedChallenge {
  challengeId: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
}

export interface VerifiedChallengeResult {
  normalizedMobile: string;
  purpose: OtpPurpose;
  pendingRegistration?: PendingRegistrationPayload;
  existingCustomerId?: string;
}

export interface AuthProvider {
  readonly name: 'development' | 'supabase';
  startChallenge(params: {
    normalizedMobile: string;
    purpose: OtpPurpose;
    pendingRegistration?: PendingRegistrationPayload;
    existingCustomerId?: string;
  }): Promise<IssuedChallenge>;
  resendChallenge(challengeId: string): Promise<IssuedChallenge>;
  verifyChallenge(params: {
    challengeId: string;
    otp: string;
    expectedPurpose: OtpPurpose;
  }): Promise<VerifiedChallengeResult>;
}
