import pool from '../../config/database.js'; 

// ==================== CREATE ====================
export const createSurgeryExecution = async (req, res) => {
    try {
        const {
            schedule_id,
            order_id,
            patient_id,
            surgery_id,
            intra_op_observations,
            outcome = 'Successful',
            complications,
            post_op_plan,
            patient_status = 'Stable',
            notes,
            procedure_notes,
            surgon_notes,
            created_by
        } = req.body;

        // Validate required fields
        if (!schedule_id || !order_id || !patient_id || !surgery_id) {
            return res.status(400).json({
                success: false,
                message: 'schedule_id, order_id, patient_id, and surgery_id are required'
            });
        }

        const query = `
            INSERT INTO surgery_execution (
                schedule_id, order_id, patient_id, surgery_id,
                intra_op_observations, outcome, complications,
                post_op_plan, patient_status, notes,
                procedure_notes, surgon_notes, created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
            RETURNING *
        `;

        const values = [
            schedule_id, order_id, patient_id, surgery_id,
            intra_op_observations, outcome, complications,
            post_op_plan, patient_status, notes,
            procedure_notes, surgon_notes, created_by
        ];

        const result = await pool.query(query, values);
        
        // Update surgery order status to Completed
        const updateOrderQuery = `
            UPDATE surgery_orders 
            SET status = 'Completed', updated_at = CURRENT_TIMESTAMP
            WHERE order_id = $1
        `;
        await pool.query(updateOrderQuery, [order_id]);
        
        res.status(201).json({
            success: true,
            message: 'Surgery execution record created successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating surgery execution:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET ALL ====================
export const getAllSurgeryExecutions = async (req, res) => {
    try {
        const query = `
            SELECT 
                se.*,
                ss.scheduled_start_time,
                ss.scheduled_end_time,
                ss.schedule_status,
                so.order_id,
                p.patient_id,
                sm.surgery_name,
                e1.employee_id as created_by_id,
                e2.employee_id as updated_by_id
            FROM surgery_execution se
            LEFT JOIN surgery_schedule ss ON se.schedule_id = ss.schedule_id
            LEFT JOIN surgery_orders so ON se.order_id = so.order_id
            LEFT JOIN patients p ON se.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            LEFT JOIN employees e1 ON se.created_by = e1.employee_id
            LEFT JOIN employees e2 ON se.updated_by = e2.employee_id
            ORDER BY se.created_at DESC
        `;
        
        const result = await pool.query(query);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery executions:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET BY ID ====================
export const getSurgeryExecutionById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const query = `
            SELECT 
                se.*,
                ss.scheduled_start_time,
                ss.scheduled_end_time,
                ss.schedule_status,
                so.order_id,
                p.patient_id,
                sm.surgery_name,
                e1.employee_id as created_by_id,
                e2.employee_id as updated_by_id
            FROM surgery_execution se
            LEFT JOIN surgery_schedule ss ON se.schedule_id = ss.schedule_id
            LEFT JOIN surgery_orders so ON se.order_id = so.order_id
            LEFT JOIN patients p ON se.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            LEFT JOIN employees e1 ON se.created_by = e1.employee_id
            LEFT JOIN employees e2 ON se.updated_by = e2.employee_id
            WHERE se.execution_id = $1
        `;
        
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery execution record not found'
            });
        }
        
        res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching surgery execution:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== UPDATE ====================
export const updateSurgeryExecution = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            intra_op_observations,
            outcome,
            complications,
            post_op_plan,
            patient_status,
            notes,
            procedure_notes,
            surgon_notes,
            updated_by
        } = req.body;

        // Check if record exists
        const checkQuery = 'SELECT * FROM surgery_execution WHERE execution_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery execution record not found'
            });
        }

        const query = `
            UPDATE surgery_execution 
            SET 
                intra_op_observations = COALESCE($1, intra_op_observations),
                outcome = COALESCE($2, outcome),
                complications = COALESCE($3, complications),
                post_op_plan = COALESCE($4, post_op_plan),
                patient_status = COALESCE($5, patient_status),
                notes = COALESCE($6, notes),
                procedure_notes = COALESCE($7, procedure_notes),
                surgon_notes = COALESCE($8, surgon_notes),
                updated_by = $9,
                updated_at = CURRENT_TIMESTAMP
            WHERE execution_id = $10
            RETURNING *
        `;

        const values = [
            intra_op_observations,
            outcome,
            complications,
            post_op_plan,
            patient_status,
            notes,
            procedure_notes,
            surgon_notes,
            updated_by,
            id
        ];

        const result = await pool.query(query, values);
        
        res.status(200).json({
            success: true,
            message: 'Surgery execution record updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating surgery execution:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== DELETE ====================
export const deleteSurgeryExecution = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if record exists
        const checkQuery = 'SELECT * FROM surgery_execution WHERE execution_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery execution record not found'
            });
        }
        
        const query = 'DELETE FROM surgery_execution WHERE execution_id = $1 RETURNING execution_id';
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery execution record deleted successfully',
            data: { execution_id: result.rows[0]?.execution_id }
        });
    } catch (error) {
        console.error('Error deleting surgery execution:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET BY SCHEDULE ID ====================
export const getSurgeryExecutionsByScheduleId = async (req, res) => {
    try {
        const { scheduleId } = req.params;
        
        const query = `
            SELECT 
                se.*,
                ss.scheduled_start_time,
                ss.scheduled_end_time,
                p.patient_id,
                sm.surgery_name,
                e1.employee_id as created_by_id
            FROM surgery_execution se
            LEFT JOIN surgery_schedule ss ON se.schedule_id = ss.schedule_id
            LEFT JOIN patients p ON se.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            LEFT JOIN employees e1 ON se.created_by = e1.employee_id
            WHERE se.schedule_id = $1
            ORDER BY se.created_at DESC
        `;
        
        const result = await pool.query(query, [scheduleId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery executions by schedule:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET BY PATIENT ID ====================
export const getSurgeryExecutionsByPatientId = async (req, res) => {
    try {
        const { patientId } = req.params;
        
        const query = `
            SELECT 
                se.*,
                sm.surgery_name,
                ss.scheduled_start_time,
                ss.scheduled_end_time
            FROM surgery_execution se
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            LEFT JOIN surgery_schedule ss ON se.schedule_id = ss.schedule_id
            WHERE se.patient_id = $1
            ORDER BY se.created_at DESC
        `;
        
        const result = await pool.query(query, [patientId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery executions by patient:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET BY OUTCOME ====================
export const getSurgeryExecutionsByOutcome = async (req, res) => {
    try {
        const { outcome } = req.params;
        
        // Validate outcome
        const validOutcomes = ['Successful', 'Complicated', 'Failed'];
        if (!validOutcomes.includes(outcome)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid outcome. Must be Successful, Complicated, or Failed'
            });
        }
        
        const query = `
            SELECT 
                se.*,
                p.patient_name,
                sm.surgery_name
            FROM surgery_execution se
            LEFT JOIN patients p ON se.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            WHERE se.outcome = $1
            ORDER BY se.created_at DESC
        `;
        
        const result = await pool.query(query, [outcome]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery executions by outcome:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET BY PATIENT STATUS ====================
export const getSurgeryExecutionsByPatientStatus = async (req, res) => {
    try {
        const { status } = req.params;
        
        // Validate status
        const validStatuses = ['Stable', 'Critical', 'Deceased'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid patient status. Must be Stable, Critical, or Deceased'
            });
        }
        
        const query = `
            SELECT 
                se.*,
                p.patient_name,
                sm.surgery_name
            FROM surgery_execution se
            LEFT JOIN patients p ON se.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON se.surgery_id = sm.surgery_id
            WHERE se.patient_status = $1
            ORDER BY se.created_at DESC
        `;
        
        const result = await pool.query(query, [status]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery executions by patient status:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// ==================== GET STATISTICS ====================
export const getSurgeryExecutionStatistics = async (req, res) => {
    try {
        const query = `
            SELECT 
                COUNT(*) as total_executions,
                COUNT(DISTINCT patient_id) as unique_patients,
                COUNT(DISTINCT surgery_id) as unique_surgeries,
                SUM(CASE WHEN outcome = 'Successful' THEN 1 ELSE 0 END) as successful_count,
                SUM(CASE WHEN outcome = 'Complicated' THEN 1 ELSE 0 END) as complicated_count,
                SUM(CASE WHEN outcome = 'Failed' THEN 1 ELSE 0 END) as failed_count,
                SUM(CASE WHEN patient_status = 'Stable' THEN 1 ELSE 0 END) as stable_patients,
                SUM(CASE WHEN patient_status = 'Critical' THEN 1 ELSE 0 END) as critical_patients,
                SUM(CASE WHEN patient_status = 'Deceased' THEN 1 ELSE 0 END) as deceased_patients,
                ROUND(AVG(CASE WHEN outcome = 'Successful' THEN 100.0 ELSE 0 END), 2) as success_rate
            FROM surgery_execution
        `;
        
        const result = await pool.query(query);
        
        res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching surgery execution statistics:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};