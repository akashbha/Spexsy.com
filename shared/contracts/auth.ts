export type OtpPurpose = 'register' | 'login' | 'recover';

export interface PublicCustomerProfile {
  customerId: string;
  fullName: string;
  mobileMasked: string;
  email: string;
  mobileVerified: boolean;
  emailVerified: boolean;
  preferredStoreId: string;
  birthMonth?: string;
  registeredAt: string;
}

export interface AuthSessionData {
  authenticated: boolean;
  customer: PublicCustomerProfile | null;
  authProvider: 'development' | 'supabase';
  environment: 'development' | 'test' | 'production';
}

export interface RegisterStartInput {
  fullName: string;
  mobileNumber: string;
  email: string;
  preferredStoreId?: string;
  birthMonth?: string;
  consentGiven: boolean;
}

export interface LoginStartInput {
  mobileNumber: string;
}

export interface RecoverStartInput {
  mobileNumber: string;
}

export interface OtpChallengeStartData {
  challengeId: string;
  purpose: OtpPurpose;
  maskedDestination: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  devNotice?: string;
}

export interface OtpVerifyInput {
  challengeId: string;
  otp: string;
}

export interface OtpResendInput {
  challengeId: string;
}

export interface AuthSuccessData {
  customer: PublicCustomerProfile;
  message: string;
}
