import pool from '../../config/database.js';

// Create a new surgery clearance
export const createSurgeryClearance = async (req, res) => {
    try {
        const {
            order_id,
            patient_id,
            clearance_type,
            ref_id,
            clearance_status = 'Pending',
            remarks,
            created_by
        } = req.body;

        // Validate required fields
        if (!order_id || !patient_id) {
            return res.status(400).json({
                success: false,
                message: 'order_id and patient_id are required fields'
            });
        }

        const query = `
            INSERT INTO surgery_clearance (
                order_id, patient_id, clearance_type, ref_id, clearance_status, 
                remarks, created_by, updated_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
        `;

        const values = [
            order_id,
            patient_id,
            clearance_type,
            ref_id,
            clearance_status,
            remarks,
            created_by,
            created_by // Setting updated_by same as created_by initially
        ];

        const result = await pool.query(query, values);
        
        res.status(201).json({
            success: true,
            message: 'Surgery clearance created successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating surgery clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get all surgery clearances with optional filters
export const getAllSurgeryClearances = async (req, res) => {
    try {
        const { patient_id, order_id, clearance_status, clearance_type } = req.query;
        
        let query = `
            SELECT 
                sc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                e.first_name as created_by_name,
                e2.first_name as updated_by_name
            FROM surgery_clearance sc
            LEFT JOIN patients p ON sc.patient_id = p.patient_id
            LEFT JOIN surgery_orders so ON sc.order_id = so.order_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            LEFT JOIN employees e2 ON sc.updated_by = e2.employee_id
            WHERE 1=1
        `;
        
        const values = [];
        let paramCounter = 1;
        
        // Add filters if provided
        if (patient_id) {
            query += ` AND sc.patient_id = $${paramCounter}`;
            values.push(patient_id);
            paramCounter++;
        }
        
        if (order_id) {
            query += ` AND sc.order_id = $${paramCounter}`;
            values.push(order_id);
            paramCounter++;
        }
        
        if (clearance_status) {
            query += ` AND sc.clearance_status = $${paramCounter}`;
            values.push(clearance_status);
            paramCounter++;
        }
        
        if (clearance_type) {
            query += ` AND sc.clearance_type = $${paramCounter}`;
            values.push(clearance_type);
            paramCounter++;
        }
        
        query += ` ORDER BY sc.created_at DESC`;
        
        const result = await pool.query(query, values);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get single surgery clearance by ID
export const getSurgeryClearanceById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const query = `
            SELECT 
                sc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.date_of_birth as patient_dob,
                so.surgery_date,
                so.surgery_type,
                e.first_name as created_by_name,
                e2.first_name as updated_by_name
            FROM surgery_clearance sc
            LEFT JOIN patients p ON sc.patient_id = p.patient_id
            LEFT JOIN surgery_orders so ON sc.order_id = so.order_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            LEFT JOIN employees e2 ON sc.updated_by = e2.employee_id
            WHERE sc.clearance_id = $1
        `;
        
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery clearance not found'
            });
        }
        
        res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching surgery clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update surgery clearance
export const updateSurgeryClearance = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            clearance_type,
            ref_id,
            clearance_status,
            remarks,
            updated_by
        } = req.body;
        
        // Check if clearance exists
        const checkQuery = 'SELECT * FROM surgery_clearance WHERE clearance_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery clearance not found'
            });
        }
        
        // Build dynamic update query
        const updates = [];
        const values = [];
        let paramCounter = 1;
        
        if (clearance_type !== undefined) {
            updates.push(`clearance_type = $${paramCounter}`);
            values.push(clearance_type);
            paramCounter++;
        }
        
        if (ref_id !== undefined) {
            updates.push(`ref_id = $${paramCounter}`);
            values.push(ref_id);
            paramCounter++;
        }
        
        if (clearance_status !== undefined) {
            updates.push(`clearance_status = $${paramCounter}`);
            values.push(clearance_status);
            paramCounter++;
        }
        
        if (remarks !== undefined) {
            updates.push(`remarks = $${paramCounter}`);
            values.push(remarks);
            paramCounter++;
        }
        
        if (updated_by !== undefined) {
            updates.push(`updated_by = $${paramCounter}`);
            values.push(updated_by);
            paramCounter++;
        }
        
        // Always update the updated_at timestamp
        updates.push(`updated_at = CURRENT_TIMESTAMP`);
        
        if (updates.length === 1) { // Only updated_at, no other fields
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }
        
        const query = `
            UPDATE surgery_clearance 
            SET ${updates.join(', ')}
            WHERE clearance_id = $${paramCounter}
            RETURNING *
        `;
        
        values.push(id);
        
        const result = await pool.query(query, values);
        
        res.status(200).json({
            success: true,
            message: 'Surgery clearance updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating surgery clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete surgery clearance
export const deleteSurgeryClearance = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if clearance exists
        const checkQuery = 'SELECT * FROM surgery_clearance WHERE clearance_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery clearance not found'
            });
        }
        
        const query = 'DELETE FROM surgery_clearance WHERE clearance_id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery clearance deleted successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error deleting surgery clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get clearances by patient ID
