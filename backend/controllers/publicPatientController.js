import pool from "../config/database.js";
import jwt from "jsonwebtoken";
import { generateUMR } from "../utils/generateUMR.js";
import { NOTICE_VERSION } from "../services/privacy.js";

export const createPublicPatient = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const {
      FirstName,
      LastName,
      DateOfBirth,
      Gender,
      BloodGroup,
      PhoneNumber,
      hospital_id,
    } = req.body;

    // Validate required fields
    if (!FirstName || !LastName) {
      return res
        .status(400)
        .json({ message: "First name and last name are required" });
    }
    if (String(req.body.PrivacyConsent) !== "true") {
      return res.status(400).json({ message: "Accept the privacy notice to register" });
    }

    // 1. Always create an address record (even if empty)
    const addressResult = await client.query(
      `
      INSERT INTO address (hospital_id)
      VALUES ($1)
      RETURNING address_id
      `,
      [hospital_id],
    );
    const addressId = addressResult.rows[0].address_id;

    // 2. Always create a communication record with phone number
    const communicationResult = await client.query(
      `
      INSERT INTO communication (phone_number, is_active, hospital_id)
      VALUES ($1, $2, $3) RETURNING contact_id
    `,
      [PhoneNumber || null, true, hospital_id],
    );
    const contactId = communicationResult.rows[0].contact_id;

    // Generate UMR
    const umr_no = await generateUMR();

    // 3. Insert into patients table
    const patientQuery = `
      INSERT INTO patients (
        first_name, last_name, date_of_birth, gender, blood_group, address_id, contact_id, hospital_id, umr_no, is_main_profile, relationship
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, 'self')
      RETURNING patient_id
    `;
    const patientValues = [
      FirstName,
      LastName,
      DateOfBirth || null,
      Gender || null,
      BloodGroup || null,
      addressId,
      contactId,
      hospital_id,
      umr_no,
    ];
    const patientResult = await client.query(patientQuery, patientValues);
    const patientId = patientResult.rows[0].patient_id;
    await client.query(
      "INSERT INTO consent_records (hospital_id, patient_id, purpose, granted, notice_version, given_by, channel) VALUES ($1, $2, $3, true, $4, $5, $6)",
      [hospital_id, patientId, "care_and_records", NOTICE_VERSION, "patient", "self_registration"],
    );
    await client.query("COMMIT");
    // Fetch the complete patient data
    const completePatientQuery = `
      SELECT p.*, 
             a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
             c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no,c.guardian_name, c.guardian_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
    `;

    const completeResult = await pool.query(completePatientQuery, [patientId]);

    const token = jwt.sign(
      {
        id: patientId,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "24h",
      }
    );

    res.status(201).json({
      message: "Patient registered successfully",
      patient: completeResult.rows[0],
      token: token,
      user: {
        id: patientId,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Public patient registration error:", error);

    res.status(500).json({ message: "Internal server error" });
  } finally {
    client.release();
  }
};
