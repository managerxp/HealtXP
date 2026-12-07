import pool from '../../config/database.js';

export const createMAR = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const {
      patient_id,
      casesheet_id,
      progress_id,
      start_date,
      end_date,
      medication_details,
      administered_by,
      remarks,
      is_fullfilled,
      tickets // New field to receive tickets from frontend
    } = req.body;

    // Validate required fields
    if (!patient_id || !start_date || !medication_details) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: patient_id, start_date, and medication_details are required'
      });
    }

    // Verify patient exists
    const patientCheck = await client.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // If casesheet_id provided, verify it exists
    if (casesheet_id) {
      const casesheetCheck = await client.query(
        'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
        [casesheet_id]
      );

      if (casesheetCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Casesheet not found'
        });
      }
    }

    // If progress_id provided, verify it exists
    if (progress_id) {
      const progressCheck = await client.query(
        'SELECT progress_id FROM patient_daily_progress_notes WHERE progress_id = $1',
        [progress_id]
      );

      if (progressCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Progress note not found'
        });
      }
    }

    // If administered_by provided, verify employee exists
    if (administered_by) {
      const employeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [administered_by]
      );

      if (employeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Employee not found'
        });
      }
    }

    // Insert MAR record
    const insertQuery = `
      INSERT INTO medication_administration_record (
        patient_id,
        casesheet_id,
        progress_id,
        start_date,
        end_date,
        medication_details,
        administered_by,
        remarks,
        is_fullfilled
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      patient_id,
      casesheet_id || null,
      progress_id || null,
      start_date,
      end_date || null,
      typeof medication_details === 'object' ? JSON.stringify(medication_details) : medication_details,
      administered_by || null,
      remarks || null,
      is_fullfilled ?? false
    ];

    const result = await client.query(insertQuery, values);
    
    // Parse medication_details if it's a string
    const marRecord = result.rows[0];
    if (marRecord.medication_details && typeof marRecord.medication_details === 'string') {
      try {
        marRecord.medication_details = JSON.parse(marRecord.medication_details);
      } catch (e) {
        // Leave as string if parsing fails
      }
    }
    
    // Create tickets if provided
    const createdTickets = [];
    if (tickets) {
      // Create pickup ticket if provided
      if (tickets.pickup_ticket) {
        try {
          const pickupTicketId = await createTicketWithStages(
            client, 
            tickets.pickup_ticket, 
            marRecord.mar_id,
            administered_by || 1
          );
          createdTickets.push({
            type: 'pickup_ticket',
            ticket_id: pickupTicketId,
            title: tickets.pickup_ticket.title
          });
        } catch (error) {
          console.error('Error creating pickup ticket:', error);
        }
      }
      
      // Create administration ticket if provided
      if (tickets.administration_ticket) {
        try {
          const adminTicketId = await createTicketWithStages(
            client, 
            tickets.administration_ticket, 
            marRecord.mar_id,
            administered_by || 1
          );
          createdTickets.push({
            type: 'administration_ticket',
            ticket_id: adminTicketId,
            title: tickets.administration_ticket.title
          });
        } catch (error) {
          console.error('Error creating administration ticket:', error);
        }
      }
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Medication Administration Record created successfully',
      data: {
        ...marRecord,
        tickets_created: createdTickets.length,
        tickets: createdTickets
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating MAR:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create Medication Administration Record',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Helper function to create ticket with stages
const createTicketWithStages = async (client, ticketData, marId, createdBy) => {
  try {
    // Add MAR ID to logs
    const logs = {
      ...(ticketData.logs || {}),
      mar_id: marId,
      created_at: new Date().toISOString()
    };
    
    // Calculate number of stages
    const noOfStages = ticketData.stages ? ticketData.stages.length : 0;
    
    // Insert ticket
    const ticketQuery = `
      INSERT INTO task_tickets (
        title,
        description,
        ticket_type,
        status,
        priority,
        assigned_role,
        no_of_stages,
        assigned_to,
        created_by,
        logs,
        is_role,
        updated_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING ticket_id
    `;
    
    const ticketValues = [
      ticketData.title,
      ticketData.description || '',
      ticketData.ticket_type || 'MAR_RELATED',
      ticketData.status || 'OPEN',
      ticketData.priority || 'S2',
      ticketData.assigned_role || null,
      noOfStages,
      ticketData.assigned_to || null,
      createdBy,
      JSON.stringify(logs),
      ticketData.is_role ?? true,
      createdBy
    ];
    
    const ticketResult = await client.query(ticketQuery, ticketValues);
    const ticketId = ticketResult.rows[0].ticket_id;
    
    // Create stages if provided
    if (ticketData.stages && ticketData.stages.length > 0) {
      for (const stage of ticketData.stages) {
        const stageTime = stage.stage_time || stage.scheduled_time || null;
        const stageLogs = {
          created_at: new Date().toISOString(),
          order: stage.order,
          stage_time: stageTime,
          assigned_role: stage.assigned_role || null,
          estimated_duration: stage.estimated_duration || 0,
          ...(stage.logs || {})
        };
        
        const stageQuery = `
          INSERT INTO ticket_stages (
            ticket_id,
            stage_name,
            status,
            stage_time,
            remarks,
            changed_by,
            logs
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `;
        
        const stageValues = [
          ticketId,
          stage.stage_name,
          stage.status || 'PENDING',
          stageTime,
          stage.remarks || '',
          createdBy,
          JSON.stringify(stageLogs)
        ];
        
        await client.query(stageQuery, stageValues);
      }
    }
    
    return ticketId;
    
  } catch (error) {
    console.error('Error creating ticket with stages:', error);
    throw error;
  }
};

// Get all Medication Administration Records
export const getAllMAR = async (req, res) => {
  try {
    const {
      patient_id,
      casesheet_id,
      progress_id,
      is_fullfilled,
      start_date,
      end_date,
      limit = 100,
      offset = 0
    } = req.query;

    let query = `
      SELECT 
        mar.mar_id,
        mar.patient_id,
        mar.casesheet_id,
        mar.progress_id,
        mar.start_date,
        mar.end_date,
        mar.medication_details,
        mar.administered_by,
        mar.remarks,
        mar.is_fullfilled,
        mar.created_at,
        p.first_name || ' ' || p.last_name AS patient_name,
        e.first_name || ' ' || e.last_name AS administered_by_name,
        e.designation AS administered_by_designation
      FROM medication_administration_record mar
      LEFT JOIN patients p ON mar.patient_id = p.patient_id
      LEFT JOIN employees e ON mar.administered_by = e.employee_id
      WHERE 1=1
    `;

    const values = [];
    let paramCount = 1;

    // Add filters
    if (patient_id) {
      query += ` AND mar.patient_id = $${paramCount}`;
      values.push(patient_id);
      paramCount++;
    }

    if (casesheet_id) {
      query += ` AND mar.casesheet_id = $${paramCount}`;
      values.push(casesheet_id);
      paramCount++;
    }

    if (progress_id) {
      query += ` AND mar.progress_id = $${paramCount}`;
      values.push(progress_id);
      paramCount++;
    }

    if (is_fullfilled !== undefined) {
      query += ` AND mar.is_fullfilled = $${paramCount}`;
      values.push(is_fullfilled === 'true' || is_fullfilled === true);
      paramCount++;
    }

    if (start_date) {
      query += ` AND mar.start_date >= $${paramCount}`;
      values.push(start_date);
      paramCount++;
    }

    if (end_date) {
      query += ` AND mar.end_date <= $${paramCount}`;
      values.push(end_date);
      paramCount++;
    }

    query += ` ORDER BY mar.created_at DESC`;

    // Add pagination
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(query, values);

    // Parse medication_details for each record
    const records = result.rows.map(record => {
      if (record.medication_details && typeof record.medication_details === 'string') {
        try {
          record.medication_details = JSON.parse(record.medication_details);
        } catch (e) {
          // Leave as string if parsing fails
        }
      }
      return record;
    });

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total
      FROM medication_administration_record mar
      WHERE 1=1
    `;
    const countValues = [];
    let countParamCount = 1;

    if (patient_id) {
      countQuery += ` AND mar.patient_id = $${countParamCount}`;
      countValues.push(patient_id);
      countParamCount++;
    }

    if (casesheet_id) {
      countQuery += ` AND mar.casesheet_id = $${countParamCount}`;
      countValues.push(casesheet_id);
      countParamCount++;
    }

    if (progress_id) {
      countQuery += ` AND mar.progress_id = $${countParamCount}`;
      countValues.push(progress_id);
      countParamCount++;
    }

    if (is_fullfilled !== undefined) {
      countQuery += ` AND mar.is_fullfilled = $${countParamCount}`;
      countValues.push(is_fullfilled === 'true' || is_fullfilled === true);
      countParamCount++;
    }

    if (start_date) {
      countQuery += ` AND mar.start_date >= $${countParamCount}`;
      countValues.push(start_date);
      countParamCount++;
    }

    if (end_date) {
      countQuery += ` AND mar.end_date <= $${countParamCount}`;
      countValues.push(end_date);
      countParamCount++;
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].total);

    res.status(200).json({
      success: true,
      message: 'Medication Administration Records retrieved successfully',
      data: records,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        totalPages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching MAR records:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve Medication Administration Records',
      error: error.message
    });
  }
};

