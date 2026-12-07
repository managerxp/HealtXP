import pool from '../../config/database.js';

// Create a new nursing care note
export const createNursingCareNote = async (req, res) => {
    try {
        const {
            patient_id,
            casesheet_id,
            note_date,
            observations,
            medications_administered,
            vital_signs,
            intake_output,
            neurological_status,
            remarks,
            created_by
        } = req.body;

        // Validate required fields
        if (!patient_id || !casesheet_id) {
            return res.status(400).json({
                success: false,
                message: 'Patient ID and Case Sheet ID are required'
            });
        }

        const result = await pool.query(
            `INSERT INTO nursing_care_notes (
                patient_id, 
                casesheet_id, 
                note_date, 
                observations, 
                medications_administered, 
                vital_signs, 
                remarks,
                created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`,
            [
                patient_id,
                casesheet_id,
                note_date || new Date(),
                observations,
                medications_administered ? JSON.stringify(medications_administered) : null,
                vital_signs ? JSON.stringify({
                    ...vital_signs,
                    // Include intake_output and neurological_status in vital_signs JSONB
                    intake_output: intake_output || null,
                    neurological_status: neurological_status || null
                }) : null,
                remarks,
                created_by
            ]
        );

        // Also mirror vitals to opd_vitals & ipd_vitals for longitudinal patient monitoring
        if (vital_signs && typeof vital_signs === 'object') {
            try {
                // Find hospital_id and admission_id from casesheet or admissions
                const admCheck = await pool.query(
                    `SELECT admission_id, hospital_id FROM admissions WHERE case_sheet_id = $1 OR patient_id = $2 ORDER BY admission_id DESC LIMIT 1`,
                    [casesheet_id, patient_id]
                );
                const admissionId = admCheck.rows[0]?.admission_id || null;
                const hospitalId = admCheck.rows[0]?.hospital_id || 1;

                const sys = parseInt(vital_signs.blood_pressure_systolic || vital_signs.bp_systolic, 10) || null;
                const dia = parseInt(vital_signs.blood_pressure_diastolic || vital_signs.bp_diastolic, 10) || null;
                const hr = parseInt(vital_signs.heart_rate || vital_signs.pulse, 10) || null;
                const temp = parseFloat(vital_signs.temperature) || null;
                const resp = parseInt(vital_signs.respiratory_rate, 10) || null;
                const sp = parseFloat(vital_signs.oxygen_saturation || vital_signs.spo2) || null;
                const gluc = parseFloat(vital_signs.blood_sugar || vital_signs.blood_glucose) || null;
                const pain = parseInt(vital_signs.pain_level || vital_signs.pain_score, 10) || 0;
                const hgt = parseFloat(vital_signs.height_cm || vital_signs.height) || null;
                const wgt = parseFloat(vital_signs.weight_kg || vital_signs.weight) || null;

                if (sys || dia || hr || temp || resp || sp) {
                    await pool.query(`
                        INSERT INTO opd_vitals (
                            hospital_id, patient_id, admission_id, casesheet_id, source,
                            blood_pressure_systolic, blood_pressure_diastolic, heart_rate,
                            temperature, respiratory_rate, spo2, blood_glucose, pain_score,
                            height, weight,
                            created_by, notes, created_at, updated_at
                        ) VALUES ($1, $2, $3, $4, 'IPD Nursing Note', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $17)
                    `, [
                        hospitalId,
                        patient_id,
                        admissionId,
                        casesheet_id,
                        sys, dia, hr, temp, resp, sp, gluc, pain,
                        hgt, wgt,
                        created_by || null,
                        observations || 'Nursing Care Note vitals',
                        note_date || new Date()
                    ]);

                    if (admissionId) {
                        await pool.query(`
                            INSERT INTO ipd_vitals (
                                hospital_id, admission_id, patient_id, recorded_at,
                                blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, temperature,
                                spo2, respiratory_rate, blood_glucose, pain_score,
                                height_cm, weight_kg, recorded_by, notes
                            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
                        `, [
                            hospitalId,
                            admissionId,
                            patient_id,
                            note_date || new Date(),
                            sys, dia, hr, temp, sp, resp, gluc, pain,
                            hgt, wgt,
                            created_by || null,
                            observations || 'Nursing Care Note vitals'
                        ]);
                    }
                }
            } catch (mirrorErr) {
                console.warn('Could not mirror nursing note vitals to opd_vitals:', mirrorErr.message);
            }
        }

        res.status(201).json({
            success: true,
            message: 'Nursing care note created successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error creating nursing care note:', error);
        
        // Handle foreign key constraint violations
        if (error.code === '23503') {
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

// Get all nursing care notes for a patient
export const getNursingCareNotesByPatient = async (req, res) => {
    try {
        const { patient_id } = req.params;
        const { casesheet_id, limit = 50, offset = 0 } = req.query;

        let query = `
            SELECT 
                ncn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM nursing_care_notes ncn
            LEFT JOIN patients p ON ncn.patient_id = p.patient_id
            LEFT JOIN employees e ON ncn.created_by = e.employee_id
            WHERE ncn.patient_id = $1
        `;
        
        let queryParams = [patient_id];
        let paramCount = 1;

        if (casesheet_id) {
            paramCount++;
            query += ` AND ncn.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        query += ` ORDER BY ncn.note_date DESC, ncn.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count for pagination
        let countQuery = `SELECT COUNT(*) FROM nursing_care_notes WHERE patient_id = $1`;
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
        console.error('Error fetching nursing care notes:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get nursing care notes by casesheet
export const getNursingCareNotesByCasesheet = async (req, res) => {
    try {
        const { casesheet_id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        const result = await pool.query(
            `SELECT 
                ncn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM nursing_care_notes ncn
            LEFT JOIN patients p ON ncn.patient_id = p.patient_id
            LEFT JOIN employees e ON ncn.created_by = e.employee_id
            WHERE ncn.casesheet_id = $1
            ORDER BY ncn.note_date DESC, ncn.created_at DESC
            LIMIT $2 OFFSET $3`,
            [casesheet_id, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM nursing_care_notes WHERE casesheet_id = $1`,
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
        console.error('Error fetching nursing care notes by casesheet:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get single nursing care note by ID
export const getNursingCareNoteById = async (req, res) => {
    try {
        const { note_id } = req.params;

        const result = await pool.query(
            `SELECT 
                ncn.*,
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
            FROM nursing_care_notes ncn
            LEFT JOIN patients p ON ncn.patient_id = p.patient_id
            LEFT JOIN employees e ON ncn.created_by = e.employee_id
            LEFT JOIN casesheets cs ON ncn.casesheet_id = cs.casesheet_id
            WHERE ncn.note_id = $1`,
            [note_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Nursing care note not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching nursing care note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update a nursing care note
export const updateNursingCareNote = async (req, res) => {
    try {
        const { note_id } = req.params;
        const {
            note_date,
            observations,
            medications_administered,
            vital_signs,
            remarks
        } = req.body;

        // Check if nursing care note exists
        const existingNote = await pool.query(
            'SELECT * FROM nursing_care_notes WHERE note_id = $1',
            [note_id]
        );

        if (existingNote.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Nursing care note not found'
            });
        }

        const result = await pool.query(
            `UPDATE nursing_care_notes 
            SET note_date = COALESCE($1, note_date),
                observations = COALESCE($2, observations),
                medications_administered = COALESCE($3, medications_administered),
                vital_signs = COALESCE($4, vital_signs),
                remarks = COALESCE($5, remarks),
                created_at = CURRENT_TIMESTAMP
            WHERE note_id = $6
            RETURNING *`,
            [
                note_date,
                observations,
                medications_administered ? JSON.stringify(medications_administered) : null,
                vital_signs ? JSON.stringify(vital_signs) : null,
                remarks,
                note_id
            ]
        );

        res.status(200).json({
            success: true,
            message: 'Nursing care note updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error updating nursing care note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete a nursing care note
export const deleteNursingCareNote = async (req, res) => {
    try {
        const { note_id } = req.params;

        // Check if nursing care note exists
        const existingNote = await pool.query(
            'SELECT * FROM nursing_care_notes WHERE note_id = $1',
            [note_id]
        );

        if (existingNote.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Nursing care note not found'
            });
        }

        await pool.query(
            'DELETE FROM nursing_care_notes WHERE note_id = $1',
            [note_id]
        );

        res.status(200).json({
            success: true,
            message: 'Nursing care note deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting nursing care note:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get nursing care notes with filters and search
export const getNursingCareNotesWithFilters = async (req, res) => {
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
                ncn.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM nursing_care_notes ncn
            LEFT JOIN patients p ON ncn.patient_id = p.patient_id
            LEFT JOIN employees e ON ncn.created_by = e.employee_id
            WHERE 1=1
        `;
        
        let queryParams = [];
        let paramCount = 0;

        if (patient_id) {
            paramCount++;
            query += ` AND ncn.patient_id = $${paramCount}`;
            queryParams.push(patient_id);
        }

        if (casesheet_id) {
            paramCount++;
            query += ` AND ncn.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        if (start_date) {
            paramCount++;
            query += ` AND ncn.note_date >= $${paramCount}`;
            queryParams.push(start_date);
        }

        if (end_date) {
            paramCount++;
            query += ` AND ncn.note_date <= $${paramCount}`;
            queryParams.push(end_date);
        }

        if (created_by) {
            paramCount++;
            query += ` AND ncn.created_by = $${paramCount}`;
            queryParams.push(created_by);
        }

        if (search) {
            paramCount++;
            query += ` AND (
                ncn.observations ILIKE $${paramCount} OR 
                ncn.remarks ILIKE $${paramCount} OR
                p.first_name ILIKE $${paramCount} OR
                p.last_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
        }

        query += ` ORDER BY ncn.note_date DESC, ncn.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count
        let countQuery = `
            SELECT COUNT(*) 
            FROM nursing_care_notes ncn
            LEFT JOIN patients p ON ncn.patient_id = p.patient_id
            WHERE 1=1
        `;
        let countParams = [];

        paramCount = 0;
        if (patient_id) {
            paramCount++;
            countQuery += ` AND ncn.patient_id = $${paramCount}`;
            countParams.push(patient_id);
        }
        if (casesheet_id) {
            paramCount++;
            countQuery += ` AND ncn.casesheet_id = $${paramCount}`;
            countParams.push(casesheet_id);
        }
        if (start_date) {
            paramCount++;
            countQuery += ` AND ncn.note_date >= $${paramCount}`;
            countParams.push(start_date);
        }
        if (end_date) {
            paramCount++;
            countQuery += ` AND ncn.note_date <= $${paramCount}`;
            countParams.push(end_date);
        }
        if (created_by) {
            paramCount++;
            countQuery += ` AND ncn.created_by = $${paramCount}`;
            countParams.push(created_by);
        }
        if (search) {
            paramCount++;
            countQuery += ` AND (
                ncn.observations ILIKE $${paramCount} OR 
                ncn.remarks ILIKE $${paramCount} OR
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
        console.error('Error fetching nursing care notes with filters:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

//get vital signs by casesheet id
export const getVitalSignsByCasesheet = async (req, res) => {
    try {
        const { casesheet_id } = req.params;
        const result = await
            pool.query(
                `SELECT
                    ncn.note_id,
                    ncn.note_date,
                    ncn.medications_administered,
                    ncn.vital_signs
                FROM nursing_care_notes ncn
                WHERE ncn.casesheet_id = $1
                ORDER BY ncn.note_date DESC, ncn.created_at DESC`,
                [casesheet_id]
            );
        res.status(200).json({
            success: true,
            data: result.rows
        });
    }
    catch (error) {
        console.error('Error fetching vital signs by casesheet:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};