export const getClearancesByPatient = async (req, res) => {
    try {
        const { patientId } = req.params;
        
        const query = `
            SELECT 
                sc.*,
                so.surgery_date,
                so.surgery_type,
                e.first_name as created_by_name
            FROM surgery_clearance sc
            LEFT JOIN surgery_orders so ON sc.order_id = so.order_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            WHERE sc.patient_id = $1
            ORDER BY sc.created_at DESC
        `;
        
        const result = await pool.query(query, [patientId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching patient clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get clearances by order ID
export const getClearancesByOrder = async (req, res) => {
    try {
        const { orderId } = req.params;
        
        const query = `
            SELECT 
                sc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                e.first_name as created_by_name,
                e2.first_name as updated_by_name
            FROM surgery_clearance sc
            LEFT JOIN patients p ON sc.patient_id = p.patient_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            LEFT JOIN employees e2 ON sc.updated_by = e2.employee_id
            WHERE sc.order_id = $1
            ORDER BY sc.created_at DESC
        `;
        
        const result = await pool.query(query, [orderId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching order clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get clearances by clearance type
export const getClearancesByType = async (req, res) => {
    try {
        const { clearanceType } = req.params;
        
        const query = `
            SELECT 
                sc.*,
                 p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                so.surgery_date,
                e.first_name as created_by_name
            FROM surgery_clearance sc
            LEFT JOIN patients p ON sc.patient_id = p.patient_id
            LEFT JOIN surgery_orders so ON sc.order_id = so.order_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            WHERE sc.clearance_type = $1
            ORDER BY sc.created_at DESC
        `;
        
        const result = await pool.query(query, [clearanceType]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching clearances by type:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update clearance status only
export const updateClearanceStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { clearance_status, updated_by, remarks } = req.body;
        
        if (!clearance_status) {
            return res.status(400).json({
                success: false,
                message: 'clearance_status is required'
            });
        }
        
        // Validate status value
        const validStatuses = ['Pending', 'Cleared', 'Not Cleared'];
        if (!validStatuses.includes(clearance_status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid clearance_status. Must be Pending, Cleared, or Not Cleared'
            });
        }
        
        const query = `
            UPDATE surgery_clearance 
            SET clearance_status = $1, 
                updated_by = $2, 
                remarks = COALESCE($3, remarks),
                updated_at = CURRENT_TIMESTAMP
            WHERE clearance_id = $4
            RETURNING *
        `;
        
        const result = await pool.query(query, [clearance_status, updated_by, remarks, id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery clearance not found'
            });
        }
        
        res.status(200).json({
            success: true,
            message: 'Clearance status updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating clearance status:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Bulk create clearances
export const bulkCreateSurgeryClearances = async (req, res) => {
    try {
        const { clearances } = req.body;
        
        if (!clearances || !Array.isArray(clearances) || clearances.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Clearances array is required'
            });
        }
        
        const results = [];
        const errors = [];
        
        for (let i = 0; i < clearances.length; i++) {
            const clearance = clearances[i];
            try {
                const {
                    order_id,
                    patient_id,
                    clearance_type,
                    ref_id,
                    clearance_status = 'Pending',
                    remarks,
                    created_by
                } = clearance;
                
                if (!order_id || !patient_id) {
                    errors.push({ index: i, error: 'order_id and patient_id are required' });
                    continue;
                }
                
                const query = `
                    INSERT INTO surgery_clearance (
                        order_id, patient_id, clearance_type, ref_id, clearance_status, 
                        remarks, created_by, updated_by
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                    RETURNING *
                `;
                
                const result = await pool.query(query, [
                    order_id, patient_id, clearance_type, ref_id,
                    clearance_status, remarks, created_by, created_by
                ]);
                
                results.push(result.rows[0]);
            } catch (error) {
                errors.push({ index: i, error: error.message });
            }
        }
        
        res.status(201).json({
            success: true,
            message: `Created ${results.length} clearances, failed: ${errors.length}`,
            data: results,
            errors: errors.length > 0 ? errors : undefined
        });
    } catch (error) {
        console.error('Error bulk creating surgery clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// get Surgery Clearances grouped by order
export const getGroupedClearancesByOrder = async (req, res) => {
    try {
        const query = `
            SELECT 
                so.order_id,
                so.patient_id,
                so.surgery_id,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                sm.surgery_name,
                sm.surgery_type,
                json_agg(
                    json_build_object(
                        'clearance_id', sc.clearance_id,
                        'patient_id', sc.patient_id,
                        'clearance_type', sc.clearance_type,
                        'ref_id', sc.ref_id,
                        'clearance_status', sc.clearance_status,
                        'remarks', sc.remarks,
                        'created_at', sc.created_at,
                        'updated_at', sc.updated_at,
                        'created_by', e.first_name,
                        'updated_by', e2.first_name
                    )
                ) AS clearances
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN surgery_clearance sc ON so.order_id = sc.order_id
            LEFT JOIN employees e ON sc.created_by = e.employee_id
            LEFT JOIN employees e2 ON sc.updated_by = e2.employee_id
            GROUP BY so.order_id, so.patient_id, so.surgery_id, p.first_name, p.last_name, sm.surgery_name, sm.surgery_type
        `;
        const result = await pool.query(query);
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching grouped clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
        }
    }