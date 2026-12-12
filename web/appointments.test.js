import test from 'node:test';
import assert from 'node:assert/strict';
import { appointmentDate, appointmentStatusType, calendarRange, countAppointmentStatuses, dateKey, fetchDoctorAppointments, shiftCalendar, updateAppointmentStatus } from './appointments.js';

const doctor = { id: '12', name: 'Dr. A & B', hospitalName: 'Hospital A' };
const row = { appointment_id: 'appt-1', slot_booking_time: '2026-12-10 10:00', patient_name: 'Demo', contact: '123', appointment_status: 'pending' };

test('extracts valid calendar dates without shifting them across time zones', () => {
  assert.equal(appointmentDate('2026-12-10 10:00 AM'), '2026-12-10');
  assert.equal(appointmentDate('2024-02-29T23:00:00-05:00'), '2024-02-29');
  assert.equal(appointmentDate('2026-02-29 10:00'), null);
  assert.equal(appointmentDate('10:00'), null);
  assert.equal(appointmentDate('2026-12-100'), null);
  assert.equal(dateKey(new Date(2026, 0, 2)), '2026-01-02');
});

test('maps appointment statuses to calendar colors without mislabeling others', () => {
  assert.equal(appointmentStatusType(' Approved '), 'approved');
  assert.equal(appointmentStatusType('PENDING'), 'pending');
  assert.equal(appointmentStatusType('cancelled'), 'cancelled');
  assert.equal(appointmentStatusType('canceled'), 'cancelled');
  assert.equal(appointmentStatusType(null), 'other');
  assert.equal(appointmentStatusType('completed'), 'other');
});

test('counts each appointment by its normalized status', () => {
  assert.deepEqual(countAppointmentStatuses([
    { status: 'pending' }, { status: 'PENDING' }, { status: 'pending' },
    { status: 'approved' }, { status: 'cancelled' }, { status: 'canceled' },
    { status: null }, { status: 'completed' },
  ]), { approved: 1, pending: 3, cancelled: 2, other: 2 });
  assert.deepEqual(countAppointmentStatuses([]), { approved: 0, pending: 0, cancelled: 0, other: 0 });
});

test('calendar periods and navigation handle month and year boundaries', () => {
  const date = new Date(2026, 11, 31);
  const month = calendarRange(date, 'month');
  assert.equal(dateKey(month.start), '2026-12-01');
  assert.equal(dateKey(month.end), '2027-01-01');
  const week = calendarRange(date, 'week');
  assert.equal(dateKey(week.start), '2026-12-27');
  assert.equal(dateKey(week.end), '2027-01-03');
  assert.equal(dateKey(shiftCalendar(date, 'week', 1)), '2027-01-03');
  assert.equal(dateKey(shiftCalendar(date, 'week', -1)), '2026-12-20');
  assert.equal(dateKey(shiftCalendar(date, 'month', 1)), '2027-01-01');
  assert.equal(dateKey(shiftCalendar(new Date(2024, 2, 31), 'month', -1)), '2024-02-01');
});

test('requests appointments for the selected doctor without a patient UID', async () => {
  const data = await fetchDoctorAppointments('https://example.test/api/', doctor, async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/api/doctor-appointments');
    assert.equal(parsed.searchParams.get('doctor_id'), '12');
    assert.equal(parsed.searchParams.has('uid'), false);
    assert.equal(options.cache, 'no-store');
    return { ok: true, json: async () => [row] };
  });
  assert.deepEqual(data, [{ id: 'appt-1', patientName: 'Demo', contact: '123', time: '2026-12-10 10:00', date: '2026-12-10', status: 'pending' }]);
});

test('preserves appointment identifiers for status updates without hiding records missing an ID', async () => {
  const rows = [row, { ...row, appointment_id: 42 }, { ...row, appointment_id: null }];
  const data = await fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: true, json: async () => rows,
  }));
  assert.deepEqual(data.map((item) => item.id), ['appt-1', '42', null]);
});

test('updates status with an encoded ID and query parameters', async () => {
  await updateAppointmentStatus('https://example.test/api/', 'id & 1', 'completed', async (url, options) => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/api/update-appointment-status');
    assert.equal(parsed.searchParams.get('appointment_id'), 'id & 1');
    assert.equal(parsed.searchParams.get('status'), 'completed');
    assert.equal(options.method, 'PUT');
    assert.equal(options.body, undefined);
    return { ok: true, status: 200, json: async () => ({ message: 'updated' }) };
  });
  await updateAppointmentStatus('https://example.test', 'id', 'approved', async () => ({ ok: true, status: 204 }));
});

test('reports invalid, failed and ambiguous status updates', async () => {
  const noRequest = async () => { throw new Error('Unexpected request'); };
  await assert.rejects(updateAppointmentStatus('https://example.test', '', 'pending', noRequest), /without an ID/);
  await assert.rejects(updateAppointmentStatus('https://example.test', 'id', 'invalid', noRequest), /valid appointment status/);
  await assert.rejects(updateAppointmentStatus('https://example.test', 'id', 'pending', async () => ({
    ok: false, status: 503,
  })), /HTTP 503/);
  await assert.rejects(updateAppointmentStatus('https://example.test', 'id', 'pending', async () => ({
    ok: true, status: 200, json: async () => ({ error: 'failure' }),
  })), /update failed/);
  await assert.rejects(updateAppointmentStatus('https://example.test', 'id', 'pending', async () => ({
    ok: true, status: 200, json: async () => { throw new SyntaxError('invalid JSON'); },
  })), /invalid update response/);
});

test('uses separate booking dates while retaining legacy and undated appointments', async () => {
  const rows = [
    { ...row, slot_booking_date: '2026-12-25', slot_booking_time: '10:30:00' },
    { ...row, slot_booking_date: '2026-12-26' },
    { ...row, slot_booking_date: '2026-02-29', slot_booking_time: '10:30:00' },
    { ...row, slot_booking_date: '2026-12-25 invalid', slot_booking_time: '10:30:00' },
    { ...row, slot_booking_time: '10:30:00' },
    row,
  ];
  const result = await fetchDoctorAppointments('https://example.test', doctor, async () => ({
    ok: true, json: async () => rows,
  }));
  assert.deepEqual(result.map((item) => item.date), [
    '2026-12-25', '2026-12-26', null, null, null, '2026-12-10',
  ]);
  assert.equal(result[0].time, '10:30:00');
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
