import pool from '../../config/database.js'; 

// Create a new radiology order
export const createRadiologyOrder = async (req, res) => {
    try {
        const { 
            patient_id, 
            casesheet_id, 
            radiology_id, 
            order_status, 
            notes, 
            created_by,
            hospital_id  // Added hospital_id to destructuring
        } = req.body;
        
        // Validate required fields - added hospital_id validation
        if (!patient_id || !radiology_id || !hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'Patient ID, Radiology ID, and Hospital ID are required fields'
            });
        }
        
        // Check if patient exists and belongs to the hospital
        const patientCheck = await pool.query(
            'SELECT patient_id FROM patients WHERE patient_id = $1 AND hospital_id = $2',
            [patient_id, hospital_id]
        );
        
        if (patientCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Patient not found in this hospital'
            });
        }
        
        // Check if radiology exists and belongs to the hospital
        const radiologyCheck = await pool.query(
            'SELECT radiology_id, radiology_name FROM radiology_master WHERE radiology_id = $1 AND hospital_id = $2 AND is_active = true',
            [radiology_id, hospital_id]
        );
        
        if (radiologyCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology procedure not found or inactive in this hospital'
            });
        }
        
        // Check if casesheet exists (if provided) and belongs to the hospital
        if (casesheet_id) {
            const casesheetCheck = await pool.query(
                'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1 AND hospital_id = $2',
                [casesheet_id, hospital_id]
            );
            
            if (casesheetCheck.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Casesheet not found in this hospital'
                });
            }
        }
        
        const query = `
            INSERT INTO radiology_orders (
                patient_id, 
                casesheet_id, 
                radiology_id, 
                order_status, 
                notes, 
                created_by,
                hospital_id  -- Added hospital_id column
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `;
        
        const values = [
            patient_id, 
            casesheet_id || null, 
            radiology_id, 
            order_status || 'ORDERED', 
            notes || null, 
            created_by || null,
            hospital_id  // Added hospital_id value
        ];
        
        const result = await pool.query(query, values);
        
        // Get detailed order information with names
        const detailedOrder = await getOrderDetails(result.rows[0].order_id);
        
        res.status(201).json({
            success: true,
            message: 'Radiology order created successfully',
            data: {
                ...detailedOrder,
                hospital_id: hospital_id  // Added hospital_id to response
            }
        });
    } catch (error) {
        console.error('Error in createRadiologyOrder:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get all radiology orders with filters and pagination
export const getAllRadiologyOrders = async (req, res) => {
    try {
        const { 
            patient_id, 
            radiology_id, 
            order_status, 
            from_date, 
            to_date,
            page = 1, 
            limit = 10 
        } = req.query;
        
        let query = `
            SELECT 
                ro.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.gender as patient_gender,
                p.date_of_birth as patient_dob,
                rm.modality,
                rm.radiology_name,
                rm.description as radiology_description,
                CONCAT(c.first_name, ' ', c.last_name) as created_by_name,
                CONCAT(u.first_name, ' ', u.last_name) as updated_by_name
            FROM radiology_orders ro
            LEFT JOIN patients p ON ro.patient_id = p.patient_id
            LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
            LEFT JOIN employees c ON ro.created_by = c.employee_id
            LEFT JOIN employees u ON ro.updated_by = u.employee_id
            WHERE 1=1 AND ro.order_status = 'ORDERED'
        `;
        
        const values = [];
        let valueCounter = 1;
        
        // Filter by patient
        if (patient_id) {
            query += ` AND ro.patient_id = $${valueCounter}`;
            values.push(patient_id);
            valueCounter++;
        }
        
        // Filter by radiology procedure
        if (radiology_id) {
            query += ` AND ro.radiology_id = $${valueCounter}`;
            values.push(radiology_id);
            valueCounter++;
        }
        
        // Filter by status
        if (order_status) {
            query += ` AND ro.order_status = $${valueCounter}`;
            values.push(order_status);
            valueCounter++;
        }
        
        // Filter by date range
        if (from_date) {
            query += ` AND DATE(ro.ordered_date) >= $${valueCounter}`;
            values.push(from_date);
            valueCounter++;
        }
        
        if (to_date) {
            query += ` AND DATE(ro.ordered_date) <= $${valueCounter}`;
            values.push(to_date);
            valueCounter++;
        }
        
        // Add sorting
        query += ` ORDER BY ro.order_id DESC`;
        
        // Add pagination
        const offset = (page - 1) * limit;
        query += ` LIMIT $${valueCounter} OFFSET $${valueCounter + 1}`;
        values.push(limit, offset);
        
        const result = await pool.query(query, values);
        
        // Get total count for pagination
        let countQuery = `SELECT COUNT(*) FROM radiology_orders WHERE 1=1`;
        const countValues = [];
        let countCounter = 1;
        
        if (patient_id) {
            countQuery += ` AND patient_id = $${countCounter}`;
            countValues.push(patient_id);
            countCounter++;
        }
        
        if (radiology_id) {
            countQuery += ` AND radiology_id = $${countCounter}`;
            countValues.push(radiology_id);
            countCounter++;
        }
        
        if (order_status) {
            countQuery += ` AND order_status = $${countCounter}`;
            countValues.push(order_status);
            countCounter++;
        }
        
        if (from_date) {
            countQuery += ` AND DATE(ordered_date) >= $${countCounter}`;
            countValues.push(from_date);
            countCounter++;
        }
        
        if (to_date) {
            countQuery += ` AND DATE(ordered_date) <= $${countCounter}`;
            countValues.push(to_date);
            countCounter++;
        }
        
        const countResult = await pool.query(countQuery, countValues);
        const totalCount = parseInt(countResult.rows[0].count);
        
        res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(totalCount / limit),
                totalItems: totalCount,
                itemsPerPage: parseInt(limit)
            }
        });
    } catch (error) {
        console.error('Error in getAllRadiologyOrders:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get radiology order by ID
export const getRadiologyOrderById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const orderDetails = await getOrderDetails(id);
        
        if (!orderDetails) {
            return res.status(404).json({
                success: false,
                message: 'Radiology order not found'
            });
        }
        
        res.status(200).json({
            success: true,
            data: orderDetails
        });
    } catch (error) {
        console.error('Error in getRadiologyOrderById:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update radiology order
export const updateRadiologyOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const { 
            patient_id, 
            casesheet_id, 
            radiology_id, 
            order_status, 
            notes, 
            updated_by 
        } = req.body;
        
        // Check if order exists
        const checkQuery = 'SELECT * FROM radiology_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology order not found'
            });
        }
        
        // Validate foreign keys if being updated
        if (patient_id) {
            const patientCheck = await pool.query(
                'SELECT patient_id FROM patients WHERE patient_id = $1',
                [patient_id]
            );
            
            if (patientCheck.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Patient not found'
                });
            }
        }
        
        if (radiology_id) {
            const radiologyCheck = await pool.query(
                'SELECT radiology_id FROM radiology_master WHERE radiology_id = $1 AND is_active = true',
                [radiology_id]
            );
            
            if (radiologyCheck.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Radiology procedure not found or inactive'
                });
            }
        }
        
        if (casesheet_id) {
            const casesheetCheck = await pool.query(
                'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
                [casesheet_id]
            );
            
            if (casesheetCheck.rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Casesheet not found'
                });
            }
        }
        
        // Build dynamic update query
        const updates = [];
        const values = [];
        let valueCounter = 1;
        
        if (patient_id !== undefined) {
            updates.push(`patient_id = $${valueCounter}`);
            values.push(patient_id);
            valueCounter++;
        }
        
        if (casesheet_id !== undefined) {
            updates.push(`casesheet_id = $${valueCounter}`);
            values.push(casesheet_id);
            valueCounter++;
        }
        
        if (radiology_id !== undefined) {
            updates.push(`radiology_id = $${valueCounter}`);
            values.push(radiology_id);
            valueCounter++;
        }
        
        if (order_status !== undefined) {
            updates.push(`order_status = $${valueCounter}`);
            values.push(order_status);
            valueCounter++;
        }
        
        if (notes !== undefined) {
            updates.push(`notes = $${valueCounter}`);
            values.push(notes);
            valueCounter++;
        }
        
        if (updated_by !== undefined) {
            updates.push(`updated_by = $${valueCounter}`);
            values.push(updated_by);
            valueCounter++;
        }
        
        // Always update updated_date timestamp
        updates.push(`updated_date = CURRENT_TIMESTAMP`);
        
        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }
        
        const query = `
            UPDATE radiology_orders 
            SET ${updates.join(', ')}
            WHERE order_id = $${valueCounter}
            RETURNING *
        `;
        
        values.push(id);
        
        const result = await pool.query(query, values);
        
        // Get updated order details
        const updatedOrder = await getOrderDetails(result.rows[0].order_id);
        
        res.status(200).json({
            success: true,
            message: 'Radiology order updated successfully',
            data: updatedOrder
        });
    } catch (error) {
        console.error('Error in updateRadiologyOrder:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete radiology order (Soft delete by updating status to CANCELLED)
export const deleteRadiologyOrder = async (req, res) => {
    try {
        const { id } = req.params;
        const { updated_by } = req.body;
        
        // Check if order exists
        const checkQuery = 'SELECT * FROM radiology_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology order not found'
            });
        }
        
        // Soft delete by changing status to CANCELLED
        const query = `
            UPDATE radiology_orders 
            SET order_status = 'CANCELLED', 
                updated_by = $1, 
                updated_date = CURRENT_TIMESTAMP
            WHERE order_id = $2
            RETURNING *
        `;
        
        const result = await pool.query(query, [updated_by || null, id]);
        
        const cancelledOrder = await getOrderDetails(result.rows[0].order_id);
        
        res.status(200).json({
            success: true,
            message: 'Radiology order cancelled successfully',
            data: cancelledOrder
        });
    } catch (error) {
        console.error('Error in deleteRadiologyOrder:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Hard delete radiology order (Permanent deletion)
export const hardDeleteRadiologyOrder = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if order exists
        const checkQuery = 'SELECT * FROM radiology_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology order not found'
            });
        }
        
        // Permanent deletion
        const query = 'DELETE FROM radiology_orders WHERE order_id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Radiology order permanently deleted',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error in hardDeleteRadiologyOrder:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update order status only
