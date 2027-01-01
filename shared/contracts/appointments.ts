export type AppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'RESCHEDULE_PROPOSED'
  | 'CHECKED_IN'
  | 'COMPLETED'
  | 'DECLINED'
  | 'CANCELLED'
  | 'NO_SHOW';

export interface AppointmentStatusEvent {
  id: string;
  status: AppointmentStatus;
  changedByRole: 'customer' | 'staff' | 'system';
  changedById: string;
  note?: string;
  createdAt: string;
}

export interface PublicAppointment {
  id: string;
  reference: string;
  customerId: string;
  storeId: string;
  storeName: string;
  storeSlug: string;
  serviceId: string;
  serviceName: string;
  durationMins: number;
  dateIst: string;
  timeSlot: string;
  status: AppointmentStatus;
  customerNotes?: string;
  staffNotes?: string;
  proposedDateIst?: string;
  proposedTimeSlot?: string;
  declineReason?: string;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
  history: AppointmentStatusEvent[];
}

export interface StaffAppointment extends PublicAppointment {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
}

export interface BlockedSlot {
  id: string;
  dateIst: string;
  timeSlot: string;
  reason?: string;
  createdByStaffId: string;
  createdAt: string;
}

export interface StoreHoliday {
  id: string;
  dateIst: string;
  reason: string;
  createdByStaffId: string;
  createdAt: string;
}

export interface TemporaryClosure {
  id: string;
  startDateIst: string;
  endDateIst: string;
  reason: string;
  createdByStaffId: string;
  createdAt: string;
}

export interface OperatingHourRule {
  dayOfWeek: number; // 0=Sun..6=Sat
  opensAt: string; // HH:mm 24h
  closesAt: string; // HH:mm 24h
  isClosed: boolean;
}

export interface SlotConfig {
  storeId: string;
  storeName: string;
  openTime: string; // HH:mm 24h
  closeTime: string; // HH:mm 24h
  slotIntervalMins: number;
  defaultCapacity: number;
  slotCapacityOverrides: Record<string, number>; // key: `${dateIst}|${timeSlot}` or `${timeSlot}`
  blockedSlots: BlockedSlot[];
  holidays: StoreHoliday[];
  temporaryClosures: TemporaryClosure[];
  operatingHours?: OperatingHourRule[];
  updatedAt: string;
}

export interface AppointmentSummary {
  total: number;
  pending: number;
  confirmed: number;
  rescheduleProposed: number;
  checkedIn: number;
  completed: number;
  declined: number;
  cancelled: number;
  noShow: number;
  todayCount: number;
}

export interface CreateAppointmentInput {
  storeId: string;
  serviceId: string;
  dateIst: string;
  timeSlot: string;
  customerNotes?: string;
}

export interface CustomerRescheduleInput {
  dateIst: string;
  timeSlot: string;
  note?: string;
}

export interface StaffProposeRescheduleInput {
  proposedDateIst: string;
  proposedTimeSlot: string;
  staffNotes?: string;
}
