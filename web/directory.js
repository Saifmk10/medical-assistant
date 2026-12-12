function validId(value) {
  return (typeof value === 'string' && value.trim() !== '') ||
    (typeof value === 'number' && Number.isFinite(value));
}

function optionalText(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function parseDirectory(data) {
  if (!Array.isArray(data)) throw new Error('The directory returned an invalid response.');

  const hospitals = new Map();
  for (const row of data) {
    if (!row || typeof row !== 'object' ||
        !validId(row.hospital_id) || !validId(row.doctor_id) ||
        !optionalText(row.hospital_name) || !optionalText(row.doctor_name)) {
      throw new Error('The directory returned an invalid hospital or doctor record.');
    }

    const hospitalId = String(row.hospital_id);
    if (!hospitals.has(hospitalId)) {
      hospitals.set(hospitalId, {
        id: hospitalId,
        name: row.hospital_name.trim(),
        address: optionalText(row.address),
        city: optionalText(row.city),
        phone: optionalText(row.phone),
        doctors: new Map(),
      });
    }
    const doctors = hospitals.get(hospitalId).doctors;
    const doctorId = String(row.doctor_id);
    if (!doctors.has(doctorId)) {
      doctors.set(doctorId, {
        id: doctorId,
        name: row.doctor_name.trim(),
        specialty: optionalText(row.designation),
        experience: typeof row.experience === 'number' && Number.isFinite(row.experience)
          ? String(row.experience) : optionalText(row.experience),
        availability: optionalText(row.availability_status),
        workingHours: optionalText(row.working_hours),
      });
    }
  }

  return [...hospitals.values()]
    .map((hospital) => ({
      ...hospital,
      doctors: [...hospital.doctors.values()].sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchDirectory(baseUrl, fetcher = fetch) {
  const response = await fetcher(`${baseUrl.replace(/\/+$/, '')}/doctor-details`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load the directory (HTTP ${response.status}).`);
  return parseDirectory(await response.json());
}
