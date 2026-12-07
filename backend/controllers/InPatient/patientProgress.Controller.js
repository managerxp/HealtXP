import pool from '../../config/database.js';

// Create a new progress note
export const createProgressNote = async (req, res) => {
    try {
        const {
            patient_id,
            casesheet_id,
            progress_date,
            subjective,
            objective,
            assessment,
            plan,
            treatment_modifications,
            progress_notes,
            patient_progress_status,
            is_mar,
            created_by
        } = req.body;

        // Validate required fields
        if (!patient_id || !casesheet_id) {
            return res.status(400).json({
                success: false,
                message: 'Patient ID and Case Sheet ID are required'
            });
        }

        // Validate patient_progress_status if provided
        const allowedStatuses = ['Ongoing', 'Improved', 'Stable', 'Worsened', 'Discharged', 'Transferred'];
        if (patient_progress_status && !allowedStatuses.includes(patient_progress_status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid patient progress status. Allowed values: Ongoing, Improved, Stable, Worsened, Discharged, Transferred'
            });
        }

        const result = await pool.query(
            `INSERT INTO patient_daily_progress_notes (
                patient_id, 
                casesheet_id, 
                progress_date, 
                subjective, 
                objective, 
                assessment, 
                plan, 
                treatment_modifications, 
                progress_notes, 
                patient_progress_status,
                is_mar,
                created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING *`,
            [
                patient_id,
                casesheet_id,
                progress_date || new Date(),
                subjective,
                objective,
                assessment,
                plan,
                treatment_modifications ? JSON.stringify(treatment_modifications) : null,
                progress_notes,
                patient_progress_status || 'Ongoing', // Default to 'Ongoing' if not provided
                is_mar || false, // Default to false if not provided
                created_by
            ]
        );

        res.status(201).json({
            success: true,
            message: 'Progress note created successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error creating progress note:', error);
        
        // Handle foreign key constraint violations
        if (error.code === '23503') { // Foreign key violation
            return res.status(400).json({
                success: false,
                message: 'Invalid patient ID or case sheet ID'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get all progress notes for a patient
export const getProgressNotesByPatient = async (req, res) => {
    try {
        const { patient_id } = req.params;
        const { casesheet_id, limit = 50, offset = 0 } = req.query;

        let query = `
            SELECT 
                pn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM patient_daily_progress_notes pn
            LEFT JOIN patients p ON pn.patient_id = p.patient_id
            LEFT JOIN employees e ON pn.created_by = e.employee_id
            WHERE pn.patient_id = $1
        `;
        
        let queryParams = [patient_id];
        let paramCount = 1;

        if (casesheet_id) {
            paramCount++;
            query += ` AND pn.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        query += ` ORDER BY pn.progress_date DESC, pn.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count for pagination
        let countQuery = `SELECT COUNT(*) FROM patient_daily_progress_notes WHERE patient_id = $1`;
        let countParams = [patient_id];
        
        if (casesheet_id) {
            countQuery += ` AND casesheet_id = $2`;
            countParams.push(casesheet_id);
        }

        const countResult = await pool.query(countQuery, countParams);
        const totalCount = parseInt(countResult.rows[0].count);

        res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                total: totalCount,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: (parseInt(offset) + result.rows.length) < totalCount
            }
        });

    } catch (error) {
        console.error('Error fetching progress notes:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get progress notes by casesheet
export const getProgressNotesByCasesheet = async (req, res) => {
    try {
        const { casesheet_id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        const result = await pool.query(
            `SELECT 
                pn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM patient_daily_progress_notes pn
            LEFT JOIN patients p ON pn.patient_id = p.patient_id
            LEFT JOIN employees e ON pn.created_by = e.employee_id
            WHERE pn.casesheet_id = $1
            ORDER BY pn.progress_date DESC, pn.created_at DESC
            LIMIT $2 OFFSET $3`,
            [casesheet_id, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM patient_daily_progress_notes WHERE casesheet_id = $1`,
            [casesheet_id]
        );
        const totalCount = parseInt(countResult.rows[0].count);

        res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                total: totalCount,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: (parseInt(offset) + result.rows.length) < totalCount
            }
        });

    } catch (error) {
        console.error('Error fetching progress notes by casesheet:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get single progress note by ID
export const getProgressNoteById = async (req, res) => {
    try {
        const { progress_id } = req.params;

        const result = await pool.query(
            `SELECT 
                pn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                p.date_of_birth,
                p.gender,
                p.blood_group,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation,
                cs.chief_complaint,
                cs.history_of_present_illness
            FROM patient_daily_progress_notes pn
            LEFT JOIN patients p ON pn.patient_id = p.patient_id
            LEFT JOIN employees e ON pn.created_by = e.employee_id
            LEFT JOIN casesheets cs ON pn.casesheet_id = cs.casesheet_id
            WHERE pn.progress_id = $1`,
            [progress_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Progress note not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching progress note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update a progress note
export const updateProgressNote = async (req, res) => {
    try {
        const { progress_id } = req.params;
        const {
            progress_date,
            subjective,
            objective,
            assessment,
            plan,
            treatment_modifications,
            progress_notes,
            is_mar
        } = req.body;

        // Check if progress note exists
        const existingNote = await pool.query(
            'SELECT * FROM patient_daily_progress_notes WHERE progress_id = $1',
            [progress_id]
        );

        if (existingNote.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Progress note not found'
            });
        }

        const result = await pool.query(
            `UPDATE patient_daily_progress_notes 
            SET progress_date = COALESCE($1, progress_date),
                subjective = COALESCE($2, subjective),
                objective = COALESCE($3, objective),
                assessment = COALESCE($4, assessment),
                plan = COALESCE($5, plan),
                treatment_modifications = COALESCE($6, treatment_modifications),
                progress_notes = COALESCE($7, progress_notes),
                is_mar = COALESCE($8, is_mar),
                updated_at = CURRENT_TIMESTAMP
            WHERE progress_id = $9
            RETURNING *`,
            [
                progress_date,
                subjective,
                objective,
                assessment,
                plan,
                treatment_modifications ? JSON.stringify(treatment_modifications) : null,
                progress_notes,
                is_mar !== undefined ? is_mar : null,
                progress_id
            ]
        );

        res.status(200).json({
            success: true,
            message: 'Progress note updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error updating progress note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete a progress note
export const deleteProgressNote = async (req, res) => {
    try {
        const { progress_id } = req.params;

        // Check if progress note exists
        const existingNote = await pool.query(
            'SELECT * FROM patient_daily_progress_notes WHERE progress_id = $1',
            [progress_id]
        );

        if (existingNote.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Progress note not found'
            });
        }

        await pool.query(
            'DELETE FROM patient_daily_progress_notes WHERE progress_id = $1',
            [progress_id]
        );

        res.status(200).json({
            success: true,
            message: 'Progress note deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting progress note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get progress notes with filters and search
export const getProgressNotesWithFilters = async (req, res) => {
    try {
        const {
            patient_id,
            casesheet_id,
            start_date,
            end_date,
            created_by,
            search,
            limit = 50,
            offset = 0
        } = req.query;

        let query = `
            SELECT 
                pn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM patient_daily_progress_notes pn
            LEFT JOIN patients p ON pn.patient_id = p.patient_id
            LEFT JOIN employees e ON pn.created_by = e.employee_id
            WHERE 1=1
        `;
        
        let queryParams = [];
        let paramCount = 0;

        if (patient_id) {
            paramCount++;
            query += ` AND pn.patient_id = $${paramCount}`;
            queryParams.push(patient_id);
        }

        if (casesheet_id) {
            paramCount++;
            query += ` AND pn.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        if (start_date) {
            paramCount++;
            query += ` AND pn.progress_date >= $${paramCount}`;
            queryParams.push(start_date);
        }

        if (end_date) {
            paramCount++;
            query += ` AND pn.progress_date <= $${paramCount}`;
            queryParams.push(end_date);
        }

        if (created_by) {
            paramCount++;
            query += ` AND pn.created_by = $${paramCount}`;
            queryParams.push(created_by);
        }

        if (search) {
            paramCount++;
            query += ` AND (
                pn.subjective ILIKE $${paramCount} OR 
                pn.objective ILIKE $${paramCount} OR 
                pn.assessment ILIKE $${paramCount} OR 
                pn.plan ILIKE $${paramCount} OR 
                pn.progress_notes ILIKE $${paramCount} OR
                p.first_name ILIKE $${paramCount} OR
                p.last_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
        }

        query += ` ORDER BY pn.progress_date DESC, pn.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count
        let countQuery = `
            SELECT COUNT(*) 
            FROM patient_daily_progress_notes pn
            LEFT JOIN patients p ON pn.patient_id = p.patient_id
            WHERE 1=1
        `;
        let countParams = [];

        paramCount = 0;
        if (patient_id) {
            paramCount++;
            countQuery += ` AND pn.patient_id = $${paramCount}`;
            countParams.push(patient_id);
        }
        if (casesheet_id) {
            paramCount++;
            countQuery += ` AND pn.casesheet_id = $${paramCount}`;
            countParams.push(casesheet_id);
        }
        if (start_date) {
            paramCount++;
            countQuery += ` AND pn.progress_date >= $${paramCount}`;
            countParams.push(start_date);
        }
        if (end_date) {
            paramCount++;
            countQuery += ` AND pn.progress_date <= $${paramCount}`;
            countParams.push(end_date);
        }
        if (created_by) {
            paramCount++;
            countQuery += ` AND pn.created_by = $${paramCount}`;
            countParams.push(created_by);
        }
        if (search) {
            paramCount++;
            countQuery += ` AND (
                pn.subjective ILIKE $${paramCount} OR 
                pn.objective ILIKE $${paramCount} OR 
                pn.assessment ILIKE $${paramCount} OR 
                pn.plan ILIKE $${paramCount} OR 
                pn.progress_notes ILIKE $${paramCount} OR
                p.first_name ILIKE $${paramCount} OR
                p.last_name ILIKE $${paramCount}
            )`;
            countParams.push(`%${search}%`);
        }

        const countResult = await pool.query(countQuery, countParams);
        const totalCount = parseInt(countResult.rows[0].count);

        res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                total: totalCount,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: (parseInt(offset) + result.rows.length) < totalCount
            }
        });

    } catch (error) {
        console.error('Error fetching progress notes with filters:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};