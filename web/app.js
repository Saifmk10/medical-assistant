import { API_BASE_URL } from './config.js';
import { fetchDirectory } from './directory.js';
import { APPOINTMENT_STATUSES, appointmentDate, appointmentStatusType, calendarRange, countAppointmentStatuses, dateKey, fetchDoctorAppointments, shiftCalendar, updateAppointmentStatus } from './appointments.js?v=calendar-6';

const hospitalSelect = document.querySelector('#hospital');
const doctorSelect = document.querySelector('#doctor');
const status = document.querySelector('#status');
const retry = document.querySelector('#retry');
const details = document.querySelector('#details');
const appointmentStatus = document.querySelector('#appointment-status');
const appointmentUpdateStatus = document.querySelector('#appointment-update-status');
const appointmentRetry = document.querySelector('#appointment-retry');
const appointmentList = document.querySelector('#appointment-list');
const calendar = document.querySelector('#appointment-calendar');
const calendarMonth = document.querySelector('#calendar-month');
const calendarDays = document.querySelector('#calendar-days');
const calendarClear = document.querySelector('#calendar-clear');
const monthView = document.querySelector('#calendar-month-view');
const weekView = document.querySelector('#calendar-week-view');
const previous = document.querySelector('#calendar-previous');
const next = document.querySelector('#calendar-next');
const appointmentDateHeading = document.querySelector('#appointment-date');
const undatedAppointments = document.querySelector('#undated-appointments');
const undatedList = document.querySelector('#undated-appointment-list');
let hospitals = [];
let hasLoaded = false;
let refreshTimer;
let appointments = null;
let appointmentKey = '';
let appointmentRequest;
let appointmentTimer;
let appointmentError = '';
let selectedDate = null;
let visibleDate = new Date();
let calendarView = 'month';
let updateInFlight = null;
const appointmentDrafts = new Map();

function selectedDoctor() {
  const hospital = hospitals.find((item) => item.id === hospitalSelect.value);
  const doctor = hospital?.doctors.find((item) => item.id === doctorSelect.value);
  return doctor ? { ...doctor, hospitalName: hospital.name, hospitalId: hospital.id } : null;
}

function renderAppointmentCards(list, items) {
  list.replaceChildren();
  for (const appointment of items) {
    const item = document.createElement('article');
    item.className = `appointment-item ${appointmentStatusType(appointment.status)}`;
    const heading = document.createElement('h3');
    heading.textContent = appointment.patientName || 'Patient';
    const time = document.createElement('p');
    time.textContent = `Time: ${appointment.time}`;
    const state = document.createElement('p');
    state.textContent = `Status: ${appointment.status || 'Not provided'}`;
    item.append(heading);
    if (appointment.date && !appointmentDate(appointment.time)) {
      const date = document.createElement('p');
      date.textContent = `Date: ${appointment.date}`;
      item.append(date);
    }
    item.append(time);
    if (appointment.contact) {
      const contact = document.createElement('p');
      contact.textContent = `Contact: ${appointment.contact}`;
      item.append(contact);
    }
    item.append(state);
    const form = document.createElement('form');
    form.className = 'appointment-status-form';
    const label = document.createElement('label');
    label.textContent = 'Change status';
    const select = document.createElement('select');
    select.setAttribute('aria-label', `Change status for ${appointment.patientName || 'patient'}`);
    const current = appointment.status?.toLowerCase() || '';
    if (!APPOINTMENT_STATUSES.includes(current)) {
      select.add(new Option(appointment.status ? `Current: ${appointment.status}` : 'Select a status', ''));
    }
    for (const value of APPOINTMENT_STATUSES) {
      select.add(new Option(value[0].toUpperCase() + value.slice(1), value));
    }
    select.value = appointmentDrafts.get(appointment.id) ?? (APPOINTMENT_STATUSES.includes(current) ? current : '');
    select.disabled = !appointment.id || Boolean(updateInFlight);
    const save = document.createElement('button');
    save.type = 'submit';
    save.className = 'appointment-save';
    save.textContent = updateInFlight?.id === appointment.id && updateInFlight.key === appointmentKey ? 'Saving…' : 'Save status';
    const setSaveDisabled = () => {
      save.disabled = !appointment.id || Boolean(updateInFlight) || !select.value || select.value === current;
    };
    setSaveDisabled();
    select.addEventListener('change', () => {
      appointmentDrafts.set(appointment.id, select.value);
      setSaveDisabled();
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!save.disabled) saveAppointmentStatus(appointment, select.value);
    });
    label.append(select);
    form.append(label, save);
    item.append(form);
    if (!appointment.id) {
      const missingId = document.createElement('p');
      missingId.className = 'appointment-update-error';
      missingId.textContent = 'Status cannot be changed because the appointment ID is missing.';
      item.append(missingId);
    }
    list.append(item);
  }
}

