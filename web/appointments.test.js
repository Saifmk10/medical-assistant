import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchDoctorAppointments } from './appointments.js';

const doctor = { id: '12', name: 'Dr. A & B', hospitalName: 'Hospital A' };
const row = { slot_booking_time: '2026-12-10 10:00', patient_name: 'Demo', contact: '123', appointment_status: 'pending' };

test('requests appointments for the selected doctor without a patient UID', async () => {
  const data = await fetchDoctorAppointments('https://example.test/api/', doctor, async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/api/doctor-appointments');
    assert.equal(parsed.searchParams.get('doctor_id'), '12');
    assert.equal(parsed.searchParams.has('uid'), false);
    assert.equal(options.cache, 'no-store');
    return { ok: true, json: async () => [row] };
  });
  assert.deepEqual(data, [{ patientName: 'Demo', contact: '123', time: '2026-12-10 10:00', status: 'pending' }]);
});

test('handles empty, invalid and failed responses', async () => {
  assert.deepEqual(await fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: true, json: async () => [],
  })), []);
  await assert.rejects(fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: true, json: async () => ({ error: 'failure' }),
  })), /invalid response/);
  await assert.rejects(fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: true, json: async () => [{ ...row, slot_booking_time: null }],
  })), /invalid appointment/);
  await assert.rejects(fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: false, status: 503,
  })), /HTTP 503/);
});
