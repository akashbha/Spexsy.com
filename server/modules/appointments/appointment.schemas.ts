import { z } from 'zod';

const dateIstSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date.');
const timeSlotSchema = z.string().min(4).max(20);

export const createAppointmentSchema = z.object({
  storeId: z.string().min(1),
  serviceId: z.string().min(1),
  dateIst: dateIstSchema,
  timeSlot: timeSlotSchema,
  customerNotes: z.string().max(500).optional(),
});

export const customerRescheduleSchema = z.object({
  dateIst: dateIstSchema,
  timeSlot: timeSlotSchema,
  note: z.string().max(300).optional(),
});

export const customerCancelSchema = z.object({
  reason: z.string().max(300).optional(),
});

export const staffApproveSchema = z.object({
  staffNotes: z.string().max(500).optional(),
});

export const staffDeclineSchema = z.object({
  declineReason: z.string().min(3).max(500),
  staffNotes: z.string().max(500).optional(),
});

export const staffProposeRescheduleSchema = z.object({
  proposedDateIst: dateIstSchema,
  proposedTimeSlot: timeSlotSchema,
  staffNotes: z.string().max(500).optional(),
});

export const staffNoteSchema = z.object({
  staffNotes: z.string().max(500).optional(),
  cancelReason: z.string().max(500).optional(),
});

export const staffCancelSchema = z.object({
  cancelReason: z.string().trim().min(1, 'Cancellation reason is required.').max(500),
  staffNotes: z.string().max(500).optional(),
});

export const updateSlotConfigSchema = z.object({
  storeId: z.string().min(1),
  defaultCapacity: z.number().int().min(1).max(20).optional(),
  slotIntervalMins: z.number().int().min(15).max(120).optional(),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  slotCapacityOverrides: z.record(z.string(), z.number().int().min(0).max(20)).optional(),
  blockSlot: z
    .object({
      dateIst: dateIstSchema,
      timeSlot: timeSlotSchema,
      reason: z.string().max(200).optional(),
    })
    .optional(),
  unblockSlotId: z.string().min(1).optional(),
  addHoliday: z
    .object({
      dateIst: dateIstSchema,
      reason: z.string().min(2).max(200),
    })
    .optional(),
  removeHolidayId: z.string().min(1).optional(),
  addClosure: z
    .object({
      startDateIst: dateIstSchema,
      endDateIst: dateIstSchema,
      reason: z.string().min(2).max(200),
    })
    .optional(),
  removeClosureId: z.string().min(1).optional(),
  operatingHours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        opensAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        closesAt: z.string().regex(/^\d{2}:\d{2}$/).optional(),
        isClosed: z.boolean(),
      })
    )
    .optional(),
  confirmActiveConflicts: z.boolean().optional(),
});
