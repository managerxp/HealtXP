import pool from "../config/database.js"; 

// Create Bed Allocation
export const createBedAllocation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      bed_id,
      patient_id,
      casesheet_id,
      hospital_id,
      allocation_start,
      notes,
      addtional_details, 
      admission_reason,
      admission_type = 'INPATIENT',
      admitted_by
    } = req.body;

    // Validate required fields
    if (!bed_id || !patient_id || !casesheet_id || !hospital_id) {
      return res.status(400).json({
        success: false,
        message: "bed_id, patient_id, casesheet_id, and hospital_id are required"
      });
    }

    await client.query('BEGIN');

    // Get bed details with ward and room information
    const bedDetailsQuery = `
      SELECT 
        b.*,
        w.ward_name,
        w.ward_code,
        r.room_name,
        r.room_code,
        r.room_type
      FROM beds b
      LEFT JOIN wards w ON b.ward_code = w.ward_code
      LEFT JOIN rooms r ON b.room_code = r.room_code
      WHERE b.bed_id = $1 AND b.hospital_id = $2
    `;
    
    const bedDetails = await client.query(bedDetailsQuery, [bed_id, hospital_id]);
    
    if (bedDetails.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Bed not found in this hospital"
      });
    }

    const bedData = bedDetails.rows[0];
    
    // Check if bed is available
    if (bedData.status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `Bed is not available. Current status: ${bedData.status}`
      });
    }

    // Check if patient exists in the hospital
    const patientCheck = await client.query(
      `SELECT * FROM patients WHERE patient_id = $1 AND hospital_id = $2`,
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Patient not found in this hospital"
      });
    }

    // Check if casesheet exists and belongs to the patient
    const casesheetCheck = await client.query(
      `SELECT * FROM casesheets WHERE casesheet_id = $1 AND patient_id = $2 AND hospital_id = $3`,
      [casesheet_id, patient_id, hospital_id]
    );

    if (casesheetCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Casesheet not found for this patient in this hospital"
      });
    }

    // Check if patient already has active bed allocation
    const existingAllocation = await client.query(
      `SELECT allocation_id FROM bed_allocations 
       WHERE patient_id = $1 AND allocation_end IS NULL`,
      [patient_id]
    );

    if (existingAllocation.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "Patient already has an active bed allocation"
      });
    }

    // Check if patient already has active admission
    const existingAdmission = await client.query(
      `SELECT admission_id FROM admissions 
       WHERE patient_id = $1 AND status = 'admitted' AND hospital_id = $2`,
      [patient_id, hospital_id]
    );

    if (existingAdmission.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "Patient already has an active admission in this hospital"
      });
    }

    // Step 1: Create bed allocation
    const allocationResult = await client.query(
      `INSERT INTO bed_allocations 
       (bed_id, patient_id, casesheet_id, allocation_start, notes, addtional_details) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [
        bed_id,
        patient_id,
        casesheet_id,
        allocation_start || new Date(),
        notes,
        addtional_details
      ]
    );

    // Step 2: Update bed status to Occupied
    await client.query(
      `UPDATE beds SET status = 'Occupied' WHERE bed_id = $1`,
      [bed_id]
    );

    // Step 3: Create admission record with hospital_id and bed_id
    const admissionResult = await client.query(
      `INSERT INTO admissions 
       (hospital_id, patient_id, case_sheet_id, bed_id, admission_reason, admission_type, admitted_by, admission_time, status) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'admitted') 
       RETURNING admission_id`,
      [
        hospital_id,
        patient_id,
        casesheet_id,
        bed_id,
        admission_reason,
        admission_type,
        admitted_by,
        allocation_start || new Date()
      ]
    );

    const admissionId = admissionResult.rows[0].admission_id;

    // Step 4: Create encounter log for bed allocation with hospital_id
    const bedAllocationEncounter = await client.query(
      `INSERT INTO patient_encounters 
       (hospital_id, patient_id, casesheet_id, encounter_type, encounter_details, created_by) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING encounter_id`,
      [
        hospital_id,
        patient_id,
        casesheet_id,
        'BED_ALLOCATION',
        {
          bed_id: bed_id,
          bed_number: bedData.bed_number,
          bed_type: bedData.bed_type,
          ward_code: bedData.ward_code,
          ward_name: bedData.ward_name || 'N/A',
          room_code: bedData.room_code,
          room_name: bedData.room_name || 'N/A',
          room_type: bedData.room_type || 'N/A',
          allocation_id: allocationResult.rows[0].allocation_id,
          allocation_start: allocationResult.rows[0].allocation_start,
          notes: notes,
          additional_details: addtional_details,
          previous_bed_status: bedData.status,
          new_bed_status: 'Occupied',
          hospital_id: hospital_id
        },
        admitted_by || null
      ]
    );

    // Step 5: Create encounter log for admission with hospital_id
    const admissionEncounter = await client.query(
      `INSERT INTO patient_encounters 
       (hospital_id, patient_id, casesheet_id, encounter_type, encounter_details, created_by) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING encounter_id`,
      [
        hospital_id,
        patient_id,
        casesheet_id,
        'ADMISSION',
        {
          admission_id: admissionId,
          admission_reason: admission_reason,
          admission_type: admission_type,
          admission_time: allocation_start || new Date(),
          bed_id: bed_id,
          bed_number: bedData.bed_number,
          bed_type: bedData.bed_type,
          ward_name: bedData.ward_name || 'N/A',
          room_name: bedData.room_name || 'N/A',
          status: 'admitted',
          allocated_by: admitted_by,
          hospital_id: hospital_id
        },
        admitted_by || null
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Bed allocated and admission created successfully",
      data: {
        bed_allocation: allocationResult.rows[0],
        admission_id: admissionId,
        bed_info: {
          bed_number: bedData.bed_number,
          bed_type: bedData.bed_type,
          ward_name: bedData.ward_name || 'N/A',
          room_name: bedData.room_name || 'N/A'
        },
        encounters: {
          bed_allocation_encounter_id: bedAllocationEncounter.rows[0].encounter_id,
          admission_encounter_id: admissionEncounter.rows[0].encounter_id
        },
        hospital_id: hospital_id
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating bed allocation:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get All Bed Allocations
export const getAllBedAllocations = async (req, res) => {
  try {
    const { status, ward_code, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        ba.*,
        p.first_name || ' ' || p.last_name as patient_name,
        p.patient_id,
        b.bed_number,
        b.status as bed_status,
        w.ward_name,
        w.ward_code,
        r.room_name,
        fl.floor_name,
        bd.building_name,
        ci.check_in_time,
        ci.check_in_type
      FROM bed_allocations ba
      INNER JOIN patients p ON ba.patient_id = p.patient_id
      INNER JOIN beds b ON ba.bed_id = b.bed_id
      INNER JOIN wards w ON b.ward_code = w.ward_code
      INNER JOIN floors fl ON w.floor_id = fl.floor_id
      INNER JOIN buildings bd ON fl.building_id = bd.building_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      INNER JOIN check_ins ci ON ba.casesheet_id = ci.case_sheet_id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (status) {
      paramCount++;
      query += ` AND b.status = $${paramCount}`;
      params.push(status);
    }

    if (ward_code) {
      paramCount++;
      query += ` AND w.ward_code = $${paramCount}`;
      params.push(ward_code);
    }

    // Count query for pagination
    const countQuery = `SELECT COUNT(*) FROM (${query}) as total`;
    const countResult = await pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Main query with pagination
    query += ` ORDER BY ba.allocation_start DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error("Error fetching bed allocations:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get Bed Allocation by ID
export const getBedAllocationById = async (req, res) => {
  try {
    const { allocation_id } = req.params;

    const result = await pool.query(
      `SELECT 
        ba.*,
        p.first_name || ' ' || p.last_name as patient_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        b.bed_number,
        b.bed_type,
        b.status as bed_status,
        w.ward_name,
        w.ward_code,
        r.room_name,
        r.room_type,
        fl.floor_name,
        bd.building_name,
        ci.check_in_time,
        ci.check_in_type,
        cs.chief_complaint
      FROM bed_allocations ba
      INNER JOIN patients p ON ba.patient_id = p.patient_id
      INNER JOIN beds b ON ba.bed_id = b.bed_id
      INNER JOIN wards w ON b.ward_code = w.ward_code
      INNER JOIN floors fl ON w.floor_id = fl.floor_id
      INNER JOIN buildings bd ON fl.building_id = bd.building_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN check_ins ci ON ci.patient_id = ba.patient_id AND ci.case_sheet_id = ba.casesheet_id
      LEFT JOIN casesheets cs ON ba.casesheet_id = cs.casesheet_id
      WHERE ba.allocation_id = $1`,
      [allocation_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Bed allocation not found"
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching bed allocation:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Update Bed Allocation
export const updateBedAllocation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { allocation_id } = req.params;
    const { notes, additional_details } = req.body;

    // Check if allocation exists
    const existingAllocation = await client.query(
      `SELECT * FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    if (existingAllocation.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Bed allocation not found"
      });
    }

    const result = await client.query(
      `UPDATE bed_allocations 
       SET notes = COALESCE($1, notes),
           additional_details = COALESCE($2, additional_details),
           updated_at = CURRENT_TIMESTAMP
       WHERE allocation_id = $3
       RETURNING *`,
      [notes, additional_details, allocation_id]
    );

    res.json({
      success: true,
      message: "Bed allocation updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error updating bed allocation:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Discharge Patient (End Bed Allocation)
export const dischargePatient = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { allocation_id } = req.params;
    const { discharge_notes } = req.body;

    await client.query('BEGIN');

    // Get allocation details
    const allocation = await client.query(
      `SELECT * FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    if (allocation.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Bed allocation not found"
      });
    }

    // Update bed allocation with end time
    const result = await client.query(
      `UPDATE bed_allocations 
       SET allocation_end = CURRENT_TIMESTAMP,
           notes = COALESCE($1, notes),
           updated_at = CURRENT_TIMESTAMP
       WHERE allocation_id = $2
       RETURNING *`,
      [discharge_notes, allocation_id]
    );

    // Update bed status back to Available
    await client.query(
      `UPDATE beds SET status = 'Available' WHERE bed_id = $1`,
      [allocation.rows[0].bed_id]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Patient discharged successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error discharging patient:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Delete Bed Allocation
export const deleteBedAllocation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { allocation_id } = req.params;

    await client.query('BEGIN');

    // Get allocation details
    const allocation = await client.query(
      `SELECT * FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    if (allocation.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Bed allocation not found"
      });
    }

    // Delete the allocation
    await client.query(
      `DELETE FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    // Update bed status back to Available
    await client.query(
      `UPDATE beds SET status = 'Available' WHERE bed_id = $1`,
      [allocation.rows[0].bed_id]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Bed allocation deleted successfully"
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error deleting bed allocation:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get Available Beds
export const getAvailableBeds = async (req, res) => {
  try {
    const { ward_code, room_code, bed_type } = req.query;

    let query = `
      SELECT 
        b.bed_id,
        b.bed_number,
        b.bed_type,
        b.status,
        w.ward_name,
        w.ward_code,
        r.room_name,
        r.room_type,
        fl.floor_name,
        bd.building_name
      FROM beds b
      INNER JOIN wards w ON b.ward_code = w.ward_code
      INNER JOIN floors fl ON w.floor_id = fl.floor_id
      INNER JOIN buildings bd ON fl.building_id = bd.building_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      WHERE b.status = 'Available'
    `;

    const params = [];
    let paramCount = 0;

    if (ward_code) {
      paramCount++;
      query += ` AND w.ward_code = $${paramCount}`;
      params.push(ward_code);
    }

    if (room_code) {
      paramCount++;
      query += ` AND r.room_code = $${paramCount}`;
      params.push(room_code);
    }

    if (bed_type) {
      paramCount++;
      query += ` AND b.bed_type = $${paramCount}`;
      params.push(bed_type);
    }

    query += ` ORDER BY w.ward_name, r.room_name, b.bed_number`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching available beds:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get Bed Allocation History by Patient
export const getPatientBedHistory = async (req, res) => {
  try {
    const { patient_id } = req.params;

    const result = await pool.query(
      `SELECT 
        ba.*,
        b.bed_number,
        b.bed_type,
        w.ward_name,
        r.room_name,
        fl.floor_name,
        bd.building_name
      FROM bed_allocations ba
      INNER JOIN beds b ON ba.bed_id = b.bed_id
      INNER JOIN wards w ON b.ward_code = w.ward_code
      INNER JOIN floors fl ON w.floor_id = fl.floor_id
      INNER JOIN buildings bd ON fl.building_id = bd.building_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      WHERE ba.patient_id = $1
      ORDER BY ba.allocation_start DESC`,
      [patient_id]
    );

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching patient bed history:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get Bed Allocation by patient id
export const getActiveBedAllocationByPatientId = async (req, res) => {
  try {
    const { patient_id } = req.params;
    const result = await pool.query(
      `SELECT
        ba.*,
        b.bed_number,
        b.bed_type,
        b.status as bed_status,
        w.ward_name,
        r.room_name,
        fl.floor_name,
        bd.building_name
      FROM bed_allocations ba
      INNER JOIN beds b ON ba.bed_id = b.bed_id
      INNER JOIN wards w ON b.ward_code = w.ward_code
      INNER JOIN floors fl ON w.floor_id = fl.floor_id
      INNER JOIN buildings bd ON fl.building_id = bd.building_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      WHERE ba.patient_id = $1 AND ba.allocation_end IS NULL`,
      [patient_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No active bed allocation found for this patient"
      });
    }
    res.json({
      success: true,
      data: result.rows[0]
    });
  }
  catch (error) {
    console.error("Error fetching active bed allocation by patient ID:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Release Bed (Manual bed release without discharge)
export const releaseBed = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { allocation_id } = req.params;
    const { release_notes, release_time } = req.body;

    await client.query('BEGIN');

    // Get allocation details
    const allocation = await client.query(
      `SELECT * FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    if (allocation.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Bed allocation not found"
      });
    }

    const allocationData = allocation.rows[0];

    // Check if bed is already released
    if (allocationData.allocation_end) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "Bed is already released"
      });
    }

    // Update bed allocation with end time
    const result = await client.query(
      `UPDATE bed_allocations 
       SET allocation_end = $1,
           notes = COALESCE($2, notes),
           updated_at = CURRENT_TIMESTAMP
       WHERE allocation_id = $3
       RETURNING *`,
      [release_time || new Date(), release_notes, allocation_id]
    );

    // Update bed status back to Available
    await client.query(
      `UPDATE beds SET status = 'Available' WHERE bed_id = $1`,
      [allocationData.bed_id]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Bed released successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error releasing bed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Transfer Bed (End current allocation and create new one)
export const transferBed = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { allocation_id } = req.params;
    const {
      new_bed_id,
      transfer_notes,
      transfer_time
    } = req.body;

    // Validate required fields
    if (!new_bed_id) {
      return res.status(400).json({
        success: false,
        message: "new_bed_id is required for transfer"
      });
    }

    await client.query('BEGIN');

    // Get current allocation details
    const currentAllocation = await client.query(
      `SELECT * FROM bed_allocations WHERE allocation_id = $1`,
      [allocation_id]
    );

    if (currentAllocation.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Current bed allocation not found"
      });
    }

    const currentAllocData = currentAllocation.rows[0];

    // Check if current allocation is already ended
    if (currentAllocData.allocation_end) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "Cannot transfer from an ended bed allocation"
      });
    }

    // Check if new bed is available
    const newBedCheck = await client.query(
      `SELECT status FROM beds WHERE bed_id = $1`,
      [new_bed_id]
    );

    if (newBedCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "New bed not found"
      });
    }

    if (newBedCheck.rows[0].status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `New bed is not available. Current status: ${newBedCheck.rows[0].status}`
      });
    }

    // Handle null values before query
    const finalTransferNotes = transfer_notes || 'Bed transfer';
    const finalTransferTime = transfer_time || new Date();

    // End current bed allocation
    const endCurrentAllocation = await client.query(
      `UPDATE bed_allocations 
       SET allocation_end = $1,
           notes = COALESCE(notes, '') || ' | Transfer: ' || $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE allocation_id = $3
       RETURNING *`,
      [finalTransferTime, finalTransferNotes, allocation_id]
    );

    // Create new bed allocation - CORRECTED: using addtional_details (with typo)
    const newAllocation = await client.query(
      `INSERT INTO bed_allocations 
       (bed_id, patient_id, casesheet_id, allocation_start, notes, addtional_details) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [
        new_bed_id,
        currentAllocData.patient_id,
        currentAllocData.casesheet_id,
        finalTransferTime,
        `Transfer from Bed ID: ${currentAllocData.bed_id}. ${finalTransferNotes}`,
        currentAllocData.addtional_details // Use the existing value
      ]
    );

    // Update old bed status to Available
    await client.query(
      `UPDATE beds SET status = 'Available' WHERE bed_id = $1`,
      [currentAllocData.bed_id]
    );

    // Update new bed status to Occupied
    await client.query(
      `UPDATE beds SET status = 'Occupied' WHERE bed_id = $1`,
      [new_bed_id]
    );

    // Update admission record with new bed_id
    let admissionUpdated = false;
    let admissionId = null;

    const admissionUpdate = await client.query(
      `UPDATE admissions 
       SET bed_id = $1, 
           updated_at = CURRENT_TIMESTAMP
       WHERE patient_id = $2 
       AND status = 'admitted'
       AND bed_id = $3
       RETURNING admission_id`,
      [
        new_bed_id,
        currentAllocData.patient_id,
        currentAllocData.bed_id
      ]
    );

    if (admissionUpdate.rows.length > 0) {
      admissionUpdated = true;
      admissionId = admissionUpdate.rows[0].admission_id;
    } else {
      const fallbackAdmissionUpdate = await client.query(
        `UPDATE admissions 
         SET bed_id = $1, 
             updated_at = CURRENT_TIMESTAMP
         WHERE patient_id = $2 
         AND status = 'admitted'
         RETURNING admission_id`,
        [
          new_bed_id,
          currentAllocData.patient_id
        ]
      );

      if (fallbackAdmissionUpdate.rows.length > 0) {
        admissionUpdated = true;
        admissionId = fallbackAdmissionUpdate.rows[0].admission_id;
      }
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Bed transfer completed successfully",
      data: {
        ended_allocation: endCurrentAllocation.rows[0],
        new_allocation: newAllocation.rows[0],
        admission_updated: admissionUpdated,
        admission_id: admissionId
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error transferring bed:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};