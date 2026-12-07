import pool from '../../config/database.js';

// Create a new ticket with stages
export const createTicket = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      title,
      description,
      priority = 'S1',
      assigned_role,
      no_of_stages,
      assigned_to,
      turnaround_time_duration,
      created_by,
      is_role = false,
      stages // Array of stage objects with stage_name and status
    } = req.body;

    // Validate required fields
    if (!title || !created_by) {
      return res.status(400).json({ error: 'Title and created_by are required' });
    }

    // Create the main ticket
    const ticketQuery = `
      INSERT INTO task_tickets 
      (title, description, status, priority, assigned_role, no_of_stages, 
       assigned_to, turnaround_time_duration, created_by, is_role, logs)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;

    const logs = JSON.stringify([{
      action: 'CREATED',
      timestamp: new Date(),
      performed_by: created_by,
      changes: { title, description, priority, no_of_stages }
    }]);

    const ticketValues = [
      title,
      description || null,
      'OPEN',
      priority,
      assigned_role || null,
      no_of_stages || 0,
      assigned_to || null,
      turnaround_time_duration || null,
      created_by,
      is_role,
      logs
    ];

    const ticketResult = await client.query(ticketQuery, ticketValues);
    const newTicket = ticketResult.rows[0];

    // Create stages if provided
    if (stages && stages.length > 0) {
      for (const stage of stages) {
        const stageQuery = `
          INSERT INTO ticket_stages 
          (ticket_id, stage_name, status, remarks, changed_by, logs)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
        `;

        const stageLogs = JSON.stringify([{
          action: 'CREATED',
          timestamp: new Date(),
          performed_by: created_by,
          stage_name: stage.stage_name
        }]);

        const stageValues = [
          newTicket.ticket_id,
          stage.stage_name,
          stage.status || 'PENDING',
          stage.remarks || null,
          created_by,
          stageLogs
        ];

        await client.query(stageQuery, stageValues);
      }
    }

    // Fetch complete ticket with its stages
    const completeTicketQuery = `
      SELECT 
        t.*,
        json_agg(
          json_build_object(
            'stage_id', s.stage_id,
            'stage_name', s.stage_name,
            'status', s.status,
            'remarks', s.remarks,
            'changed_by', s.changed_by,
            'changed_at', s.changed_at,
            'logs', s.logs
          ) ORDER BY s.stage_id
        ) as stages
      FROM task_tickets t
      LEFT JOIN ticket_stages s ON t.ticket_id = s.ticket_id
      WHERE t.ticket_id = $1
      GROUP BY t.ticket_id
    `;

    const completeResult = await client.query(completeTicketQuery, [newTicket.ticket_id]);
    
    await client.query('COMMIT');
    
    res.status(201).json({
      success: true,
      message: 'Ticket created successfully',
      data: completeResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

// Get all tickets with their stages
export const getAllTickets = async (req, res) => {
  try {
    const { 
      status, 
      priority, 
      assigned_to, 
      created_by,
      page = 1, 
      limit = 10,
      sort_by = 'created_at',
      sort_order = 'DESC'
    } = req.query;

    const offset = (page - 1) * limit;
    
    // Build filter conditions
    const filters = [];
    const values = [];
    let paramIndex = 1;

    if (status) {
      filters.push(`t.status = $${paramIndex++}`);
      values.push(status);
    }
    if (priority) {
      filters.push(`t.priority = $${paramIndex++}`);
      values.push(priority);
    }
    if (assigned_to) {
      filters.push(`t.assigned_to = $${paramIndex++}`);
      values.push(assigned_to);
    }
    if (created_by) {
      filters.push(`t.created_by = $${paramIndex++}`);
      values.push(created_by);
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) FROM task_tickets t
      ${whereClause}
    `;
    
    const countResult = await pool.query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated tickets with stages
    const query = `
      SELECT 
        t.*,
        COALESCE(
          json_agg(
            json_build_object(
              'stage_id', s.stage_id,
              'stage_name', s.stage_name,
              'status', s.status,
              'stage_time', s.stage_time,
              'remarks', s.remarks,
              'changed_by', s.changed_by,
              'changed_at', s.changed_at,
              'logs', s.logs
            ) ORDER BY s.stage_id
          ) FILTER (WHERE s.stage_id IS NOT NULL), '[]'
        ) as stages
      FROM task_tickets t
      LEFT JOIN ticket_stages s ON t.ticket_id = s.ticket_id
      ${whereClause}
      GROUP BY t.ticket_id
      ORDER BY t.${sort_by} ${sort_order}
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    values.push(parseInt(limit), parseInt(offset));
    const result = await pool.query(query, values);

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
    console.error('Error fetching tickets:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get MAR administration tickets
export const getMarAdministrationTickets = async (req, res) => {
  try {
    const {
      status,
      priority,
      assigned_to,
      created_by,
      page = 1,
      limit = 10,
      sort_by = 'created_at',
      sort_order = 'DESC'
    } = req.query;

    const offset = (page - 1) * limit;

    const filters = ['t.ticket_type = $1'];
    const values = ['MAR_ADMINISTRATION'];
    let paramIndex = 2;

    if (status) {
      filters.push(`t.status = $${paramIndex++}`);
      values.push(status);
    }
    if (priority) {
      filters.push(`t.priority = $${paramIndex++}`);
      values.push(priority);
    }
    if (assigned_to) {
      filters.push(`t.assigned_to = $${paramIndex++}`);
      values.push(assigned_to);
    }
    if (created_by) {
      filters.push(`t.created_by = $${paramIndex++}`);
      values.push(created_by);
    }

    const whereClause = `WHERE ${filters.join(' AND ')}`;

    const countQuery = `
      SELECT COUNT(*) FROM task_tickets t
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, values);
    const total = parseInt(countResult.rows[0].count);

    const query = `
      SELECT
        t.*,
        mar_info.mar_details,
        COALESCE(
          json_agg(
            json_build_object(
              'stage_id', s.stage_id,
              'stage_name', s.stage_name,
              'status', s.status,
              'stage_time', s.stage_time,
              'remarks', s.remarks,
              'changed_by', s.changed_by,
              'changed_at', s.changed_at,
              'logs', s.logs
            ) ORDER BY s.stage_id
          ) FILTER (WHERE s.stage_id IS NOT NULL), '[]'
        ) as stages
      FROM task_tickets t
      LEFT JOIN LATERAL (
        SELECT jsonb_build_object(
          'mar_id', mar.mar_id,
          'patient_id', mar.patient_id,
          'casesheet_id', mar.casesheet_id,
          'progress_id', mar.progress_id,
          'start_date', mar.start_date,
          'end_date', mar.end_date,
          'medication_details', mar.medication_details,
          'administered_by', mar.administered_by,
          'administered_by_name', e.first_name || ' ' || e.last_name,
          'remarks', mar.remarks,
          'is_fullfilled', mar.is_fullfilled,
          'patient_name', p.first_name || ' ' || p.last_name,
          'mar_created_at', mar.created_at
        ) AS mar_details
        FROM medication_administration_record mar
        LEFT JOIN patients p ON p.patient_id = mar.patient_id
        LEFT JOIN employees e ON e.employee_id = mar.administered_by
        WHERE mar.mar_id = CASE
          WHEN COALESCE(t.logs->>'mar_id', '') ~ '^\\d+$' THEN (t.logs->>'mar_id')::INT
          ELSE NULL
        END
      ) mar_info ON TRUE
      LEFT JOIN ticket_stages s ON t.ticket_id = s.ticket_id
      ${whereClause}
      GROUP BY t.ticket_id
      , mar_info.mar_details
      ORDER BY t.${sort_by} ${sort_order}
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    values.push(parseInt(limit), parseInt(offset));
    const result = await pool.query(query, values);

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
    console.error('Error fetching MAR administration tickets:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Get single ticket by ID
export const getTicketById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        t.*,
        COALESCE(
          json_agg(
            json_build_object(
              'stage_id', s.stage_id,
              'stage_name', s.stage_name,
              'status', s.status,
              'remarks', s.remarks,
              'changed_by', s.changed_by,
              'changed_at', s.changed_at,
              'logs', s.logs
            ) ORDER BY s.stage_id
          ) FILTER (WHERE s.stage_id IS NOT NULL), '[]'
        ) as stages
      FROM task_tickets t
      LEFT JOIN ticket_stages s ON t.ticket_id = s.ticket_id
      WHERE t.ticket_id = $1
      GROUP BY t.ticket_id
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Update ticket
export const updateTicket = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      title,
      description,
      status,
      priority,
      assigned_role,
      assigned_to,
      turnaround_time_duration,
      is_role,
      updated_by,
      stages // Optional: update stages if provided
    } = req.body;

    // Check if ticket exists
    const checkQuery = 'SELECT * FROM task_tickets WHERE ticket_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const existingTicket = checkResult.rows[0];

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (title) {
      updates.push(`title = $${paramIndex++}`);
      values.push(title);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramIndex++}`);
      values.push(description);
    }
    if (status) {
      updates.push(`status = $${paramIndex++}`);
      values.push(status);
    }
    if (priority) {
      updates.push(`priority = $${paramIndex++}`);
      values.push(priority);
    }
    if (assigned_role !== undefined) {
      updates.push(`assigned_role = $${paramIndex++}`);
      values.push(assigned_role);
    }
    if (assigned_to !== undefined) {
      updates.push(`assigned_to = $${paramIndex++}`);
      values.push(assigned_to);
    }
    if (turnaround_time_duration !== undefined) {
      updates.push(`turnaround_time_duration = $${paramIndex++}`);
      values.push(turnaround_time_duration);
    }
    if (is_role !== undefined) {
      updates.push(`is_role = $${paramIndex++}`);
      values.push(is_role);
    }

    // Add logs for changes
    const changes = {};
    for (const [key, value] of Object.entries(req.body)) {
      if (existingTicket[key] !== value && !['stages', 'updated_by'].includes(key)) {
        changes[key] = { from: existingTicket[key], to: value };
      }
    }

    if (Object.keys(changes).length > 0) {
      const newLog = {
        action: 'UPDATED',
        timestamp: new Date(),
        performed_by: updated_by,
        changes
      };

      const currentLogs = existingTicket.logs || [];
      const updatedLogs = JSON.stringify([...currentLogs, newLog]);
      updates.push(`logs = $${paramIndex++}`);
      values.push(updatedLogs);
    }

    updates.push(`updated_by = $${paramIndex++}`);
    values.push(updated_by || existingTicket.created_by);
    
    updates.push(`updated_at = CURRENT_TIMESTAMP`);

    values.push(id);

    // Update ticket
    const updateQuery = `
      UPDATE task_tickets 
      SET ${updates.join(', ')}
      WHERE ticket_id = $${paramIndex}
      RETURNING *
    `;

    const updateResult = await client.query(updateQuery, values);

    // Update stages if provided
    if (stages && stages.length > 0) {
      // Delete existing stages
      await client.query('DELETE FROM ticket_stages WHERE ticket_id = $1', [id]);

      // Insert new stages
      for (const stage of stages) {
        const stageQuery = `
          INSERT INTO ticket_stages 
          (ticket_id, stage_name, status, remarks, changed_by, logs)
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
        `;

        const stageLogs = JSON.stringify([{
          action: 'UPDATED',
          timestamp: new Date(),
          performed_by: updated_by,
          stage_name: stage.stage_name
        }]);

        const stageValues = [
          id,
          stage.stage_name,
          stage.status || 'PENDING',
          stage.remarks || null,
          updated_by,
          stageLogs
        ];

        await client.query(stageQuery, stageValues);
      }
    }

    // Fetch updated ticket with stages
    const completeQuery = `
      SELECT 
        t.*,
        json_agg(
          json_build_object(
            'stage_id', s.stage_id,
            'stage_name', s.stage_name,
            'status', s.status,
            'remarks', s.remarks,
            'changed_by', s.changed_by,
            'changed_at', s.changed_at,
            'logs', s.logs
          ) ORDER BY s.stage_id
        ) as stages
      FROM task_tickets t
      LEFT JOIN ticket_stages s ON t.ticket_id = s.ticket_id
      WHERE t.ticket_id = $1
      GROUP BY t.ticket_id
    `;

    const completeResult = await client.query(completeQuery, [id]);

    await client.query('COMMIT');

    res.json({
      success: true,
      message: 'Ticket updated successfully',
      data: completeResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

// Delete ticket (soft delete by changing status or hard delete)
export const deleteTicket = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { hard_delete = false, deleted_by } = req.body;

    // Check if ticket exists
    const checkQuery = 'SELECT * FROM task_tickets WHERE ticket_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    if (hard_delete) {
      // Hard delete - permanently remove from database
      await client.query('DELETE FROM ticket_stages WHERE ticket_id = $1', [id]);
      await client.query('DELETE FROM task_tickets WHERE ticket_id = $1', [id]);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Ticket permanently deleted'
      });
    } else {
      // Soft delete - update status to DELETED and add log
      const logs = checkResult.rows[0].logs || [];
      const newLog = {
        action: 'DELETED',
        timestamp: new Date(),
        performed_by: deleted_by || null
      };

      const updateQuery = `
        UPDATE task_tickets 
        SET status = 'DELETED', 
            logs = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE ticket_id = $2
        RETURNING *
      `;

      await client.query(updateQuery, [JSON.stringify([...logs, newLog]), id]);
      
      await client.query('COMMIT');
      
      res.json({
        success: true,
        message: 'Ticket soft deleted successfully'
      });
    }

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  } finally {
    client.release();
  }
};