function showUpdateMessage(message, isError = false) {
  appointmentUpdateStatus.hidden = false;
  appointmentUpdateStatus.className = isError ? 'status error' : 'status';
  appointmentUpdateStatus.textContent = message;
}

async function saveAppointmentStatus(appointment, status) {
  if (updateInFlight) return;
  const key = appointmentKey;
  updateInFlight = { id: appointment.id, key };
  clearTimeout(appointmentTimer);
  appointmentRequest?.abort();
  showUpdateMessage('Saving appointment status…');
  renderAppointments();
  let sent = false;
  try {
    await updateAppointmentStatus(API_BASE_URL, appointment.id, status);
    sent = true;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update appointment status.';
    showUpdateMessage(`${message} Check the current status before retrying.`, true);
  } finally {
    if (appointmentKey === key) {
      await loadAppointments({ force: true });
      if (appointmentKey !== key) {
        if (sent) showUpdateMessage('The update was sent. Return to the original doctor and check the appointment to verify it.');
      } else if (sent) {
        const updated = appointments?.find((item) => item.id === appointment.id);
        if (!appointmentError && updated?.status?.toLowerCase() === status) {
          appointmentDrafts.delete(appointment.id);
          showUpdateMessage('Appointment status updated.');
        } else {
          showUpdateMessage('The update was sent, but its result could not be verified. Refresh and check the appointment.', true);
        }
      }
    } else {
      if (sent) showUpdateMessage('The update was sent. Return to the original doctor and check the appointment to verify it.');
    }
    updateInFlight = null;
    if (appointmentKey === key && appointments === null) await loadAppointments();
    renderAppointments();
  }
}

