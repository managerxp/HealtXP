import pool from "../../config/database.js";

export const createDonor = async (req, res) => {
  const {
    hospital_id,
    full_name,
    gender,
    date_of_birth,
    age,
    blood_group,
    mobile_number,
    email,
    address,
    city,
    state,
    pincode,
    id_proof_type,
    id_proof_number,
    donor_type,
    last_donation_date,
    notes,
  } = req.body;

  if (!full_name || !mobile_number || !donor_type) {
    return res.status(400).json({
      message:
        "Missing required fields: full_name, mobile_number, and donor_type are required.",
    });
  }

  // Sanitize mobile number
  const safeMobileNumber = mobile_number.trim();

  try {
    // --- 2. Duplicate Check (using mobile_number) ---
    const checkQuery = `
            SELECT donor_id 
            FROM donor_master 
            WHERE mobile_number = $1 AND hospital_id = $2;
        `;
    const existingDonor = await pool.query(checkQuery, [
      safeMobileNumber,
      hospital_id,
    ]);

    if (existingDonor.rows.length > 0) {
      return res.status(409).json({
        message: "A donor with this mobile number already exists.",
      });
    }

    // --- 3. Database Insertion ---
    const insertQuery = `
            INSERT INTO donor_master (
                full_name, gender, date_of_birth, age, blood_group, 
                mobile_number, email, address, city, state, 
                pincode, id_proof_type, id_proof_number, donor_type, 
                last_donation_date, notes, hospital_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
            RETURNING *;
        `;

    const values = [
      full_name,
      gender || null,
      date_of_birth || null,
      age || null,
      blood_group || null,
      safeMobileNumber,
      email || null,
      address || null,
      city || null,
      state || null,
      pincode || null,
      id_proof_type || null,
      id_proof_number || null,
      donor_type,
      last_donation_date || null,
      notes || null,
      hospital_id,
    ];

    const result = await pool.query(insertQuery, values);

    // --- 4. Success Response ---
    res.status(201).json({
      message: "Donor registered successfully",
      donor: result.rows[0],
    });
  } catch (error) {
    console.error("Error creating donor:", error.message || error);
    res.status(500).json({
      message: "Internal Server Error during donor creation.",
    });
  }
};

