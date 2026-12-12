import { API_BASE_URL } from './config.js';
import { fetchDirectory } from './directory.js';
import { fetchDoctorAppointments } from './appointments.js';

const hospitalSelect = document.querySelector('#hospital');
const doctorSelect = document.querySelector('#doctor');
const status = document.querySelector('#status');
const retry = document.querySelector('#retry');
const details = document.querySelector('#details');
const appointmentStatus = document.querySelector('#appointment-status');
const appointmentRetry = document.querySelector('#appointment-retry');
const appointmentList = document.querySelector('#appointment-list');
let hospitals = [];
let hasLoaded = false;
let refreshTimer;
let appointments = null;
let appointmentKey = '';
let appointmentRequest;
let appointmentTimer;
let appointmentError = '';

function selectedDoctor() {
  const hospital = hospitals.find((item) => item.id === hospitalSelect.value);
  const doctor = hospital?.doctors.find((item) => item.id === doctorSelect.value);
  return doctor ? { ...doctor, hospitalName: hospital.name, hospitalId: hospital.id } : null;
}

function renderAppointments() {
  appointmentList.replaceChildren();
  if (!selectedDoctor()) {
    appointmentStatus.className = 'status';
    appointmentStatus.textContent = 'Select a doctor to see their appointments.';
    return;
  }
  if (appointments === null) return;
  const prefix = appointmentError ? `${appointmentError} Showing the last loaded data. ` : '';
  appointmentStatus.className = appointmentError ? 'status error' : 'status';
  appointmentStatus.textContent = prefix + (appointments.length
    ? `${appointments.length} appointment(s) booked.`
    : 'No appointments are booked for this doctor.');
  for (const appointment of appointments) {
    const item = document.createElement('article');
    item.className = 'appointment-item';
    const heading = document.createElement('h3');
    heading.textContent = appointment.patientName || 'Patient';
    const time = document.createElement('p');
    time.textContent = `Time: ${appointment.time}`;
    const state = document.createElement('p');
    state.textContent = `Status: ${appointment.status || 'Not provided'}`;
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'appointment-edit';
    edit.disabled = true;
    edit.textContent = 'Edit status (coming soon)';
    item.append(heading, time);
    if (appointment.contact) {
      const contact = document.createElement('p');
      contact.textContent = `Contact: ${appointment.contact}`;
      item.append(contact);
    }
    item.append(state, edit);
    appointmentList.append(item);
  }
}

async function loadAppointments() {
  clearTimeout(appointmentTimer);
  appointmentRequest?.abort();
  const doctor = selectedDoctor();
  const key = doctor ? `${doctor.hospitalId}:${doctor.id}` : '';
  if (key !== appointmentKey) {
    appointments = null;
    appointmentKey = key;
  }
  appointmentError = '';
  appointmentRetry.hidden = true;
  if (!doctor) {
    renderAppointments();
    return;
  }
  const controller = new AbortController();
  appointmentRequest = controller;
  if (appointments === null) {
    appointmentList.replaceChildren();
    appointmentStatus.className = 'status';
    appointmentStatus.textContent = 'Loading appointments…';
  }
  try {
    const result = await fetchDoctorAppointments(API_BASE_URL, doctor, fetch, controller.signal);
    if (controller.signal.aborted) return;
    appointments = result;
  } catch (error) {
    if (controller.signal.aborted) return;
    appointmentError = error instanceof Error ? error.message : 'Could not load appointments.';
    appointmentRetry.hidden = false;
    if (appointments === null) {
      appointmentStatus.className = 'status error';
      appointmentStatus.textContent = appointmentError;
      return;
    }
  } finally {
    if (!controller.signal.aborted) appointmentTimer = setTimeout(loadAppointments, 30_000);
  }
  renderAppointments();
}

appointmentRetry.addEventListener('click', loadAppointments);

function setOptions(select, placeholder, items) {
  select.replaceChildren(new Option(placeholder, ''));
  for (const item of items) select.add(new Option(item.name, item.id));
}

function addDetail(list, label, value) {
  if (!value) return;
  const item = document.createElement('div');
  const term = document.createElement('dt');
  const description = document.createElement('dd');
  term.textContent = label;
  description.textContent = value;
  item.append(term, description);
  list.append(item);
}

