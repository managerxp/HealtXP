import pool from '../../config/database.js'; 

// Create a new surgery order
export const createSurgeryOrder = async (req, res) => {
    try {
        const {
            patient_id,
            casesheet_id,
            surgery_id,
            priority,
            status,
            notes,
            complexity_level,
            is_admission_required,
            created_by
        } = req.body;

        // Validate required fields
        if (!patient_id) {
            return res.status(400).json({ error: 'patient_id is required' });
        }
        
        if (!surgery_id) {
            return res.status(400).json({ error: 'surgery_id is required' });
        }

        const query = `
            INSERT INTO surgery_orders (
                patient_id, casesheet_id, surgery_id, priority, status, notes, 
                complexity_level, is_admission_required, created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `;

        const values = [
            patient_id,
            casesheet_id || null,
            surgery_id,
            priority || 'Routine',
            status || 'Scheduled',
            notes || null,
            complexity_level || null,
            is_admission_required || false,
            created_by || null
        ];

        const result = await pool.query(query, values);
        
        res.status(201).json({
            success: true,
            message: 'Surgery order created successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating surgery order:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get all surgery orders with patient, employee, and surgery details
export const getAllSurgeryOrders = async (req, res) => {
    try {
        const query = `
            SELECT 
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.age as patient_age,
                p.gender as patient_gender,
                sm.surgery_name,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
                CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            LEFT JOIN employees e2 ON so.updated_by = e2.employee_id
            ORDER BY so.created_at DESC
        `;

        const result = await pool.query(query);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery orders:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get a single surgery order by ID
export const getSurgeryOrderById = async (req, res) => {
    try {
        const { id } = req.params;
        const orderId = parseInt(id, 10);
        
        if (isNaN(orderId)) {
            return res.status(400).json({ error: 'Invalid order ID' });
        }
        
        const query = `
            SELECT
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.age as patient_age,
                p.gender as patient_gender,
                sm.surgery_name,
                sm.surgery_type,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
                CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            LEFT JOIN employees e2 ON so.updated_by = e2.employee_id
            WHERE so.order_id = $1
        `;

        const result = await pool.query(query, [orderId]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Surgery order not found' });
        }
        
        res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching surgery order:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Update a surgery order
export const updateSurgeryOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const orderId = parseInt(id, 10);
        
        if (isNaN(orderId)) {
            return res.status(400).json({ error: 'Invalid order ID' });
        }
        const {
            patient_id,
            casesheet_id,
            surgery_id,
            priority,
            status,
            notes,
            complexity_level,
            is_admission_required,
            updated_by
        } = req.body;

        // Check if surgery order exists
        const checkQuery = 'SELECT * FROM surgery_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [orderId]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({ error: 'Surgery order not found' });
        }

        const updateQuery = `
            UPDATE surgery_orders 
            SET 
                patient_id = COALESCE($1, patient_id),
                casesheet_id = COALESCE($2, casesheet_id),
                surgery_id = COALESCE($3, surgery_id),
                priority = COALESCE($4, priority),
                status = COALESCE($5, status),
                notes = COALESCE($6, notes),
                complexity_level = COALESCE($7, complexity_level),
                is_admission_required = COALESCE($8, is_admission_required),
                updated_by = $9,
                updated_at = CURRENT_TIMESTAMP
            WHERE order_id = $10
            RETURNING *
        `;

        const values = [
            patient_id,
            casesheet_id,
            surgery_id,
            priority,
            status,
            notes,
            complexity_level,
            is_admission_required,
            updated_by,
            orderId
        ];

        const result = await pool.query(updateQuery, values);
        
        res.status(200).json({
            success: true,
            message: 'Surgery order updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating surgery order:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Delete a surgery order
export const deleteSurgeryOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const orderId = parseInt(id, 10);
        
        if (isNaN(orderId)) {
            return res.status(400).json({ error: 'Invalid order ID' });
        }
        
        // Check if surgery order exists
        const checkQuery = 'SELECT * FROM surgery_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [orderId]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({ error: 'Surgery order not found' });
        }

        const deleteQuery = 'DELETE FROM surgery_orders WHERE order_id = $1 RETURNING *';
        const result = await pool.query(deleteQuery, [orderId]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery order deleted successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error deleting surgery order:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get surgery orders by patient ID
export const getSurgeryOrdersByPatient = async (req, res) => {
    try {
        const { patientId } = req.params;
        
        const query = `
            SELECT 
                so.*,
                sm.surgery_name,
                sm.surgery_type,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
                CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name
            FROM surgery_orders so
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            LEFT JOIN employees e2 ON so.updated_by = e2.employee_id
            WHERE so.patient_id = $1
            ORDER BY so.created_at DESC
        `;

        const result = await pool.query(query, [patientId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching patient surgery orders:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get surgery orders by status
export const getSurgeryOrdersByStatus = async (req, res) => {
    try {
        const { status } = req.params;
        
        const validStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No Show'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status value' });
        }

        const query = `
            SELECT 
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                sm.surgery_name,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            WHERE so.status = $1
            ORDER BY so.created_at DESC
        `;

        const result = await pool.query(query, [status]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery orders by status:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Update surgery order status
export const updateSurgeryOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, updated_by } = req.body;
        
        const validStatuses = ['Scheduled', 'Completed', 'Cancelled', 'No Show'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: 'Invalid status value' });
        }

        const query = `
            UPDATE surgery_orders 
            SET status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
            WHERE order_id = $3
            RETURNING *
        `;

        const result = await pool.query(query, [status, updated_by, id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Surgery order not found' });
        }
        
        res.status(200).json({
            success: true,
            message: 'Surgery order status updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating surgery order status:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get surgery orders by status 'Scheduled'
export const getScheduledSurgeryOrders = async (req, res) => {
    try {
        const query = `
            SELECT 
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.age as patient_age,
                p.gender as patient_gender,
                sm.surgery_name,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            WHERE so.status = 'Scheduled'
            ORDER BY so.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching scheduled surgery orders:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

// Get surgery orders by surgery ID
export const getSurgeryOrdersBySurgeryId = async (req, res) => {
    try {
        const { surgeryId } = req.params;
        
        const query = `
            SELECT 
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            WHERE so.surgery_id = $1
            ORDER BY so.created_at DESC
        `;

        const result = await pool.query(query, [surgeryId]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching surgery orders by surgery ID:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

//get OT schedule surgery orders
export const getOTScheduledSurgeryOrders = async (req, res) => {
    try {
        const query = `
            SELECT 
                so.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.age as patient_age,
                p.gender as patient_gender,
                sm.surgery_name,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            WHERE so.status = 'OT-Scheduled'
            ORDER BY so.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching scheduled surgery orders:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};

export const getInProgressScheduledSurgeryOrders = async (req, res) => {
    try {
        const query = `
            SELECT 
                so.order_id,
                so.patient_id,
                so.casesheet_id,
                so.surgery_id,
                so.priority,
                so.status,
                so.notes,
                so.complexity_level,
                so.is_admission_required,
                so.created_at,
                so.updated_at,
                ss.schedule_id,
                ss.room_id,
                ss.scheduled_start_time,
                ss.scheduled_end_time,
                ss.actual_start_time,
                ss.actual_end_time,
                ss.schedule_status,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.age as patient_age,
                p.gender as patient_gender,
                sm.surgery_name,
                sm.surgery_type,
                CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
                CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name
            FROM surgery_orders so
            LEFT JOIN patients p ON so.patient_id = p.patient_id
            LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON so.created_by = e.employee_id
            LEFT JOIN LATERAL (
                SELECT * FROM surgery_schedule 
                WHERE order_id = so.order_id 
                ORDER BY created_at DESC 
                LIMIT 1
            ) ss ON true
            LEFT JOIN employees e2 ON ss.updated_by = e2.employee_id
            WHERE so.status = 'In-Progress'
            ORDER BY so.created_at DESC
        `;
        const result = await pool.query(query);
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching scheduled surgery orders:', error);
        res.status(500).json({ error: 'Internal server error', details: error.message });
    }
};