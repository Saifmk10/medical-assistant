function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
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
    return {
      patientName: text(item.patient_name),
      contact: text(item.contact),
      time: item.slot_booking_time.trim(),
      status: text(item.appointment_status),
    };
  });
}
