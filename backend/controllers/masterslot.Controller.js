import pool from '../config/database.js'

// Create new appointment slots with multiple time slots in one row
export const createSlots = async (req, res) => {
  const { emp_id, date, start_time, end_time, gap_minutes = 15, total_slots = 1, reserved_slots = 0, time_slots = [] } = req.body;

  try {
    // Validate required fields
    if (!emp_id || !date || !start_time || !end_time) {
      return res.status(400).json({
        success: false,
        message: 'emp_id, date, start_time, and end_time are required'
      });
    }

    // Validate total_slots
    if (total_slots <= 0) {
      return res.status(400).json({
        success: false,
        message: 'total_slots must be greater than 0'
      });
    }

    // Validate reserved_slots doesn't exceed total_slots
    if (reserved_slots > total_slots) {
      return res.status(400).json({
        success: false,
        message: 'reserved_slots cannot exceed total_slots'
      });
    }

    // Check if employee exists
    const employeeCheck = await pool.query(
      'SELECT employee_id FROM employees WHERE employee_id = $1',
      [emp_id]
    );

    if (employeeCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    // Check if slot already exists for this doctor and date
    const existingSlotCheck = await pool.query(
      'SELECT slot_id FROM master_appointment_slots WHERE emp_id = $1 AND date = $2',
      [emp_id, date]
    );

    if (existingSlotCheck.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Slot already exists for this doctor on the selected date'
      });
    }

    // Generate individual time slots or use provided ones
    let finalTimeSlots;
    if (time_slots && time_slots.length > 0) {
      // Use provided time slots with reservation status
      finalTimeSlots = time_slots.map((slot, index) => ({
        slot_number: index + 1,
        start_time: slot.start_time,
        end_time: slot.end_time,
        slot_type: slot.slot_type || 'OPD',
        is_available: true,
        is_reserved: slot.is_reserved || false
      }));
    } else {
      // Generate time slots automatically
      finalTimeSlots = generateTimeSlots(start_time, end_time, gap_minutes, total_slots);
    }
    
    // Validate if we have the correct number of slots
    if (finalTimeSlots.length < total_slots) {
      return res.status(400).json({
        success: false,
        message: `Cannot generate ${total_slots} slots with the given time range. Maximum possible: ${finalTimeSlots.length}`
      });
    }

    // Calculate reserved_slots based on individual slot reservations
    const calculatedReservedSlots = finalTimeSlots.filter(slot => slot.is_reserved).length;

    // Take only the required number of slots
    const selectedTimeSlots = finalTimeSlots.slice(0, total_slots);

    // Insert single row with all time slots as JSON
    const result = await pool.query(
      `INSERT INTO master_appointment_slots 
       (emp_id, date, total_slots, reserved_slots, time_slots)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [emp_id, date, total_slots, calculatedReservedSlots, JSON.stringify(selectedTimeSlots)]
    );

    res.status(201).json({
      success: true,
      message: 'Slots created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error creating slots:', error);
    
    // Handle duplicate slot error
    if (error.code === '23505') { // unique_violation
      return res.status(400).json({
        success: false,
        message: 'Slot already exists for this doctor on the selected date'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get all slots with filtering options
export const getSlots = async (req, res) => {
  const { emp_id, date, start_date, end_date, available_only } = req.query;

  try {
    let query = `
      SELECT 
        s.slot_id, 
        s.emp_id, 
        s.date,  
        s.total_slots,
        s.reserved_slots,
        s.time_slots,
        (s.total_slots - s.reserved_slots) as available_slots,
        s.created_at,
        s.updated_at,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation,
        e.specialization
      FROM master_appointment_slots s
      LEFT JOIN employees e ON s.emp_id = e.employee_id
      WHERE 1=1
    `;
    const params = [];
    let paramCount = 0;

    if (emp_id) {
      paramCount++;
      query += ` AND s.emp_id = $${paramCount}`;
      params.push(emp_id);
    }

    if (date) {
      paramCount++;
      query += ` AND s.date = $${paramCount}`;
      params.push(date);
    }

    if (start_date && end_date) {
      paramCount++;
      query += ` AND s.date BETWEEN $${paramCount} AND $${paramCount + 1}`;
      params.push(start_date, end_date);
      paramCount++;
    }

    if (available_only === 'true') {
      query += ` AND s.reserved_slots < s.total_slots`;
    }

    query += ' ORDER BY s.date, s.time_slots->0->>\'start_time\'';

    const result = await pool.query(query, params);

    // Parse time_slots JSON and add individual slot availability info
    const slotsWithParsedTimeSlots = result.rows.map(slot => {
      let timeSlots = [];
      try {
        timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;
      } catch (error) {
        console.error('Error parsing time_slots:', error);
        timeSlots = [];
      }

      // Calculate available slots based on individual slot reservations
      const availableSlots = timeSlots.filter(slot => !slot.is_reserved && slot.is_available).length;
      const reservedSlots = timeSlots.filter(slot => slot.is_reserved).length;

      return {
        ...slot,
        time_slots: timeSlots,
        available_slots: availableSlots,
        reserved_slots: reservedSlots
      };
    });

    res.json({
      success: true,
      data: slotsWithParsedTimeSlots,
      count: result.rows.length
    });

  } catch (error) {
    console.error('Error fetching slots:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get single slot by ID
export const getSlotById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
        s.*,
        (s.total_slots - s.reserved_slots) as available_slots,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation,
        e.specialization
       FROM master_appointment_slots s
       LEFT JOIN employees e ON s.emp_id = e.employee_id
       WHERE s.slot_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    const slot = result.rows[0];
    
    // Parse time_slots and calculate accurate counts
    let timeSlots = [];
    try {
      timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;
    } catch (error) {
      console.error('Error parsing time_slots:', error);
      timeSlots = [];
    }

    const availableSlots = timeSlots.filter(slot => !slot.is_reserved && slot.is_available).length;
    const reservedSlots = timeSlots.filter(slot => slot.is_reserved).length;

    const slotWithParsedTimeSlots = {
      ...slot,
      time_slots: timeSlots,
      available_slots: availableSlots,
      reserved_slots: reservedSlots
    };

    res.json({
      success: true,
      data: slotWithParsedTimeSlots
    });

  } catch (error) {
    console.error('Error fetching slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Update slot
export const updateSlot = async (req, res) => {
  const { id } = req.params;
  const { start_time, end_time, date, gap_minutes, total_slots, reserved_slots, time_slots } = req.body;

  try {
    // Check if slot exists
    const slotCheck = await pool.query(
      'SELECT * FROM master_appointment_slots WHERE slot_id = $1',
      [id]
    );

    if (slotCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    const currentSlot = slotCheck.rows[0];
    let finalTimeSlots = currentSlot.time_slots;
    let calculatedReservedSlots = currentSlot.reserved_slots;

    // If time_slots are provided, use them directly
    if (time_slots && Array.isArray(time_slots)) {
      finalTimeSlots = JSON.stringify(time_slots);
      calculatedReservedSlots = time_slots.filter(slot => slot.is_reserved).length;
    }
    // If time-related parameters change, regenerate time slots
    else if (start_time || end_time || gap_minutes || total_slots) {
      const currentTimeSlots = typeof currentSlot.time_slots === 'string' 
        ? JSON.parse(currentSlot.time_slots) 
        : currentSlot.time_slots;
      
      const newStartTime = start_time || currentTimeSlots[0]?.start_time;
      const newEndTime = end_time || currentTimeSlots[currentTimeSlots.length - 1]?.end_time;
      const newGapMinutes = gap_minutes !== undefined ? gap_minutes : currentSlot.gap_minutes;
      const newTotalSlots = total_slots !== undefined ? total_slots : currentSlot.total_slots;

      const generatedSlots = generateTimeSlots(newStartTime, newEndTime, newGapMinutes, newTotalSlots);
      
      if (generatedSlots.length < newTotalSlots) {
        return res.status(400).json({
          success: false,
          message: `Cannot generate ${newTotalSlots} slots with the given time range. Maximum possible: ${generatedSlots.length}`
        });
      }

      finalTimeSlots = JSON.stringify(generatedSlots.slice(0, newTotalSlots));
      calculatedReservedSlots = 0; // Reset reservations when regenerating slots
    }

    // If reserved_slots is provided but time_slots aren't, update individual slot reservations
    if (reserved_slots !== undefined && (!time_slots || !Array.isArray(time_slots))) {
      let currentTimeSlots = typeof finalTimeSlots === 'string' 
        ? JSON.parse(finalTimeSlots) 
        : finalTimeSlots;
      
      // Update reservation status based on the new reserved_slots count
      currentTimeSlots = currentTimeSlots.map((slot, index) => ({
        ...slot,
        is_reserved: index < reserved_slots
      }));
      
      finalTimeSlots = JSON.stringify(currentTimeSlots);
      calculatedReservedSlots = reserved_slots;
    }

    // Build dynamic update query
    const updates = [];
    const params = [];
    let paramCount = 1;

    if (date !== undefined) {
      updates.push(`date = $${paramCount}`);
      params.push(date);
      paramCount++;
    }

    if (gap_minutes !== undefined) {
      updates.push(`gap_minutes = $${paramCount}`);
      params.push(gap_minutes);
      paramCount++;
    }

    if (total_slots !== undefined) {
      updates.push(`total_slots = $${paramCount}`);
      params.push(total_slots);
      paramCount++;
    }

    // Always use calculated reserved_slots
    updates.push(`reserved_slots = $${paramCount}`);
    params.push(calculatedReservedSlots);
    paramCount++;

    // Always update time_slots
    updates.push(`time_slots = $${paramCount}`);
    params.push(finalTimeSlots);
    paramCount++;

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    params.push(id);

    const query = `
      UPDATE master_appointment_slots 
      SET ${updates.join(', ')}
      WHERE slot_id = $${paramCount}
      RETURNING *,
      (total_slots - reserved_slots) as available_slots
    `;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      message: 'Slot updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Delete slot
export const deleteSlot = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM master_appointment_slots WHERE slot_id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    res.json({
      success: true,
      message: 'Slot deleted successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error deleting slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Bulk delete slots
export const bulkDeleteSlots = async (req, res) => {
  const { slot_ids } = req.body;

  try {
    if (!slot_ids || !Array.isArray(slot_ids) || slot_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'slot_ids array is required'
      });
    }

    const result = await pool.query(
      'DELETE FROM master_appointment_slots WHERE slot_id = ANY($1) RETURNING *',
      [slot_ids]
    );

    res.json({
      success: true,
      message: `${result.rows.length} slots deleted successfully`,
      data: result.rows
    });

  } catch (error) {
    console.error('Error bulk deleting slots:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Reserve a specific time slot
export const reserveTimeSlot = async (req, res) => {
  const { id } = req.params;
  const { slot_number } = req.body;

  try {
    // Get current slot
    const slotResult = await pool.query(
      'SELECT * FROM master_appointment_slots WHERE slot_id = $1',
      [id]
    );

    if (slotResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    const slot = slotResult.rows[0];
    let timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;

    // Find the specific time slot
    const timeSlotIndex = timeSlots.findIndex(ts => ts.slot_number === slot_number);
    if (timeSlotIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Time slot not found'
      });
    }

    const timeSlot = timeSlots[timeSlotIndex];
    
    // Check if slot is already reserved or not available
    if (timeSlot.is_reserved) {
      return res.status(400).json({
        success: false,
        message: 'Time slot is already reserved'
      });
    }

    if (!timeSlot.is_available) {
      return res.status(400).json({
        success: false,
        message: 'Time slot is not available'
      });
    }

    // Reserve the time slot
    timeSlots[timeSlotIndex] = {
      ...timeSlot,
      is_reserved: true
    };

    // Update the slot with new time_slots and recalculate reserved_slots
    const reservedSlotsCount = timeSlots.filter(ts => ts.is_reserved).length;

    const result = await pool.query(
      `UPDATE master_appointment_slots 
       SET time_slots = $1,
           reserved_slots = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_id = $3
       RETURNING *,
       (total_slots - reserved_slots) as available_slots`,
      [JSON.stringify(timeSlots), reservedSlotsCount, id]
    );

    res.json({
      success: true,
      message: 'Time slot reserved successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error reserving time slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Release a specific time slot
export const releaseTimeSlot = async (req, res) => {
  const { id } = req.params;
  const { slot_number } = req.body;

  try {
    // Get current slot
    const slotResult = await pool.query(
      'SELECT * FROM master_appointment_slots WHERE slot_id = $1',
      [id]
    );

    if (slotResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    const slot = slotResult.rows[0];
    let timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;

    // Find the specific time slot
    const timeSlotIndex = timeSlots.findIndex(ts => ts.slot_number === slot_number);
    if (timeSlotIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Time slot not found'
      });
    }

    const timeSlot = timeSlots[timeSlotIndex];
    
    // Check if slot is actually reserved
    if (!timeSlot.is_reserved) {
      return res.status(400).json({
        success: false,
        message: 'Time slot is not reserved'
      });
    }

    // Release the time slot
    timeSlots[timeSlotIndex] = {
      ...timeSlot,
      is_reserved: false
    };

    // Update the slot with new time_slots and recalculate reserved_slots
    const reservedSlotsCount = timeSlots.filter(ts => ts.is_reserved).length;

    const result = await pool.query(
      `UPDATE master_appointment_slots 
       SET time_slots = $1,
           reserved_slots = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_id = $3
       RETURNING *,
       (total_slots - reserved_slots) as available_slots`,
      [JSON.stringify(timeSlots), reservedSlotsCount, id]
    );

    res.json({
      success: true,
      message: 'Time slot released successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error releasing time slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Book a specific time slot (mark as not available)
export const bookTimeSlot = async (req, res) => {
  const { id } = req.params;
  const { slot_number } = req.body;

  try {
    // Get current slot
    const slotResult = await pool.query(
      'SELECT * FROM master_appointment_slots WHERE slot_id = $1',
      [id]
    );

    if (slotResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Slot not found'
      });
    }

    const slot = slotResult.rows[0];
    let timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;

    // Find the specific time slot
    const timeSlotIndex = timeSlots.findIndex(ts => ts.slot_number === slot_number);
    if (timeSlotIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Time slot not found'
      });
    }

    const timeSlot = timeSlots[timeSlotIndex];
    
    // Check if slot is available
    if (!timeSlot.is_available || timeSlot.is_reserved) {
      return res.status(400).json({
        success: false,
        message: 'Time slot is not available for booking'
      });
    }

    // Book the time slot
    timeSlots[timeSlotIndex] = {
      ...timeSlot,
      is_available: false
    };

    const result = await pool.query(
      `UPDATE master_appointment_slots 
       SET time_slots = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE slot_id = $2
       RETURNING *,
       (total_slots - reserved_slots) as available_slots`,
      [JSON.stringify(timeSlots), id]
    );

    res.json({
      success: true,
      message: 'Time slot booked successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error booking time slot:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Helper function to generate individual time slots
function generateTimeSlots(startTime, endTime, gapMinutes, totalSlots) {
  const slots = [];
  const start = new Date(`2000-01-01T${startTime}`);
  const end = new Date(`2000-01-01T${endTime}`);
  
  let current = new Date(start);
  let slotCount = 0;
  
  while (current < end && slotCount < totalSlots) {
    const slotEnd = new Date(current.getTime() + gapMinutes * 60000);
    if (slotEnd > end) break;
    
    slots.push({
      slot_number: slotCount + 1,
      start_time: current.toTimeString().slice(0, 8),
      end_time: slotEnd.toTimeString().slice(0, 8),
      slot_type: 'OPD',
      is_available: true,
      is_reserved: false
    });
    
    current = slotEnd;
    slotCount++;
  }
  
  return slots;
}

// Get slots by employee ID
export const getSlotsByEmployeeId = async (req, res) => {
  const { emp_id } = req.params;
  const { date, start_date, end_date, available_only } = req.query;

  try {
    // Validate employee ID
    if (!emp_id) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required'
      });
    }

    // Check if employee exists
    const employeeCheck = await pool.query(
      'SELECT employee_id FROM employees WHERE employee_id = $1',
      [emp_id]
    );

    if (employeeCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    let query = `
      SELECT 
        s.slot_id, 
        s.emp_id, 
        s.date,  
        s.total_slots,
        s.reserved_slots,
        s.time_slots,
        (s.total_slots - s.reserved_slots) as available_slots,
        s.created_at,
        s.updated_at,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation,
        e.specialization
      FROM master_appointment_slots s
      LEFT JOIN employees e ON s.emp_id = e.employee_id
      WHERE s.emp_id = $1
    `;
    
    const params = [emp_id];
    let paramCount = 1;

    if (date) {
      paramCount++;
      query += ` AND s.date = $${paramCount}`;
      params.push(date);
    }

    if (start_date && end_date) {
      paramCount++;
      query += ` AND s.date BETWEEN $${paramCount} AND $${paramCount + 1}`;
      params.push(start_date, end_date);
      paramCount++;
    }

    if (available_only === 'true') {
      query += ` AND s.reserved_slots < s.total_slots`;
    }

    query += ' ORDER BY s.date DESC, s.created_at DESC';

    const result = await pool.query(query, params);

    // Parse time_slots JSON
    const slotsWithParsedTimeSlots = result.rows.map(slot => {
      let timeSlots = [];
      try {
        timeSlots = typeof slot.time_slots === 'string' ? JSON.parse(slot.time_slots) : slot.time_slots;
      } catch (error) {
        console.error('Error parsing time_slots:', error);
        timeSlots = [];
      }

      const availableSlots = timeSlots.filter(slot => !slot.is_reserved && slot.is_available).length;
      const reservedSlots = timeSlots.filter(slot => slot.is_reserved).length;

      return {
        ...slot,
        time_slots: timeSlots,
        available_slots: availableSlots,
        reserved_slots: reservedSlots
      };
    });

    res.json({
      success: true,
      data: slotsWithParsedTimeSlots,
      count: result.rows.length
    });

  } catch (error) {
    console.error('Error fetching slots by employee ID:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};