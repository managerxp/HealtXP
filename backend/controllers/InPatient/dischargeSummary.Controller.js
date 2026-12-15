import pool from '../../config/database.js';

// Create a new discharge summary
export const createDischargeSummary = async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        const {
            patient_id,
            casesheet_id,
            admission_id,
            bed_id,
            admission_time,
            discharge_date,
            discharge_time,
            discharge_type,
            length_of_stay_days,
            length_of_stay_hours,
            final_diagnosis_text,
            procedures_done,
            condition_at_discharge,
            treatment_summary,
            advice_on_discharge,
            follow_up_required = false,
            follow_up_date,
            procedures_performed,
            medications_prescribed,
            follow_up_instructions,
            created_by
        } = req.body;

        // Validate required fields
        if (!patient_id || !casesheet_id || !admission_id || !created_by) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Patient ID, Case Sheet ID, Admission ID and Created By are required'
            });
        }

        // Check if discharge summary already exists for this admission
        const existingSummary = await client.query(
            'SELECT summary_id FROM discharge_summaries WHERE admission_id = $1',
            [admission_id]
        );

        if (existingSummary.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Discharge summary already exists for this admission'
            });
        }

        // Clean date values - convert empty strings to null
        const cleanDischargeDate = discharge_date && discharge_date.trim() !== '' ? discharge_date : new Date();
        const cleanFollowUpDate = follow_up_date && follow_up_date.trim() !== '' ? follow_up_date : null;

        // Ensure length_of_stay values are integers
        const daysAsInt = parseInt(length_of_stay_days) || 0;
        const hoursAsInt = parseInt(length_of_stay_hours) || 0;

        // Insert discharge summary
        const summaryQuery = `
            INSERT INTO discharge_summaries (
                patient_id, 
                casesheet_id, 
                admission_id,
                bed_id,
                admission_time,
                discharge_date, 
                discharge_time, 
                discharge_type, 
                length_of_stay_days,
                length_of_stay_hours,
                final_diagnosis_text, 
                procedures_done, 
                condition_at_discharge, 
                treatment_summary, 
                advice_on_discharge,
                follow_up_required,
                follow_up_date,
                procedures_performed,
                medications_prescribed,
                follow_up_instructions,
                created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
            RETURNING *
        `;

        const summaryValues = [
            patient_id,
            casesheet_id,
            admission_id,
            bed_id || null,
            admission_time || new Date().toISOString(),
            cleanDischargeDate,
            discharge_time,
            discharge_type,
            daysAsInt,
            hoursAsInt,
            final_diagnosis_text ? JSON.stringify(final_diagnosis_text) : null,
            procedures_done ? JSON.stringify(procedures_done) : null,
            condition_at_discharge,
            treatment_summary,
            advice_on_discharge,
            follow_up_required,
            cleanFollowUpDate,
            procedures_performed ? JSON.stringify(procedures_performed) : null,
            medications_prescribed ? JSON.stringify(medications_prescribed) : null,
            follow_up_instructions,
            created_by
        ];

        const summaryResult = await client.query(summaryQuery, summaryValues);
        const dischargeSummary = summaryResult.rows[0];

        // Check and create bed service consumption record if bed_id exists
        let bedServiceConsumption = null;
        let bedServicePrice = null;
        if (bed_id) {
            // Check if bed service exists in service_item_mapping
            const bedServiceQueryResult = await client.query(
                `SELECT * FROM service_item_mapping 
                 WHERE service_type = 'bed' 
                 AND service_ref_id = $1 
                 AND is_active = true`,
                [bed_id]
            );

            if (bedServiceQueryResult.rows.length > 0) {
                const bedService = bedServiceQueryResult.rows[0];
                bedServicePrice = parseFloat(bedService.price);
                const totalAmount = bedServicePrice * hoursAsInt;

                // Insert into service_consumed table
                const serviceConsumedQuery = `
                    INSERT INTO service_consumed (
                        service_id,
                        patient_id,
                        casesheet_id,
                        price,
                        currency,
                        qty,
                        is_paid,
                        date_consumed,
                        created_date
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                    RETURNING *
                `;

                const serviceConsumedValues = [
                    bedService.service_id,
                    patient_id,
                    casesheet_id,
                    totalAmount,
                    bedService.currency || 'INR',
                    hoursAsInt, // Store length of stay hours in qty column
                    false, // Default is_paid to false
                    cleanDischargeDate,
                    new Date()
                ];

                const serviceConsumedResult = await client.query(serviceConsumedQuery, serviceConsumedValues);
                bedServiceConsumption = serviceConsumedResult.rows[0];
            } else {
                console.log(`No active bed service found for bed_id: ${bed_id}`);
            }
        }

        // Create patient encounter record
        const encounterQuery = `
            INSERT INTO patient_encounters (
                patient_id,
                casesheet_id,
                encounter_type,
                encounter_details,
                created_by
            ) VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;
        
        // Simple encounter details without extra queries
        const encounterDetails = {
            action: 'discharge_summary_created',
            summary_id: dischargeSummary.summary_id,
            admission_id: admission_id,
            discharge_info: {
                date: cleanDischargeDate,
                time: discharge_time,
                type: discharge_type,
                length_of_stay_days: daysAsInt,
                length_of_stay_hours: hoursAsInt
            },
            clinical_info: {
                final_diagnosis_recorded: !!final_diagnosis_text,
                condition_at_discharge: condition_at_discharge,
                treatment_summary_recorded: !!treatment_summary,
                advice_on_discharge_recorded: !!advice_on_discharge
            },
            follow_up: {
                required: follow_up_required,
                date: cleanFollowUpDate,
                instructions: follow_up_instructions
            },
            timestamp: new Date().toISOString()
        };
        
        const encounterResult = await client.query(encounterQuery, [
            patient_id,
            casesheet_id,
            'discharge_summary',
            encounterDetails,
            created_by
        ]);

        await client.query('COMMIT');

        // Prepare response
        const response = {
            success: true,
            message: 'Discharge summary created successfully',
            data: {
                discharge_summary: dischargeSummary,
                patient_encounter: encounterResult.rows[0]
            }
        };

        // Add bed service consumption to response if it exists
        if (bedServiceConsumption) {
            response.data.bed_service_consumption = {
                message: 'Bed service consumption recorded',
                data: bedServiceConsumption,
                calculation: {
                    price_per_hour: bedServicePrice,
                    length_of_stay_hours: hoursAsInt,
                    total_amount: bedServiceConsumption.price
                }
            };
        }

        res.status(201).json(response);

    } catch (error) {
        // Handle rollback carefully to avoid errors if already aborted
        try {
            await client.query('ROLLBACK');
        } catch (rollbackError) {
            console.log('Rollback error:', rollbackError.message);
        }
        
        console.error('Error creating discharge summary:', error);
        
        if (error.code === '23503') {
            return res.status(400).json({
                success: false,
                message: 'Invalid reference ID(s) provided'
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

// Get all discharge summaries for a patient
export const getDischargeSummariesByPatient = async (req, res) => {
    try {
        const { patient_id } = req.params;
        const { casesheet_id, limit = 50, offset = 0 } = req.query;

        let query = `
            SELECT 
                ds.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_date,
                a.admission_reason,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            WHERE ds.patient_id = $1
        `;
        
        let queryParams = [patient_id];
        let paramCount = 1;

        if (casesheet_id) {
            paramCount++;
            query += ` AND ds.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        query += ` ORDER BY ds.discharge_date DESC, ds.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count for pagination
        let countQuery = `SELECT COUNT(*) FROM discharge_summaries WHERE patient_id = $1`;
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
        console.error('Error fetching discharge summaries:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get discharge summaries by casesheet
export const getDischargeSummariesByCasesheet = async (req, res) => {
    try {
        const { casesheet_id } = req.params;
        const { limit = 50, offset = 0 } = req.query;

        const result = await pool.query(
            `SELECT 
                ds.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_reason,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            WHERE ds.casesheet_id = $1
            ORDER BY ds.discharge_date DESC, ds.created_at DESC
            LIMIT $2 OFFSET $3`,
            [casesheet_id, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const countResult = await pool.query(
            `SELECT COUNT(*) FROM discharge_summaries WHERE casesheet_id = $1`,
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
        console.error('Error fetching discharge summaries by casesheet:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get discharge summary by admission ID
export const getDischargeSummaryByAdmission = async (req, res) => {
    try {
        const { admission_id } = req.params;

        const result = await pool.query(
            `SELECT 
                ds.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                p.date_of_birth,
                p.gender,
                p.blood_group,
                a.admission_date,
                a.admission_reason,
                (SELECT ward_code FROM beds WHERE bed_id = a.bed_id) as ward_number,
                (SELECT bed_number FROM beds WHERE bed_id = a.bed_id) as bed_number,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation,
                cs.chief_complaint,
                cs.history_of_present_illness
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            LEFT JOIN casesheets cs ON ds.casesheet_id = cs.casesheet_id
            WHERE ds.admission_id = $1`,
            [admission_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Discharge summary not found for this admission'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching discharge summary by admission:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get single discharge summary by ID
export const getDischargeSummaryById = async (req, res) => {
    try {
        const { summary_id } = req.params;

        const result = await pool.query(
            `SELECT 
                ds.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                p.date_of_birth,
                p.gender,
                p.blood_group,
                c.phone_number,
                ad.address_line1 as address,
                a.admission_date,
                a.admission_reason,
                (SELECT ward_code FROM beds WHERE bed_id = a.bed_id) as ward_number,
                (SELECT bed_number FROM beds WHERE bed_id = a.bed_id) as bed_number,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation,
                cs.chief_complaint,
                cs.history_of_present_illness,
                cs.past_medical_history
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            LEFT JOIN casesheets cs ON ds.casesheet_id = cs.casesheet_id
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN address ad ON p.address_id = ad.address_id
            WHERE ds.summary_id = $1`,
            [summary_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Discharge summary not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error fetching discharge summary:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update a discharge summary
export const updateDischargeSummary = async (req, res) => {
    try {
        const { summary_id } = req.params;
        const {
            discharge_date,
            discharge_time,
            discharge_type,
            length_of_stay_days,
            final_diagnosis_text,
            procedures_done,
            condition_at_discharge,
            treatment_summary,
            advice_on_discharge,
            follow_up_required,
            follow_up_date,
            procedures_performed,
            medications_prescribed,
            follow_up_instructions
        } = req.body;

        // Check if discharge summary exists
        const existingSummary = await pool.query(
            'SELECT * FROM discharge_summaries WHERE summary_id = $1',
            [summary_id]
        );

        if (existingSummary.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Discharge summary not found'
            });
        }

        const result = await pool.query(
            `UPDATE discharge_summaries 
            SET discharge_date = COALESCE($1, discharge_date),
                discharge_time = COALESCE($2, discharge_time),
                discharge_type = COALESCE($3, discharge_type),
                length_of_stay_days = COALESCE($4, length_of_stay_days),
                final_diagnosis_text = COALESCE($5, final_diagnosis_text),
                procedures_done = COALESCE($6, procedures_done),
                condition_at_discharge = COALESCE($7, condition_at_discharge),
                treatment_summary = COALESCE($8, treatment_summary),
                advice_on_discharge = COALESCE($9, advice_on_discharge),
                follow_up_required = COALESCE($10, follow_up_required),
                follow_up_date = COALESCE($11, follow_up_date),
                procedures_performed = COALESCE($12, procedures_performed),
                medications_prescribed = COALESCE($13, medications_prescribed),
                follow_up_instructions = COALESCE($14, follow_up_instructions),
                created_at = CURRENT_TIMESTAMP
            WHERE summary_id = $15
            RETURNING *`,
            [
                discharge_date,
                discharge_time,
                discharge_type,
                length_of_stay_days,
                final_diagnosis_text ? JSON.stringify(final_diagnosis_text) : null,
                procedures_done ? JSON.stringify(procedures_done) : null,
                condition_at_discharge,
                treatment_summary,
                advice_on_discharge,
                follow_up_required,
                follow_up_date,
                procedures_performed ? JSON.stringify(procedures_performed) : null,
                medications_prescribed ? JSON.stringify(medications_prescribed) : null,
                follow_up_instructions,
                summary_id
            ]
        );

        res.status(200).json({
            success: true,
            message: 'Discharge summary updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        console.error('Error updating discharge summary:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete a discharge summary
export const deleteDischargeSummary = async (req, res) => {
    try {
        const { summary_id } = req.params;

        // Check if discharge summary exists
        const existingSummary = await pool.query(
            'SELECT * FROM discharge_summaries WHERE summary_id = $1',
            [summary_id]
        );

        if (existingSummary.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Discharge summary not found'
            });
        }

        await pool.query(
            'DELETE FROM discharge_summaries WHERE summary_id = $1',
            [summary_id]
        );

        res.status(200).json({
            success: true,
            message: 'Discharge summary deleted successfully'
        });

    } catch (error) {
        console.error('Error deleting discharge summary:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get discharge summaries with filters and search
export const getDischargeSummariesWithFilters = async (req, res) => {
    try {
        const {
            patient_id,
            casesheet_id,
            admission_id,
            start_date,
            end_date,
            discharge_type,
            follow_up_required,
            created_by,
            search,
            limit = 50,
            offset = 0
        } = req.query;

        let query = `
            SELECT 
                ds.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.patient_id,
                a.admission_date,
                a.admission_reason,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            WHERE 1=1
        `;
        
        let queryParams = [];
        let paramCount = 0;

        if (patient_id) {
            paramCount++;
            query += ` AND ds.patient_id = $${paramCount}`;
            queryParams.push(patient_id);
        }

        if (casesheet_id) {
            paramCount++;
            query += ` AND ds.casesheet_id = $${paramCount}`;
            queryParams.push(casesheet_id);
        }

        if (admission_id) {
            paramCount++;
            query += ` AND ds.admission_id = $${paramCount}`;
            queryParams.push(admission_id);
        }

        if (start_date) {
            paramCount++;
            query += ` AND ds.discharge_date >= $${paramCount}`;
            queryParams.push(start_date);
        }

        if (end_date) {
            paramCount++;
            query += ` AND ds.discharge_date <= $${paramCount}`;
            queryParams.push(end_date);
        }

        if (discharge_type) {
            paramCount++;
            query += ` AND ds.discharge_type = $${paramCount}`;
            queryParams.push(discharge_type);
        }

        if (follow_up_required !== undefined) {
            paramCount++;
            query += ` AND ds.follow_up_required = $${paramCount}`;
            queryParams.push(follow_up_required === "true");
        }

        if (created_by) {
            paramCount++;
            query += ` AND ds.created_by = $${paramCount}`;
            queryParams.push(created_by);
        }

        if (search) {
            paramCount++;
            query += ` AND (
                ds.treatment_summary ILIKE $${paramCount} OR 
                ds.advice_on_discharge ILIKE $${paramCount} OR
                ds.condition_at_discharge ILIKE $${paramCount} OR
                p.first_name ILIKE $${paramCount} OR
                p.last_name ILIKE $${paramCount}
            )`;
            queryParams.push(`%${search}%`);
        }

        query += ` ORDER BY ds.discharge_date DESC, ds.created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
        queryParams.push(parseInt(limit), parseInt(offset));

        const result = await pool.query(query, queryParams);

        // Get total count
        let countQuery = `
            SELECT COUNT(*) 
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            WHERE 1=1
        `;
        let countParams = [];

        paramCount = 0;
        if (patient_id) {
            paramCount++;
            countQuery += ` AND ds.patient_id = $${paramCount}`;
            countParams.push(patient_id);
        }
        if (casesheet_id) {
            paramCount++;
            countQuery += ` AND ds.casesheet_id = $${paramCount}`;
            countParams.push(casesheet_id);
        }
        if (admission_id) {
            paramCount++;
            countQuery += ` AND ds.admission_id = $${paramCount}`;
            countParams.push(admission_id);
        }
        if (start_date) {
            paramCount++;
            countQuery += ` AND ds.discharge_date >= $${paramCount}`;
            countParams.push(start_date);
        }
        if (end_date) {
            paramCount++;
            countQuery += ` AND ds.discharge_date <= $${paramCount}`;
            countParams.push(end_date);
        }
        if (discharge_type) {
            paramCount++;
            countQuery += ` AND ds.discharge_type = $${paramCount}`;
            countParams.push(discharge_type);
        }
        if (follow_up_required !== undefined) {
            paramCount++;
            countQuery += ` AND ds.follow_up_required = $${paramCount}`;
            countParams.push(follow_up_required === "true");
        }
        if (created_by) {
            paramCount++;
            countQuery += ` AND ds.created_by = $${paramCount}`;
            countParams.push(created_by);
        }
        if (search) {
            paramCount++;
            countQuery += ` AND (
                ds.treatment_summary ILIKE $${paramCount} OR 
                ds.advice_on_discharge ILIKE $${paramCount} OR
                ds.condition_at_discharge ILIKE $${paramCount} OR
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
        console.error('Error fetching discharge summaries with filters:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

//get all discharge summaries 
export const getAllDischargeSummaries = async (req, res) => {
    try {
        const { limit = 50, offset = 0, search = '', patient_id = '', status = '' } = req.query;
        
        let whereConditions = [];
        let queryParams = [parseInt(limit), parseInt(offset)];
        let paramCount = 2;

        // Build search conditions
        if (search) {
            paramCount += 1;
            whereConditions.push(`
                (p.first_name ILIKE $${paramCount} OR 
                 p.last_name ILIKE $${paramCount} OR 
                 p.patient_id::TEXT ILIKE $${paramCount} OR
                 ds.final_diagnosis_text::TEXT ILIKE $${paramCount})
            `);
            queryParams.push(`%${search}%`);
        }

        if (patient_id) {
            paramCount += 1;
            whereConditions.push(`p.patient_id = $${paramCount}`);
            queryParams.push(patient_id);
        }

        if (status) {
            paramCount += 1;
            whereConditions.push(`a.status = $${paramCount}`);
            queryParams.push(status);
        }

        const whereClause = whereConditions.length > 0 
            ? `WHERE ${whereConditions.join(' AND ')}` 
            : '';

        const result = await pool.query(
            `SELECT
                ds.*,
                p.patient_id,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                p.date_of_birth,
                p.gender,
                p.blood_group,
                p.insurance_id,
                p.government_id,
                p.abha_id,
                
                -- Admission details
                a.admission_id,
                a.admission_reason,
                a.admission_type,
                a.status as admission_status,
                a.discharge_time as actual_discharge_time,
                
                -- Bed details
                b.bed_number,
                b.ward_code,
                b.room_code,
                w.ward_name,
                r.room_name,
                fl.floor_name,
                bd.building_name,
                
                -- Employee/Creator details
                e.employee_id as created_by_id,
                e.first_name as created_by_first_name,
                e.last_name as created_by_last_name,
                e.designation as created_by_designation,
                e.department as created_by_department,
                
                -- Contact information
                c.phone_number as patient_phone,
                c.emergency_contact_name,
                c.emergency_contact_no,
                
                -- Address information
                addr.address_line1,
                addr.address_line2,
                addr.city,
                addr.state,
                addr.postal_code,
                
                -- Case sheet information
                cs.chief_complaint,
                cs.past_medical_history,
                cs.allergies as patient_allergies

            FROM discharge_summaries ds
            
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            LEFT JOIN casesheets cs ON ds.casesheet_id = cs.casesheet_id
            LEFT JOIN employees e ON ds.created_by = e.employee_id
            
            -- Bed and location joins
            LEFT JOIN beds b ON a.bed_id = b.bed_id
            LEFT JOIN wards w ON b.ward_code = w.ward_code
            LEFT JOIN rooms r ON b.room_code = r.room_code
            LEFT JOIN floors fl ON w.floor_id = fl.floor_id
            LEFT JOIN buildings bd ON fl.building_id = bd.building_id
            
            -- Contact and address joins
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN address addr ON p.address_id = addr.address_id
            
            ${whereClause}
            ORDER BY ds.discharge_date DESC, ds.created_at DESC
            LIMIT $1 OFFSET $2`,
            queryParams
        );

        // Get total count with same filters
        let countQuery = `
            SELECT COUNT(*) 
            FROM discharge_summaries ds
            LEFT JOIN patients p ON ds.patient_id = p.patient_id
            LEFT JOIN admissions a ON ds.admission_id = a.admission_id
            ${whereClause}
        `;

        const countResult = await pool.query(
            countQuery, 
            queryParams.slice(2) // Remove limit and offset params for count query
        );
        
        const totalCount = parseInt(countResult.rows[0].count);
        const currentCount = parseInt(offset) + result.rows.length;

        res.status(200).json({
            success: true,
            data: result.rows,
            pagination: {
                total: totalCount,
                limit: parseInt(limit),
                offset: parseInt(offset),
                hasMore: currentCount < totalCount,
                currentCount: currentCount
            },
            filters: {
                search: search || null,
                patient_id: patient_id || null,
                status: status || null
            }
        });

    } catch (error) {
        console.error('Error fetching all discharge summaries:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};
