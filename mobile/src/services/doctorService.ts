import { apiGet } from './apiClient';
import { PROFILE_API_BASE_URL } from './config';

export interface DoctorDirectoryEntry {
  name: string;
  specialty: string;
  workingHours: string | null;
}

export async function getDoctors(): Promise<DoctorDirectoryEntry[]> {
  const response = await apiGet<unknown>('/doctor-details', { baseUrl: PROFILE_API_BASE_URL });
  if (!Array.isArray(response)) {
    throw new Error('The doctor directory is temporarily unavailable. Please try again later.');
  }

  return response.map((item: unknown) => {
    if (
      typeof item !== 'object' || item === null ||
      !('doctor_name' in item) || typeof item.doctor_name !== 'string' ||
      !('designation' in item) || typeof item.designation !== 'string' ||
      !item.doctor_name.trim() || !item.designation.trim() ||
      ('working_hours' in item && item.working_hours != null && typeof item.working_hours !== 'string')
    ) {
      throw new Error('The doctor directory returned an invalid response.');
    }

    return {
      name: item.doctor_name,
      specialty: item.designation,
      workingHours: 'working_hours' in item && typeof item.working_hours === 'string'
        ? item.working_hours
        : null,
    };
  });
}

export function filterDoctors(doctors: DoctorDirectoryEntry[], search: string): DoctorDirectoryEntry[] {
  const query = search.trim().toLowerCase();
  return doctors.filter((doctor) =>
    doctor.name.toLowerCase().includes(query) || doctor.specialty.toLowerCase().includes(query)
  );
}