function renderDetails() {
  const hospital = hospitals.find((item) => item.id === hospitalSelect.value);
  const doctor = hospital?.doctors.find((item) => item.id === doctorSelect.value);
  details.replaceChildren();

  if (!hospital) {
    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = '✳';
    const content = document.createElement('div');
    const heading = document.createElement('h3');
    const text = document.createElement('p');
    heading.textContent = 'Your selection will appear here';
    text.textContent = 'Choose a hospital and doctor above to see their information.';
    content.append(heading, text);
    details.append(icon, content);
    return;
  }

  const content = document.createElement('div');
  content.className = 'details-content';
  const label = document.createElement('div');
  label.className = 'details-label';
  label.textContent = doctor ? 'YOUR SELECTION' : 'SELECTED HOSPITAL';
  const heading = document.createElement('h3');
  heading.textContent = doctor ? doctor.name : hospital.name;
  const subtitle = document.createElement('p');
  subtitle.textContent = doctor
    ? [doctor.specialty, hospital.name].filter(Boolean).join(' · ')
    : 'Select a doctor to see their details.';
  const list = document.createElement('dl');
  list.className = 'detail-list';
  addDetail(list, 'Hospital', doctor ? hospital.name : null);
  addDetail(list, 'Location', [hospital.address, hospital.city].filter(Boolean).join(', '));
  addDetail(list, 'Phone', hospital.phone);
  if (doctor) {
    addDetail(list, 'Specialty', doctor.specialty);
    addDetail(list, 'Experience', doctor.experience ? `${doctor.experience} years` : null);
    addDetail(list, 'Availability', doctor.availability);
    addDetail(list, 'Working hours', doctor.workingHours);
  }
  content.append(label, heading, subtitle, list);
  details.append(content);
}

hospitalSelect.addEventListener('change', () => {
  const hospital = hospitals.find((item) => item.id === hospitalSelect.value);
  setOptions(doctorSelect, hospital ? 'Select a doctor' : 'Select a hospital first', hospital?.doctors ?? []);
  doctorSelect.disabled = !hospital || hospital.doctors.length === 0;
  renderDetails();
  loadAppointments();
});
doctorSelect.addEventListener('change', () => {
  renderDetails();
  loadAppointments();
});

async function loadDirectory() {
  clearTimeout(refreshTimer);
  if (!hasLoaded) {
    status.hidden = false;
    status.textContent = 'Loading the directory…';
    status.className = 'status';
    hospitalSelect.disabled = true;
    doctorSelect.disabled = true;
    setOptions(hospitalSelect, 'Loading hospitals…', []);
    setOptions(doctorSelect, 'Select a hospital first', []);
  }
  retry.hidden = true;
  try {
    const updatedHospitals = await fetchDirectory(API_BASE_URL);
    const selectedHospitalId = hospitalSelect.value;
    const selectedDoctorId = doctorSelect.value;
    hospitals = updatedHospitals;
    hasLoaded = true;
    if (hospitals.length === 0) {
      status.hidden = false;
      status.className = 'status';
      status.textContent = 'No hospitals with doctors are currently listed.';
      setOptions(hospitalSelect, 'No hospitals available', []);
      hospitalSelect.disabled = true;
      setOptions(doctorSelect, 'Select a hospital first', []);
      doctorSelect.disabled = true;
      renderDetails();
      loadAppointments();
      return;
    }
    setOptions(hospitalSelect, 'Select a hospital', hospitals);
    hospitalSelect.disabled = false;
    const hospital = hospitals.find((item) => item.id === selectedHospitalId);
    hospitalSelect.value = hospital ? selectedHospitalId : '';
    setOptions(doctorSelect, hospital ? 'Select a doctor' : 'Select a hospital first', hospital?.doctors ?? []);
    doctorSelect.disabled = !hospital || hospital.doctors.length === 0;
    const doctor = hospital?.doctors.find((item) => item.id === selectedDoctorId);
    doctorSelect.value = doctor ? selectedDoctorId : '';
    renderDetails();
    if (!selectedDoctor() || `${hospitalSelect.value}:${doctorSelect.value}` !== appointmentKey) loadAppointments();
    if ((selectedHospitalId && !hospital) || (selectedDoctorId && !doctor)) {
      status.hidden = false;
      status.className = 'status';
      status.textContent = 'Your previous selection is no longer available. Please select again.';
    } else {
      status.hidden = true;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not load the directory.';
    status.hidden = false;
    status.textContent = hasLoaded ? `${message} Showing the last loaded data.` : message;
    status.className = 'status error';
    if (!hasLoaded) setOptions(hospitalSelect, 'Directory unavailable', []);
    retry.hidden = false;
  } finally {
    refreshTimer = setTimeout(loadDirectory, 30_000);
  }
}

retry.addEventListener('click', loadDirectory);
loadDirectory();
