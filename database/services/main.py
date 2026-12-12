from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from agentic_api.doctor_details_api import get_doctor_details
from agentic_api.appointment_operations_api import appointment_booking , appointment_cancellation , user_appointments_api
from generic_api.authentication_api import new_users, get_user, update_user_name, delete_user, ensure_user
from data_api.hms_data_api import doctor_appointments_list , update_appointments_status
from generic_api.supabase_auth import verified_user
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()
bearer = HTTPBearer(auto_error=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def testing():
    return {"API RUNNING"}

@app.get("/doctor-details")
def doc(speciality: str = None, availability: str = None):
    return get_doctor_details(speciality, availability)

@app.post("/appointment-booking")
def book_appointment(uid:str ,patient_name: str, doc_name: str, designation: str, slot_booking_time: str, hospital: str, contact: str , doctor_id: str):
    if not uid.strip():
        raise HTTPException(status_code=422, detail="A non-empty uid is required.")
    return appointment_booking(uid, patient_name, doc_name, designation, slot_booking_time, hospital , contact, doctor_id)

@app.post("/appointment-cancellation")
def cancel_appointment(patient_name: str, doc_name: str, designation: str, slot_booking_time: str, hospital: str, contact: str, doctor_id: str, patient_description: str):
    if not patient_name.strip():
        raise HTTPException(status_code=422, detail="A non-empty patient_name is required.")
    if not any(value.strip() for value in (patient_name, doc_name, designation, slot_booking_time, hospital, contact, doctor_id, patient_description)):
        raise HTTPException(status_code=422, detail="At least one appointment detail is required.")
    return appointment_cancellation(uid, patient_name, doc_name, designation, slot_booking_time, hospital , contact, doctor_id)

# used to display appointments for a specific user in application
@app.get("/user-appointments")
def get_user_appointments(uid: str):
    if not uid.strip():
        raise HTTPException(status_code=422, detail="A non-empty uid is required.")
    return user_appointments_api(uid)

# used to display appointments for a specific doctor in HMS
@app.get("/doctor-appointments")
def get_doctor_appointments(doctor_id: str):
    if not doctor_id.strip():
        raise HTTPException(status_code=422, detail="A non-empty doctor_id is required.")
    return doctor_appointments_list(doctor_id)
@app.put("/update-appointment-status")
# appointment status update api used in HMS
def update_appointment_status(appointment_id: str, status: str):
    if not appointment_id.strip():
        raise HTTPException(status_code=422, detail="A non-empty appointment_id is required.")
    if not status.strip():
        raise HTTPException(status_code=422, detail="A non-empty status is required.")
    return update_appointments_status(appointment_id, status)




# authentication and user actions
@app.post("/new-user")
def create_user(id: str, username: str, email: str):
    return new_users(id, username, email)

@app.post("/auth/profile-sync", status_code=204)
def sync_profile(credentials: HTTPAuthorizationCredentials = Depends(bearer)):
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Bearer token required")
    user_id, full_name, email = verified_user(credentials.credentials)
    ensure_user(user_id, full_name, email)

@app.get("/get-user")
def fetch_user(user_id: str):
    return get_user(user_id)

@app.put("/update-user-name")
def modify_user_name(user_id: str, full_name: str):
    return update_user_name(user_id, full_name)

@app.delete("/delete-user")
def remove_user(user_id: str):
    return delete_user(user_id)