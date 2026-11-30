import type { VoiceDoctorInfo } from '../types';

const DOCTOR_LINE = /^(?:Dr\.?|Doctor)\s+[A-Z]/;
const LIST_PREFIX = /^\s*(?:[-*•]+|\d+[.)])\s*/;
const SPECIALTY = /(?:specialty|specialization|specialising in|specializing in)\s*[:\-]?\s*([A-Za-z &/]+)/i;

const clean = (line: string) => line.replace(/\*\*|__|`/g, '').trim();

/** Extracts doctor entries from the medical agent's free-text reply so they can be shown as cards. */
export function parseDoctors(result: unknown): VoiceDoctorInfo[] {
  if (typeof result !== 'string') return [];
  const doctors: VoiceDoctorInfo[] = [];
  let current: VoiceDoctorInfo | null = null;

  for (const raw of result.split(/\r?\n/)) {
    const line = clean(raw.replace(LIST_PREFIX, ''));
    if (!line) continue;

    if (DOCTOR_LINE.test(line)) {
      const [namePart] = line.split(/\s+[-–—:(,]\s*|\s*\(|,/);
      const remainder = line.slice(namePart.length).replace(/^[\s\-–—:(,]+|\)\s*$/g, '');
      current = { name: namePart.trim(), details: [] };
      if (remainder) {
        current.details.push(remainder);
        const match = remainder.match(SPECIALTY);
        current.specialty = match?.[1].trim();
      }
      doctors.push(current);
    } else if (current && LIST_PREFIX.test(raw) || current && /^\s{2,}\S/.test(raw)) {
      current.details.push(line);
      const match = line.match(SPECIALTY);
      if (match && !current.specialty) current.specialty = match[1].trim();
    }
  }
  return doctors;
}
