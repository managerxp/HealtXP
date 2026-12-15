import pool from "../config/database.js";

//get all admissions
export const getAllAdmissions = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    const result = await pool.query(`
      SELECT * FROM admissions
      WHERE hospital_id = $1
    `, [hospital_id]);

    res.status(200).json({
      success: true,
      message: "Admissions retrieved successfully",
      admissions: result.rows
    });

  } catch (error) {
    console.error("Error fetching admissions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admissions",
      error: error.message
    });
  }
};

//get active admissions
export const getActiveAdmissions = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    const result = await pool.query(`
      SELECT 
        a.admission_id,
        a.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS name,
        a.admission_time
      FROM admissions a
      JOIN patients p ON a.patient_id = p.patient_id
      WHERE a.status = 'admitted' 
        AND a.discharge_time IS NULL
        AND a.hospital_id = $1
      ORDER BY a.admission_id DESC
    `, [hospital_id]);
        
    res.status(200).json({
      success: true,
      message: "Active admissions retrieved successfully",
      count: result.rows.length,
      activeAdmissions: result.rows,
    });
  } catch (error) {
    console.error("Error fetching active admissions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch active admissions",
      error: error.message,
    });
  }
};

//get all active admissions details
export const getActiveAdmissionsDetails = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    const result = await pool.query(`
      SELECT
        a.admission_id,
        a.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.age,
        p.gender,
        p.blood_group,
        p.date_of_birth,
        
        
        a.admission_time,
        a.admission_type,
        a.admission_reason,
        a.status,
        a.discharge_time,
        
        a.bed_id,
        b.bed_number,
        b.bed_type,
        b.status as bed_status,
        
        r.room_name,
        r.room_code,
        r.room_type,
        r.capacity as room_capacity,
        
        w.ward_name,
        w.ward_code,
        w.capacity as ward_capacity,
        
        f.floor_name,
        f.floor_code,
        
        bu.building_name,
        bu.building_code,
        
        CONCAT(
          bu.building_name, ' - ',
          f.floor_name, ' - ',
          w.ward_name,
          CASE WHEN r.room_name IS NOT NULL THEN CONCAT(' - Room ', r.room_name) ELSE '' END,
          ' - Bed ', b.bed_number
        ) AS complete_location,
        
        a.case_sheet_id,
        cs.chief_complaint,
        cs.history_of_present_illness,
        cs.past_medical_history,
        cs.medications,
        cs.allergies,
        cs.nursing_notes,
        cs.medical_notes,
        cs.preferred_departments,
        cs.status as case_sheet_status,
        cs.created_at as case_sheet_created,
        
        a.admitted_by,
        CONCAT(e.first_name, ' ', e.last_name) AS admitted_by_name,
        e.designation as admitted_by_designation,
        e.specialization as admitted_by_specialization
        
      FROM admissions a
      
      JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN beds b ON a.bed_id = b.bed_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN wards w ON b.ward_code = w.ward_code OR r.ward_code = w.ward_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings bu ON f.building_id = bu.building_id
      LEFT JOIN casesheets cs ON a.case_sheet_id = cs.casesheet_id
      LEFT JOIN employees e ON a.admitted_by = e.employee_id
      
      WHERE a.status = 'admitted' 
        AND a.discharge_time IS NULL
        AND a.hospital_id = $1
      
      ORDER BY a.admission_time DESC
    `, [hospital_id]);

    res.status(200).json({
      success: true,
      message: "Active admissions details retrieved successfully",
      count: result.rows.length,
      activeAdmissionsDetails: result.rows,
    });
  } catch (error) {
    console.error("Error fetching active admissions details:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch active admissions details",
      error: error.message,
    });
  }
};

//get apteint loaction by patient id
export const getPatientLocationById = async (req, res) => {
  const { patient_id } = req.params;
  try {
    const result = await pool.query(`
      SELECT
        p.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        cs.casesheet_id,
        a.admission_id,
        a.bed_id,
        b.bed_number,
        b.bed_type,
        r.room_name,
        r.room_code,
        r.room_location,
        w.ward_name,
        w.ward_code,
        f.floor_name,
        f.floor_code,
        bu.building_name,
        bu.building_code,
        CONCAT(
          bu.building_name, ' - ',
          f.floor_name, ' - ',
          w.ward_name,
          CASE WHEN r.room_name IS NOT NULL THEN CONCAT(' - Room ', r.room_name) ELSE '' END,
          ' - Bed ', b.bed_number
        ) AS complete_location
      FROM admissions a
      JOIN beds b ON a.bed_id = b.bed_id
      JOIN patients p ON a.patient_id = p.patient_id
      JOIN casesheets cs ON a.case_sheet_id = cs.casesheet_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN wards w ON b.ward_code = w.ward_code OR r.ward_code = w.ward_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings bu ON f.building_id = bu.building_id
      WHERE a.patient_id = $1
        AND a.status = 'admitted'
        AND a.discharge_time IS NULL
    `, [patient_id]);
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No active admission found for the given patient ID",
      });
    }
    res.status(200).json({
      success: true,
      message: "Patient location retrieved successfully",
      patientLocation: result.rows[0],
    });
  }
  catch (error) {
    console.error("Error fetching patient location:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch patient location",
      error: error.message,
    });
  }
};

//get admission by patient id and case sheet id
export const getAdmissionByPatientAndCaseSheet = async (req, res) => {
  const { patient_id, casesheet_id } = { ...req.query, ...req.params };
  try {
    const result = await pool.query(`
      SELECT * FROM admissions
      WHERE patient_id = $1 AND case_sheet_id = $2
    `, [patient_id, casesheet_id]);
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No admission found for the given patient ID and case sheet ID",
      });
    }
    res.status(200).json({
      success: true,
      message: "Admission retrieved successfully",
      admission: result.rows[0],
    });
  }
  catch (error) {
    console.error("Error fetching admission:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch admission",
      error: error.message,
    });
  }
};