function renderAppointments() {
  calendarClear.hidden = !selectedDate;
  monthView.setAttribute('aria-pressed', String(calendarView === 'month'));
  weekView.setAttribute('aria-pressed', String(calendarView === 'week'));
  previous.setAttribute('aria-label', `Previous ${calendarView}`);
  next.setAttribute('aria-label', `Next ${calendarView}`);
  if (!selectedDoctor()) {
    calendar.hidden = true;
    appointmentStatus.className = 'status';
    appointmentStatus.textContent = 'Select a doctor to see their appointments.';
    return;
  }
  if (appointments === null) {
    calendar.hidden = true;
    return;
  }
  calendar.hidden = false;
  const prefix = appointmentError ? `${appointmentError} Showing the last loaded data. ` : '';
  appointmentStatus.className = appointmentError ? 'status error' : 'status';
  appointmentStatus.textContent = prefix + (appointments.length
    ? `${appointments.length} appointment(s) booked.`
    : 'No appointments are booked for this doctor.');

  const byDate = new Map();
  const undated = [];
  for (const appointment of appointments) {
    const date = appointment.date;
    if (!date) {
      undated.push(appointment);
    } else {
      if (!byDate.has(date)) byDate.set(date, []);
      byDate.get(date).push(appointment);
    }
  }

  const { start, end } = calendarRange(visibleDate, calendarView);
  const lastDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  const periodLabel = calendarView === 'month'
    ? start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : `${start.toLocaleDateString(undefined, { dateStyle: 'medium' })} – ${lastDay.toLocaleDateString(undefined, { dateStyle: 'medium' })}`;
  calendarMonth.textContent = periodLabel;
  calendarDays.replaceChildren();
  for (let i = 0; calendarView === 'month' && i < start.getDay(); i++) {
    const empty = document.createElement('div');
    empty.className = 'calendar-empty';
    calendarDays.append(empty);
  }
  for (let date = new Date(start); date < end; date.setDate(date.getDate() + 1)) {
    const key = dateKey(date);
    const dayAppointments = byDate.get(key) || [];
    const statusCounts = Object.entries(countAppointmentStatuses(dayAppointments))
      .filter(([, count]) => count > 0);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'calendar-day';
    button.dataset.date = key;
    button.setAttribute('aria-pressed', String(Boolean(selectedDate) && key === dateKey(selectedDate)));
    const statusSummary = statusCounts.map(([type, count]) => `${count} ${type}`).join(', ');
    button.setAttribute('aria-label', `${date.toLocaleDateString(undefined, { dateStyle: 'full' })}, ${dayAppointments.length} appointment(s)${statusSummary ? `: ${statusSummary}` : ''}`);
    if (key === dateKey(new Date())) button.classList.add('today');
    const number = document.createElement('span');
    number.textContent = date.getDate();
    button.append(number);
    const indicators = document.createElement('span');
    indicators.className = 'calendar-indicators';
    indicators.setAttribute('aria-hidden', 'true');
    for (const [type, count] of statusCounts) {
      const badge = document.createElement('span');
      badge.className = `calendar-count ${type}`;
      badge.textContent = count;
      indicators.append(badge);
    }
    button.append(indicators);
    calendarDays.append(button);
  }
  appointmentDateHeading.textContent = selectedDate
    ? `Appointments for ${selectedDate.toLocaleDateString(undefined, { dateStyle: 'full' })}`
    : 'Select a date to view appointments.';
  const visibleAppointments = selectedDate ? byDate.get(dateKey(selectedDate)) || [] : [];
  renderAppointmentCards(appointmentList, visibleAppointments);
  if (selectedDate && !visibleAppointments.length) {
    const empty = document.createElement('p');
    empty.className = 'calendar-no-appointments';
    empty.textContent = 'No appointments on this date.';
    appointmentList.append(empty);
  }
  undatedAppointments.hidden = undated.length === 0;
  renderAppointmentCards(undatedList, undated);
}

async function loadAppointments({ force = false } = {}) {
  clearTimeout(appointmentTimer);
  appointmentRequest?.abort();
  const doctor = selectedDoctor();
  const key = doctor ? `${doctor.hospitalId}:${doctor.id}` : '';
  if (key !== appointmentKey) {
    appointments = null;
    appointmentKey = key;
    appointmentDrafts.clear();
    selectedDate = null;
    undatedAppointments.open = false;
    calendar.hidden = true;
  }
  appointmentError = '';
  appointmentRetry.hidden = true;
  if (!doctor) {
    renderAppointments();
    return;
  }
  if (!force && updateInFlight?.key === key) {
    if (appointments === null) {
      appointmentStatus.className = 'status';
      appointmentStatus.textContent = 'Waiting for the status update…';
    }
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
calendarClear.addEventListener('click', () => {
  selectedDate = null;
  renderAppointments();
  calendarDays.focus();
});
calendarDays.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-date]');
  if (!button) return;
  const [year, month, day] = button.dataset.date.split('-').map(Number);
  const key = button.dataset.date;
  selectedDate = selectedDate && dateKey(selectedDate) === key ? null : new Date(year, month - 1, day);
  if (selectedDate) visibleDate = new Date(selectedDate);
  renderAppointments();
  calendarDays.querySelector(`[data-date="${key}"]`).focus();
});
function changeView(view) {
  calendarView = view;
  selectedDate = null;
  undatedAppointments.open = false;
  renderAppointments();
}
monthView.addEventListener('click', () => changeView('month'));
weekView.addEventListener('click', () => changeView('week'));
function changePeriod(offset) {
  visibleDate = shiftCalendar(visibleDate, calendarView, offset);
  selectedDate = null;
  undatedAppointments.open = false;
  renderAppointments();
}
previous.addEventListener('click', () => changePeriod(-1));
next.addEventListener('click', () => changePeriod(1));
document.querySelector('#calendar-today').addEventListener('click', () => {
  visibleDate = new Date();
  selectedDate = null;
  undatedAppointments.open = false;
  renderAppointments();
});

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
