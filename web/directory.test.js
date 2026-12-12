import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchDirectory, parseDirectory } from './directory.js';

const row = (hospitalId, hospitalName, doctorId, doctorName) => ({
  hospital_id: hospitalId, hospital_name: hospitalName,
  doctor_id: doctorId, doctor_name: doctorName,
  designation: 'Cardiology', address: 'Main Street', city: 'Pune',
  phone: '123', working_hours: '9–5', experience: 4, availability_status: 'Available',
});

test('groups by hospital ID, deduplicates doctors and preserves hospital-specific information', () => {
  const rows = [
    row(2, 'West', 5, 'Dr Z'),
    row(1, 'East', 5, 'Dr Z'),
    row(1, 'East', 4, 'Dr A'),
    row(1, 'East', 4, 'Dr A'),
    { ...row(3, 'East', 5, 'Dr Z'), working_hours: '10–6' },
  ];
  const hospitals = parseDirectory(rows);
  assert.equal(hospitals.length, 3);
  assert.deepEqual(hospitals[0].doctors.map((doctor) => doctor.name), ['Dr A', 'Dr Z']);
  assert.equal(hospitals.find((hospital) => hospital.id === '3').doctors[0].workingHours, '10–6');
  assert.equal(hospitals[0].city, 'Pune');
});

test('handles empty directories and missing optional information', () => {
  assert.deepEqual(parseDirectory([]), []);
  const [hospital] = parseDirectory([{ hospital_id: 'a', hospital_name: 'Clinic', doctor_id: 'b', doctor_name: 'Doctor' }]);
  assert.equal(hospital.phone, null);
  assert.equal(hospital.doctors[0].specialty, null);
});

test('rejects invalid directory data and HTTP errors', async () => {
  assert.throws(() => parseDirectory(null), /invalid response/);
  assert.throws(() => parseDirectory([{ ...row(1, 'Clinic', 2, 'Doctor'), doctor_id: null }]), /invalid hospital or doctor/);
  await assert.rejects(fetchDirectory('http://example.test/', async (url, options) => {
    assert.equal(url, 'http://example.test/doctor-details');
    assert.equal(options.cache, 'no-store');
    return { ok: false, status: 503 };
  }), /HTTP 503/);
});
