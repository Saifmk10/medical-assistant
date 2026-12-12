import os

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
load_dotenv()

def appointment_booking(patient_name, doc_name, designation, slot_booking_time, slot_booking_date ,hospital , contact , doctor_id , patient_description):
    if not patient_name or not patient_name.strip():
        raise ValueError("A non-empty patient_name is required.")

    with psycopg.connect(
        os.getenv("DATABASE_URL"),
        row_factory=dict_row
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute('INSERT INTO hospitals.appointments (patient_name, doc_name, designation, slot_booking_time, slot_booking_date, hospital , contact, appointment_status , doctor_id, patient_description) VALUES (%s, %s, %s, %s, %s, %s, %s , %s, %s , %s)', (patient_name, doc_name, designation, slot_booking_time, slot_booking_date, hospital , contact, 'pending', doctor_id, patient_description))
    return {"message": "Appointment booked successfully"}




def appointment_cancellation(patient_name, doc_name, designation, slot_booking_time, hospital , contact, doctor_id, patient_description):
    if not patient_name or not patient_name.strip():
        raise ValueError("A non-empty patient_name is required.")

    details = (
        # ("uid", uid),
        ("patient_name", patient_name),
        ("doc_name", doc_name),
        ("designation", designation),
        ("slot_booking_time", slot_booking_time),
        ("hospital", hospital),
        ("contact", contact),
        ("doctor_id", doctor_id),
        ("patient_description", patient_description),
    )
    
    with psycopg.connect(
        os.getenv("DATABASE_URL"),
        row_factory=dict_row
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute("UPDATE hospitals.appointments SET appointment_status = 'cancelled' WHERE patient_name = %s AND contact = %s AND doctor_id = %s", (patient_name, contact, doctor_id))
            # cursor.execute("UPDATE hospitals.appointments SET appointment_status = 'cancelled' WHERE " + " AND ".join([f"{key} = %s" for key, value in details if value]), tuple(value for key, value in details if value))
    return {"message": "Appointment cancelled successfully"}

def user_appointments_api(uid):
    if not uid or not uid.strip():
        raise ValueError("A non-empty uid is required.")

    with psycopg.connect(
        os.getenv("DATABASE_URL"),
        row_factory=dict_row
    ) as connection:
        with connection.cursor() as cursor:
            try:
                cursor.execute("SELECT * FROM hospitals.appointments WHERE uid = %s",(uid,))
                appointments = cursor.fetchall()
                if not appointments:
                    return f"appointments not found for {uid}"
                else:
                    return {"appointments": appointments}
            except Exception as e:
                return {"error in fetching appointments": str(e)}
    



# print(user_appointments_api("7883255b-d366-4e06-99e9-680ca38b19ed"))
# if __name__=="__main__":
# #    print(appointment_cancellation("a4cd4d2c-ec0b-4091-8834-f7210c934fb7", "sAIF Doe", "Dr. Smith", "Cardiologist", "2023-10-15 10:00:00", "General Hospital", "+91 8867715967", "doctor_id_here"))
#     print(appointment_booking("a4cd4d2c-ec0b-4091-8834-f7210c934fb7", "ABC", "Dr. Smith", "Cardiologist", "2023-10-15 10:00:00", "General Hospital", "+91 8867715967", "126"))