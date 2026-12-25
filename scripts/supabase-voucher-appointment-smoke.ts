import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SupabaseRestClient } from '../server/repositories/supabase/supabaseClient.js';
import { SupabaseVoucherRepository } from '../server/repositories/supabase/SupabaseVoucherRepository.js';
import { SupabaseAppointmentRepository } from '../server/repositories/supabase/SupabaseAppointmentRepository.js';

function loadEnvLocal() {
  const filePath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function main() {
  const db = new SupabaseRestClient();
  const vouchers = new SupabaseVoucherRepository(db);
  const appointments = new SupabaseAppointmentRepository(db);

  const suffix = crypto.randomUUID().slice(0, 8);
  const unverifiedCustId = crypto.randomUUID();
  const verifiedCustId = crypto.randomUUID();
  let staffId: string | null = null;
  let createdAppointmentId: string | null = null;

  try {
    const staffRows = await db.select<Record<string, unknown>>(
      'staff_users',
      'is_active=eq.true&limit=1'
    );
    staffId = String(staffRows[0].id);

    // 1. Create unverified & verified smoke customers
    await db.insert('customers', {
      id: unverifiedCustId,
      member_code: `SPX-UNV-${suffix.toUpperCase()}`,
      full_name: 'SMOKE_UNVERIFIED_USER',
      email: `smoke_unv_${suffix}@example.com`,
      preferred_store_id: 'spexsy-kengeri',
      mobile_verified: false,
      email_verified: true,
    });
    await db.insert('customers', {
      id: verifiedCustId,
      member_code: `SPX-VER-${suffix.toUpperCase()}`,
      full_name: 'SMOKE_VERIFIED_USER',
      mobile_number: `99999${Math.floor(10000 + Math.random() * 89999)}`,
      email: `smoke_ver_${suffix}@example.com`,
      preferred_store_id: 'spexsy-kengeri',
      mobile_verified: true,
      email_verified: true,
    });

    // 2. Unverified mobile must be rejected for voucher issuance
    let unverifiedRejected = false;
    try {
      await vouchers.claimWelcomeVoucher(unverifiedCustId);
    } catch {
      unverifiedRejected = true;
    }
    assert(unverifiedRejected, 'Unverified mobile customer must not receive welcome voucher');

    // 3. Verified mobile receives ₹500 voucher; duplicate issuance rejected by RPC
    const { voucher, alreadyExisted } = await vouchers.claimWelcomeVoucher(verifiedCustId);
    assert(!alreadyExisted && voucher.discountAmountPaise === 50000 && voucher.status === 'ACTIVE', 'Voucher issuance mismatch');

    let dupIssueRejected = false;
    try {
      await db.rpc('issue_welcome_voucher_atomic', { p_customer_id: verifiedCustId });
    } catch {
      dupIssueRejected = true;
    }
    assert(dupIssueRejected, 'Duplicate welcome voucher issuance must be rejected');

    // 4. Insufficient bill (< ₹2,000) rejected; eligible bill (₹2,500) redeemed; duplicate redemption rejected
    let minBillRejected = false;
    try {
      await vouchers.redeemVoucher({
        codeOrToken: voucher.displayCode,
        storeId: 'kengeri',
        staffId,
        purchaseCategory: 'spectacles',
        eligibleBillPaise: 150000,
        invoiceReference: `INV-LOW-${suffix}`,
      });
    } catch {
      minBillRejected = true;
    }
    assert(minBillRejected, 'Bill under ₹2,000 must be rejected');

    const redeemed = await vouchers.redeemVoucher({
      codeOrToken: voucher.displayCode,
      storeId: 'kengeri',
      staffId,
      purchaseCategory: 'spectacles',
      eligibleBillPaise: 250000,
      invoiceReference: `INV-OK-${suffix}`,
    });
    assert(redeemed.voucher.status === 'REDEEMED', 'Voucher status must be REDEEMED');
    assert(redeemed.redemption.discountAppliedPaise === 50000, 'Discount applied paise mismatch');

    let dupRedeemRejected = false;
    try {
      await vouchers.redeemVoucher({
        codeOrToken: voucher.displayCode,
        storeId: 'kengeri',
        staffId,
        purchaseCategory: 'spectacles',
        eligibleBillPaise: 250000,
        invoiceReference: `INV-DUP-${suffix}`,
      });
    } catch {
      dupRedeemRejected = true;
    }
    assert(dupRedeemRejected, 'Duplicate voucher redemption must be rejected');
    console.log('PASS | Welcome Voucher Lifecycle (mobile guard, issue, dup guard, min bill guard, redeem, dup redeem guard)');

    // 5. Appointment booking via book_appointment_atomic
    const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const apt = (await appointments.createAppointment(
      {
        id: verifiedCustId,
        name: 'SMOKE_VERIFIED_USER',
        phone: '9999912345',
        email: `smoke_ver_${suffix}@example.com`,
      },
      { id: 'spexsy-kengeri' },
      {
        storeId: 'spexsy-kengeri',
        serviceId: 'eye-checkup',
        dateIst: tomorrow,
        timeSlot: '11:00 AM',
      }
    )) as unknown as { id?: string };
    assert(Boolean(apt?.id), 'book_appointment_atomic did not return appointment row');
    createdAppointmentId = apt.id!;

    const listed = (await appointments.listCustomerAppointments(verifiedCustId)) as unknown[];
    assert(listed.length === 1, 'listCustomerAppointments did not return booked appointment');
    console.log('PASS | Appointment Atomic Booking + Retrieval (book_appointment_atomic)');
  } finally {
    if (createdAppointmentId) {
      await db.delete('appointment_status_history', `appointment_id=eq.${encodeURIComponent(createdAppointmentId)}`).catch(() => {});
      await db.delete('appointments', `id=eq.${encodeURIComponent(createdAppointmentId)}`).catch(() => {});
    }
    await db.delete('voucher_redemptions', `customer_id=eq.${encodeURIComponent(verifiedCustId)}`).catch(() => {});
    await db.delete('welcome_vouchers', `customer_id=eq.${encodeURIComponent(verifiedCustId)}`).catch(() => {});
    await db.delete('customers', `id=eq.${encodeURIComponent(unverifiedCustId)}`).catch(() => {});
    await db.delete('customers', `id=eq.${encodeURIComponent(verifiedCustId)}`).catch(() => {});
    console.log('CLEANUP | All voucher & appointment smoke records removed');
  }
}

main().catch((err) => {
  console.error('FAIL |', err instanceof Error ? err.message : err);
  process.exit(1);
});
