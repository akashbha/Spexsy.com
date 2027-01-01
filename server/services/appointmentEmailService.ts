import crypto from 'node:crypto';
import type { PublicAppointment } from '../../shared/contracts/appointments.js';

export type AppointmentEmailEvent =
  | 'BOOKING_RECEIVED'
  | 'STAFF_NEW_BOOKING'
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_RESCHEDULE_PROPOSED'
  | 'BOOKING_RESCHEDULED'
  | 'BOOKING_DECLINED'
  | 'BOOKING_CANCELLED';

const sentKeys = new Set<string>();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAppointmentEmailContent(
  event: AppointmentEmailEvent,
  appointment: PublicAppointment
): { subject: string; html: string; text: string } {
  const studioName = appointment.storeId.includes('mallathalli') ? 'SPEXSY Mallathalli' : 'SPEXSY Kengeri';
  const titleMap: Record<AppointmentEmailEvent, string> = {
    BOOKING_RECEIVED: `Booking Request Received — ${appointment.reference}`,
    STAFF_NEW_BOOKING: `New Studio Booking (${studioName}) — ${appointment.reference}`,
    BOOKING_CONFIRMED: `Appointment Confirmed — ${appointment.reference}`,
    BOOKING_RESCHEDULE_PROPOSED: `New Slot Proposed — ${appointment.reference}`,
    BOOKING_RESCHEDULED: `Appointment Rescheduled — ${appointment.reference}`,
    BOOKING_DECLINED: `Appointment Declined — ${appointment.reference}`,
    BOOKING_CANCELLED: `Appointment Cancelled — ${appointment.reference}`,
  };
  const subject = titleMap[event];
  const isProposal = event === 'BOOKING_RESCHEDULE_PROPOSED';
  const accountUrl = 'https://www.spexsy.in/account?tab=appointments';
  const textLines = [
    subject,
    `Reference: ${appointment.reference}`,
    `Service: ${appointment.serviceName}`,
    `Studio: ${studioName}`,
    isProposal ? `Original Date: ${appointment.dateIst}` : `Date: ${appointment.dateIst}`,
    isProposal ? `Original Time: ${appointment.timeSlot}` : `Time: ${appointment.timeSlot}`,
    ...(isProposal
      ? [
          `Proposed Date: ${appointment.proposedDateIst ?? 'TBD'}`,
          `Proposed Time: ${appointment.proposedTimeSlot ?? 'TBD'}`,
          `Action Required: Please review and accept or cancel this proposal in your SPEXSY account: ${accountUrl}`,
        ]
      : []),
    `Duration: ${appointment.durationMins} mins`,
    `Status: ${appointment.status}`,
  ];
  const text = textLines.join('\n');

  const proposedRowsHtml = isProposal
    ? `<tr><td style="padding:8px 12px;font-weight:bold;">Proposed Date</td><td style="padding:8px 12px;">${escapeHtml(appointment.proposedDateIst ?? 'TBD')}</td></tr>
       <tr><td style="padding:8px 12px;font-weight:bold;">Proposed Time</td><td style="padding:8px 12px;">${escapeHtml(appointment.proposedTimeSlot ?? 'TBD')}</td></tr>`
    : '';
  const actionNoteHtml = isProposal
    ? `<p style="margin:14px 0 0;font-size:14px;">This is a proposed reschedule awaiting your confirmation. Please review and accept or cancel in your <a href="${accountUrl}" style="color:#3448F5;font-weight:bold;">SPEXSY Account</a>.</p>`
    : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#F8F6EF;color:#151515;">
      <h2 style="margin:0 0 12px;">${escapeHtml(subject)}</h2>
      <table style="width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid #E4E0D5;border-radius:8px;">
        <tr><td style="padding:8px 12px;font-weight:bold;">Reference</td><td style="padding:8px 12px;">${escapeHtml(appointment.reference)}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:bold;">Service</td><td style="padding:8px 12px;">${escapeHtml(appointment.serviceName)}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:bold;">Studio</td><td style="padding:8px 12px;">${escapeHtml(studioName)}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:bold;">${isProposal ? 'Original Date' : 'Date'}</td><td style="padding:8px 12px;">${escapeHtml(appointment.dateIst)}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:bold;">${isProposal ? 'Original Time' : 'Time'}</td><td style="padding:8px 12px;">${escapeHtml(appointment.timeSlot)}</td></tr>
        ${proposedRowsHtml}
        <tr><td style="padding:8px 12px;font-weight:bold;">Duration</td><td style="padding:8px 12px;">${escapeHtml(String(appointment.durationMins))} mins</td></tr>
        <tr><td style="padding:8px 12px;font-weight:bold;">Status</td><td style="padding:8px 12px;">${escapeHtml(appointment.status)}</td></tr>
      </table>
      ${actionNoteHtml}
    </div>
  `.trim();

  return { subject, html, text };
}

export async function dispatchAppointmentEmail(params: {
  event: AppointmentEmailEvent;
  to: string | null | undefined;
  appointment: PublicAppointment;
  changeVersion?: string;
}): Promise<{ sent: boolean; providerMessageId?: string; skippedReason?: string }> {
  const to = params.to?.trim();
  if (!to) return { sent: false, skippedReason: 'missing_recipient' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { sent: false, skippedReason: 'invalid_recipient' };
  }

  const version =
    params.changeVersion ??
    `${params.appointment.dateIst}:${params.appointment.timeSlot}:${params.appointment.proposedDateIst ?? ''}:${params.appointment.proposedTimeSlot ?? ''}:${params.appointment.status}`;
  const dedupeKey = `${params.appointment.id}:${params.event}:${version}:${to.toLowerCase()}`;
  if (sentKeys.has(dedupeKey)) {
    return { sent: false, skippedReason: 'duplicate_suppressed' };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, skippedReason: 'resend_not_configured' };
  }

  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'SPEXSY <bookings@spexsy.in>';
  const { subject, html, text } = buildAppointmentEmailContent(params.event, params.appointment);
  const idempotencyKey = crypto
    .createHash('sha256')
    .update(`${params.appointment.id}:${params.event}:${version}:${to.toLowerCase()}`)
    .digest('hex')
    .slice(0, 48);

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `spexsy-apt-${idempotencyKey}`,
        },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        sentKeys.add(dedupeKey);
        return { sent: true, providerMessageId: data.id };
      }
      if (res.status < 500 || attempt === 2) {
        return { sent: false, skippedReason: `http_${res.status}` };
      }
    } catch {
      if (attempt === 2) {
        return { sent: false, skippedReason: 'network_error' };
      }
    }
  }
  return { sent: false, skippedReason: 'unknown_error' };
}

export function getStaffNotificationEmail(): string {
  return process.env.STAFF_NOTIFICATION_EMAIL?.trim() || 'spexsy.support@gmail.com';
}