// Get Medication Administration Record by ID
export const getMARById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'MAR ID is required'
      });
    }

    const query = `
      SELECT 
        mar.mar_id,
        mar.patient_id,
        mar.casesheet_id,
        mar.progress_id,
        mar.start_date,
        mar.end_date,
        mar.medication_details,
        mar.administered_by,
        mar.remarks,
        mar.is_fullfilled,
        mar.created_at,
        p.first_name || ' ' || p.last_name AS patient_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        e.first_name || ' ' || e.last_name AS administered_by_name,
        e.designation AS administered_by_designation,
        e.department AS administered_by_department
      FROM medication_administration_record mar
      LEFT JOIN patients p ON mar.patient_id = p.patient_id
      LEFT JOIN employees e ON mar.administered_by = e.employee_id
      WHERE mar.mar_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Medication Administration Record not found'
      });
    }

    const marRecord = result.rows[0];

    // Parse medication_details if it's a string
    if (marRecord.medication_details && typeof marRecord.medication_details === 'string') {
      try {
        marRecord.medication_details = JSON.parse(marRecord.medication_details);
      } catch (e) {
        // Leave as string if parsing fails
      }
    }

    res.status(200).json({
      success: true,
      message: 'Medication Administration Record retrieved successfully',
      data: marRecord
    });

  } catch (error) {
    console.error('Error fetching MAR record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve Medication Administration Record',
      error: error.message
    });
  }
};
