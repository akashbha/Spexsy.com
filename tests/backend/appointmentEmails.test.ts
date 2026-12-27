import { describe, it, expect } from 'vitest';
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
  serviceName: 'Eye Checkup',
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
  it('builds HTML and plain-text templates with all required booking fields', () => {
    const content = buildAppointmentEmailContent('BOOKING_RECEIVED', sampleAppointment);
    expect(content.subject).toContain('SPX-APT-1001');
    expect(content.html).toContain('Eye Checkup');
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
});
