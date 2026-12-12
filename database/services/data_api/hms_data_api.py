import os

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
load_dotenv()

# used to fetch the docotor details form the table and display on the HMS PORTAL
def doctor_appointments_list(doctor_id):
    try:
        with psycopg.connect(
            os.getenv("DATABASE_URL"),
            row_factory=dict_row
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute('SELECT * FROM hospitals.appointments WHERE doctor_id = %s', (doctor_id,))
                appointments = cursor.fetchall()
        return appointments
    except Exception as e:
        return {"error": str(e)}

# print(doctor_appointments_list("104"))

# used by the HMS PORTAL to update appointment status
def update_appointments_status(appointment_id, status):
    try:
        with psycopg.connect(
            os.getenv("DATABASE_URL"),
            row_factory=dict_row
        ) as connection:
            with connection.cursor() as cursor:
                cursor.execute('UPDATE hospitals.appointments SET appointment_status = %s WHERE appointment_id = %s RETURNING *', (status, appointment_id))
                updated_appointments = cursor.fetchall()
        return updated_appointments
    except Exception as e:
        return {"error": str(e)}

# print(update_appointments_status('9c3dc6ca-9054-4077-89b8-ae245e0bf959', 'completed'))