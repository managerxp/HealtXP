import pool from '../../config/database.js';


//get active visits
export const getActiveVisits = async (req, res) => {
  try {
    const { 
      hospital_id, 
      patient_id,
      search,
      limit = 50,
      offset = 0
    } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const client = await pool.connect();
    
    try {
      // Build WHERE clause
      let conditions = ['ov.hospital_id = $1'];
      let values = [hospital_id];
      let paramIndex = 2;

      // Only get visits where valid_date is today or future (not expired)
      conditions.push(`ov.valid_date >= CURRENT_DATE`);

      // Filter by patient_id if provided
      if (patient_id) {
        conditions.push(`ov.patient_id = $${paramIndex}`);
        values.push(patient_id);
        paramIndex++;
      }

      // Search by visit_id, patient name, or umr_no
      if (search) {
        conditions.push(`
          (ov.visit_id ILIKE $${paramIndex} OR 
           ov.umr_no ILIKE $${paramIndex} OR 
           p.first_name ILIKE $${paramIndex} OR 
           p.last_name ILIKE $${paramIndex})
        `);
        values.push(`%${search}%`);
        paramIndex++;
      }

      const whereClause = conditions.join(' AND ');

      // Get total count of active visits
      const countQuery = `
        SELECT COUNT(DISTINCT ov.visit_id) as total
        FROM opd_visits ov
        INNER JOIN patients p ON ov.patient_id = p.patient_id
        WHERE ${whereClause}
      `;

      const countResult = await client.query(countQuery, values);
      const totalCount = parseInt(countResult.rows[0].total);

      // Get paginated active visits with details and today's appointments
      const visitsQuery = `
        SELECT 
          ov.visit_id,
          ov.patient_id,
          ov.hospital_id,
          ov.umr_no,
          ov.visit_date,
          ov.visit_type,
          ov.cheif_complaint,
          ov.pre_diagnosis,
          ov.diagnosis,
          ov.nurse_notes,
          ov.doctor_notes,
          ov.qr_code_value,
          ov.valid_date,
          ov.created_by,
          ov.created_at,
          ov.updated_at,
          -- Patient details
          p.first_name as patient_first_name,
          p.last_name as patient_last_name,
          CONCAT(p.first_name, ' ', p.last_name) as patient_name,
          p.age,
          p.gender,
          p.date_of_birth,
          -- Created by employee
          e.first_name as created_by_first_name,
          e.last_name as created_by_last_name,
          CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
          -- Preferred departments (aggregated as JSON)
          COALESCE(
            json_agg(
              json_build_object(
                'preferred_department_id', pd.preferred_department_id,
                'department_name', pd.department_name,
                'employee_id', pd.employee_id,
                'created_at', pd.created_at
              )
            ) FILTER (WHERE pd.preferred_department_id IS NOT NULL),
            '[]'
          ) as preferred_departments,
          -- Today's appointment details
          CASE 
            WHEN a.appointment_id IS NOT NULL THEN
              json_build_object(
                'appointment_id', a.appointment_id,
                'booking_number', a.booking_number,
                'appointment_date', a.appointment_date,
                'overall_queue_no', a.overall_queue_no,
                'doctor_queue_no', a.doctor_queue_no,
                'status', a.status,
                'notes', a.notes,
                'remarks', a.remarks,
                'doctor', json_build_object(
                  'emp_id', doc.employee_id,
                  'first_name', doc.first_name,
                  'last_name', doc.last_name,
                  'full_name', CONCAT(doc.first_name, ' ', doc.last_name),
                  'designation', doc.designation,
                  'specialization', doc.specialization
                ),
                'slot', json_build_object(
                  'slot_id', ds.slot_id,
                  'slot_no', ds.slot_no,
                  'start_time', ds.slot_start_time,
                  'end_time', ds.slot_end_time
                )
              )
            ELSE NULL
          END AS today_appointment,
          -- Days remaining until valid_date expires
          (ov.valid_date::date - CURRENT_DATE)::int as days_remaining
        FROM opd_visits ov
        INNER JOIN patients p ON ov.patient_id = p.patient_id
        LEFT JOIN employees e ON ov.created_by = e.employee_id
        LEFT JOIN preferred_departments pd ON ov.visit_id = pd.visit_id
        LEFT JOIN appointments a ON p.patient_id = a.patient_id 
          AND a.appointment_date = CURRENT_DATE
          AND a.status NOT IN ('cancelled', 'checked_in','checked-in')
          AND a.hospital_id = ov.hospital_id
        LEFT JOIN employees doc ON a.emp_id = doc.employee_id
        LEFT JOIN doctor_slots ds ON a.slot_id = ds.slot_id
        WHERE ${whereClause}
        GROUP BY 
          ov.visit_id,
          ov.patient_id,
          ov.hospital_id,
          ov.umr_no,
          ov.visit_date,
          ov.visit_type,
          ov.cheif_complaint,
          ov.pre_diagnosis,
          ov.diagnosis,
          ov.nurse_notes,
          ov.doctor_notes,
          ov.qr_code_value,
          ov.valid_date,
          ov.created_by,
          ov.created_at,
          ov.updated_at,
          p.first_name,
          p.last_name,
          p.age,
          p.gender,
          p.date_of_birth,
          e.first_name,
          e.last_name,
          a.appointment_id,
          a.booking_number,
          a.appointment_date,
          a.overall_queue_no,
          a.doctor_queue_no,
          a.status,
          a.notes,
          a.remarks,
          doc.employee_id,
          doc.first_name,
          doc.last_name,
          doc.designation,
          doc.specialization,
          ds.slot_id,
          ds.slot_no,
          ds.slot_start_time,
          ds.slot_end_time
        ORDER BY ov.valid_date ASC, ov.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      const queryValues = [...values, parseInt(limit) || 50, parseInt(offset) || 0];

      const result = await client.query(visitsQuery, queryValues);

      // Calculate summary statistics
      const summary = {
        total_active_visits: totalCount,
        total_patients: new Set(result.rows.map(row => row.patient_id)).size,
        expiring_soon: result.rows.filter(row => parseInt(row.days_remaining) <= 3).length,
        expires_today: result.rows.filter(row => parseInt(row.days_remaining) === 0).length,
        with_today_appointment: result.rows.filter(row => row.today_appointment).length
      };

      // Format the response data
      const formattedData = result.rows.map(row => ({
        ...row,
        days_remaining: parseInt(row.days_remaining || 0),
        is_expiring_soon: parseInt(row.days_remaining || 0) <= 3,
        expires_today: parseInt(row.days_remaining || 0) === 0,
        valid_date_formatted: row.valid_date ? new Date(row.valid_date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }) : null,
        // Check if appointment exists for today
        has_today_appointment: !!row.today_appointment
      }));

      res.status(200).json({
        success: true,
        message: 'Active visits retrieved successfully',
        summary: summary,
        pagination: {
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
          pages: Math.ceil(totalCount / parseInt(limit))
        },
        count: result.rows.length,
        data: formattedData
      });

    } catch (error) {
      console.error('Error fetching active visits:', error);
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error in getActiveVisits:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching active visits',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
//get visit by id
export const getVisitById = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    const query = `
      SELECT 
        v.visit_id,
        v.patient_id,
        v.umr_no,
        v.visit_date,
        v.visit_type,
        v.cheif_complaint,
        v.pre_diagnosis,
        v.diagnosis,
        v.icd_code,
        v.icd_codes,
        v.nurse_notes,
        v.doctor_notes,
        v.qr_code_value,
        v.created_by,
        v.created_at,
        v.updated_at,
        p.first_name,
        p.last_name,
        p.gender,
        p.age,
        p.blood_group,
        p.allergies,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        CONCAT(e.first_name, ' ', e.last_name) AS doctor_name,
        -- Latest Vitals
        (
          SELECT jsonb_build_object(
            'vital_id', vit.vital_id,
            'visit_id', vit.visit_id,
            'blood_pressure_systolic', vit.blood_pressure_systolic,
            'blood_pressure_diastolic', vit.blood_pressure_diastolic,
            'heart_rate', vit.heart_rate,
            'respiratory_rate', vit.respiratory_rate,
            'spO2', vit.spo2,
            'temperature', vit.temperature,
            'weight', vit.weight,
            'height', vit.height,
            'notes', vit.notes,
            'created_at', vit.created_at,
            'updated_at', vit.updated_at,
            'created_by', vit.created_by,
            'created_by_name', CONCAT(emp.first_name, ' ', emp.last_name)
          )
          FROM opd_vitals vit
          LEFT JOIN employees emp ON vit.created_by = emp.employee_id
          WHERE vit.patient_id = v.patient_id 
            AND vit.hospital_id = v.hospital_id
          ORDER BY (vit.visit_id = v.visit_id) DESC, vit.created_at DESC
          LIMIT 1
        ) AS latest_vitals,
        -- Latest Vitals Trends (Recent vitals trend history for the patient)
        (
          SELECT jsonb_agg(
            jsonb_build_object(
              'vital_id', vit.vital_id,
              'visit_id', vit.visit_id,
              'blood_pressure_systolic', vit.blood_pressure_systolic,
              'blood_pressure_diastolic', vit.blood_pressure_diastolic,
              'heart_rate', vit.heart_rate,
              'respiratory_rate', vit.respiratory_rate,
              'spO2', vit.spo2,
              'temperature', vit.temperature,
              'weight', vit.weight,
              'height', vit.height,
              'notes', vit.notes,
              'created_at', vit.created_at,
              'created_by', vit.created_by,
              'created_by_name', CONCAT(emp.first_name, ' ', emp.last_name)
            )
            ORDER BY vit.created_at ASC
          )
          FROM (
            SELECT * FROM opd_vitals
            WHERE patient_id = v.patient_id 
              AND hospital_id = v.hospital_id
            ORDER BY created_at DESC
            LIMIT 5
          ) vit
          LEFT JOIN employees emp ON vit.created_by = emp.employee_id
        ) AS latest_vitals_trends
      FROM opd_visits v
      LEFT JOIN patients p ON v.patient_id = p.patient_id
      LEFT JOIN employees e ON v.created_by = e.employee_id
      WHERE v.visit_id = $1 AND v.hospital_id = $2
    `;

    const result = await pool.query(query, [id, hospital_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Visit retrieved successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching visit:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching visit',
      error: error.message
    });
  }
};

//get today visits
export const getTodayVisits = async (req, res) => {
  try {
    const { 
      hospital_id, 
      search = '',
      page = 1,
      limit = 20,
      visit_type
    } = req.query;

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    // Build the where clause
    let whereConditions = [
      'v.hospital_id = $1',
      // Modified condition: visit date is today OR has follow-up today
      '(DATE(v.visit_date) = CURRENT_DATE OR EXISTS (SELECT 1 FROM follow_ups f WHERE f.visit_id = v.visit_id AND DATE(f.created_at) = CURRENT_DATE))'
    ];
    let queryParams = [hospital_id];
    let paramIndex = 2;

    // Search by UMR No or Visit ID
    if (search) {
      whereConditions.push(`(v.umr_no ILIKE $${paramIndex} OR v.visit_id ILIKE $${paramIndex})`);
      queryParams.push(`%${search}%`);
      paramIndex++;
    }

    // Filter by visit type
    if (visit_type) {
      whereConditions.push(`v.visit_type = $${paramIndex}`);
      queryParams.push(visit_type);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM opd_visits v
      WHERE ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams.slice(0, paramIndex - 1));
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results with preferred departments
    const offset = (page - 1) * limit;
    const dataQuery = `
      SELECT 
        v.visit_id,
        v.patient_id,
        v.umr_no,
        v.visit_date,
        v.visit_type,
        v.cheif_complaint,
        v.pre_diagnosis,
        v.diagnosis,
        v.nurse_notes,
        v.doctor_notes,
        v.qr_code_value,
        v.created_by,
        v.created_at,
        v.updated_at,
        p.first_name,
        p.last_name,
        p.gender,
        p.age,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        -- Preferred Department Details
        pd.preferred_department_id,
        pd.department_name AS preferred_department_name,
        pd.employee_id AS preferred_doctor_id,
        CONCAT(e.first_name, ' ', e.last_name) AS preferred_doctor_name,
        e.designation AS preferred_doctor_designation,
        e.specialization AS preferred_doctor_specialization,
        pd.created_at AS preferred_department_created_at,
        -- Follow-up information
        (SELECT COUNT(*) FROM follow_ups f WHERE f.visit_id = v.visit_id) AS follow_up_count,
        (SELECT json_agg(json_build_object(
          'follow_up_id', f.follow_up_id,
          'notes', f.notes,
          'created_at', f.created_at,
          'updated_at', f.updated_at
        ) ORDER BY f.created_at DESC) FROM follow_ups f WHERE f.visit_id = v.visit_id) AS follow_ups,
        -- Flag to indicate if this is a follow-up visit
        EXISTS (SELECT 1 FROM follow_ups f WHERE f.visit_id = v.visit_id AND DATE(f.created_at) = CURRENT_DATE) AS is_follow_up_today
      FROM opd_visits v
      LEFT JOIN patients p ON v.patient_id = p.patient_id
      LEFT JOIN preferred_departments pd ON v.visit_id = pd.visit_id AND pd.hospital_id = v.hospital_id
      LEFT JOIN employees e ON pd.employee_id = e.employee_id
      WHERE ${whereClause}
      ORDER BY v.visit_date DESC, v.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(limit, offset);
    const result = await pool.query(dataQuery, queryParams);

    // Format the response to include preferred department as an object
    const formattedData = result.rows.map(row => {
      const preferred_department = row.preferred_department_id ? {
        preferred_department_id: row.preferred_department_id,
        department_name: row.preferred_department_name,
        doctor: row.preferred_doctor_id ? {
          employee_id: row.preferred_doctor_id,
          name: row.preferred_doctor_name,
          designation: row.preferred_doctor_designation,
          specialization: row.preferred_doctor_specialization
        } : null,
        created_at: row.preferred_department_created_at
      } : null;

      // Remove the prefixed fields from the main object
      delete row.preferred_department_id;
      delete row.preferred_department_name;
      delete row.preferred_doctor_id;
      delete row.preferred_doctor_name;
      delete row.preferred_doctor_designation;
      delete row.preferred_doctor_specialization;
      delete row.preferred_department_created_at;

      return {
        ...row,
        preferred_department,
        // Add a flag to show if this visit is being shown because of follow-up
        is_shown_as_follow_up: row.is_follow_up_today && new Date(row.visit_date).toDateString() !== new Date().toDateString()
      };
    });

    res.status(200).json({
      success: true,
      message: 'Today\'s visits and follow-ups retrieved successfully',
      data: formattedData,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        total_pages: Math.ceil(total / limit)
      },
      date: new Date().toISOString().split('T')[0]
    });

  } catch (error) {
    console.error('Error fetching today\'s visits:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching today\'s visits',
      error: error.message
    });
  }
};

