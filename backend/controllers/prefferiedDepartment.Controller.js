import pool from '../config/database.js';

/**
 * Create a new preferred department
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const createPreferredDepartment = async (req, res) => {
  try {
    const {
      hospital_id,
      patient_id,
      casesheet_id,
      department_name,
      employee_id
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    if (!patient_id) {
      return res.status(400).json({
        success: false,
        message: 'patient_id is required'
      });
    }

    if (!department_name) {
      return res.status(400).json({
        success: false,
        message: 'department_name is required'
      });
    }

    // Validate hospital_id and patient_id are numbers
    if (isNaN(parseInt(hospital_id)) || isNaN(parseInt(patient_id))) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id and patient_id must be valid numbers'
      });
    }

    // Check if patient exists
    const patientCheck = await pool.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [parseInt(patient_id), parseInt(hospital_id)]
    );

    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found for this hospital'
      });
    }

    // If casesheet_id is provided, check if it exists
    if (casesheet_id) {
      const casesheetCheck = await pool.query(
        'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1 AND hospital_id = $2',
        [parseInt(casesheet_id), parseInt(hospital_id)]
      );

      if (casesheetCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Casesheet not found for this hospital'
        });
      }
    }

    // If employee_id is provided, check if it exists
    if (employee_id) {
      const employeeCheck = await pool.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1 AND hospital_id = $2',
        [parseInt(employee_id), parseInt(hospital_id)]
      );

      if (employeeCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Employee not found for this hospital'
        });
      }
    }

    // Insert preferred department
    const query = `
      INSERT INTO preferred_departments (
        hospital_id,
        patient_id,
        casesheet_id,
        department_name,
        employee_id
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const result = await pool.query(query, [
      parseInt(hospital_id),
      parseInt(patient_id),
      casesheet_id ? parseInt(casesheet_id) : null,
      department_name,
      employee_id ? parseInt(employee_id) : null
    ]);

    return res.status(201).json({
      success: true,
      message: 'Preferred department created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error creating preferred department:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while creating preferred department',
      error: error.message
    });
  }
};

/**
 * Edit/Update a preferred department
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const updatePreferredDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      hospital_id,
      patient_id,
      casesheet_id,
      department_name,
      employee_id
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Valid preferred_department_id is required'
      });
    }

    // Check if preferred department exists and belongs to hospital
    const checkQuery = `
      SELECT * FROM preferred_departments 
      WHERE preferred_department_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [parseInt(id), parseInt(hospital_id)]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Preferred department not found for this hospital'
      });
    }

    // Build dynamic update query
    let updateFields = [];
    let queryParams = [];
    let paramCount = 1;

    if (patient_id !== undefined) {
      if (isNaN(parseInt(patient_id))) {
        return res.status(400).json({
          success: false,
          message: 'patient_id must be a valid number'
        });
      }
      // Check if patient exists
      const patientCheck = await pool.query(
        'SELECT patient_id FROM patients WHERE patient_id = $1 AND hospital_id = $2',
        [parseInt(patient_id), parseInt(hospital_id)]
      );
      if (patientCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Patient not found for this hospital'
        });
      }
      updateFields.push(`patient_id = $${paramCount}`);
      queryParams.push(parseInt(patient_id));
      paramCount++;
    }

    if (casesheet_id !== undefined) {
      if (casesheet_id !== null && isNaN(parseInt(casesheet_id))) {
        return res.status(400).json({
          success: false,
          message: 'casesheet_id must be a valid number or null'
        });
      }
      if (casesheet_id) {
        const casesheetCheck = await pool.query(
          'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1 AND hospital_id = $2',
          [parseInt(casesheet_id), parseInt(hospital_id)]
        );
        if (casesheetCheck.rows.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'Casesheet not found for this hospital'
          });
        }
      }
      updateFields.push(`casesheet_id = $${paramCount}`);
      queryParams.push(casesheet_id ? parseInt(casesheet_id) : null);
      paramCount++;
    }

    if (department_name !== undefined) {
      if (!department_name || department_name.trim() === '') {
        return res.status(400).json({
          success: false,
          message: 'department_name cannot be empty'
        });
      }
      updateFields.push(`department_name = $${paramCount}`);
      queryParams.push(department_name.trim());
      paramCount++;
    }

    if (employee_id !== undefined) {
      if (employee_id !== null && isNaN(parseInt(employee_id))) {
        return res.status(400).json({
          success: false,
          message: 'employee_id must be a valid number or null'
        });
      }
      if (employee_id) {
        const employeeCheck = await pool.query(
          'SELECT employee_id FROM employees WHERE employee_id = $1 AND hospital_id = $2',
          [parseInt(employee_id), parseInt(hospital_id)]
        );
        if (employeeCheck.rows.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'Employee not found for this hospital'
          });
        }
      }
      updateFields.push(`employee_id = $${paramCount}`);
      queryParams.push(employee_id ? parseInt(employee_id) : null);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields provided for update'
      });
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    // Build final query
    const updateQuery = `
      UPDATE preferred_departments 
      SET ${updateFields.join(', ')}
      WHERE preferred_department_id = $${paramCount} AND hospital_id = $${paramCount + 1}
      RETURNING *
    `;

    queryParams.push(parseInt(id));
    queryParams.push(parseInt(hospital_id));

    const result = await pool.query(updateQuery, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Preferred department updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating preferred department:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating preferred department',
      error: error.message
    });
  }
};

/**
 * Get preferred departments by casesheet_id
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getPreferredDepartmentsByCasesheet = async (req, res) => {
  try {
    const { casesheet_id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    if (!casesheet_id || isNaN(parseInt(casesheet_id))) {
      return res.status(400).json({
        success: false,
        message: 'Valid casesheet_id is required'
      });
    }

    const query = `
      SELECT 
        pd.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.age as patient_age,
        p.gender as patient_gender,
        e.first_name as employee_first_name,
        e.last_name as employee_last_name,
        e.designation as employee_designation
      FROM preferred_departments pd
      LEFT JOIN patients p ON pd.patient_id = p.patient_id
      LEFT JOIN employees e ON pd.employee_id = e.employee_id
      WHERE pd.casesheet_id = $1 AND pd.hospital_id = $2
      ORDER BY pd.created_at DESC
    `;

    const result = await pool.query(query, [parseInt(casesheet_id), parseInt(hospital_id)]);

    return res.status(200).json({
      success: true,
      message: 'Preferred departments retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching preferred departments by casesheet:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching preferred departments',
      error: error.message
    });
  }
};

/**
 * Get all preferred departments with hospital_id as query param
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getAllPreferredDepartments = async (req, res) => {
  try {
    const { 
      hospital_id,
      patient_id,
      department_name,
      page = 1,
      limit = 10
    } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    if (isNaN(parseInt(hospital_id))) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    // Build dynamic query with filters
    let query = `
      SELECT 
        pd.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.age as patient_age,
        p.gender as patient_gender,
        (SELECT phone_number FROM communication WHERE contact_id = p.contact_id) as patient_contact,
        e.first_name as employee_first_name,
        e.last_name as employee_last_name,
        e.designation as employee_designation,
        cs.chief_complaint,
        cs.status as casesheet_status
      FROM preferred_departments pd
      LEFT JOIN patients p ON pd.patient_id = p.patient_id
      LEFT JOIN employees e ON pd.employee_id = e.employee_id
      LEFT JOIN casesheets cs ON pd.casesheet_id = cs.casesheet_id
      WHERE pd.hospital_id = $1
    `;

    const queryParams = [parseInt(hospital_id)];
    let paramCount = 1;

    // Add filters
    if (patient_id) {
      if (isNaN(parseInt(patient_id))) {
        return res.status(400).json({
          success: false,
          message: 'patient_id must be a valid number'
        });
      }
      paramCount++;
      query += ` AND pd.patient_id = $${paramCount}`;
      queryParams.push(parseInt(patient_id));
    }

    if (department_name) {
      paramCount++;
      query += ` AND pd.department_name ILIKE $${paramCount}`;
      queryParams.push(`%${department_name}%`);
    }

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    paramCount++;
    query += ` ORDER BY pd.created_at DESC LIMIT $${paramCount}`;
    queryParams.push(parseInt(limit));
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    queryParams.push(offset);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM preferred_departments pd
      WHERE pd.hospital_id = $1
    `;

    const countParams = [parseInt(hospital_id)];
    let countParamCount = 1;

    if (patient_id) {
      countParamCount++;
      countQuery += ` AND pd.patient_id = $${countParamCount}`;
      countParams.push(parseInt(patient_id));
    }

    if (department_name) {
      countParamCount++;
      countQuery += ` AND pd.department_name ILIKE $${countParamCount}`;
      countParams.push(`%${department_name}%`);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].total);

    const result = await pool.query(query, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Preferred departments retrieved successfully',
      data: {
        departments: result.rows,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalCount / parseInt(limit)),
          totalItems: totalCount,
          itemsPerPage: parseInt(limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching preferred departments:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching preferred departments',
      error: error.message
    });
  }
};
 
/**
 * Get casesheet details based on preferred department employee ID
 * Fetches casesheets where employee is assigned as preferred department
 * and has OPD visits for today
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getVisitsByPreferredEmployee = async (req, res) => {
  try {
    const { employee_id } = req.params;
    const { hospital_id } = req.query;

    // Validate required fields
    if (!employee_id) {
      return res.status(400).json({
        success: false,
        message: 'employee_id is required as a parameter'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    // Validate IDs are numbers
    if (isNaN(parseInt(employee_id)) || isNaN(parseInt(hospital_id))) {
      return res.status(400).json({
        success: false,
        message: 'employee_id and hospital_id must be valid numbers'
      });
    }

    // Main query to fetch visits with follow-up logic
    const query = `
      SELECT DISTINCT
        -- Visit details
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
        ov.flow_mode,
        ov.queue_stage,
        ov.nurse_queue_no,
        ov.doctor_queue_no,
        ov.nurse_completed_at,
        ov.created_by as visit_created_by,
        ov.created_at as visit_created_at,
        ov.updated_at as visit_updated_at,
        
        -- Patient basic details
        p.first_name,
        p.last_name,
        p.age,
        p.gender,
        p.blood_group,
        p.allergies,
        
        -- Preferred department details
        pd.preferred_department_id,
        pd.department_name,
        pd.employee_id as preferred_employee_id,
        pd.created_at as preferred_created_at,
        
        -- Employee details (the preferred doctor)
        e.first_name as employee_first_name,
        e.last_name as employee_last_name,
        e.designation as employee_designation,
        e.specialization as employee_specialization,
        
        -- Created by employee details
        ce.first_name as created_by_first_name,
        ce.last_name as created_by_last_name,
        
        -- Follow-up information
        (SELECT COUNT(*) FROM follow_ups f WHERE f.visit_id = ov.visit_id) AS follow_up_count,
        (SELECT jsonb_agg(jsonb_build_object(
          'follow_up_id', f.follow_up_id,
          'notes', f.notes,
          'created_at', f.created_at,
          'updated_at', f.updated_at
        ) ORDER BY f.created_at DESC) FROM follow_ups f WHERE f.visit_id = ov.visit_id) AS follow_ups,
        -- Flag to indicate if this is a follow-up visit
        EXISTS (SELECT 1 FROM follow_ups f WHERE f.visit_id = ov.visit_id AND DATE(f.created_at) = CURRENT_DATE) AS is_follow_up_today,
        -- Flag to indicate if visit date is today
        CASE WHEN DATE(ov.visit_date) = CURRENT_DATE THEN true ELSE false END AS is_visit_today
        
      FROM opd_visits ov
      
      -- Join with patients
      INNER JOIN patients p ON ov.patient_id = p.patient_id AND ov.hospital_id = p.hospital_id
      
      -- Join with preferred departments (using visit_id)
      INNER JOIN preferred_departments pd 
        ON ov.visit_id = pd.visit_id 
        AND ov.patient_id = pd.patient_id
        AND ov.hospital_id = pd.hospital_id
      
      -- Join with employees (preferred doctor)
      LEFT JOIN employees e ON pd.employee_id = e.employee_id
      
      -- Join with employees (created by)
      LEFT JOIN employees ce ON ov.created_by = ce.employee_id
      
      WHERE pd.employee_id = $1 
        AND ov.hospital_id = $2
        -- Show only visits ready for the doctor (direct_to_doctor or nurse triage completed)
        AND (ov.queue_stage IN ('doctor_queue', 'completed') OR ov.queue_stage IS NULL)
        -- Modified condition: visit date is today OR has follow-up today
        AND (DATE(ov.visit_date) = CURRENT_DATE OR 
             EXISTS (SELECT 1 FROM follow_ups f WHERE f.visit_id = ov.visit_id AND DATE(f.created_at) = CURRENT_DATE))
        
      ORDER BY ov.doctor_queue_no ASC NULLS LAST, ov.visit_date DESC, ov.created_at DESC
    `;

    const result = await pool.query(query, [
      parseInt(employee_id),
      parseInt(hospital_id)
    ]);

    // Check if any visits found
    // an empty day is a normal answer, not an error
    if (result.rows.length === 0) {
      return res.json({
        success: true,
        message: 'No visits found for this employee today or with follow-ups today',
        data: []
      });
    }

    // Format the data
    const formattedData = result.rows.map(row => {
      // Parse follow-ups if they exist
      const followUps = row.follow_ups || [];
      
      return {
        visit: {
          visit_id: row.visit_id,
          patient_id: row.patient_id,
          hospital_id: row.hospital_id,
          umr_no: row.umr_no,
          visit_date: row.visit_date,
          visit_type: row.visit_type,
          cheif_complaint: row.cheif_complaint,
          pre_diagnosis: row.pre_diagnosis,
          diagnosis: row.diagnosis,
          nurse_notes: row.nurse_notes,
          doctor_notes: row.doctor_notes,
          qr_code_value: row.qr_code_value,
          flow_mode: row.flow_mode || 'nurse_then_doctor',
          queue_stage: row.queue_stage || 'doctor_queue',
          nurse_queue_no: row.nurse_queue_no,
          doctor_queue_no: row.doctor_queue_no,
          nurse_completed_at: row.nurse_completed_at,
          created_by: row.visit_created_by,
          created_at: row.visit_created_at,
          updated_at: row.visit_updated_at,
          // Additional flags
          is_visit_today: row.is_visit_today,
          is_follow_up_today: row.is_follow_up_today,
          is_shown_as_follow_up: row.is_follow_up_today && !row.is_visit_today,
          follow_up_count: parseInt(row.follow_up_count) || 0
        },
        patient: {
          patient_id: row.patient_id,
          first_name: row.first_name,
          last_name: row.last_name,
          full_name: `${row.first_name} ${row.last_name}`,
          age: row.age,
          gender: row.gender,
          date_of_birth: row.date_of_birth,
          phone_number: row.phone_number,
          email_id: row.email_id,
          blood_group: row.blood_group,
          allergies: row.allergies
        },
        preferred_department: {
          preferred_department_id: row.preferred_department_id,
          department_name: row.department_name,
          employee_id: row.preferred_employee_id,
          employee_name: row.employee_first_name && row.employee_last_name 
            ? `Dr. ${row.employee_first_name} ${row.employee_last_name}` 
            : null,
          employee_designation: row.employee_designation,
          employee_specialization: row.employee_specialization,
          created_at: row.preferred_created_at
        },
        created_by_employee: {
          employee_id: row.visit_created_by,
          first_name: row.created_by_first_name,
          last_name: row.created_by_last_name,
          full_name: row.created_by_first_name && row.created_by_last_name 
            ? `${row.created_by_first_name} ${row.created_by_last_name}` 
            : null
        },
        follow_ups: followUps
      };
    });

    // Get statistics
    const stats = {
      total_visits: formattedData.length,
      total_patients: [...new Set(formattedData.map(item => item.patient.patient_id))].length,
      departments: [...new Set(formattedData.map(item => item.preferred_department.department_name))],
      visit_types: {
        new: formattedData.filter(item => item.visit.visit_type === 'new').length,
        followup: formattedData.filter(item => item.visit.visit_type === 'followup').length
      },
      // Additional statistics for follow-ups
      follow_up_stats: {
        total_follow_ups_today: formattedData.filter(item => item.visit.is_follow_up_today).length,
        shown_as_follow_up: formattedData.filter(item => item.visit.is_shown_as_follow_up).length,
        visit_date_today: formattedData.filter(item => item.visit.is_visit_today).length
      }
    };

    return res.status(200).json({
      success: true,
      message: 'Visits and follow-ups retrieved successfully',
      stats: stats,
      count: formattedData.length,
      data: formattedData
    });

  } catch (error) {
    console.error('Error fetching visits by preferred employee:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching visits',
      error: error.message
    });
  }
};

/**
 * Get casesheets by preferred department employee with date filter
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getCasesheetsByPreferredEmployeeWithDate = async (req, res) => {
  try {
    const { employee_id } = req.params;
    const { hospital_id, date } = req.query;

    // Validate required fields
    if (!employee_id) {
      return res.status(400).json({
        success: false,
        message: 'employee_id is required as a parameter'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    // Validate IDs are numbers
    if (isNaN(parseInt(employee_id)) || isNaN(parseInt(hospital_id))) {
      return res.status(400).json({
        success: false,
        message: 'employee_id and hospital_id must be valid numbers'
      });
    }

    // Set date range
    let startDate, endDate;
    if (date) {
      const specifiedDate = new Date(date);
      startDate = new Date(specifiedDate.setHours(0, 0, 0, 0));
      endDate = new Date(specifiedDate.setHours(23, 59, 59, 999));
    } else {
      const today = new Date();
      startDate = new Date(today.setHours(0, 0, 0, 0));
      endDate = new Date(today.setHours(23, 59, 59, 999));
    }

    const query = `
      SELECT DISTINCT
        cs.casesheet_id,
        cs.hospital_id,
        cs.patient_id,
        cs.chief_complaint,
        cs.status as casesheet_status,
        cs.esi_level,
        cs.created_at as casesheet_created_at,
        
        p.first_name,
        p.last_name,
        p.age,
        p.gender,
        (SELECT phone_number FROM communication WHERE contact_id = p.contact_id) as contact_number,
        (SELECT email_id FROM communication WHERE contact_id = p.contact_id) as email,
        
        pd.preferred_department_id,
        pd.department_name,
        
        e.first_name as employee_first_name,
        e.last_name as employee_last_name,
        
        ov.visit_id,
        ov.visit_date,
        ov.visit_type,
        ov.visit_status
      FROM casesheets cs
      INNER JOIN patients p ON cs.patient_id = p.patient_id
      INNER JOIN preferred_departments pd 
        ON cs.casesheet_id = pd.casesheet_id 
        AND cs.hospital_id = pd.hospital_id
      LEFT JOIN employees e ON pd.employee_id = e.employee_id
      INNER JOIN opd_visits ov 
        ON cs.casesheet_id = ov.case_sheet_id 
        AND cs.patient_id = ov.patient_id
        AND ov.visit_date >= $1 
        AND ov.visit_date <= $2
      WHERE pd.employee_id = $3 
        AND cs.hospital_id = $4
        AND cs.status = 'open'
        AND cs.is_opd = true
      ORDER BY cs.created_at DESC, ov.visit_date DESC
    `;

    const result = await pool.query(query, [
      startDate.toISOString(),
      endDate.toISOString(),
      parseInt(employee_id),
      parseInt(hospital_id)
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No casesheets found for this employee on the specified date',
        data: []
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Casesheets retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching casesheets by preferred employee with date:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching casesheets',
      error: error.message
    });
  }
};

/**
 * Get summary counts for an employee's preferred departments
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getEmployeeCasesheetSummary = async (req, res) => {
  try {
    const { employee_id } = req.params;
    const { hospital_id } = req.query;

    if (!employee_id || !hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'employee_id and hospital_id are required'
      });
    }

    // Get today's date range
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    const query = `
      SELECT 
        COUNT(DISTINCT cs.casesheet_id) as total_cases,
        COUNT(DISTINCT ov.visit_id) as total_visits_today,
        COUNT(DISTINCT pd.department_name) as total_departments,
        COUNT(DISTINCT p.patient_id) as total_patients,
        json_agg(DISTINCT pd.department_name) as departments
      FROM preferred_departments pd
      LEFT JOIN casesheets cs 
        ON pd.casesheet_id = cs.casesheet_id 
        AND pd.hospital_id = cs.hospital_id
      LEFT JOIN patients p ON pd.patient_id = p.patient_id
      LEFT JOIN opd_visits ov 
        ON cs.casesheet_id = ov.case_sheet_id 
        AND cs.patient_id = ov.patient_id
        AND ov.visit_date >= $1 
        AND ov.visit_date <= $2
      WHERE pd.employee_id = $3 
        AND pd.hospital_id = $4
        AND cs.status = 'open'
        AND cs.is_opd = true
    `;

    const result = await pool.query(query, [
      startOfDay.toISOString(),
      endOfDay.toISOString(),
      parseInt(employee_id),
      parseInt(hospital_id)
    ]);

    const summary = result.rows[0] || {
      total_cases: 0,
      total_visits_today: 0,
      total_departments: 0,
      total_patients: 0,
      departments: []
    };

    return res.status(200).json({
      success: true,
      message: 'Employee casesheet summary retrieved successfully',
      data: summary
    });

  } catch (error) {
    console.error('Error fetching employee casesheet summary:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching summary',
      error: error.message
    });
  }
};
