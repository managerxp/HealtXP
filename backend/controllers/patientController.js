import pool from "../config/database.js";
import {
  createDefaultAddress,
  createDefaultCommunication,
} from "../config/database.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import jwt from "jsonwebtoken";
import { generateUMR } from "../utils/generateUMR.js";
import { getNextTokenNumber } from "../utils/generateTokenNo.js";
import { getNextPatientNumber } from "../utils/generatePatNo.js";
import { numberToWords } from "../utils/numberToWords.js";
import { NOTICE_VERSION } from "../services/privacy.js";

export const getAllPatients = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
      SELECT p.*, 
             a.address_id, a.address_line1, a.address_line2,a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
             c.contact_id, c.phone_number,c.email_id, c.phone_number, c.emergency_contact_name, c.emergency_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.hospital_id = $1
      ORDER BY p.created_at DESC
    `;
    const result = await pool.query(query, [hospital_id]);
    res.status(200).json({
      message: "Patients retrieved successfully",
      patients: result.rows,
    });
  } catch (error) {
    console.error("Get patients error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getPatientById = async (req, res) => {
  try {
    const { id } = req.params;
    const hospital_id = req.query.hospital_id || req.user?.hospital_id;

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        message: "Invalid patient ID format",
        details: "Patient ID must be a valid number",
      });
    }

    const numericId = parseInt(id);
    let query = `
      SELECT p.*, 
             EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS age,
             a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code, a.address_type,
             c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no, c.contact_type, c.guardian_name, c.guardian_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
    `;
    const params = [numericId];
    if (hospital_id) {
      query += ` AND p.hospital_id = $2`;
      params.push(hospital_id);
    }
    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Patient not found" });
    }
    res.status(200).json({
      message: "Patient retrieved successfully",
      patient: result.rows[0],
    });
  } catch (error) {
    console.log("Error fetching patient by ID:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getOPDReceipt = async (req, res) => {
  const { billId } = req.params;
  try {
    const result = await pool.query(`
      SELECT
        b.bill_no, b.bill_date, b.total_amount, b.amount_in_words, b.payment_mode,
        h.hospital_name AS hospital_name, h.address AS hospital_address, h.contact_number AS hospital_phone,
        p.patient_id, p.umr_no, p.first_name, p.last_name, p.age, p.gender,
        v.visit_id, v.patient_number, v.token_number, v.visit_date, v.valid_upto,
        CONCAT_WS(' ', e.first_name, e.last_name) AS doctor_name, e.department AS department_name,
        CONCAT_WS(' ', prep.first_name, prep.last_name) AS prepared_by_name, CONCAT_WS(' ', pr.first_name, pr.last_name) AS printed_by_name,
        a.city
      FROM opd_bills b
      JOIN hospital_info h ON b.hospital_id = h.hospital_id
      JOIN patients p ON b.patient_id = p.patient_id
      JOIN opd_patient_visits v ON b.visit_id = v.visit_id
      LEFT JOIN employees e ON v.consult_doctor_id = e.employee_id
      LEFT JOIN employees prep ON b.prepared_by = prep.employee_id
      LEFT JOIN employees pr ON b.printed_by = pr.employee_id
      LEFT JOIN address a ON p.address_id = a.address_id
      WHERE b.bill_id = $1
    `, [billId]);

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: "Bill not found" });
    }

    const items = await pool.query(
      `SELECT s_no, service_name, charge_description, amount
       FROM opd_bill_items WHERE bill_id = $1 ORDER BY s_no`,
      [billId]
    );

    res.json({ success: true, data: { ...result.rows[0], items: items.rows } });
  } catch (error) {
    console.error("Get receipt error:", error);
    // OPD bill tables are not part of this system yet
    if (error.code === '42P01') return res.status(404).json({ success: false, message: "Bill not found" });
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// one ABHA number can be tagged to one patient only (ABDM M1 test case); returns the patient holding it, if any
const abhaTakenBy = async (client, hospitalId, abha, exceptId = 0) => {
  const n = String(abha || "").replace(/\D/g, "");
  if (n.length < 14) return null;
  const r = await client.query("SELECT patient_id, umr_no FROM patients WHERE hospital_id = $1 AND patient_id <> $2 AND regexp_replace(coalesce(abha_id,''), '\\D', '', 'g') = $3 LIMIT 1", [hospitalId, exceptId, n]);
  return r.rows[0] || null;
};

export const createPatient = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const {
      hospital_id,
      FirstName,
      LastName,
      DateOfBirth,
      consult_doctor_id,
      Age,
      Gender,
      BloodGroup,
      Occupation,
      MaritalStatus,
      SpouseName,
      AttenderName,
      AttenderPhNo,
      InsuranceID,
      GovernmentID,
      ABHAID,
      PreferredLanguage,
      Allergies,
      // Address fields
      AddressLine1,
      AddressLine2,
      Landmark,
      City,
      District,
      State,
      PostalCode,
      Country,
      AddressType,
      // Contact fields
      PhoneNumber,
      EmailID,
      EmergencyContactName,
      EmergencyContactNo,
      GuardianName,
      GuardianContactNo,
      ContactType,
      is_main_profile,
      relationship,
      parent_patient_id,
      Relationship,
      isMainProfile,
      parentPatientId,
    } = req.body;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital ID is required",
      });
    }

    // Handle image upload
    let PhotoURL = null;
    if (req.file) {
      PhotoURL = `/uploads/patients/${req.file.filename}`;
    }

    // Validate required fields
    if (!FirstName || !LastName) {
      return res.status(400).json({
        success: false,
        message: "First name and last name are required"
      });
    }

    const resolvedParentId = parent_patient_id || parentPatientId || null;
    const resolvedIsMain = is_main_profile !== undefined
      ? (is_main_profile === true || is_main_profile === "true")
      : isMainProfile !== undefined
      ? (isMainProfile === true || isMainProfile === "true")
      : (resolvedParentId ? false : true);
    const resolvedRelationship = relationship || Relationship || (resolvedIsMain ? "self" : "family");

    // many walk-ins know their age but not their birth date: keep an estimate and say that it is one
    const estimated = !DateOfBirth && String(Age ?? "").trim() !== "" && Number(Age) >= 0 && Number(Age) <= 120;
    const born = estimated ? new Date(new Date().setFullYear(new Date().getFullYear() - Math.floor(Number(Age)))).toLocaleDateString("en-CA") : DateOfBirth || null;

    // DPDP: under 18, a parent or guardian must stand behind the registration
    const dob = DateOfBirth ? new Date(DateOfBirth) : null;
    const years = dob && !isNaN(dob) ? (Date.now() - dob.getTime()) / 31557600000 : Number(Age);
    if (years < 18 && !resolvedParentId && !String(GuardianName || "").trim()) {
      return res.status(400).json({ success: false, message: "Guardian name is required for a patient under 18" });
    }

    let addressId = null;
    let contactId = null;

    // If sub-profile (family member), reuse parent's address_id and contact_id directly
    if (!resolvedIsMain || resolvedParentId) {
      if (resolvedParentId) {
        const parentRes = await client.query(
          "SELECT address_id, contact_id FROM patients WHERE patient_id = $1",
          [resolvedParentId]
        );
        if (parentRes.rows.length > 0) {
          addressId = parentRes.rows[0].address_id;
          contactId = parentRes.rows[0].contact_id;
        }
      }

      // If contactId or addressId not yet resolved but PhoneNumber is provided, look up existing communication & address
      if ((!contactId || !addressId) && PhoneNumber) {
        const existingComm = await client.query(
          `SELECT c.contact_id, p.address_id 
           FROM communication c 
           LEFT JOIN patients p ON p.contact_id = c.contact_id 
           WHERE c.hospital_id = $1 AND c.phone_number = $2 
           LIMIT 1`,
          [hospital_id, PhoneNumber]
        );
        if (existingComm.rows.length > 0) {
          if (!contactId) contactId = existingComm.rows[0].contact_id;
          if (!addressId) addressId = existingComm.rows[0].address_id;
        }
      }
    }

    // 1. Create address record only if not inherited from parent
    if (!addressId) {
      if (AddressLine1 || City || State || PostalCode) {
        const addressQuery = `
          INSERT INTO address (
            hospital_id, address_line1, address_line2, landmark, 
            city, district, state, postal_code, country, address_type, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          RETURNING address_id
        `;
        const addressValues = [
          hospital_id,
          AddressLine1 || null,
          AddressLine2 || null,
          Landmark || null,
          City || null,
          District || null,
          State || null,
          PostalCode || null,
          Country || null,
          AddressType || "Home",
        ];
        const addressResult = await client.query(addressQuery, addressValues);
        addressId = addressResult.rows[0].address_id;
      } else {
        const addressQuery = `
          INSERT INTO address (hospital_id, address_type, created_at, updated_at) 
          VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) 
          RETURNING address_id
        `;
        const addressResult = await client.query(addressQuery, [hospital_id, "Home"]);
        addressId = addressResult.rows[0].address_id;
      }
    }

    // 2. Create communication record only if not inherited from parent
    if (!contactId) {
      if (PhoneNumber) {
        const existingComm = await client.query(
          "SELECT contact_id FROM communication WHERE hospital_id = $1 AND phone_number = $2",
          [hospital_id, PhoneNumber]
        );
        if (existingComm.rows.length > 0) {
          contactId = existingComm.rows[0].contact_id;
        }
      }

      if (!contactId) {
        const communicationQuery = `
          INSERT INTO communication (
            hospital_id, phone_number, email_id, emergency_contact_name, 
            emergency_contact_no, guardian_name, guardian_contact_no, 
            contact_type, is_active, whatsapp_opt_in, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
          RETURNING contact_id
        `;
        const communicationValues = [
          hospital_id,
          PhoneNumber || null,
          EmailID || null,
          EmergencyContactName || null,
          EmergencyContactNo || null,
          GuardianName || null,
          GuardianContactNo || null,
          ContactType || "Primary",
          true,
          String(req.body.WhatsAppOptIn) === "true", // multipart bodies arrive as text
        ];
        const communicationResult = await client.query(
          communicationQuery,
          communicationValues,
        );
        contactId = communicationResult.rows[0].contact_id;
      }
    }

    const abhaOwner = await abhaTakenBy(client, hospital_id, ABHAID);
    if (abhaOwner) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: `This ABHA number is already linked to patient ${abhaOwner.umr_no || abhaOwner.patient_id}. Open that patient instead of registering again.` });
    }

    let umr_no = await generateUMR();

    // Get created_by from req.user (assuming you have authentication middleware)
    const createdBy = req.user?.employee_id || null;

    // 3. Insert into patients table
    const patientQuery = `
      INSERT INTO patients(
        first_name, last_name, date_of_birth, gender, blood_group, 
        occupation, marital_status, spouse_name, attender_name, 
        attender_ph_no, insurance_id, government_id, abha_id, 
        photo_url, preferred_language, allergies, address_id, 
        contact_id, age, hospital_id, umr_no, consult_doctor_id,
        is_main_profile, relationship, parent_patient_id, dob_estimated,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 
        $13, $14, $15, $16, $17, $18, $19, $20, $21, $22,
        $23, $24, $25, $26,
        CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      RETURNING patient_id
    `;

    const patientValues = [
      FirstName,
      LastName,
      born,
      Gender || null,
      BloodGroup || null,
      Occupation || null,
      MaritalStatus || null,
      SpouseName || null,
      AttenderName || null,
      AttenderPhNo || null,
      InsuranceID || null,
      GovernmentID || null,
      ABHAID || null,
      PhotoURL,
      PreferredLanguage || null,
      Allergies || null,
      addressId,
      contactId,
      Age || null,
      hospital_id,
      umr_no,
      consult_doctor_id,
      resolvedIsMain,
      resolvedRelationship,
      resolvedParentId,
      estimated
    ];

    const patientResult = await client.query(patientQuery, patientValues);
    const patientId = patientResult.rows[0].patient_id;

    // 4. Create initial encounter record for patient registration
    const encounterQuery = `
      INSERT INTO patient_encounters(
        patient_id,
        hospital_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
      RETURNING encounter_id
    `;

    // Create encounter details JSON
    const encounterDetails = {
      registration_details: {
        patient_name: `${FirstName} ${LastName}`,
        hospital_id: hospital_id,
        registration_date: new Date().toISOString(),
        registered_by: createdBy,
        patient_photo: PhotoURL,
        contact_info: {
          phone: PhoneNumber || null,
          email: EmailID || null,
        },
        address_info: {
          address_line1: AddressLine1 || null,
          city: City || null,
          state: State || null,
          country: Country || null,
        }
      },
    };

    const encounterValues = [
      patientId,
      hospital_id,
      null, // casesheet_id is null for registration
      "Patient Registered",
      encounterDetails,
      createdBy,
    ];

    await client.query(encounterQuery, encounterValues);

    // DPDP: keep a record of the notice the patient (or guardian) accepted, and the WhatsApp choice
    if (req.body.PrivacyConsent !== undefined && !resolvedParentId) { // family members are covered by the head of family's consent
      const by = years < 18 ? "guardian" : "patient";
      const byName = years < 18 ? GuardianName : null;
      const record = (purpose, granted) => client.query(
        "INSERT INTO consent_records (hospital_id, patient_id, purpose, granted, notice_version, given_by, given_by_name, channel) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        [hospital_id, patientId, purpose, granted, NOTICE_VERSION, by, byName, "front_desk"],
      );
      await record("care_and_records", String(req.body.PrivacyConsent) === "true");
      await record("whatsapp_updates", String(req.body.WhatsAppOptIn) === "true");
    }

    await client.query("COMMIT");

    // Fetch complete patient data with joins
    const completePatientQuery = `
      SELECT 
        p.*, 
        a.address_id, a.address_line1, a.address_line2, a.landmark, 
        a.city, a.district, a.state, a.country, a.postal_code,
        c.contact_id, c.phone_number, c.email_id, 
        c.emergency_contact_name, c.emergency_contact_no,
        c.guardian_name, c.guardian_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
    `;
    const completeResult = await pool.query(completePatientQuery, [patientId]);

    res.status(201).json({
      success: true,
      message: "Patient created successfully",
      data: completeResult.rows[0],
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create patient error:", error);

    // Delete uploaded file if transaction fails
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting file:", err);
      });
    }

    // Handle duplicate email or phone
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email ID or Phone Number already exists",
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

export const updatePatient = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { id } = req.params;

    if (!id || isNaN(parseInt(id))) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Invalid patient ID format",
        details: "Patient ID must be a valid number",
      });
    }

    const numericId = parseInt(id);

    const {
      // Patient Info
      first_name: FirstName,
      last_name: LastName,
      date_of_birth: DateOfBirth,
      age: Age,
      gender: Gender,
      blood_group: BloodGroup,
      occupation: Occupation,
      marital_status: MaritalStatus,
      spouse_name: SpouseName,
      allergies: Allergies,
      insurance_id: InsuranceID,
      government_id: GovernmentID,
      abha_id: ABHAID,
      preferred_language: PreferredLanguage,
      relationship: Relationship,
      Relationship: AltRelationship,
      is_main_profile,
      isMainProfile,
      parent_patient_id,
      parentPatientId,

      // Attender
      attender_name: AttenderName,
      attender_ph_no: AttenderPhNo,

      // Contact Info
      phone_number: PhoneNumber,
      email_id: EmailID,
      emergency_contact_name: EmergencyContactName,
      emergency_contact_no: EmergencyContactNo,
      guardian_name: GuardianName,
      guardian_contact_no: GuardianContactNo,
      contact_type: ContactType,

      // Address Info
      address_line1: AddressLine1,
      address_line2: AddressLine2,
      landmark: Landmark,
      city: City,
      district: District,
      state: State,
      postal_code: PostalCode,
      country: Country,
      address_type: AddressType,
    } = req.body;

    // Check if patient exists and get current address and contact IDs
    const existingPatient = await client.query(
      "SELECT photo_url, address_id, contact_id FROM patients WHERE patient_id = $1",
      [numericId],
    );
    if (existingPatient.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Patient not found" });
    }
    const currentAddressId = existingPatient.rows[0].address_id;
    const currentContactId = existingPatient.rows[0].contact_id;
    let addressId = currentAddressId;
    let contactId = currentContactId;
    // Handle image upload
    let PhotoURL = existingPatient.rows[0].photo_url;
    if (req.file) {
      if (PhotoURL) {
        const oldImagePath = path.join(
          process.cwd(),
          "uploads/patients/",
          path.basename(PhotoURL),
        );
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      PhotoURL = `/uploads/patients/${req.file.filename}`;
    }
    if (!currentAddressId) {
      const insertAddressQuery = `INSERT INTO address DEFAULT VALUES RETURNING address_id`;
      const addressResult = await client.query(insertAddressQuery);
      addressId = addressResult.rows[0].address_id;
    }
    // Update address data if provided
    if (AddressLine1 || City) {
      const updateAddressQuery = `
        UPDATE address SET 
          address_line1 = COALESCE($1, "address_line1"),
          address_line2 = COALESCE($2, "address_line2"),
          landmark = COALESCE($3, "landmark"),
          city = COALESCE($4, "city"),
          district = COALESCE($5, "district"),
          state = COALESCE($6, "state"),
          postal_code = COALESCE($7, "postal_code"),
          country = COALESCE($8, "country"),
          address_type = COALESCE($9, "address_type"),
          updated_at = CURRENT_TIMESTAMP
        WHERE address_id = $10
      `;
      await client.query(updateAddressQuery, [
        AddressLine1,
        AddressLine2,
        Landmark,
        City,
        District,
        State,
        PostalCode,
        Country,
        AddressType,
        addressId,
      ]);
    }
    //Update communication (always ensure we have a communication record)
    if (!currentContactId) {
      const insertCommQuery = `INSERT INTO communication DEFAULT VALUES RETURNING contact_id`;
      const communicationResult = await client.query(insertCommQuery);
      contactId = communicationResult.rows[0].contact_id;
    }
    // Update communication data if provided
    if (PhoneNumber || EmailID) {
      const updateCommQuery = `
        UPDATE communication SET 
          phone_number = COALESCE($1, "phone_number"),
          email_id = COALESCE($2, "email_id"),
          emergency_contact_name = COALESCE($3, "emergency_contact_name"),
          emergency_contact_no = COALESCE($4, "emergency_contact_no"),
          guardian_name = COALESCE($5, "guardian_name"),
          guardian_contact_no = COALESCE($6, "guardian_contact_no"),
          contact_type = COALESCE($7, "contact_type"),
          updated_at = CURRENT_TIMESTAMP
        WHERE "contact_id" = $8
      `;
      await client.query(updateCommQuery, [
        PhoneNumber,
        EmailID,
        EmergencyContactName,
        EmergencyContactNo,
        GuardianName,
        GuardianContactNo,
        ContactType || "Primary",
        contactId,
      ]);
    }

    const abhaOwner = await abhaTakenBy(client, req.user?.hospital_id ?? req.body.hospital_id, ABHAID, parseInt(id));
    if (abhaOwner) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: `This ABHA number is already linked to patient ${abhaOwner.umr_no || abhaOwner.patient_id}.` });
    }

    const updatedRel = Relationship || AltRelationship || null;
    const updatedIsMain = is_main_profile !== undefined ? is_main_profile : (isMainProfile !== undefined ? isMainProfile : null);
    const updatedParentId = parent_patient_id !== undefined ? parent_patient_id : (parentPatientId !== undefined ? parentPatientId : null);

    //Update patients table
    const patientQuery = `
      UPDATE patients SET 
        first_name = $1, last_name = $2, dob_estimated = COALESCE(dob_estimated, FALSE) AND date_of_birth IS NOT DISTINCT FROM $3::date, date_of_birth = $3, gender = $4, blood_group = $5,
        occupation = $6, marital_status = $7, spouse_name = $8, attender_name = $9, attender_ph_no = $10, insurance_id = $11,
        government_id = $12, abha_id = $13, photo_url = $14, preferred_language = $15, allergies = $16, updated_at = CURRENT_TIMESTAMP,
        address_id = $17, contact_id = $18, age = $19,
        relationship = COALESCE($20, relationship),
        is_main_profile = COALESCE($21, is_main_profile),
        parent_patient_id = COALESCE($22, parent_patient_id)
      WHERE patient_id = $23 
    `;
    const patientValues = [
      FirstName,
      LastName,
      DateOfBirth || null,
      Gender,
      BloodGroup,
      Occupation,
      MaritalStatus,
      SpouseName,
      AttenderName,
      AttenderPhNo,
      InsuranceID,
      GovernmentID,
      ABHAID,
      PhotoURL,
      PreferredLanguage,
      Allergies,
      addressId,
      contactId,
      Age,
      updatedRel,
      updatedIsMain,
      updatedParentId,
      numericId,
    ];
    await client.query(patientQuery, patientValues);
    await client.query("COMMIT");
    // Fetch updated patient data
    const completePatientQuery = `
       SELECT p.*, 
             a.address_id, a.address_line1, a.address_line2,a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
             c.contact_id, c.phone_number, c.phone_number, c.emergency_contact_name, c.emergency_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
    `;
    const completeResult = await pool.query(completePatientQuery, [numericId]);
    res.status(200).json({
      message: "Patient updated successfully",
      patient: completeResult.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update patient error:", error);
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting file:", err);
      });
    }
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email ID or Phone Number already exists",
      });
    }
    res.status(500).json({ message: "Internal server error" });
    throw error;
  } finally {
    client.release();
  }
};

export const updatePatientProfile = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const { hospital_id } = req.query;

    if (!id || isNaN(parseInt(id))) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Invalid patient ID format",
        details: "Patient ID must be a valid number",
      });
    }

    const numericId = parseInt(id);



    if (!hospital_id || isNaN(parseInt(hospital_id))) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Invalid hospital ID format",
        details: "Hospital ID must be a valid number",
      });
    }

    const numericHospitalId = parseInt(hospital_id);

    const {
      // Patient Info
      first_name: first_name,
      last_name: last_name,
      date_of_birth: date_of_birth,
      gender: gender,
      blood_group: blood_group,
      marital_status: marital_status,
      relationship: relationship,
      email_id: email_id,
      address_line1: address_line1,
      address_line2: address_line2,
      landmark: Landmark,
      city: city,
      district: district,
      state: state,
      postal_code: postal_code,
      country: country
    } = req.body;


    // Check if patient exists and get current address and contact IDs
    const existingPatient = await client.query(
      `SELECT * FROM 
      patients WHERE patient_id = $1 AND hospital_id = $2`,
      [numericId, numericHospitalId],
    );


    if (existingPatient.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Patient not found" });
    }
    const currentAddressId = existingPatient.rows[0].address_id;
    const currentContactId = existingPatient.rows[0].contact_id;
    let addressId = currentAddressId;
    let contactId = currentContactId;

    // Update patients table
    const patientQuery = `
      UPDATE patients SET 
        first_name = $1, last_name = $2, 
        dob_estimated = COALESCE(dob_estimated, FALSE) AND date_of_birth IS NOT DISTINCT FROM $3::date, date_of_birth = $3, gender = $4, 
        blood_group = $5, marital_status = $6,
        relationship = COALESCE($7, relationship),
        updated_at = CURRENT_TIMESTAMP
      WHERE patient_id = $8 AND hospital_id = $9
    `;
    const patientValues = [
      first_name,
      last_name,
      date_of_birth || null,
      gender,
      blood_group,
      marital_status,
      relationship || null,
      numericId,
      numericHospitalId,
    ];
    await client.query(patientQuery, patientValues);

    // Update address table
    const addressQuery = `
      UPDATE address SET 
        address_line1 = $1, address_line2 = $2, 
        landmark = $3, city = $4, 
        district = $5, state = $6, 
        postal_code = $7, country = $8
      WHERE address_id = $9 and hospital_id = $10
    `;
    const addressValues = [
      address_line1,
      address_line2,
      Landmark,
      city,
      district,
      state,
      postal_code,
      country,
      addressId,
      numericHospitalId,
    ];
    await client.query(addressQuery, addressValues);

    // Update communication table
    const communicationQuery = `
      UPDATE communication SET 
        email_id = $1
      WHERE contact_id = $2 and hospital_id = $3
    `;
    const communicationValues = [email_id, contactId, numericHospitalId];
    await client.query(communicationQuery, communicationValues);

    await client.query("COMMIT");
    const patient = await client.query(
      `
       SELECT
           p.*,
           EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS age,
           a.*,
           c.*
       FROM patients p
       LEFT JOIN address a
       ON a.address_id = p.address_id
       LEFT JOIN communication c
       ON c.contact_id = p.contact_id
       WHERE p.patient_id=$1
       AND p.hospital_id=$2
       `,
      [numericId, numericHospitalId]
    );
    res.status(200).json({
      message: "Profile updated successfully",
      patient: patient.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update patient error:", error);
    res.status(500).json({ message: "Internal server error" });
    throw error;
  } finally {
    client.release();
  }

};


export const deletePatient = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;
    // Validate patient ID
    if (!id || isNaN(parseInt(id))) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        message: "Invalid patient ID format",
        details: "Patient ID must be a valid number",
      });
    }
    const numericId = parseInt(id);
    // Get patient data first
    const patientQuery =
      "SELECT photo_url, address_id, contact_id FROM patients WHERE patient_id = $1";
    const patientResult = await client.query(patientQuery, [numericId]);
    if (patientResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Patient not found" });
    }
    const addressId = patientResult.rows[0].address_id;
    const contactId = patientResult.rows[0].contact_id;

    // Delete the patient
    const deleteQuery =
      "DELETE FROM patients WHERE patient_id = $1 RETURNING *";
    await client.query(deleteQuery, [numericId]);

    // Delete related address only if no other patient is using it
    if (addressId) {
      const addrCheck = await client.query(
        "SELECT COUNT(*) FROM patients WHERE address_id = $1",
        [addressId]
      );
      if (parseInt(addrCheck.rows[0].count) === 0) {
        await client.query("DELETE FROM address WHERE address_id = $1", [
          addressId,
        ]);
      }
    }
    // Delete related communication only if no other patient is using it
    if (contactId) {
      const commCheck = await client.query(
        "SELECT COUNT(*) FROM patients WHERE contact_id = $1",
        [contactId]
      );
      if (parseInt(commCheck.rows[0].count) === 0) {
        await client.query("DELETE FROM communication WHERE contact_id = $1", [
          contactId,
        ]);
      }
    }
    await client.query("COMMIT");
    // Delete associated image file
    const photoUrl = patientResult.rows[0].PhotoURL;
    if (photoUrl) {
      const imagePath = path.join(
        process.cwd(),
        "uploads/patients/",
        path.basename(photoUrl),
      );
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }
    res.status(200).json({
      message: "Patient deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Delete patient error:", error);
    res.status(500).json({ message: "Internal server error" });
  } finally {
    client.release();
  }
};

export const getAllPatientsWithoutCasheet = async (req, res) => {
  const { hospital_id } = req.query;

  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required"
      });
    }

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const query = `
      SELECT 
        p.*, 
        a.address_id, 
        a.address_line1, 
        a.address_line2,
        a.landmark, 
        a.city, 
        a.district, 
        a.state, 
        a.country, 
        a.postal_code,
        c.contact_id, 
        c.phone_number,
        c.email_id, 
        c.emergency_contact_name, 
        c.emergency_contact_no,
        -- Today's appointment details
        app.appointment_id,
        app.booking_number,
        app.emp_id,
        app.appointment_date,
        app.overall_queue_no,
        app.doctor_queue_no,
        app.status AS appointment_status,
        app.notes AS appointment_notes,
        app.created_at AS appointment_created_at,
        -- Doctor details
        e.employee_id,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        e.designation AS doctor_designation,
        e.specialization AS doctor_specialization,
        -- Slot details
        ds.slot_start_time,
        ds.slot_end_time,
        ds.slot_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      LEFT JOIN appointments app ON p.patient_id = app.patient_id 
        AND app.appointment_date = $2 
        AND app.status != 'cancelled'
      LEFT JOIN employees e ON app.emp_id = e.employee_id
      LEFT JOIN doctor_slots ds ON app.slot_id = ds.slot_id
      WHERE p.hospital_id = $1 
      AND p.caseheet_created = false
      ORDER BY p.created_at DESC
    `;

    const result = await pool.query(query, [hospital_id, todayStr]);

    // Transform the response to include appointment as a nested object or null
    const transformedPatients = result.rows.map(patient => {
      const { 
        appointment_id, booking_number, emp_id, employee_id, appointment_date, overall_queue_no, 
        doctor_queue_no, appointment_status, appointment_notes, appointment_created_at,
        doctor_first_name, doctor_last_name, doctor_designation, doctor_specialization,
        slot_start_time, slot_end_time, slot_no,
        ...patientData 
      } = patient;

      // Build appointment object if appointment exists
      let todayAppointment = null;
      if (appointment_id) {
        const assignedEmpId = emp_id || employee_id || null;
        todayAppointment = {
          appointment_id,
          booking_number,
          appointment_date,
          overall_queue_no,
          doctor_queue_no,
          status: appointment_status,
          notes: appointment_notes,
          created_at: appointment_created_at,
          doctor: {
            id: assignedEmpId,
            employee_id: assignedEmpId,
            first_name: doctor_first_name,
            last_name: doctor_last_name,
            designation: doctor_designation,
            specialization: doctor_specialization
          },
          slot: {
            start_time: slot_start_time,
            end_time: slot_end_time,
            slot_no: slot_no
          }
        };
      }

      return {
        ...patientData,
        today_appointment: todayAppointment
      };
    });

    res.status(200).json({
      success: true,
      message: "Patients without casesheet retrieved successfully",
      count: transformedPatients.length,
      patients: transformedPatients,
    });
  } catch (error) {
    console.error("Get patients error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

export const getPatientDashboardAnalytics = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    const { 
      start_date, 
      end_date, 
      period = 'monthly' // daily, weekly, monthly, yearly
    } = req.query;

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    // Parse dates or use defaults
    const startDate = start_date ? new Date(start_date) : new Date(new Date().setDate(new Date().getDate() - 30));
    const endDate = end_date ? new Date(end_date) : new Date();

    // 1. PATIENT AGE DISTRIBUTION
    const ageDistributionQuery = `
      SELECT 
        CASE 
          WHEN age < 1 THEN 'Infant (<1)'
          WHEN age BETWEEN 1 AND 5 THEN 'Toddler (1-5)'
          WHEN age BETWEEN 6 AND 12 THEN 'Child (6-12)'
          WHEN age BETWEEN 13 AND 18 THEN 'Teen (13-18)'
          WHEN age BETWEEN 19 AND 30 THEN 'Young Adult (19-30)'
          WHEN age BETWEEN 31 AND 45 THEN 'Adult (31-45)'
          WHEN age BETWEEN 46 AND 60 THEN 'Middle Age (46-60)'
          WHEN age BETWEEN 61 AND 75 THEN 'Senior (61-75)'
          WHEN age > 75 THEN 'Elderly (>75)'
          ELSE 'Unknown'
        END AS age_group,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / (SELECT COUNT(*) FROM patients WHERE hospital_id = $1)), 2) AS percentage
      FROM patients
      WHERE hospital_id = $1
        AND age IS NOT NULL
      GROUP BY age_group
      ORDER BY MIN(age)
    `;

    // 2. GENDER DISTRIBUTION
    const genderDistributionQuery = `
      SELECT 
        INITCAP(TRIM(gender)) AS gender,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / (SELECT COUNT(*) FROM patients WHERE hospital_id = $1)), 2) AS percentage
      FROM patients
      WHERE hospital_id = $1
        AND gender IS NOT NULL
      GROUP BY 1
      ORDER BY count DESC
    `;

    // 3. PATIENT REGISTRATION TREND (Date wise)
    const registrationTrendQuery = `
      SELECT 
        DATE(created_at) AS registration_date,
        COUNT(*) AS new_patients,
        SUM(COUNT(*)) OVER (ORDER BY DATE(created_at)) AS cumulative_patients
      FROM patients
      WHERE hospital_id = $1
        AND created_at BETWEEN $2 AND $3
      GROUP BY DATE(created_at)
      ORDER BY registration_date
    `;

    // 4. VISIT TYPE DISTRIBUTION
    const visitTypeDistributionQuery = `
      SELECT 
        visit_type,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / (SELECT COUNT(*) FROM opd_visits WHERE hospital_id = $1)), 2) AS percentage
      FROM opd_visits
      WHERE hospital_id = $1
        AND visit_date BETWEEN $2 AND $3
      GROUP BY visit_type
    `;

    // 5. DAILY VISIT TREND
    const dailyVisitTrendQuery = `
      SELECT 
        DATE(visit_date) AS visit_date,
        COUNT(*) AS total_visits,
        COUNT(CASE WHEN visit_type = 'new' THEN 1 END) AS new_visits,
        COUNT(CASE WHEN visit_type = 'followup' THEN 1 END) AS followup_visits
      FROM opd_visits
      WHERE hospital_id = $1
        AND visit_date BETWEEN $2 AND $3
      GROUP BY DATE(visit_date)
      ORDER BY visit_date
    `;

    // 6. TOP DIAGNOSIS
    const topDiagnosisQuery = `
      SELECT 
        diagnosis,
        COUNT(*) AS count
      FROM opd_visits
      WHERE hospital_id = $1
        AND diagnosis IS NOT NULL
        AND diagnosis != ''
        AND visit_date BETWEEN $2 AND $3
      GROUP BY diagnosis
      ORDER BY count DESC
      LIMIT 10
    `;

    // 7. PATIENT VISIT FREQUENCY
    const visitFrequencyQuery = `
      WITH visit_counts AS (
        SELECT 
          patient_id,
          COUNT(*) AS visit_count
        FROM opd_visits
        WHERE hospital_id = $1
          AND visit_date BETWEEN $2 AND $3
        GROUP BY patient_id
      )
      SELECT 
        CASE 
          WHEN visit_count = 1 THEN '1 visit'
          WHEN visit_count = 2 THEN '2 visits'
          WHEN visit_count = 3 THEN '3 visits'
          WHEN visit_count BETWEEN 4 AND 6 THEN '4-6 visits'
          WHEN visit_count > 6 THEN '7+ visits'
        END AS visit_frequency,
        COUNT(*) AS patient_count
      FROM visit_counts
      GROUP BY visit_frequency
      ORDER BY MIN(visit_count)
    `;

    // 8. MONTHLY PATIENT GROWTH (if period is monthly)
    let patientGrowthQuery = '';
    let growthData = [];

    if (period === 'monthly') {
      patientGrowthQuery = `
        WITH monthly_data AS (
          SELECT 
            DATE_TRUNC('month', created_at) AS month,
            COUNT(*) AS new_patients
          FROM patients
          WHERE hospital_id = $1
            AND created_at BETWEEN $2 AND $3
          GROUP BY DATE_TRUNC('month', created_at)
          ORDER BY month
        )
        SELECT 
          TO_CHAR(month, 'YYYY-MM') AS month,
          new_patients,
          SUM(new_patients) OVER (ORDER BY month) AS cumulative_patients,
          LAG(new_patients, 1) OVER (ORDER BY month) AS previous_month_patients,
          ROUND(
            ((new_patients - LAG(new_patients, 1) OVER (ORDER BY month)) * 100.0 / 
            NULLIF(LAG(new_patients, 1) OVER (ORDER BY month), 0)), 2
          ) AS growth_percentage
        FROM monthly_data
      `;
      growthData = await pool.query(patientGrowthQuery, [hospital_id, startDate, endDate]);
    }

    // 9. DEPARTMENT WISE PATIENT COUNT
    const departmentWiseQuery = `
      SELECT 
        pd.department_name,
        COUNT(DISTINCT ov.patient_id) AS unique_patients,
        COUNT(ov.visit_id) AS total_visits
      FROM opd_visits ov
      INNER JOIN preferred_departments pd 
        ON ov.visit_id = pd.visit_id 
        AND ov.hospital_id = pd.hospital_id
      WHERE ov.hospital_id = $1
        AND ov.visit_date BETWEEN $2 AND $3
      GROUP BY pd.department_name
      ORDER BY total_visits DESC
    `;

    // 10. TODAY'S SUMMARY
    const todaySummaryQuery = `
      SELECT 
        (SELECT COUNT(*) FROM patients WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE) AS patients_registered_today,
        (SELECT COUNT(*) FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) = CURRENT_DATE) AS total_visits_today,
        (SELECT COUNT(*) FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) = CURRENT_DATE AND visit_type = 'new') AS new_visits_today,
        (SELECT COUNT(*) FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) = CURRENT_DATE AND visit_type = 'followup') AS followup_visits_today,
        (SELECT COUNT(*) FROM follow_ups WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE) AS follow_ups_today
    `;

    // Execute all queries in parallel
    const [
      ageDistribution,
      genderDistribution,
      registrationTrend,
      visitTypeDistribution,
      dailyVisitTrend,
      topDiagnosis,
      visitFrequency,
      departmentWise,
      todaySummary
    ] = await Promise.all([
      pool.query(ageDistributionQuery, [hospital_id]),
      pool.query(genderDistributionQuery, [hospital_id]),
      pool.query(registrationTrendQuery, [hospital_id, startDate, endDate]),
      pool.query(visitTypeDistributionQuery, [hospital_id, startDate, endDate]),
      pool.query(dailyVisitTrendQuery, [hospital_id, startDate, endDate]),
      pool.query(topDiagnosisQuery, [hospital_id, startDate, endDate]),
      pool.query(visitFrequencyQuery, [hospital_id, startDate, endDate]),
      pool.query(departmentWiseQuery, [hospital_id, startDate, endDate]),
      pool.query(todaySummaryQuery, [hospital_id])
    ]);

    // Calculate summary statistics
    const totalPatients = await pool.query(
      'SELECT COUNT(*) as total FROM patients WHERE hospital_id = $1',
      [hospital_id]
    );
    const totalVisits = await pool.query(
      'SELECT COUNT(*) as total FROM opd_visits WHERE hospital_id = $1 AND visit_date BETWEEN $2 AND $3',
      [hospital_id, startDate, endDate]
    );

    // Prepare response
    const analytics = {
      summary: {
        total_patients: parseInt(totalPatients.rows[0].total) || 0,
        total_visits: parseInt(totalVisits.rows[0].total) || 0,
        total_visits_today: parseInt(todaySummary.rows[0]?.total_visits_today) || 0,
        patients_registered_today: parseInt(todaySummary.rows[0]?.patients_registered_today) || 0,
        new_visits_today: parseInt(todaySummary.rows[0]?.new_visits_today) || 0,
        followup_visits_today: parseInt(todaySummary.rows[0]?.followup_visits_today) || 0,
        follow_ups_today: parseInt(todaySummary.rows[0]?.follow_ups_today) || 0
      },
      patient_demographics: {
        age_distribution: ageDistribution.rows,
        gender_distribution: genderDistribution.rows
      },
      trends: {
        patient_registration: registrationTrend.rows,
        daily_visits: dailyVisitTrend.rows
      },
      visit_analytics: {
        visit_type_distribution: visitTypeDistribution.rows,
        top_diagnosis: topDiagnosis.rows,
        patient_visit_frequency: visitFrequency.rows,
        department_wise: departmentWise.rows
      },
      growth_analytics: {
        [period]: growthData.rows || []
      },
      date_range: {
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0]
      }
    };

    return res.status(200).json({
      success: true,
      message: 'Dashboard analytics retrieved successfully',
      data: analytics
    });

  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching dashboard analytics',
      error: error.message
    });
  }
};

/**
 * Add a family member / sub-profile under a main patient account (Netflix-style multi-profile)
 * Reuses the primary account's address and communication details.
 */
export const addFamilyProfile = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const parentId =
      req.body.parent_patient_id ||
      req.body.parentPatientId ||
      req.params.id ||
      req.params.patientId ||
      req.user?.id;

    if (!parentId || isNaN(parseInt(parentId))) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Valid Parent / Main Patient ID is required",
      });
    }

    const {
      first_name,
      last_name,
      FirstName,
      LastName,
      date_of_birth,
      DateOfBirth,
      age,
      Age,
      gender,
      Gender,
      blood_group,
      BloodGroup,
      relationship,
      Relationship,
      occupation,
      Occupation,
      marital_status,
      MaritalStatus,
      spouse_name,
      SpouseName,
      attender_name,
      AttenderName,
      attender_ph_no,
      AttenderPhNo,
      insurance_id,
      InsuranceID,
      government_id,
      GovernmentID,
      abha_id,
      ABHAID,
      preferred_language,
      PreferredLanguage,
      allergies,
      Allergies,
      consult_doctor_id,
      hospital_id,
    } = req.body;

    const resolvedFirstName = first_name || FirstName;
    const resolvedLastName = last_name || LastName;

    if (!resolvedFirstName || !resolvedLastName) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "First name and last name are required",
      });
    }

    // 1. Fetch parent patient record
    const parentQuery = `
      SELECT patient_id, hospital_id, address_id, contact_id, is_main_profile, parent_patient_id
      FROM patients
      WHERE patient_id = $1
    `;
    const parentResult = await client.query(parentQuery, [parseInt(parentId)]);

    if (parentResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Main patient profile not found",
      });
    }

    const parentPatient = parentResult.rows[0];
    const resolvedHospitalId = hospital_id || parentPatient.hospital_id;
    const addressId = parentPatient.address_id;
    const contactId = parentPatient.contact_id;
    const rootParentId = parentPatient.parent_patient_id || parentPatient.patient_id;

    // Handle photo upload
    let photo_url = null;
    if (req.file) {
      photo_url = `/uploads/patients/${req.file.filename}`;
    }

    // Generate unique UMR number
    const umr_no = await generateUMR();
    const createdBy = req.user?.employee_id || null;

    // 2. Insert into patients table with is_main_profile = FALSE and shared address/contact
    const insertSubProfileQuery = `
      INSERT INTO patients (
        hospital_id,
        umr_no,
        consult_doctor_id,
        first_name,
        last_name,
        date_of_birth,
        age,
        gender,
        blood_group,
        occupation,
        marital_status,
        spouse_name,
        attender_name,
        attender_ph_no,
        insurance_id,
        government_id,
        abha_id,
        photo_url,
        preferred_language,
        allergies,
        address_id,
        contact_id,
        is_main_profile,
        relationship,
        parent_patient_id,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      RETURNING patient_id
    `;

    const subProfileValues = [
      resolvedHospitalId,
      umr_no,
      consult_doctor_id || null,
      resolvedFirstName,
      resolvedLastName,
      date_of_birth || DateOfBirth || null,
      age || Age || null,
      gender || Gender || null,
      blood_group || BloodGroup || null,
      occupation || Occupation || null,
      marital_status || MaritalStatus || null,
      spouse_name || SpouseName || null,
      attender_name || AttenderName || null,
      attender_ph_no || AttenderPhNo || null,
      insurance_id || InsuranceID || null,
      government_id || GovernmentID || null,
      abha_id || ABHAID || null,
      photo_url,
      preferred_language || PreferredLanguage || null,
      allergies || Allergies || null,
      addressId,
      contactId,
      false, // is_main_profile
      relationship || Relationship || "Family Member",
      rootParentId,
    ];

    const insertResult = await client.query(insertSubProfileQuery, subProfileValues);
    const newPatientId = insertResult.rows[0].patient_id;

    // 3. Create encounter record for registration
    const encounterQuery = `
      INSERT INTO patient_encounters (
        patient_id,
        hospital_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
    `;

    const encounterDetails = {
      registration_details: {
        patient_name: `${resolvedFirstName} ${resolvedLastName}`,
        hospital_id: resolvedHospitalId,
        registration_date: new Date().toISOString(),
        registered_by: createdBy,
        patient_photo: photo_url,
        relationship: relationship || Relationship || "Family Member",
        parent_patient_id: rootParentId,
      },
    };

    await client.query(encounterQuery, [
      newPatientId,
      resolvedHospitalId,
      null,
      "Family Profile Added",
      encounterDetails,
      createdBy,
    ]);

    await client.query("COMMIT");

    // 4. Fetch full patient details with address and communication info
    const fullPatientQuery = `
      SELECT 
        p.*, 
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS calculated_age,
        a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code, a.address_type,
        c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no, c.contact_type, c.guardian_name, c.guardian_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
    `;

    const fullResult = await pool.query(fullPatientQuery, [newPatientId]);

    return res.status(201).json({
      success: true,
      message: "Family member profile added successfully",
      patient: fullResult.rows[0],
      data: fullResult.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Add family profile error:", error);
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting file:", err);
      });
    }
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

/**
 * Get all profiles associated with a patient / phone number (Netflix-style profile selector)
 */
export const getFamilyProfiles = async (req, res) => {
  try {
    const patientId =
      req.params.id ||
      req.params.patientId ||
      req.query.patient_id ||
      req.user?.id;

    const { hospital_id, phone_number } = req.query;

    if (!patientId && !phone_number) {
      return res.status(400).json({
        success: false,
        message: "Patient ID or phone number is required",
      });
    }

    let query = "";
    let params = [];

    if (patientId && !isNaN(parseInt(patientId))) {
      query = `
        WITH target_patient AS (
          SELECT patient_id, contact_id, parent_patient_id, hospital_id
          FROM patients
          WHERE patient_id = $1
        )
        SELECT 
          p.*,
          EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS calculated_age,
          a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
          c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no
        FROM patients p
        CROSS JOIN target_patient tp
        LEFT JOIN address a ON p.address_id = a.address_id
        LEFT JOIN communication c ON p.contact_id = c.contact_id
        WHERE (
          p.contact_id = tp.contact_id
          OR p.parent_patient_id = tp.patient_id
          OR p.patient_id = tp.parent_patient_id
          OR (tp.parent_patient_id IS NOT NULL AND p.parent_patient_id = tp.parent_patient_id)
        )
        ${hospital_id ? "AND p.hospital_id = $2" : ""}
        ORDER BY p.is_main_profile DESC, p.created_at ASC
      `;
      params = hospital_id ? [parseInt(patientId), parseInt(hospital_id)] : [parseInt(patientId)];
    } else if (phone_number) {
      query = `
        SELECT 
          p.*,
          EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS calculated_age,
          a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
          c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no
        FROM patients p
        INNER JOIN communication c ON p.contact_id = c.contact_id
        LEFT JOIN address a ON p.address_id = a.address_id
        WHERE c.phone_number = $1
        ${hospital_id ? "AND p.hospital_id = $2" : ""}
        ORDER BY p.is_main_profile DESC, p.created_at ASC
      `;
      params = hospital_id ? [phone_number, parseInt(hospital_id)] : [phone_number];
    } else {
      return res.status(400).json({
        success: false,
        message: "Valid Patient ID or phone number is required",
      });
    }

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      message: "Patient profiles retrieved successfully",
      count: result.rows.length,
      profiles: result.rows,
      data: result.rows,
    });
  } catch (error) {
    console.error("Get family profiles error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

/**
 * Switch / select active patient profile and generate new session token (Netflix style)
 */
export const switchPatientProfile = async (req, res) => {
  try {
    const patientId = req.body.patient_id || req.body.patientId || req.params.id;
    const { hospital_id } = req.body;

    if (!patientId || isNaN(parseInt(patientId))) {
      return res.status(400).json({
        success: false,
        message: "Valid Patient ID is required",
      });
    }

    const query = `
      SELECT 
        p.*,
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS calculated_age,
        a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
        c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
      ${hospital_id ? "AND p.hospital_id = $2" : ""}
    `;
    const params = hospital_id ? [parseInt(patientId), parseInt(hospital_id)] : [parseInt(patientId)];
    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const patient = result.rows[0];

    const token = jwt.sign(
      {
        id: patient.patient_id,
        hospital_id: patient.hospital_id,
        is_main_profile: patient.is_main_profile,
        relationship: patient.relationship,
        role: "patient",
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.status(200).json({
      success: true,
      message: `Active profile switched to ${patient.first_name} ${patient.last_name}`,
      token,
      user: {
        id: patient.patient_id,
        hospital_id: patient.hospital_id,
        first_name: patient.first_name,
        last_name: patient.last_name,
        name: `${patient.first_name} ${patient.last_name}`,
        email: patient.email_id,
        phone_number: patient.phone_number,
        is_main_profile: patient.is_main_profile,
        relationship: patient.relationship,
        photo_url: patient.photo_url,
        umr_no: patient.umr_no,
        role: "patient",
      },
      patient,
    });
  } catch (error) {
    console.error("Switch profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};