// Update vitals and nursing notes for a specific visit
export const updatePatientVitalsAndNotes = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params; // Route uses :id
    const visit_id = id;
    const {
      hospital_id,
      patient_id,
      // Vitals
      blood_pressure_systolic,
      blood_pressure_diastolic,
      heart_rate,
      respiratory_rate,
      spO2,
      temperature,
      weight,
      height,
      vitals_notes,
      // Nursing Notes
      nursing_notes,
      created_by
    } = req.body;

    // Validate required fields
    if (!hospital_id || !patient_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id and patient_id are required'
      });
    }

    // Check if visit exists
    const visitCheck = await client.query(
      'SELECT visit_id, nurse_notes FROM opd_visits WHERE visit_id = $1 AND hospital_id = $2',
      [visit_id, hospital_id]
    );

    if (visitCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    await client.query('BEGIN');

    let vitalsResult = null;
    let nursingResult = null;

    // 1. Add vitals - ALWAYS CREATE NEW RECORD
    if (blood_pressure_systolic || blood_pressure_diastolic || heart_rate || 
        respiratory_rate || spO2 || temperature || weight || height) {
      
      vitalsResult = await client.query(`
        INSERT INTO opd_vitals (
          hospital_id,
          patient_id,
          visit_id,
          casesheet_id,
          blood_pressure_systolic,
          blood_pressure_diastolic,
          heart_rate,
          respiratory_rate,
          spO2,
          temperature,
          weight,
          height,
          notes,
          created_by,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, NULL, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        ) RETURNING *
      `, [
        hospital_id,
        patient_id,
        visit_id,
        blood_pressure_systolic || null,
        blood_pressure_diastolic || null,
        heart_rate || null,
        respiratory_rate || null,
        spO2 || null,
        temperature || null,
        weight || null,
        height || null,
        vitals_notes || null,
        created_by || null
      ]);
    }

    // 2. Add nursing notes (APPEND to existing notes)
    if (nursing_notes) {
      let existingNotes = visitCheck.rows[0]?.nurse_notes || [];
      
      if (typeof existingNotes === 'string') {
        try {
          existingNotes = JSON.parse(existingNotes);
        } catch {
          existingNotes = [];
        }
      }

      if (!Array.isArray(existingNotes)) {
        existingNotes = [];
      }

      const newNote = {
        text: nursing_notes,
        timestamp: new Date().toISOString(),
        nurse_id: created_by || null
      };

      existingNotes.push(newNote);

      nursingResult = await client.query(`
        UPDATE opd_visits 
        SET nurse_notes = $1, updated_at = CURRENT_TIMESTAMP
        WHERE visit_id = $2
        RETURNING nurse_notes
      `, [JSON.stringify(existingNotes), visit_id]);
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Vitals and nursing notes saved successfully',
      data: {
        visit_id: visit_id,
        vitals: vitalsResult?.rows[0] || null,
        nursing_notes: nursingResult?.rows[0]?.nurse_notes || null
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error saving vitals and notes:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving vitals and notes',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Update visit medical details (pre_diagnosis, diagnosis, doctor_notes)
export const updateVisitMedicalDetails = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const visit_id = id;
    const {
      hospital_id,
      pre_diagnosis,
      diagnosis,
      icd_code,
      icd_codes,
      doctor_notes,
      doctor_note,
      created_by
    } = req.body;

    // Validate required fields
    if (!visit_id) {
      return res.status(400).json({
        success: false,
        message: 'visit_id is required'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    // Check if visit exists
    const visitCheck = await client.query(
      'SELECT visit_id, doctor_notes FROM opd_visits WHERE visit_id = $1 AND hospital_id = $2',
      [visit_id, hospital_id]
    );

    if (visitCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    await client.query('BEGIN');

    let updateFields = [];
    let queryParams = [];
    let paramIndex = 1;

    // 1. Update pre_diagnosis if provided
    if (pre_diagnosis !== undefined) {
      updateFields.push(`pre_diagnosis = $${paramIndex}`);
      queryParams.push(pre_diagnosis || null);
      paramIndex++;
    }

    // 2. Update diagnosis if provided
    if (diagnosis !== undefined) {
      updateFields.push(`diagnosis = $${paramIndex}`);
      queryParams.push(diagnosis || null);
      paramIndex++;
    }

    // 3. Update icd_code if provided
    if (icd_code !== undefined) {
      updateFields.push(`icd_code = $${paramIndex}`);
      queryParams.push(icd_code || null);
      paramIndex++;
    }

    // 4. Update icd_codes if provided
    if (icd_codes !== undefined) {
      let normalizedIcdCodes = icd_codes;
      if (typeof normalizedIcdCodes === 'string') {
        try {
          normalizedIcdCodes = JSON.parse(normalizedIcdCodes);
        } catch {
          normalizedIcdCodes = [];
        }
      }
      updateFields.push(`icd_codes = $${paramIndex}`);
      queryParams.push(normalizedIcdCodes ? JSON.stringify(normalizedIcdCodes) : null);
      paramIndex++;
    }

    // 5. Update doctor notes if provided, otherwise append a single note for backward compatibility
    if (doctor_notes !== undefined) {
      let normalizedNotes = doctor_notes;

      if (typeof normalizedNotes === 'string') {
        try {
          normalizedNotes = JSON.parse(normalizedNotes);
        } catch {
          normalizedNotes = [];
        }
      }

      if (!Array.isArray(normalizedNotes)) {
        normalizedNotes = [];
      }

      updateFields.push(`doctor_notes = $${paramIndex}`);
      queryParams.push(JSON.stringify(normalizedNotes));
      paramIndex++;
    } else if (doctor_note) {
      let existingNotes = visitCheck.rows[0]?.doctor_notes || [];
      
      // Parse if it's a string
      if (typeof existingNotes === 'string') {
        try {
          existingNotes = JSON.parse(existingNotes);
        } catch {
          existingNotes = [];
        }
      }

      // Ensure it's an array
      if (!Array.isArray(existingNotes)) {
        existingNotes = [];
      }

      // Create new note object
      const newNote = {
        id: Date.now(),
        text: doctor_note,
        doctor_id: created_by || null,
        timestamp: new Date().toISOString()
      };

      // Add to existing notes
      existingNotes.push(newNote);

      updateFields.push(`doctor_notes = $${paramIndex}`);
      queryParams.push(JSON.stringify(existingNotes));
      paramIndex++;
    }

    // Always update updated_at
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    // If no fields to update
    if (updateFields.length === 1) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update. Provide pre_diagnosis, diagnosis, icd_code, icd_codes, or doctor_note'
      });
    }

    // Build and execute update query
    const updateQuery = `
      UPDATE opd_visits 
      SET ${updateFields.join(', ')}
      WHERE visit_id = $${paramIndex} AND hospital_id = $${paramIndex + 1}
      RETURNING 
        visit_id,
        patient_id,
        umr_no,
        pre_diagnosis,
        diagnosis,
        icd_code,
        icd_codes,
        doctor_notes,
        updated_at
    `;

    queryParams.push(visit_id, hospital_id);
    const result = await client.query(updateQuery, queryParams);

    await client.query('COMMIT');

    // Parse doctor_notes for response
    let doctorNotes = result.rows[0].doctor_notes;
    if (typeof doctorNotes === 'string') {
      try {
        doctorNotes = JSON.parse(doctorNotes);
      } catch {
        doctorNotes = [];
      }
    }

    let returnedIcdCodes = result.rows[0].icd_codes;
    if (typeof returnedIcdCodes === 'string') {
      try {
        returnedIcdCodes = JSON.parse(returnedIcdCodes);
      } catch {
        returnedIcdCodes = [];
      }
    }

    res.status(200).json({
      success: true,
      message: 'Medical details updated successfully',
      data: {
        visit_id: result.rows[0].visit_id,
        patient_id: result.rows[0].patient_id,
        umr_no: result.rows[0].umr_no,
        pre_diagnosis: result.rows[0].pre_diagnosis,
        diagnosis: result.rows[0].diagnosis,
        icd_code: result.rows[0].icd_code,
        icd_codes: returnedIcdCodes,
        doctor_notes: doctorNotes,
        updated_at: result.rows[0].updated_at
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating visit medical details:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating visit medical details',
      error: error.message
    });
  } finally {
    client.release();
  }
};