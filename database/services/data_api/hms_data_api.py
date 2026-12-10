import os

import psycopg
from psycopg.rows import dict_row
from dotenv import load_dotenv
load_dotenv()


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

print(doctor_appointments_list("198"))