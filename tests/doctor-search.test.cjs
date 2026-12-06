const assert = require('node:assert/strict');
const { after, test } = require('node:test');

const { getDoctors, filterDoctors } = require(process.env.DOCTOR_SERVICE_MODULE);
const originalFetch = global.fetch;
after(() => { global.fetch = originalFetch; });

test('maps hosted doctor fields and filters names and specialties as the query changes', async () => {
  global.fetch = async () => new Response(JSON.stringify([
    { doctor_name: 'Dr Ada Smith', designation: 'Cardiology', working_hours: '9-5' },
    { doctor_name: 'Dr Lee Jones', designation: 'Neurology', working_hours: null },
  ]));

  const doctors = await getDoctors();
  assert.deepEqual(doctors[0], { name: 'Dr Ada Smith', specialty: 'Cardiology', workingHours: '9-5' });
  assert.deepEqual(filterDoctors(doctors, '  ADA  '), [doctors[0]]);
  assert.deepEqual(filterDoctors(doctors, 'neuro'), [doctors[1]]);
  assert.deepEqual(filterDoctors(doctors, 'unknown'), []);
  assert.deepEqual(filterDoctors(doctors, ''), doctors);
});

test('reports malformed directory responses rather than showing empty results', async () => {
  global.fetch = async () => new Response(JSON.stringify([{ doc_name: 'Old field', designation: 'Cardiology' }]));
  await assert.rejects(getDoctors(), /invalid response/);
  global.fetch = async () => new Response('null');
  await assert.rejects(getDoctors(), /temporarily unavailable/);
});
