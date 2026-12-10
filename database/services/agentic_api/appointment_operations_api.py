import os

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
load_dotenv()

def appointment_booking(uid ,patient_name, doc_name, designation, slot_booking_time, hospital , contact , doctor_id):
    if not uid or not uid.strip():
        raise ValueError("A non-empty uid is required.")

    with psycopg.connect(
        os.getenv("DATABASE_URL"),
        row_factory=dict_row
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute('INSERT INTO hospitals.appointments (uid, patient_name, doc_name, designation, slot_booking_time, hospital , contact, appointment_status , doctor_id) VALUES (%s, %s, %s, %s, %s, %s , %s, %s , %s)', (uid, patient_name, doc_name, designation, slot_booking_time, hospital , contact, 'pending', doctor_id))
    return {"message": "Appointment booked successfully"}




def appointment_cancellation(uid , patient_name, doc_name, designation, slot_booking_time, hospital , contact, doctor_id):
    if not uid or not uid.strip():
        raise ValueError("A non-empty uid is required.")

    details = (
        ("uid", uid),
        ("patient_name", patient_name),
        ("doc_name", doc_name),
        ("designation", designation),
        ("slot_booking_time", slot_booking_time),
        ("hospital", hospital),
        ("contact", contact),
        ("doctor_id", doctor_id),
    )
    
    with psycopg.connect(
        os.getenv("DATABASE_URL"),
        row_factory=dict_row
    ) as connection:
        with connection.cursor() as cursor:
            cursor.execute("UPDATE hospitals.appointments SET appointment_status = 'cancelled' WHERE uid = %s AND patient_name = %s AND contact = %s AND doctor_id = %s", (uid, patient_name, contact, doctor_id))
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
    



# print(user_appointments_api("a4cd4d2c-ec0b-4091-8834-f7210c934fb7"))
# if __name__=="__main__":
# #    print(appointment_cancellation("a4cd4d2c-ec0b-4091-8834-f7210c934fb7", "sAIF Doe", "Dr. Smith", "Cardiologist", "2023-10-15 10:00:00", "General Hospital", "+91 8867715967", "doctor_id_here"))
#     print(appointment_booking("a4cd4d2c-ec0b-4091-8834-f7210c934fb7", "ABC", "Dr. Smith", "Cardiologist", "2023-10-15 10:00:00", "General Hospital", "+91 8867715967", "126"))