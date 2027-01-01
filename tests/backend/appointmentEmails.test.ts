import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  buildAppointmentEmailContent,
  dispatchAppointmentEmail,
  getStaffNotificationEmail,
} from '../../server/services/appointmentEmailService.js';
import type { PublicAppointment } from '../../shared/contracts/appointments.js';

const sampleAppointment: PublicAppointment = {
  id: 'appt-email-1',
  reference: 'SPX-APT-1001',
  customerId: 'cust-1',
  serviceId: 'eye-checkup',
  serviceName: 'Eye Checkup <Script>',
  durationMins: 30,
  storeId: 'spexsy-kengeri',
  storeName: 'SPEXSY Kengeri',
  storeSlug: 'kengeri',
  dateIst: '2027-04-01',
  timeSlot: '10:30 AM',
  status: 'PENDING',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  history: [],
};

describe('Appointment Transactional Email Service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('builds escaped HTML and plain-text templates with all required booking fields', () => {
    const content = buildAppointmentEmailContent('BOOKING_RECEIVED', sampleAppointment);
    expect(content.subject).toContain('SPX-APT-1001');
    expect(content.html).toContain('Eye Checkup &lt;Script&gt;');
    expect(content.html).toContain('SPEXSY Kengeri');
    expect(content.html).toContain('30 mins');
    expect(content.text).toContain('2027-04-01');
    expect(content.text).toContain('10:30 AM');
  });

  it('does not throw when RESEND_API_KEY is missing or recipient is empty', async () => {
    const prev = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    try {
      const r1 = await dispatchAppointmentEmail({
        event: 'BOOKING_RECEIVED',
        to: 'customer@example.com',
        appointment: sampleAppointment,
      });
      expect(r1.sent).toBe(false);
      expect(r1.skippedReason).toBe('resend_not_configured');

      const r2 = await dispatchAppointmentEmail({
        event: 'BOOKING_RECEIVED',
        to: '',
        appointment: sampleAppointment,
      });
      expect(r2.sent).toBe(false);
      expect(r2.skippedReason).toBe('missing_recipient');
      expect(getStaffNotificationEmail()).toBe('spexsy.support@gmail.com');
    } finally {
      if (prev !== undefined) process.env.RESEND_API_KEY = prev;
    }
  });

  it('retries once on 5xx, records providerMessageId, and suppresses duplicates', async () => {
    const prev = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = 're_test_dummy';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 502 })
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: 're_msg_123' }) });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const r1 = await dispatchAppointmentEmail({
        event: 'BOOKING_CONFIRMED',
        to: 'verified@example.com',
        appointment: { ...sampleAppointment, status: 'CONFIRMED' },
      });
      expect(r1.sent).toBe(true);
      expect(r1.providerMessageId).toBe('re_msg_123');
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const firstInit = fetchMock.mock.calls[0]?.[1] as { headers?: Record<string, string> };
      const idemHeader = firstInit?.headers?.['Idempotency-Key'] ?? '';
      expect(idemHeader).toMatch(/^spexsy-apt-[a-f0-9]{48}$/);
      expect(idemHeader).not.toContain('verified@example.com');

      const dup = await dispatchAppointmentEmail({
        event: 'BOOKING_CONFIRMED',
        to: 'verified@example.com',
        appointment: { ...sampleAppointment, status: 'CONFIRMED' },
      });
      expect(dup.sent).toBe(false);
      expect(dup.skippedReason).toBe('duplicate_suppressed');

      // BOOKING_RESCHEDULE_PROPOSED shows original & proposed slot without claiming confirmed
      const proposedApt: PublicAppointment = {
        ...sampleAppointment,
        storeId: 'spexsy-mallathalli',
        storeName: 'SPEXSY Mallathalli',
        storeSlug: 'mallathalli',
        status: 'RESCHEDULE_PROPOSED',
        proposedDateIst: '2027-04-03',
        proposedTimeSlot: '03:30 PM',
      };
      const propContent = buildAppointmentEmailContent('BOOKING_RESCHEDULE_PROPOSED', proposedApt);
      expect(propContent.subject).toContain('New Slot Proposed');
      expect(propContent.html).toContain('Original Date');
      expect(propContent.html).toContain('2027-04-01');
      expect(propContent.html).toContain('Proposed Date');
      expect(propContent.html).toContain('2027-04-03');
      expect(propContent.html).toContain('03:30 PM');
      expect(propContent.html).toContain('awaiting your confirmation');
      expect(propContent.html).toContain('SPEXSY Mallathalli');

      // Repeated proposals with different times are not suppressed
      const p1 = await dispatchAppointmentEmail({
        event: 'BOOKING_RESCHEDULE_PROPOSED',
        to: 'verified@example.com',
        appointment: proposedApt,
      });
      const p2 = await dispatchAppointmentEmail({
        event: 'BOOKING_RESCHEDULE_PROPOSED',
        to: 'verified@example.com',
        appointment: { ...proposedApt, proposedTimeSlot: '04:30 PM' },
      });
      expect(p1.sent).toBe(true);
      expect(p2.sent).toBe(true);

      // Invalid recipient is rejected cleanly
      const badRecip = await dispatchAppointmentEmail({
        event: 'BOOKING_DECLINED',
        to: 'not-an-email',
        appointment: { ...sampleAppointment, status: 'DECLINED' },
      });
      expect(badRecip.sent).toBe(false);
      expect(badRecip.skippedReason).toBe('invalid_recipient');
    } finally {
      if (prev === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = prev;
    }
  });
});