export const updateOrderStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { order_status, updated_by, notes } = req.body;
        
        // Validate status
        const validStatuses = ['ORDERED', 'IN PROGRESS', 'COMPLETED', 'CANCELLED'];
        if (!validStatuses.includes(order_status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid order status. Must be ORDERED, IN PROGRESS, COMPLETED, or CANCELLED'
            });
        }
        
        // Check if order exists
        const checkQuery = 'SELECT * FROM radiology_orders WHERE order_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology order not found'
            });
        }
        
        const query = `
            UPDATE radiology_orders 
            SET order_status = $1, 
                updated_by = $2, 
                updated_date = CURRENT_TIMESTAMP,
                notes = COALESCE($3, notes)
            WHERE order_id = $4
            RETURNING *
        `;
        
        const result = await pool.query(query, [order_status, updated_by || null, notes || null, id]);
        
        const updatedOrder = await getOrderDetails(result.rows[0].order_id);
        
        res.status(200).json({
            success: true,
            message: `Order status updated to ${order_status}`,
            data: updatedOrder
        });
    } catch (error) {
        console.error('Error in updateOrderStatus:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get orders by patient ID
export const getOrdersByPatient = async (req, res) => {
    try {
        const { patient_id } = req.params;
        
        // Check if patient exists
        const patientCheck = await pool.query(
            'SELECT patient_id FROM patients WHERE patient_id = $1',
            [patient_id]
        );
        
        if (patientCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Patient not found'
            });
        }
        
        const query = `
            SELECT 
                ro.*,
                rm.modality,
                rm.radiology_name,
                rm.description as radiology_description,
                CONCAT(c.first_name, ' ', c.last_name) as created_by_name,
                CONCAT(u.first_name, ' ', u.last_name) as updated_by_name
            FROM radiology_orders ro
            LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
            LEFT JOIN employees c ON ro.created_by = c.employee_id
            LEFT JOIN employees u ON ro.updated_by = u.employee_id
            WHERE ro.patient_id = $1
            ORDER BY ro.order_id DESC
        `;
        
        const result = await pool.query(query, [patient_id]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error in getOrdersByPatient:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get orders by status
export const getOrdersByStatus = async (req, res) => {
    try {
        const { status } = req.params;
        
        // Validate status
        const validStatuses = ['ORDERED', 'IN PROGRESS', 'COMPLETED', 'CANCELLED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid order status. Must be ORDERED, IN PROGRESS, COMPLETED, or CANCELLED'
            });
        }
        
        const query = `
            SELECT 
                ro.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                rm.modality,
                rm.radiology_name
            FROM radiology_orders ro
            LEFT JOIN patients p ON ro.patient_id = p.patient_id
            LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
            WHERE ro.order_status = $1
            ORDER BY ro.ordered_date DESC
        `;
        
        const result = await pool.query(query, [status]);
        
        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error in getOrdersByStatus:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get order statistics
export const getOrderStatistics = async (req, res) => {
    try {
        const { hospital_id } = req.query;  // Added hospital_id from query params
        
        // Validate hospital_id is required
        if (!hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'hospital_id is required'
            });
        }
        
        const query = `
            SELECT 
                COUNT(*) as total_orders,
                COUNT(CASE WHEN order_status = 'ORDERED' THEN 1 END) as ordered_count,
                COUNT(CASE WHEN order_status = 'IN PROGRESS' THEN 1 END) as in_progress_count,
                COUNT(CASE WHEN order_status = 'COMPLETED' THEN 1 END) as completed_count,
                COUNT(CASE WHEN order_status = 'CANCELLED' THEN 1 END) as cancelled_count,
                COUNT(DISTINCT patient_id) as unique_patients,
                COUNT(DISTINCT radiology_id) as unique_radiology_procedures
            FROM radiology_orders
            WHERE hospital_id = $1  -- Added hospital_id filter
                AND DATE(ordered_date) = CURRENT_DATE
        `;
        
        const result = await pool.query(query, [hospital_id]);
        
        // Get monthly statistics
        const monthlyQuery = `
            SELECT 
                DATE_TRUNC('month', ordered_date) as month,
                COUNT(*) as total_orders,
                COUNT(CASE WHEN order_status = 'COMPLETED' THEN 1 END) as completed_orders
            FROM radiology_orders
            WHERE hospital_id = $1  -- Added hospital_id filter
                AND ordered_date >= DATE_TRUNC('year', CURRENT_DATE)
            GROUP BY DATE_TRUNC('month', ordered_date)
            ORDER BY month DESC
        `;
        
        const monthlyResult = await pool.query(monthlyQuery, [hospital_id]);
        
        res.status(200).json({
            success: true,
            data: {
                daily_stats: result.rows[0],
                monthly_stats: monthlyResult.rows
            },
            hospital_id: hospital_id  // Added hospital_id to response
        });
    } catch (error) {
        console.error('Error in getOrderStatistics:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Helper function to get order details with all related information
async function getOrderDetails(orderId) {
    const query = `
        SELECT 
            ro.*,
            CONCAT(p.first_name, ' ', p.last_name) as patient_name,
            p.gender as patient_gender,
            p.date_of_birth as patient_dob,
            rm.modality,
            rm.radiology_name,
            rm.description as radiology_description,
            CONCAT(c.first_name, ' ', c.last_name) as created_by_name,
            CONCAT(u.first_name, ' ', u.last_name) as updated_by_name,
            cs.chief_complaint as casesheet_chief_complaint
        FROM radiology_orders ro
        LEFT JOIN patients p ON ro.patient_id = p.patient_id
        LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
        LEFT JOIN employees c ON ro.created_by = c.employee_id
        LEFT JOIN employees u ON ro.updated_by = u.employee_id
        LEFT JOIN casesheets cs ON ro.casesheet_id = cs.casesheet_id
        WHERE ro.order_id = $1
    `;
    
    const result = await pool.query(query, [orderId]);
    
    return result.rows[0] || null;
}

// Bulk update order status
export const bulkUpdateOrderStatus = async (req, res) => {
    try {
        const { order_ids, order_status, updated_by } = req.body;
        
        if (!order_ids || !Array.isArray(order_ids) || order_ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please provide an array of order IDs'
            });
        }
        
        // Validate status
        const validStatuses = ['ORDERED', 'IN PROGRESS', 'COMPLETED', 'CANCELLED'];
        if (!validStatuses.includes(order_status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid order status'
            });
        }
        
        const query = `
            UPDATE radiology_orders 
            SET order_status = $1, 
                updated_by = $2, 
                updated_date = CURRENT_TIMESTAMP
            WHERE order_id = ANY($3::int[])
            RETURNING *
        `;
        
        const result = await pool.query(query, [order_status, updated_by || null, order_ids]);
        
        res.status(200).json({
            success: true,
            message: `${result.rows.length} orders updated to ${order_status}`,
            data: result.rows
        });
    } catch (error) {
        console.error('Error in bulkUpdateOrderStatus:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

//get radiology status is ORDERED
export const getRadiologyOrderStatus = async (req, res) => {
    try {
        const { hospital_id } = req.query;

        // Validate hospital_id is required
        if (!hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'hospital_id is required'
            });
        }

        const query = `
            SELECT 
                ro.*,
                CONCAT(p.first_name, ' ', p.last_name) as patient_name,
                p.umr_no,
                p.age,
                p.gender,
                rm.modality,
                rm.radiology_name,
                rm.service_id,
                -- Billing details via service_item_mapping -> billing_invoice_items -> billing_invoice
                bi.id AS invoice_id,
                bi.invoice_number,
                bi.invoice_date,
                bi.total_amount AS invoice_total_amount,
                bi.final_amount AS invoice_final_amount,
                bi.is_paid AS invoice_is_paid,
                bi.discount_id,
                bi.visits_id AS invoice_visit_id,
                bi.umr_number AS invoice_umr_number,
                -- Invoice item specific to this radiology service
                bii.id AS invoice_item_id,
                bii.service_name AS invoice_service_name,
                bii.quantity AS invoice_quantity,
                bii.unit_price AS invoice_unit_price,
                bii.total_price AS invoice_item_total_price,
                -- Billing invoice items list (for this invoice)
                (
                    SELECT json_agg(
                        json_build_object(
                            'id', bii2.id,
                            'service_id', bii2.service_id,
                            'service_name', bii2.service_name,
                            'quantity', bii2.quantity,
                            'unit_price', bii2.unit_price,
                            'total_price', bii2.total_price
                        )
                    )
                    FROM billing_invoice_items bii2
                    WHERE bii2.invoice_id = bi.id
                ) AS invoice_items,
                -- Payment summary from billing_payments
                (
                    SELECT json_build_object(
                        'total_paid', COALESCE(SUM(bp.amount), 0),
                        'payment_mode', MAX(bp.payment_mode),
                        'is_clear', BOOL_AND(bp.is_clear),
                        'last_payment_at', MAX(bp.received_at)
                    )
                    FROM billing_payments bp
                    WHERE bp.invoice_id = bi.id
                ) AS payment_summary
            FROM radiology_orders ro
            LEFT JOIN patients p ON ro.patient_id = p.patient_id
            LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
            LEFT JOIN billing_invoice_items bii 
                ON bii.service_id = rm.service_id
            LEFT JOIN billing_invoice bi 
                ON bi.id = bii.invoice_id
                AND bi.patient_id = ro.patient_id
                AND bi.hospital_id = ro.hospital_id
            WHERE ro.order_status = 'ORDERED'
            AND ro.hospital_id = $1
            ORDER BY ro.ordered_date ASC
        `;

        const result = await pool.query(query, [hospital_id]);

        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows,
            hospital_id: hospital_id
        });
    }
    catch (error) {
        console.error('Error in getRadiologyOrderStatus:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};
