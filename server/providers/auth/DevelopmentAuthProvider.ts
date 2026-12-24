import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { OtpPurpose } from '../../../shared/contracts/auth.js';
import type { ServerConfig } from '../../config/env.js';
import { RateLimitError, ValidationError } from '../../errors/AppError.js';
import type {
  AuthProvider,
  IssuedChallenge,
  PendingRegistrationPayload,
  VerifiedChallengeResult,
} from './AuthProvider.js';

interface StoredChallenge {
  challengeId: string;
  normalizedMobile: string;
  purpose: OtpPurpose;
  otpHash: string;
  salt: string;
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  expiresAtMs: number;
  resendAvailableAtMs: number;
  consumed: boolean;
  superseded: boolean;
  pendingRegistration?: PendingRegistrationPayload;
  existingCustomerId?: string;
  devPlainOtpForLocalTestOnly?: string;
}

function hashOtp(otp: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${otp}`).digest('hex');
}

export class DevelopmentAuthProvider implements AuthProvider {
  public readonly name = 'development' as const;
  private readonly challenges = new Map<string, StoredChallenge>();

  constructor(private readonly config: ServerConfig) {}

  private generateSecureOtp(): string {
    const min = 10 ** (this.config.otpLength - 1);
    const max = 10 ** this.config.otpLength;
    return randomInt(min, max).toString();
  }

  async startChallenge(params: {
    normalizedMobile: string;
    purpose: OtpPurpose;
    pendingRegistration?: PendingRegistrationPayload;
    existingCustomerId?: string;
  }): Promise<IssuedChallenge> {
    const now = Date.now();

    // Supersede any prior active challenges for the same mobile + purpose
    for (const existing of this.challenges.values()) {
      if (
        existing.normalizedMobile === params.normalizedMobile &&
        existing.purpose === params.purpose &&
        !existing.consumed &&
        !existing.superseded
      ) {
        existing.superseded = true;
      }
    }

    const challengeId = `chl_${randomBytes(16).toString('base64url')}`;
    const otp = this.generateSecureOtp();
    const salt = randomBytes(12).toString('hex');

    const record: StoredChallenge = {
      challengeId,
      normalizedMobile: params.normalizedMobile,
      purpose: params.purpose,
      otpHash: hashOtp(otp, salt),
      salt,
      attempts: 0,
      maxAttempts: this.config.otpMaxAttempts,
      createdAtMs: now,
      expiresAtMs: now + this.config.otpExpirySeconds * 1000,
      resendAvailableAtMs: now + this.config.otpResendCooldownSeconds * 1000,
      consumed: false,
      superseded: false,
      pendingRegistration: params.pendingRegistration,
      existingCustomerId: params.existingCustomerId,
      devPlainOtpForLocalTestOnly: otp,
    };

    this.challenges.set(challengeId, record);

    return {
      challengeId,
      purpose: params.purpose,
      expiresInSeconds: this.config.otpExpirySeconds,
      resendCooldownSeconds: this.config.otpResendCooldownSeconds,
    };
  }

  async resendChallenge(challengeId: string): Promise<IssuedChallenge> {
    const existing = this.challenges.get(challengeId);
    if (!existing || existing.consumed || existing.superseded) {
      throw new ValidationError('Verification session is no longer active. Please start again.', {
        challengeId: ['Challenge is invalid or already completed.'],
      });
    }

    const now = Date.now();
    if (now < existing.resendAvailableAtMs) {
      const waitSec = Math.ceil((existing.resendAvailableAtMs - now) / 1000);
      throw new RateLimitError();
    }

    return this.startChallenge({
      normalizedMobile: existing.normalizedMobile,
      purpose: existing.purpose,
      pendingRegistration: existing.pendingRegistration,
      existingCustomerId: existing.existingCustomerId,
    });
  }

  async verifyChallenge(params: {
    challengeId: string;
    otp: string;
    expectedPurpose: OtpPurpose;
  }): Promise<VerifiedChallengeResult> {
    const challenge = this.challenges.get(params.challengeId);
    if (!challenge) {
      throw new ValidationError('Invalid or expired verification challenge.', {
        otp: ['Verification challenge was not found. Please request a new OTP.'],
      });
    }

    if (challenge.purpose !== params.expectedPurpose) {
      throw new ValidationError('Verification challenge purpose mismatch.', {
        otp: ['This OTP cannot be used for the requested action.'],
      });
    }

    if (challenge.consumed) {
      throw new ValidationError('This OTP has already been used.', {
        otp: ['Please request a new verification code.'],
      });
    }

    if (challenge.superseded) {
      throw new ValidationError('A newer OTP was issued. Please use the latest code.', {
        otp: ['This verification code has been superseded.'],
      });
    }

    const now = Date.now();
    if (now > challenge.expiresAtMs) {
      throw new ValidationError('This verification code has expired.', {
        otp: ['Your OTP has expired. Please request a new code.'],
      });
    }

    if (challenge.attempts >= challenge.maxAttempts) {
      throw new RateLimitError();
    }

    challenge.attempts += 1;
    const candidateHash = hashOtp(params.otp.trim(), challenge.salt);
    const match = timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(challenge.otpHash, 'hex')
    );

    if (!match) {
      const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
      throw new ValidationError(
        remaining > 0
          ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
          : 'Maximum verification attempts exceeded. Please request a new code.',
        { otp: ['Incorrect verification code.'] }
      );
    }

    challenge.consumed = true;
    challenge.devPlainOtpForLocalTestOnly = undefined;

    return {
      normalizedMobile: challenge.normalizedMobile,
      purpose: challenge.purpose,
      pendingRegistration: challenge.pendingRegistration,
      existingCustomerId: challenge.existingCustomerId,
    };
  }

  /**
   * Isolated localhost-only test helper. Never exposed in production or Vercel previews.
   */
  getLastOtpForLocalTest(challengeId: string): string | null {
    const c = this.challenges.get(challengeId);
    if (!c || c.consumed || c.superseded || Date.now() > c.expiresAtMs) {
      return null;
    }
    return c.devPlainOtpForLocalTestOnly || null;
  }

  expireChallengeForTest(challengeId: string): void {
    const c = this.challenges.get(challengeId);
    if (c) {
      c.expiresAtMs = Date.now() - 1000;
    }
  }
}
