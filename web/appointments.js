function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export const APPOINTMENT_STATUSES = ['pending', 'approved', 'cancelled', 'completed'];

export function appointmentDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return date.getFullYear() === Number(year) && date.getMonth() === Number(month) - 1 &&
    date.getDate() === Number(day) ? `${year}-${month}-${day}` : null;
}

export function appointmentStatusType(status) {
  const value = status?.trim().toLowerCase();
  if (value === 'approved' || value === 'pending') return value;
  if (value === 'cancelled' || value === 'canceled') return 'cancelled';
  return 'other';
}

export function countAppointmentStatuses(appointments) {
  const counts = { approved: 0, pending: 0, cancelled: 0, other: 0 };
  for (const appointment of appointments) counts[appointmentStatusType(appointment.status)]++;
  return counts;
}

export function dateKey(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function calendarRange(date, view) {
  const start = view === 'week'
    ? new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay())
    : new Date(date.getFullYear(), date.getMonth(), 1);
  const end = view === 'week'
    ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7)
    : new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { start, end };
}

export function shiftCalendar(date, view, offset) {
  const { start } = calendarRange(date, view);
  return view === 'week'
    ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset * 7)
    : new Date(start.getFullYear(), start.getMonth() + offset, 1);
}

export async function fetchDoctorAppointments(baseUrl, doctor, fetcher = fetch, signal) {
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}/doctor-appointments`);
  url.searchParams.set('doctor_id', doctor.id);
  const response = await fetcher(url.toString(), { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`Could not load appointments (HTTP ${response.status}).`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error('The appointment service returned an invalid response.');
  return data.map((item) => {
    if (!item || typeof item !== 'object' || !text(item.slot_booking_time)) {
      throw new Error('The appointment service returned an invalid appointment.');
    }
    const time = item.slot_booking_time.trim();
    const date = text(item.slot_booking_date);
    const id = typeof item.appointment_id === 'number' && Number.isFinite(item.appointment_id)
      ? String(item.appointment_id) : text(item.appointment_id);
    return {
      id,
      patientName: text(item.patient_name),
      contact: text(item.contact),
      time,
      date: date ? (date.length === 10 ? appointmentDate(date) : null) : appointmentDate(time),
      status: text(item.appointment_status),
    };
  });
}

export async function updateAppointmentStatus(baseUrl, id, status, fetcher = fetch) {
  if (!text(id)) throw new Error('Cannot update an appointment without an ID.');
  if (!APPOINTMENT_STATUSES.includes(status)) throw new Error('Select a valid appointment status.');
  const url = new URL(`${baseUrl.replace(/\/+$/, '')}/update-appointment-status`);
  url.searchParams.set('appointment_id', id);
  url.searchParams.set('status', status);
  const response = await fetcher(url.toString(), { method: 'PUT', cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not update appointment status (HTTP ${response.status}).`);
  if (response.status !== 204) {
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('The appointment service returned an invalid update response.');
    }
    if (data && typeof data === 'object' && (data.error || data.success === false)) {
      throw new Error('The appointment service reported that the status update failed.');
    }
  }
}
