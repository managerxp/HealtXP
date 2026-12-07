import pool from '../../config/database.js'; 
// Create new pre-surgery vitals record
export const createPreSurgeryVitals = async (req, res) => {
  try {
    const {
      order_id,
      patient_id,
      vitas,
      additional_observations,
      recorded_by,
      is_ot_reshedule_required,
      reason_for_reschedule
    } = req.body;

    // Validation
    if (!order_id || !patient_id) {
      return res.status(400).json({
        success: false,
        message: 'order_id and patient_id are required'
      });
    }

    const query = `
      INSERT INTO pre_surgery_vitals (
        order_id, 
        patient_id, 
        vitas, 
        additional_observations, 
        recorded_by,
        is_ot_reshedule_required,
        reason_for_reschedule
      ) 
      VALUES ($1, $2, $3, $4, $5, $6, $7) 
      RETURNING *
    `;

    const values = [
      order_id,
      patient_id,
      vitas || {},
      additional_observations || {},
      recorded_by || null,
      is_ot_reshedule_required || false,
      reason_for_reschedule || null
    ];

    const result = await pool.query(query, values);
    
    // Update surgery order status based on reschedule requirement
    const newStatus = is_ot_reshedule_required ? 'Rescheduled' : 'In-Progress';
    const updateOrderQuery = `
      UPDATE surgery_orders 
      SET status = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2
      WHERE order_id = $3
      RETURNING *
    `;
    
    await pool.query(updateOrderQuery, [newStatus, recorded_by || null, order_id]);
    
    res.status(201).json({
      success: true,
      message: 'Pre-surgery vitals recorded successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating pre-surgery vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get all pre-surgery vitals records
export const getAllPreSurgeryVitals = async (req, res) => {
  try {
    const query = `
      SELECT 
        psv.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as recorded_by_first_name,
        e.last_name as recorded_by_last_name,
        ss.scheduled_date as surgery_date
      FROM pre_surgery_vitals psv
      LEFT JOIN patients p ON psv.patient_id = p.patient_id
      LEFT JOIN employees e ON psv.recorded_by = e.employee_id
      LEFT JOIN surgery_orders so ON psv.order_id = so.order_id
      LEFT JOIN scheduled_surgeries ss ON psv.patient_id = ss.patient_id AND so.surgery_id = ss.surgery_id
      ORDER BY psv.recorded_at DESC
    `;
    
    const result = await pool.query(query);
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching pre-surgery vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get single pre-surgery vitals record by ID
export const getPreSurgeryVitalsById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        psv.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as recorded_by_first_name,
        e.last_name as recorded_by_last_name,
        ss.scheduled_date as surgery_date,
        sm.surgery_type
      FROM pre_surgery_vitals psv
      LEFT JOIN patients p ON psv.patient_id = p.patient_id
      LEFT JOIN employees e ON psv.recorded_by = e.employee_id
      LEFT JOIN surgery_orders so ON psv.order_id = so.order_id
      LEFT JOIN scheduled_surgeries ss ON psv.patient_id = ss.patient_id AND so.surgery_id = ss.surgery_id
      LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
      WHERE psv.id = $1
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pre-surgery vitals record not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching pre-surgery vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get pre-surgery vitals by patient ID
export const getPreSurgeryVitalsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    
    const query = `
      SELECT 
        psv.*,
        e.first_name as recorded_by_first_name,
        e.last_name as recorded_by_last_name,
        ss.scheduled_date as surgery_date,
        sm.surgery_type
      FROM pre_surgery_vitals psv
      LEFT JOIN employees e ON psv.recorded_by = e.employee_id
      LEFT JOIN surgery_orders so ON psv.order_id = so.order_id
      LEFT JOIN scheduled_surgeries ss ON psv.patient_id = ss.patient_id AND so.surgery_id = ss.surgery_id
      LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
      WHERE psv.patient_id = $1
      ORDER BY psv.recorded_at DESC
    `;
    
    const result = await pool.query(query, [patientId]);
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching patient vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get pre-surgery vitals by order ID
export const getPreSurgeryVitalsByOrderId = async (req, res) => {
  try {
    const { orderId } = req.params;
    
    const query = `
      SELECT 
        psv.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as recorded_by_first_name,
        e.last_name as recorded_by_last_name
      FROM pre_surgery_vitals psv
      LEFT JOIN patients p ON psv.patient_id = p.patient_id
      LEFT JOIN employees e ON psv.recorded_by = e.employee_id
      WHERE psv.order_id = $1
      ORDER BY psv.recorded_at DESC
    `;
    
    const result = await pool.query(query, [orderId]);
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching order vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Update pre-surgery vitals record
export const updatePreSurgeryVitals = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      order_id,
      patient_id,
      vitas,
      additional_observations,
      recorded_by,
      is_ot_reshedule_required,
      reason_for_reschedule
    } = req.body;

    // Check if record exists
    const checkQuery = 'SELECT * FROM pre_surgery_vitals WHERE id = $1';
    const checkResult = await pool.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pre-surgery vitals record not found'
      });
    }

    const updateQuery = `
      UPDATE pre_surgery_vitals 
      SET 
        order_id = COALESCE($1, order_id),
        patient_id = COALESCE($2, patient_id),
        vitas = COALESCE($3, vitas),
        additional_observations = COALESCE($4, additional_observations),
        recorded_by = COALESCE($5, recorded_by),
        is_ot_reshedule_required = COALESCE($6, is_ot_reshedule_required),
        reason_for_reschedule = COALESCE($7, reason_for_reschedule)
      WHERE id = $8
      RETURNING *
    `;
    
    const values = [
      order_id,
      patient_id,
      vitas,
      additional_observations,
      recorded_by,
      is_ot_reshedule_required,
      reason_for_reschedule,
      id
    ];
    
    const result = await pool.query(updateQuery, values);
    
    res.status(200).json({
      success: true,
      message: 'Pre-surgery vitals updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating pre-surgery vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Delete pre-surgery vitals record
export const deletePreSurgeryVitals = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if record exists
    const checkQuery = 'SELECT * FROM pre_surgery_vitals WHERE id = $1';
    const checkResult = await pool.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Pre-surgery vitals record not found'
      });
    }
    
    const deleteQuery = 'DELETE FROM pre_surgery_vitals WHERE id = $1 RETURNING id';
    const result = await pool.query(deleteQuery, [id]);
    
    res.status(200).json({
      success: true,
      message: 'Pre-surgery vitals record deleted successfully',
      data: { id: result.rows[0].id }
    });
  } catch (error) {
    console.error('Error deleting pre-surgery vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Bulk delete pre-surgery vitals by patient ID
export const deletePreSurgeryVitalsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    
    const deleteQuery = 'DELETE FROM pre_surgery_vitals WHERE patient_id = $1 RETURNING id';
    const result = await pool.query(deleteQuery, [patientId]);
    
    res.status(200).json({
      success: true,
      message: `${result.rowCount} pre-surgery vitals record(s) deleted successfully`,
      data: { deleted_count: result.rowCount }
    });
  } catch (error) {
    console.error('Error deleting patient vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};