export const getAllDonors = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
            SELECT 
                donor_id, full_name, gender, date_of_birth, age, 
                blood_group, mobile_number, email, address, city, 
                state, pincode, id_proof_type, id_proof_number, donor_type, 
                last_donation_date, notes, created_at, updated_at
            FROM donor_master
            WHERE donor_master.hospital_id = $1 
            ORDER BY donor_id DESC;
        `;

    const result = await pool.query(query, [hospital_id]);

    // Success response
    res.status(200).json({
      message: "Donors list fetched successfully",
      count: result.rows.length,
      donors: result.rows,
    });
  } catch (error) {
    console.error("Error fetching donors list:", error.message || error);
    res.status(500).json({
      message: "Internal Server Error while retrieving donor list.",
    });
  }
};

// Add Screening Results
export const addScreeningResult = async (req, res) => {
  const {
    donor_id,
    screening_date,
    weight_kg,
    hemoglobin_level,
    blood_pressure_systolic,
    blood_pressure_diastolic,
    pulse_rate,
    temperature,
    donation_type,
    is_fasting,
    recent_medications,
    medical_history,
    recent_infections,
    alcohol_last_24hrs,
    tattoo_recent,
    surgery_recent,
    travel_history_risk,
    female_pregnant_or_lactating,
    physical_examination_notes,
    eligibility_status,
    defer_reason,
    screened_by,
    tests,
  } = req.body;

  if (!donor_id || !screening_date || !eligibility_status) {
    return res.status(400).json({
      message:
        "Missing required fields: donor_id, screening_date, and eligibility_status are essential.",
    });
  }

  try {
    const checkDuplicateQuery = `
            SELECT screening_id 
            FROM donor_screening 
            WHERE donor_id = $1 AND screening_date = $2;
        `;
    const existingRecord = await pool.query(checkDuplicateQuery, [
      donor_id,
      screening_date,
    ]);

    if (existingRecord.rows.length > 0) {
      return res.status(409).json({
        message:
          "A screening record already exists for this donor on the specified date.",
      });
    }

    const insertQuery = `
            INSERT INTO donor_screening (
                donor_id, screening_date, weight_kg, hemoglobin_level, 
                blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, temperature, 
                donation_type, is_fasting, recent_medications, medical_history, 
                recent_infections, alcohol_last_24hrs, tattoo_recent, surgery_recent, 
                travel_history_risk, female_pregnant_or_lactating, physical_examination_notes, 
                eligibility_status, defer_reason, screened_by, tests
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, 
                $18, $19, $20, $21, $22, $23
            )
            RETURNING *;
        `;

    const values = [
      donor_id,
      screening_date,
      weight_kg || null,
      hemoglobin_level || null,
      blood_pressure_systolic || null,
      blood_pressure_diastolic || null,
      pulse_rate || null,
      temperature || null,
      donation_type || null,
      is_fasting !== undefined ? is_fasting : null, // Handle boolean explicitly
      recent_medications || null,
      medical_history || null,
      recent_infections || null,
      alcohol_last_24hrs !== undefined ? alcohol_last_24hrs : null,
      tattoo_recent !== undefined ? tattoo_recent : null,
      surgery_recent !== undefined ? surgery_recent : null,
      travel_history_risk !== undefined ? travel_history_risk : null,
      female_pregnant_or_lactating !== undefined
        ? female_pregnant_or_lactating
        : null,
      physical_examination_notes || null,
      eligibility_status,
      defer_reason || null,
      screened_by || null,
      tests || null,
    ];

    const result = await pool.query(insertQuery, values);

    res.status(201).json({
      message: "Donor screening results recorded successfully",
      screening_record: result.rows[0],
    });
  } catch (error) {
    console.error("Error recording donor screening:", error.message || error);

    if (error.code === "23503") {
      return res.status(404).json({
        message:
          "Donor not found. Please ensure the provided donor_id is valid.",
      });
    }

    res.status(500).json({
      message: "Internal Server Error during screening record insertion.",
    });
  }
};

//get Donors With Latest Screening
export const getDonorsWithLatestScreening = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
      SELECT 
        dm.*,
        ds.screening_id,
        ds.screening_date,
        ds.weight_kg,
        ds.hemoglobin_level,
        ds.blood_pressure_systolic,
        ds.blood_pressure_diastolic,
        ds.pulse_rate,
        ds.temperature,
        ds.donation_type,
        ds.is_fasting,
        ds.recent_medications,
        ds.medical_history,
        ds.recent_infections,
        ds.alcohol_last_24hrs,
        ds.tattoo_recent,
        ds.surgery_recent,
        ds.travel_history_risk,
        ds.female_pregnant_or_lactating,
        ds.physical_examination_notes,
        ds.eligibility_status,
        ds.defer_reason,
        ds.screened_by,
        ds.tests
      FROM donor_master dm
      LEFT JOIN donor_screening ds
        ON ds.screening_id = (
          SELECT screening_id 
          FROM donor_screening 
          WHERE donor_id = dm.donor_id
          ORDER BY screening_date DESC
          LIMIT 1
        )
      WHERE dm.hospital_id = $1
      ORDER BY dm.donor_id DESC;
    `;

    const result = await pool.query(query, [hospital_id]);
    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching donor details:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

// deleteDonor and their screening details
export const deleteDonor = async (req, res) => {
  const { id: donor_id } = req.params;

  try {
    await pool.query("BEGIN");

    await pool.query("DELETE FROM donor_screening WHERE donor_id = $1", [
      donor_id,
    ]);

    const result = await pool.query(
      "DELETE FROM donor_master WHERE donor_id = $1 RETURNING donor_id",
      [donor_id],
    );

    await pool.query("COMMIT");

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Donor not found" });
    }

    return res
      .status(200)
      .json({ message: "Donor and related screening deleted successfully" });
  } catch (error) {
    await pool.query("ROLLBACK");
    return res.status(500).json({ message: "Server error" });
  }
};

//get donor details and their screening results who are eligible
export const getEligibleDonors = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
     SELECT DISTINCT ON (d.donor_id)
        d.donor_id,
        d.full_name,
        d.gender,
        d.blood_group,
        d.mobile_number,

        s.screening_id,
        s.screening_date,
        s.weight_kg,
        s.hemoglobin_level,
        s.blood_pressure_systolic,
        s.blood_pressure_diastolic,
        s.pulse_rate,
        s.temperature,
        s.donation_type,
        s.eligibility_status,
        s.defer_reason

      FROM donor_master d
       JOIN donor_screening s 
        ON d.donor_id = s.donor_id
      WHERE s.eligibility_status = 'eligible'
       AND d.hospital_id = $1
      ORDER BY d.donor_id, s.screening_date DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching eligible donors:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while fetching eligible donors.",
    });
  }
};
