# Hospital directory POC

The first level of the hospital management application lets users choose a
hospital and then a doctor working there. It reads the existing
`GET /doctor-details` API; it does not book appointments or provide login.

Selecting a doctor loads their details and appointments booked for them,
loaded from `GET /doctor-appointments?doctor_id=…`. No patient
UID is needed. Appointments refresh every 30 seconds, and failures offer a retry. Status
can be changed to pending, approved, cancelled or completed using
`PUT /update-appointment-status` with the appointment ID. The app reloads the
appointments to verify the result and reports errors or unverified updates.
Records without an appointment ID cannot be edited.

This POC has no authentication or access control and must not be exposed for
use with real patient information or relied on to restrict who can update statuses.

The appointment calendar defaults to the current month. Appointment details
are shown only after selecting a day. Switch to a Sunday–Saturday week or use
the previous, next and Today buttons to navigate. Clear the selection, switch
views or navigate to hide the details again. Approved, pending and cancelled
appointments are marked green, yellow and red respectively; other statuses are
grey. Each colored badge shows the number of appointments with that status on
the day. Dates can come from `slot_booking_date` or a legacy date and time in
`slot_booking_time`. Appointments without a recognized date can be viewed using
the expandable section below the calendar.

When updating the calendar's script or stylesheet, update their version query
strings in `index.html` and the appointments module import in `app.js` so
existing browsers do not mix cached assets with newer HTML.

The API returns hospital–doctor associations, not a separate list of all
hospitals. Hospitals without an associated doctor are therefore not shown.
Availability and working hours are displayed as returned by the API and do
not indicate bookable slots.

The app fetches the directory on load and refreshes it every 30 seconds after
the previous request completes. Selections are preserved when possible. If a
refresh fails, the last loaded data remains visible with an error and retry
option; this is polling, not an instantaneous push update.

## Run locally

Serve this directory over HTTP (ES modules cannot reliably be opened directly
as a file). For example, from the repository root:

```powershell
python -m http.server 5174 --directory web
```

Open `http://localhost:5174`. The default endpoint is the same hosted database
API used by the mobile app. To use a local database API instead, change
`API_BASE_URL` in `config.js` to `http://127.0.0.1:8001`; the API must be
running and allow requests from the web application's origin.

Run the web tests with `npm test` from the `web` directory. Node.js is only
required for the tests.

## Run with Docker Compose

From the repository root, run:

```powershell
docker compose up --build -d web
```

Open `http://localhost:5175`. Set `WEB_PORT` in the root environment or `.env`
file to change the host port. Compose still requires the root environment
variables referenced by the other services, even when starting only `web`.
The container serves the static files; the browser uses the API URL in
`config.js`, not the Compose service hostname. Rebuild the image after changing
web files.
