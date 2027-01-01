import fs from 'node:fs';
import path from 'node:path';
import { expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page, type TestInfo } from '@playwright/test';

export const REVIEW_DIR = 'D:\\Spexsy-review\\phase-3-8-2';

export const DEV_STAFF_ACCOUNTS = {
  admin: 'admin.dev@spexsy.local',
  kengeriManager: 'kengeri.manager@spexsy.local',
  mallathalliStaff: 'mallathalli.staff@spexsy.local',
  optometrist: 'optom.dev@spexsy.local',
} as const;

export async function saveReviewScreenshot(page: Page, filename: string): Promise<void> {
  fs.mkdirSync(REVIEW_DIR, { recursive: true });
  await page.screenshot({ path: path.join(REVIEW_DIR, filename), fullPage: false });
}


// Keep the staff test independent of the customer email provider in memory mode.
export async function registerTestCustomer(page: Page,
  customer: { fullName: string; mobileNumber: string; email: string }) {
  const start = await page.request.post('/api/v1/auth/register/start', {
    data: { ...customer, preferredStoreId: 'spexsy-kengeri', birthMonth: 'October', consentGiven: true },
  });
  expect(start.status()).toBe(200);
  const { challengeId } = (await start.json()).data;
  const code = await page.request.get('/api/v1/auth/dev/last-otp', { params: { challengeId } });
  expect(code.ok()).toBeTruthy();
  const verified = await page.request.post('/api/v1/auth/register/verify', {
    data: { challengeId, otp: (await code.json()).data.otp },
  });
  expect(verified.status()).toBe(201);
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
    page.waitForResponse((res) => res.url().includes('/api/v1/auth/register/start')),
    page.getByRole('button', { name: /Continue to Verification/i }).click(),
  ]);
  if (startRes.status() !== 200) {
    throw new Error(`register/start failed with HTTP ${startRes.status()}: ${await startRes.text()}`);
  }
  const startJson = (await startRes.json()) as { data: { challengeId: string } };
  const challengeId = startJson.data.challengeId;

  const otpRes = await page.request.get(
    `/api/v1/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  if (otpRes.status() !== 200) {
    throw new Error(`dev/last-otp failed with HTTP ${otpRes.status()}`);
  }
  const otpJson = (await otpRes.json()) as { data: { otp: string } };

  await page.getByPlaceholder('Enter 6-digit OTP').fill(otpJson.data.otp);
  const [verifyRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/v1/auth/register/verify')),
    page.getByRole('button', { name: /Verify & Unlock/i }).click(),
  ]);
  if (verifyRes.status() !== 200 && verifyRes.status() !== 201) {
    throw new Error(`register/verify failed with HTTP ${verifyRes.status()}: ${await verifyRes.text()}`);
  }
  await page.getByRole('heading', { name: `Hello, ${params.fullName}`, exact: true }).waitFor({ timeout: 10_000 });
}

export async function loginStaffInBrowser(page: Page, email: string): Promise<void> {
  await page.goto('/dashboard');
  await page
    .getByText('Checking active staff session...')
    .waitFor({ state: 'detached', timeout: 10_000 })
    .catch(() => {});
  const emailInput = page.locator('#st-email');
  await emailInput.waitFor({ state: 'visible', timeout: 10_000 });
  await emailInput.fill(email);
  await expect(emailInput).toHaveValue(email);

  const [startRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/v1/staff/auth/login/start')),
    page.getByRole('button', { name: /Send Staff Verification OTP/i }).click(),
  ]);
  if (startRes.status() !== 200) {
    throw new Error(`staff/login/start failed with HTTP ${startRes.status()}: ${await startRes.text()}`);
  }
  const startJson = (await startRes.json()) as { data: { challengeId: string } };
  const challengeId = startJson.data.challengeId;

  const otpRes = await page.request.get(
    `/api/v1/staff/auth/dev/last-otp?challengeId=${encodeURIComponent(challengeId)}`
  );
  if (otpRes.status() !== 200) {
    throw new Error(`staff dev/last-otp failed with HTTP ${otpRes.status()}`);
  }
  const otpJson = (await otpRes.json()) as { data: { otp: string } };

  await page.getByPlaceholder('Enter 6-digit OTP').fill(otpJson.data.otp);
  const [verifyRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/v1/staff/auth/login/verify')),
    page.getByRole('button', { name: /Verify & Enter Staff Dashboard/i }).click(),
  ]);
  if (verifyRes.status() !== 200) {
    throw new Error(`staff/login/verify failed with HTTP ${verifyRes.status()}: ${await verifyRes.text()}`);
  }
  await page.getByText('Bengaluru Optical Operations').waitFor({ timeout: 10_000 });
}

export async function createIsolatedContext(
  browser: Browser,
  testInfo: TestInfo,
  options: BrowserContextOptions = {}
): Promise<BrowserContext> {
  const testId = `${testInfo.testId}-${testInfo.repeatEachIndex}-${Math.random().toString(36).slice(2, 8)}`;
  return browser.newContext({
    ...options,
    extraHTTPHeaders: {
      ...(options.extraHTTPHeaders ?? {}),
      'x-spexsy-test-id': testId,
    },
  });
}

export async function selectAvailableAppointmentSlot(page: Page, preferredIndex = 0): Promise<string> {
  const slotLocator = page.locator('button:not([disabled])').filter({ hasText: /\d{1,2}:\d{2}\s*(AM|PM)/i });
  await slotLocator.first().waitFor({ state: 'visible', timeout: 10_000 });
  const count = await slotLocator.count();
  if (count === 0) {
    throw new Error('No enabled appointment slots available on /book Step 3.');
  }
  const target = slotLocator.nth(preferredIndex % count);
  const slotLabel = (await target.innerText()).trim();
  await target.click();
  return slotLabel;
}

export async function navigateBookToAvailableSlot(
  page: Page,
  options: { studioName?: 'Kengeri' | 'Mallathalli'; preferredSlotIndex?: number } = {}
): Promise<string> {
  const { studioName = 'Kengeri', preferredSlotIndex = 0 } = options;
  await page.goto('/book');
  const welcomeClose = page
    .locator('#welcome-offer-title')
    .locator('..')
    .getByRole('button', { name: /close|dismiss|later|×/i })
    .first();
  if (await welcomeClose.isVisible({ timeout: 1500 }).catch(() => false)) {
    await welcomeClose.click();
  }
  await page.getByRole('button', { name: /Continue/i }).click(); // Step 1 -> 2
  await expect(page.getByRole('heading', { name: /Choose a studio supporting/i })).toBeVisible({ timeout: 10_000 });
  const studioBtn = page.getByRole('button', { name: new RegExp(studioName, 'i') }).first();
  await studioBtn.waitFor({ state: 'visible', timeout: 10_000 });
  if (studioName === 'Mallathalli') {
    await studioBtn.click();
  }
  await page.getByRole('button', { name: /Continue/i }).click(); // Step 2 -> 3
  await page.getByText(/Time Slots for/i).waitFor({ state: 'visible', timeout: 10_000 });
  return selectAvailableAppointmentSlot(page, preferredSlotIndex);
}
