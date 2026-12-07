import pool from '../../config/database.js';

// Create IPD Discharge Clearance
export const createIPDDischargeClearance = async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query("BEGIN");

        const {
            patient_id,
            admission_id,
            casesheet_id,
            disharge_id,
            discharge_date,
            discharge_time,
            nursing_notes,
            remarks,
            cleared_by
        } = req.body;

        // Validate required fields
        if (!patient_id || !admission_id || !casesheet_id || !disharge_id) {
            return res.status(400).json({
                success: false,
                message: 'Patient ID, Admission ID, Case Sheet ID, and Discharge ID are required'
            });
        }

        // Check if clearance already exists for this discharge
        const existingClearance = await client.query(
            'SELECT clearance_id FROM ipd_discharge_clearance WHERE disharge_id = $1',
            [disharge_id]
        );

        if (existingClearance.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Discharge clearance already exists for this discharge summary'
            });
        }

        // Verify that discharge summary exists
        const dischargeSummary = await client.query(
            'SELECT summary_id FROM discharge_summaries WHERE summary_id = $1',
            [disharge_id]
        );

        if (dischargeSummary.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Discharge summary not found'
            });
        }

        // Get admission details to find the bed_id
        const admissionResult = await client.query(
            'SELECT bed_id FROM admissions WHERE admission_id = $1 AND patient_id = $2',
            [admission_id, patient_id]
        );

        if (admissionResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Admission record not found'
            });
        }

        const bed_id = admissionResult.rows[0].bed_id;
        const currentTimestamp = new Date().toISOString();

        // 1. Update casesheet status to 'closed'
        await client.query(
            'UPDATE casesheets SET status = $1, updated_at = $2 WHERE casesheet_id = $3',
            ['closed', currentTimestamp, casesheet_id]
        );

        // 2. Update bed_allocations table - set allocation_end time
        await client.query(
            `UPDATE bed_allocations 
             SET allocation_end = $1, updated_at = $2 
             WHERE patient_id = $3 AND casesheet_id = $4 AND allocation_end IS NULL`,
            [currentTimestamp, currentTimestamp, patient_id, casesheet_id]
        );

        // 3. Update beds table - set status to 'Cleaning'
        if (bed_id) {
            await client.query(
                'UPDATE beds SET status = $1, updated_on = $2 WHERE bed_id = $3',
                ['Cleaning', currentTimestamp, bed_id]
            );
        }

        // 4. Update admissions table - set status to 'discharged' and discharge_time
        await client.query(
            `UPDATE admissions 
             SET status = $1, discharge_time = $2, updated_at = $3 
             WHERE admission_id = $4 AND patient_id = $5`,
            ['discharged', currentTimestamp, currentTimestamp, admission_id, patient_id]
        );

        // NEW: 5. Update diet_prescription status to 'Completed' for the patient and admission
        await client.query(
            `UPDATE diet_prescription 
             SET status = $1, updated_at = $2 
             WHERE patient_id = $3 
             AND admission_id = $4 
             AND status = 'Active'`,
            ['Completed', currentTimestamp, patient_id, admission_id]
        );

        //6. Schedule a feed_back Job
         await pool.query(
            `INSERT INTO feedback_jobs (patient_id, casesheet_id, scheduled_at)
            VALUES ($1, $2, NOW() + INTERVAL '1 minute')
            ON CONFLICT (casesheet_id) DO NOTHING`,
            [patient_id, casesheet_id]
        );

        // Insert discharge clearance
        const result = await client.query(
            `INSERT INTO ipd_discharge_clearance (
                patient_id, 
                admission_id, 
                casesheet_id, 
                disharge_id,
                discharge_date, 
                discharge_time, 
                nursing_notes, 
                remarks, 
                cleared_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *`,
            [
                patient_id,
                admission_id,
                casesheet_id,
                disharge_id,
                discharge_date || new Date().toISOString().split('T')[0],
                discharge_time || new Date().toTimeString().slice(0, 5),
                nursing_notes ? JSON.stringify(nursing_notes) : null,
                remarks,
                cleared_by
            ]
        );

        // NEW: 6. Create patient encounter log for discharge
        const encounterResult = await client.query(
            `INSERT INTO patient_encounters (
                patient_id,
                casesheet_id,
                encounter_type,
                encounter_details,
                created_by
            ) VALUES ($1, $2, $3, $4, $5)
            RETURNING encounter_id`,
            [
                patient_id,
                casesheet_id,
                'Patient Discharged',
                JSON.stringify({
                    discharge_clearance_id: result.rows[0].clearance_id,
                    discharge_id: disharge_id,
                    admission_id: admission_id,
                    discharged_by: cleared_by,
                    remarks: remarks,
                    discharge_date: discharge_date || new Date().toISOString().split('T')[0],
                    discharge_time: discharge_time || new Date().toTimeString().slice(0, 5)
                }),
                cleared_by
            ]
        );

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: 'IPD discharge clearance created successfully and all related records updated',
            data: result.rows[0],
            encounter_id: encounterResult.rows[0]?.encounter_id,
            updates: {
                casesheet_updated: true,
                bed_allocation_updated: true,
                bed_status_updated: bed_id ? true : false,
                admission_updated: true,
                diet_prescription_updated: true,
                encounter_log_created: true
            }
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error('Error creating IPD discharge clearance:', error);
        
        // Handle foreign key constraint violations
        if (error.code === '23503') {
            return res.status(400).json({
                success: false,
                message: 'Invalid patient ID, admission ID, case sheet ID or discharge ID'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    } finally {
        client.release();
    }
};

// Get IPD Discharge Clearance by ID
export const getIPDDischargeClearanceById = async (req, res) => {
    try {
        const { clearance_id } = req.params;

        const result = await pool.query(
            `SELECT 
                idc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                p.date_of_birth,
                p.gender,
                p.blood_group,
                a.admission_date,
                a.admission_reason,
                ds.discharge_type,
                ds.condition_at_discharge,
                ds.treatment_summary,
                emp.first_name as cleared_by_first_name,
                emp.last_name as cleared_by_last_name,
                emp.designation as cleared_by_designation
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            LEFT JOIN admissions a ON idc.admission_id = a.admission_id
            LEFT JOIN discharge_summaries ds ON idc.disharge_id = ds.summary_id
            LEFT JOIN employees emp ON idc.cleared_by = emp.employee_id
            WHERE idc.clearance_id = $1`,
            [clearance_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'IPD discharge clearance not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching IPD discharge clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get IPD Discharge Clearance by Discharge ID
export const getIPDDischargeClearanceByDischargeId = async (req, res) => {
    try {
        const { disharge_id } = req.params;

        const result = await pool.query(
            `SELECT 
                idc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_date,
                ds.discharge_type,
                ds.condition_at_discharge,
                emp.first_name as cleared_by_first_name,
                emp.last_name as cleared_by_last_name,
                emp.designation as cleared_by_designation
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            LEFT JOIN admissions a ON idc.admission_id = a.admission_id
            LEFT JOIN discharge_summaries ds ON idc.disharge_id = ds.summary_id
            LEFT JOIN employees emp ON idc.cleared_by = emp.employee_id
            WHERE idc.disharge_id = $1`,
            [disharge_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'IPD discharge clearance not found for this discharge summary'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching IPD discharge clearance by discharge ID:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get IPD Discharge Clearance by Admission ID
export const getIPDDischargeClearanceByAdmissionId = async (req, res) => {
    try {
        const { admission_id } = req.params;

        const result = await pool.query(
            `SELECT 
                idc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_date,
                ds.discharge_type,
                ds.condition_at_discharge,
                emp.first_name as cleared_by_first_name,
                emp.last_name as cleared_by_last_name,
                emp.designation as cleared_by_designation
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            LEFT JOIN admissions a ON idc.admission_id = a.admission_id
            LEFT JOIN discharge_summaries ds ON idc.disharge_id = ds.summary_id
            LEFT JOIN employees emp ON idc.cleared_by = emp.employee_id
            WHERE idc.admission_id = $1`,
            [admission_id]
        );

        res.status(200).json({
            success: true,
            data: result.rows,
            count: result.rows.length
        });

    } catch (error) {
        console.error('Error fetching IPD discharge clearance by admission ID:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get IPD Discharge Clearance by Case Sheet ID
export const getIPDDischargeClearanceByCasesheetId = async (req, res) => {
    try {
        const { casesheet_id } = req.params;

        const result = await pool.query(
            `SELECT 
                idc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                ds.discharge_type,
                ds.condition_at_discharge,
                emp.first_name as cleared_by_first_name,
                emp.last_name as cleared_by_last_name,
                emp.designation as cleared_by_designation
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            LEFT JOIN admissions a ON idc.admission_id = a.admission_id
            LEFT JOIN discharge_summaries ds ON idc.disharge_id = ds.summary_id
            LEFT JOIN employees emp ON idc.cleared_by = emp.employee_id
            WHERE idc.casesheet_id = $1`,
            [casesheet_id]
        );

        res.status(200).json({
            success: true,
            data: result.rows,
            count: result.rows.length
        });

    } catch (error) {
        console.error('Error fetching IPD discharge clearance by case sheet ID:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get all IPD Discharge Clearances with pagination and filters
export const getAllIPDDischargeClearances = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = '',
            patient_id,
            admission_id,
            start_date,
            end_date,
            sort_by = 'created_at',
            sort_order = 'DESC'
        } = req.query;

        const offset = (page - 1) * limit;

        // Build WHERE clause
        let whereClause = "WHERE 1=1";
        const queryParams = [];
        let paramCount = 0;

        if (search) {
            paramCount++;
            whereClause += ` AND (p.first_name ILIKE $${paramCount} OR p.last_name ILIKE $${paramCount})`;
            queryParams.push(`%${search}%`);
        }

        if (patient_id) {
            paramCount++;
            whereClause += ` AND idc.patient_id = $${paramCount}`;
            queryParams.push(patient_id);
        }

        if (admission_id) {
            paramCount++;
            whereClause += ` AND idc.admission_id = $${paramCount}`;
            queryParams.push(admission_id);
        }

        if (start_date) {
            paramCount++;
            whereClause += ` AND idc.discharge_date >= $${paramCount}`;
            queryParams.push(start_date);
        }

        if (end_date) {
            paramCount++;
            whereClause += ` AND idc.discharge_date <= $${paramCount}`;
            queryParams.push(end_date);
        }

        // Count total records
        const countQuery = `
            SELECT COUNT(*) as total_count 
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            ${whereClause}
        `;
        const countResult = await pool.query(countQuery, queryParams);
        const totalCount = parseInt(countResult.rows[0].total_count);

        // Get clearances
        const clearancesQuery = `
            SELECT 
                idc.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_date,
                ds.discharge_type,
                ds.condition_at_discharge,
                emp.first_name as cleared_by_first_name,
                emp.last_name as cleared_by_last_name,
                emp.designation as cleared_by_designation
            FROM ipd_discharge_clearance idc
            LEFT JOIN patients p ON idc.patient_id = p.patient_id
            LEFT JOIN admissions a ON idc.admission_id = a.admission_id
            LEFT JOIN discharge_summaries ds ON idc.disharge_id = ds.summary_id
            LEFT JOIN employees emp ON idc.cleared_by = emp.employee_id
            ${whereClause}
            ORDER BY idc.${sort_by} ${sort_order}
            LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
        `;

        queryParams.push(parseInt(limit), offset);
        const clearancesResult = await pool.query(clearancesQuery, queryParams);

        res.status(200).json({
            success: true,
            data: clearancesResult.rows,
            pagination: {
                current_page: parseInt(page),
                total_pages: Math.ceil(totalCount / limit),
                total_records: totalCount,
                has_next: page < Math.ceil(totalCount / limit),
                has_prev: page > 1,
            }
        });

    } catch (error) {
        console.error('Error fetching IPD discharge clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update IPD Discharge Clearance
export const updateIPDDischargeClearance = async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query("BEGIN");

        const { clearance_id } = req.params;
        const {
            discharge_date,
            discharge_time,
            nursing_notes,
            remarks,
            cleared_by
        } = req.body;

        // Check if clearance exists
        const existingClearance = await client.query(
            'SELECT * FROM ipd_discharge_clearance WHERE clearance_id = $1',
            [clearance_id]
        );

        if (existingClearance.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'IPD discharge clearance not found'
            });
        }

        // Update clearance
        const result = await client.query(
            `UPDATE ipd_discharge_clearance 
            SET discharge_date = COALESCE($1, discharge_date),
                discharge_time = COALESCE($2, discharge_time),
                nursing_notes = COALESCE($3, nursing_notes),
                remarks = COALESCE($4, remarks),
                cleared_by = COALESCE($5, cleared_by),
                created_at = CURRENT_TIMESTAMP
            WHERE clearance_id = $6
            RETURNING *`,
            [
                discharge_date,
                discharge_time,
                nursing_notes ? JSON.stringify(nursing_notes) : null,
                remarks,
                cleared_by,
                clearance_id
            ]
        );

        await client.query("COMMIT");

        res.status(200).json({
            success: true,
            message: 'IPD discharge clearance updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error('Error updating IPD discharge clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    } finally {
        client.release();
    }
};

// Delete IPD Discharge Clearance
export const deleteIPDDischargeClearance = async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query("BEGIN");

        const { clearance_id } = req.params;

        // Check if clearance exists
        const existingClearance = await client.query(
            'SELECT * FROM ipd_discharge_clearance WHERE clearance_id = $1',
            [clearance_id]
        );

        if (existingClearance.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'IPD discharge clearance not found'
            });
        }

        // Delete clearance
        await client.query(
            'DELETE FROM ipd_discharge_clearance WHERE clearance_id = $1',
            [clearance_id]
        );

        await client.query("COMMIT");

        res.status(200).json({
            success: true,
            message: 'IPD discharge clearance deleted successfully'
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error('Error deleting IPD discharge clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    } finally {
        client.release();
    }
};

// Check if discharge clearance exists for discharge summary
export const checkDischargeClearanceExists = async (req, res) => {
    try {
        const { disharge_id } = req.params;

        const result = await pool.query(
            'SELECT clearance_id FROM ipd_discharge_clearance WHERE disharge_id = $1',
            [disharge_id]
        );

        res.status(200).json({
            success: true,
            exists: result.rows.length > 0,
            clearance_id: result.rows.length > 0 ? result.rows[0].clearance_id : null
        });

    } catch (error) {
        console.error('Error checking discharge clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

