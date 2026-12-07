import pool from '../../config/database.js';
import {
  checkOtSchedulingConflicts,
  recordBookingHistory,
} from '../../services/SurgeryModule/otScheduling.service.js';

// Main function to create surgery plan, schedule, and team in one transaction
export const createCompleteSurgery = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      // Surgery Plan fields
      order_id,
      patient_id,
      surgery_id,
      planned_surgery_date,
      estimated_duration_minutes,
      pre_op_instructions,
      post_op_instructions,
      complexity_level,
      
      // Surgery Schedule fields
      room_id,
      scheduled_start_time,
      scheduled_end_time,
      
      // Surgery Team fields
      team_members, // Array of { employee_id, is_primary, notes }
      
      // Created by (user ID from auth)
      created_by,
      hospital_id
    } = req.body;

    const resolvedHospitalId = parseInt(req.user?.hospital_id || hospital_id || 1, 10);
    
    // Validate required fields
    if (!order_id || !patient_id || !surgery_id || !created_by) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: order_id, patient_id, surgery_id, created_by'
      });
    }

    if (!scheduled_start_time || !scheduled_end_time) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Missing required schedule fields: scheduled_start_time, scheduled_end_time'
      });
    }

    if (room_id) {
      await client.query('SELECT room_id FROM rooms WHERE room_id = $1 FOR UPDATE', [room_id]);
      const primaryMember = (team_members || []).find((m) => m.is_primary) || (team_members || [])[0];
      const staffIds = (team_members || []).map((m) => m.employee_id).filter(Boolean);
      const conflictReport = await checkOtSchedulingConflicts(client, {
        hospitalId: resolvedHospitalId,
        roomId: room_id,
        startTime: scheduled_start_time,
        endTime: scheduled_end_time,
        primarySurgeonId: primaryMember?.employee_id || null,
        supportingStaffIds: staffIds,
        surgeryId: surgery_id,
      });
      if (conflictReport.has_blocking_conflicts) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: conflictReport.conflicts[0]?.message || 'OT scheduling conflict detected',
          conflicts: conflictReport.conflicts,
        });
      }
    }
    
    // 1. Create Surgery Plan
    const planQuery = `
      INSERT INTO surgery_plan (
        hospital_id, order_id, patient_id, surgery_id, planned_surgery_date,
        estimated_duration_minutes, pre_op_instructions, post_op_instructions,
        complexity_level, created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING plan_id
    `;
    
    const planValues = [
      resolvedHospitalId, order_id, patient_id, surgery_id, planned_surgery_date || null,
      estimated_duration_minutes || null, pre_op_instructions || null,
      post_op_instructions || null, complexity_level || null, created_by
    ];
    
    const planResult = await client.query(planQuery, planValues);
    const plan_id = planResult.rows[0].plan_id;
    
    // 2. Create Surgery Schedule
    const scheduleQuery = `
      INSERT INTO surgery_schedule (
        hospital_id, order_id, patient_id, room_id, scheduled_start_time, scheduled_end_time,
        expected_duration_minutes, schedule_status, created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING schedule_id
    `;
    
    const scheduleValues = [
      resolvedHospitalId, order_id, patient_id, room_id || null, scheduled_start_time, scheduled_end_time,
      estimated_duration_minutes || null, 'Scheduled', created_by
    ];
    
    const scheduleResult = await client.query(scheduleQuery, scheduleValues);
    const schedule_id = scheduleResult.rows[0].schedule_id;
    
    // 3. Create Surgery Team assignments
    if (!team_members || !Array.isArray(team_members) || team_members.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'At least one team member is required'
      });
    }
    
    const teamInsertPromises = [];
    const teamMembersList = [];
    
    for (const member of team_members) {
      if (!member.employee_id) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Each team member must have employee_id'
        });
      }
      
      const teamQuery = `
        INSERT INTO surgery_team (
          schedule_id, order_id, patient_id, employee_id,
          is_primary, notes, created_by, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING team_id
      `;
      
      const teamValues = [
        schedule_id, order_id, patient_id, member.employee_id,
        member.is_primary || false, member.notes || null, created_by
      ];
      
      const teamResult = await client.query(teamQuery, teamValues);
      teamMembersList.push({
        team_id: teamResult.rows[0].team_id,
        employee_id: member.employee_id,
        is_primary: member.is_primary || false
      });
    }
    
    // 4. Update Surgery Order status to OT-Scheduled
    const updateOrderStatusQuery = `
      UPDATE surgery_orders
      SET status = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2
      WHERE order_id = $3
      RETURNING order_id, status
    `;
    
    const updateOrderStatusValues = ['OT-Scheduled', created_by, order_id];
    const orderStatusResult = await client.query(updateOrderStatusQuery, updateOrderStatusValues);
    
    if (orderStatusResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Surgery order not found'
      });
    }

    await recordBookingHistory(client, {
      hospitalId: resolvedHospitalId,
      scheduleId: schedule_id,
      orderId: order_id,
      actionType: 'CREATED',
      previousStatus: null,
      newStatus: 'Scheduled',
      newRoomId: room_id || null,
      newStartTime: scheduled_start_time,
      newEndTime: scheduled_end_time,
      reason: 'Scheduled via Surgery Plans',
      performedBy: parseInt(created_by, 10) || null,
    });
    
    // Commit transaction
    await client.query('COMMIT');
    
    // Return success response with all created IDs
    res.status(201).json({
      success: true,
      message: 'Surgery plan, schedule, and team created successfully',
      data: {
        plan_id,
        schedule_id,
        order_status: orderStatusResult.rows[0].status,
        team_members: teamMembersList,
        surgery_details: {
          order_id,
          patient_id,
          surgery_id,
          scheduled_start_time,
          scheduled_end_time,
          room_id: room_id || null
        }
      }
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating complete surgery:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get complete surgery details with joins
export const getCompleteSurgeryDetails = async (req, res) => {
  try {
    const { order_id } = req.params;
    
    const query = `
      SELECT 
        sp.*,
        ss.schedule_id, ss.room_id, ss.scheduled_start_time, ss.scheduled_end_time,
        ss.actual_start_time, ss.actual_end_time, ss.schedule_status,
        json_agg(json_build_object(
          'team_id', st.team_id,
          'employee_id', st.employee_id,
          'is_primary', st.is_primary,
          'notes', st.notes,
          'employee_name', CONCAT(e.first_name, ' ', e.last_name)
        )) as team_members
      FROM surgery_plan sp
      INNER JOIN surgery_schedule ss ON sp.order_id = ss.order_id
      LEFT JOIN surgery_team st ON ss.schedule_id = st.schedule_id
      LEFT JOIN employees e ON st.employee_id = e.employee_id
      WHERE sp.order_id = $1
      GROUP BY sp.plan_id, ss.schedule_id
    `;
    
    const result = await pool.query(query, [order_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Surgery not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error fetching surgery details:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Update surgery schedule status
export const updateScheduleStatus = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { schedule_id } = req.params;
    const { schedule_status, updated_by } = req.body;
    
    const validStatuses = ['Scheduled', 'In Progress', 'Completed', 'Cancelled', 'Rescheduled'];
    if (!validStatuses.includes(schedule_status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid schedule status'
      });
    }
    
    const query = `
      UPDATE surgery_schedule
      SET schedule_status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
      WHERE schedule_id = $3
      RETURNING *
    `;
    
    const result = await client.query(query, [schedule_status, updated_by, schedule_id]);
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Schedule status updated successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating schedule status:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Add team member to existing surgery
export const addTeamMember = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { schedule_id } = req.params;
    const { order_id, patient_id, employee_id, is_primary, notes, created_by } = req.body;
    
    if (!order_id || !patient_id || !employee_id || !created_by) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: order_id, patient_id, employee_id, created_by'
      });
    }
    
    const query = `
      INSERT INTO surgery_team (
        schedule_id, order_id, patient_id, employee_id,
        is_primary, notes, created_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING team_id
    `;
    
    const values = [
      schedule_id, order_id, patient_id, employee_id,
      is_primary || false, notes || null, created_by
    ];
    
    const result = await client.query(query, values);
    
    await client.query('COMMIT');
    
    res.status(201).json({
      success: true,
      message: 'Team member added successfully',
      data: { team_id: result.rows[0].team_id }
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding team member:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Remove team member
export const removeTeamMember = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { team_id } = req.params;
    
    const query = 'DELETE FROM surgery_team WHERE team_id = $1 RETURNING team_id';
    const result = await client.query(query, [team_id]);
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Team member not found'
      });
    }
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Team member removed successfully'
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error removing team member:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Update actual start and end times
export const updateActualTimes = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { schedule_id } = req.params;
    const { actual_start_time, actual_end_time, updated_by } = req.body;
    
    const query = `
      UPDATE surgery_schedule
      SET actual_start_time = COALESCE($1, actual_start_time),
          actual_end_time = COALESCE($2, actual_end_time),
          updated_by = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE schedule_id = $4
      RETURNING *
    `;
    
    const result = await client.query(query, [actual_start_time, actual_end_time, updated_by, schedule_id]);
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Actual times updated successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating actual times:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};