// Add stage to existing ticket
export const addStage = async (req, res) => {
  try {
    const { ticket_id } = req.params;
    const { stage_name, status, remarks, changed_by } = req.body;

    // Check if ticket exists
    const ticketCheck = await pool.query(
      'SELECT * FROM task_tickets WHERE ticket_id = $1',
      [ticket_id]
    );

    if (ticketCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const logs = JSON.stringify([{
      action: 'STAGE_ADDED',
      timestamp: new Date(),
      performed_by: changed_by,
      stage_name
    }]);

    const query = `
      INSERT INTO ticket_stages 
      (ticket_id, stage_name, status, remarks, changed_by, logs)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      ticket_id,
      stage_name,
      status || 'PENDING',
      remarks || null,
      changed_by,
      logs
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      success: true,
      message: 'Stage added successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error adding stage:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Mark ticket stage as COMPLETED
export const markStageAsCompleted = async (req, res) => {
  try {
    const { stage_id } = req.params;
    // TODO: Get emp_id from auth context later
    const emp_id = req.body.emp_id || 2; // Default to 2 for now

    // Validate required stage_id
    if (!stage_id) {
      return res.status(400).json({ error: 'stage_id is required' });
    }

    // Check if stage exists
    const stageCheck = await pool.query(
      'SELECT * FROM ticket_stages WHERE stage_id = $1',
      [stage_id]
    );

    if (stageCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Stage not found' });
    }

    const existingStage = stageCheck.rows[0];

    // Create log entry
    const newLog = {
      action: 'COMPLETED',
      timestamp: new Date(),
      performed_by: emp_id,
      previous_status: existingStage.status
    };

    // Parse logs - they're stored as JSON string in database
    let currentLogs = [];
    if (existingStage.logs) {
      if (typeof existingStage.logs === 'string') {
        currentLogs = JSON.parse(existingStage.logs);
      } else if (Array.isArray(existingStage.logs)) {
        currentLogs = existingStage.logs;
      }
    }
    const updatedLogs = JSON.stringify([...currentLogs, newLog]);

    // Update stage status to COMPLETED
    const query = `
      UPDATE ticket_stages 
      SET status = 'COMPLETED',
          changed_by = $1,
          logs = $2,
          changed_at = CURRENT_TIMESTAMP
      WHERE stage_id = $3
      RETURNING *
    `;

    const result = await pool.query(query, [emp_id, updatedLogs, stage_id]);

    res.json({
      success: true,
      message: 'Stage marked as COMPLETED successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error marking stage as completed:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Close a ticket by ticket_id
export const closeTicket = async (req, res) => {
  try {
    const { ticket_id } = req.params;
    // TODO: Get emp_id from auth context later
    const emp_id = req.body.emp_id || 2; // Default to 2 for now

    // Validate required ticket_id
    if (!ticket_id) {
      return res.status(400).json({ error: 'ticket_id is required' });
    }

    // Check if ticket exists
    const ticketCheck = await pool.query(
      'SELECT * FROM task_tickets WHERE ticket_id = $1',
      [ticket_id]
    );

    if (ticketCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const existingTicket = ticketCheck.rows[0];

    // Create log entry
    const newLog = {
      action: 'CLOSED',
      timestamp: new Date(),
      performed_by: emp_id,
      previous_status: existingTicket.status
    };

    // Parse logs - they're stored as JSON string in database
    let currentLogs = [];
    if (existingTicket.logs) {
      if (typeof existingTicket.logs === 'string') {
        currentLogs = JSON.parse(existingTicket.logs);
      } else if (Array.isArray(existingTicket.logs)) {
        currentLogs = existingTicket.logs;
      }
    }
    const updatedLogs = JSON.stringify([...currentLogs, newLog]);

    // Update ticket status to CLOSED
    const query = `
      UPDATE task_tickets 
      SET status = 'CLOSED',
          updated_by = $1,
          logs = $2,
          updated_at = CURRENT_TIMESTAMP
      WHERE ticket_id = $3
      RETURNING *
    `;

    const result = await pool.query(query, [emp_id, updatedLogs, ticket_id]);

    res.json({
      success: true,
      message: 'Ticket closed successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error closing ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
