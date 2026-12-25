import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';

export const REVIEW_DIR = 'D:\\Spexsy-review\\phase-3-8-2';

export async function saveReviewScreenshot(page: Page, filename: string): Promise<void> {
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  await page.screenshot({ path: path.join(REVIEW_DIR, filename), fullPage: false });
}

export async function registerCustomerInBrowser(
  page: Page,
  params: { fullName: string; mobileNumber: string; email: string }
): Promise<void> {
  await page.goto('/account?mode=register');
  await page.getByPlaceholder('e.g., Meera Rao').fill(params.fullName);
  await page.getByPlaceholder('98450 12345').fill(params.mobileNumber);
  await page.getByPlaceholder('meera@example.com').fill(params.email);

  const [startRes] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/v1/auth/register/start') && res.status() === 200
    ),
    page.getByRole('button', { name: /Continue to Verification/i }).click(),
  ]);
  const startJson = (await startRes.json()) as { data: { challengeId: string } };
  const challengeId = startJson.data.challengeId;

  const otpRes = await page.request.get(
    `/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otpJson = (await otpRes.json()) as { data: { otp: string } };

  await page.getByPlaceholder('Enter 6-digit OTP').fill(otpJson.data.otp);
  await page.getByRole('button', { name: /Verify & Unlock/i }).click();
  await page.getByText(`Hello, ${params.fullName}`).waitFor({ timeout: 10_000 });
}

export async function loginStaffInBrowser(page: Page, email: string): Promise<void> {
  await page.goto('/dashboard');
  await page.locator('#st-email').fill(email);

  const [startRes] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/v1/staff/auth/login/start') && res.status() === 200
    ),
    page.getByRole('button', { name: /Send Staff Verification OTP/i }).click(),
  ]);
  const startJson = (await startRes.json()) as { data: { challengeId: string } };
  const challengeId = startJson.data.challengeId;

  const otpRes = await page.request.get(
    `/api/v1/staff/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  const otpJson = (await otpRes.json()) as { data: { otp: string } };

  await page.getByPlaceholder('Enter 6-digit OTP').fill(otpJson.data.otp);
  await page.getByRole('button', { name: /Verify & Enter Staff Dashboard/i }).click();
  await page.getByText('Bengaluru Optical Operations').waitFor({ timeout: 10_000 });
}
