import type { Appointment, AppointmentSlot } from '../types';
import { apiGet } from './apiClient';
import { PROFILE_API_BASE_URL } from './config';

export async function getUpcomingAppointments(uid: string): Promise<Appointment[]> {
  if (!uid.trim()) throw new Error('Sign in to view your appointments.');
  const response = await apiGet<unknown>(
    `/user-appointments?uid=${encodeURIComponent(uid)}`,
    { baseUrl: PROFILE_API_BASE_URL }
  );
  if (response === `appointments not found for ${uid}`) return [];
  if (typeof response !== 'object' || response === null ||
      !('appointments' in response) || !Array.isArray(response.appointments)) {
    throw new Error('The appointment service returned an invalid response.');
  }

  const occurrences = new Map<string, number>();
  const appointments = response.appointments.map((item: unknown): Appointment => {
    if (typeof item !== 'object' || item === null ||
        !('doc_name' in item) || typeof item.doc_name !== 'string' || !item.doc_name.trim() ||
        !('designation' in item) || typeof item.designation !== 'string' || !item.designation.trim() ||
        !('hospital' in item) || typeof item.hospital !== 'string' || !item.hospital.trim() ||
        !('slot_booking_time' in item) || typeof item.slot_booking_time !== 'string' ||
        !item.slot_booking_time.trim()) {
      throw new Error('The appointment service returned an invalid appointment.');
    }
    const time = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(item.slot_booking_time);
    const parsed = time ? new Date(`${time[1]}T${time[2]}:00`) : null;
    const hasDate = time !== null && parsed !== null && !Number.isNaN(parsed.getTime()) &&
      parsed.getFullYear() === Number(time[1].slice(0, 4)) &&
      parsed.getMonth() + 1 === Number(time[1].slice(5, 7)) &&
      parsed.getDate() === Number(time[1].slice(8, 10));
    const key = JSON.stringify([item.doc_name, item.designation, item.hospital, item.slot_booking_time]);
    const occurrence = occurrences.get(key) ?? 0;
    occurrences.set(key, occurrence + 1);
    return {
      id: `${key}:${occurrence}`,
      doctor: {
        id: item.doc_name,
        name: item.doc_name,
        specialty: item.designation,
        qualification: '',
        clinic: item.hospital,
        location: item.hospital,
      },
      date: hasDate ? time[1] : null,
      startTime: hasDate ? time[2] : item.slot_booking_time,
      endTime: '',
      location: item.hospital,
      status: 'booked',
    };
  });
  return appointments.sort((a, b) => {
    if (!a.date) return b.date ? 1 : 0;
    if (!b.date) return -1;
    return `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`);
  });
}

export async function getAvailableSlots(_doctorId: string): Promise<AppointmentSlot[]> {
  throw new Error('Online availability is not available yet. Please contact your healthcare provider.');
}

export async function bookAppointment(_appointment: Appointment): Promise<Appointment> {
  throw new Error('Online booking is not available yet. Please contact your healthcare provider.');
}

export async function cancelAppointment(_id: string): Promise<Appointment | undefined> {
  throw new Error('Online cancellation is not available yet. Please contact your healthcare provider.');
}

export async function rescheduleAppointment(
  _id: string,
  _slot: AppointmentSlot
): Promise<Appointment | undefined> {
  throw new Error('Online rescheduling is not available yet. Please contact your healthcare provider.');
}
