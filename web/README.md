# Hospital directory POC

The first level of the hospital management application lets users choose a
hospital and then a doctor working there. It reads the existing
`GET /doctor-details` API; it does not book appointments or provide login.

Selecting a doctor shows their details and all appointments booked for them,
loaded from `GET /doctor-appointments?doctor_id=…`. No patient
UID is needed. Appointments refresh every 30 seconds, and failures offer a retry. Status
editing is not available. This POC has no authentication or access
control and must not be used with real patient information.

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
