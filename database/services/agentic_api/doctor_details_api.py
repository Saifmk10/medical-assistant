import os
import psycopg
from dotenv import load_dotenv
from psycopg.rows import dict_row

load_dotenv()


def get_doctor_details(speciality=None, availability=None):
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        print("Error connecting to database: DATABASE_URL is not set.")
        return None

    try:
        connection = psycopg.connect(
            database_url,
            row_factory=dict_row
        )

        cursor = connection.cursor()

    except Exception as e:
        print(f"Error connecting to database: {e}")
        return None

    try:
        query = """
            SELECT
                d.id AS doctor_id,
                d.doc_name AS doctor_name,
                d.designation,
                d.experience,
                d.availability_status,
                h.id AS hospital_id,
                h.hospital_name,
                h.address,
                h.city,
                h.phone,
                dih.working_hours

            FROM hospitals.doctor_details d

            JOIN hospitals.doctor_in_hospitals dih
                ON d.id = dih.doctor_id

            JOIN hospitals.hospital_details h
                ON dih.hospital_id = h.id

            WHERE 1=1
        """

        params = []

        if speciality:
            query += " AND d.designation ILIKE %s"
            params.append(f"%{speciality}%")

        if availability:
            query += " AND LOWER(d.availability_status) = LOWER(%s)"
            params.append(availability)

        query += " ORDER BY d.experience DESC"

        cursor.execute(query, params)

        doctor_details = cursor.fetchall()

        return doctor_details

    except Exception as e:
        print(f"Error fetching doctor details: {e}")
        return None

    finally:
        cursor.close()
        connection.close()


# if __name__ == "__main__":
#     print(get_doctor_details())