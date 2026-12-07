import pool from '../config/database.js';

//create new opd follow up visit
export const createOpdFollowUpVisit = async (req, res) => {
    const {
        patient_id,
        follow_up_id, // ADD THIS - get from frontend
        visit_date,
        symptoms,
        diagnosis,
        treatment,
        next_visit_date,
        doctor_id
    } = req.body;

    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');

        // 1. First, get the latest casesheet_id for this patient
        const casesheetResult = await client.query(
            `SELECT casesheet_id FROM casesheets 
             WHERE patient_id = $1 
             ORDER BY created_at DESC 
             LIMIT 1`,
            [patient_id]
        );

        if (casesheetResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'No casesheet found for this patient' });
        }

        const casesheet_id = casesheetResult.rows[0].casesheet_id;

        // 2. Insert into opd_visits table with visit_type as 'follow_up'
        const opdVisitResult = await client.query(
            `INSERT INTO opd_visits 
             (patient_id, case_sheet_id, visit_date, visit_type, cheif_complaint, visit_status) 
             VALUES ($1, $2, $3, $4, $5, $6) 
             RETURNING visit_id`,
            [patient_id, casesheet_id, visit_date, 'follow_up', symptoms, 'completed']
        );

        const visit_id = opdVisitResult.rows[0].visit_id;

        // 3. Insert into check_ins table with check_in_type as 'follow_up'
        const checkInResult = await client.query(
            `INSERT INTO check_ins 
             (patient_id, case_sheet_id, notes, check_in_type, check_in_time) 
             VALUES ($1, $2, $3, $4, $5) 
             RETURNING check_in_id`,
            [patient_id, casesheet_id, `Follow-up visit: ${symptoms}`, 'follow_up', visit_date]
        );

        // 4. Update the SPECIFIC follow_ups record using follow_up_id from frontend
        if (follow_up_id) {
            await client.query(
                `UPDATE follow_ups 
                 SET status = 'completed', updated_at = CURRENT_TIMESTAMP 
                 WHERE follow_up_id = $1`,
                [follow_up_id]
            );
            console.log(`Updated follow_up_id ${follow_up_id} to completed status`);
        } else {
            console.log('No follow_up_id provided, skipping follow-up status update');
        }

        // 5. If next_visit_date is provided, create a new follow-up entry
        if (next_visit_date) {
            await client.query(
                `INSERT INTO follow_ups 
                 (patient_id, casesheet_id, follow_up_date, notes, status) 
                 VALUES ($1, $2, $3, $4, $5)`,
                [patient_id, casesheet_id, next_visit_date, `Next follow-up: ${diagnosis}`, 'pending']
            );
        }

        await client.query('COMMIT');

        res.status(201).json({
            message: 'OPD follow-up visit created successfully',
            visitId: visit_id,
            checkInId: checkInResult.rows[0].check_in_id,
            casesheetId: casesheet_id,
            followUpId: follow_up_id
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating OPD follow-up visit:', error);
        res.status(500).json({ message: 'Internal server error' });
    } finally {
        client.release();
    }
};

//get all odp visits
export const getAllOpdVisits = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                ov.visit_id,
                ov.visit_date,
                ov.visit_type,
                ov.visit_status,
                ov.cheif_complaint,
                
                -- Patient Details
                p.patient_id,
                p.first_name,
                p.last_name,
                p.date_of_birth,
                p.age,
                p.gender,
                p.blood_group,
                p.occupation,
                p.marital_status,
                p.spouse_name,
                p.attender_name,
                p.attender_ph_no,
                p.insurance_id,
                p.government_id,
                p.abha_id,
                p.photo_url,
                p.preferred_language,
                p.allergies,
                
                -- Address Details
                a.address_line1,
                a.address_line2,
                a.landmark,
                a.city,
                a.district,
                a.state,
                a.postal_code,
                a.country,
                
                -- Communication Details
                c.phone_number,
                c.emergency_contact_name,
                c.emergency_contact_no,
                c.email_id,
                c.guardian_name,
                c.guardian_contact_no,
                
                -- Casesheet Details
                cs.casesheet_id,
                cs.chief_complaint as casesheet_chief_complaint,
                cs.history_of_present_illness,
                cs.past_medical_history,
                cs.medications,
                cs.allergies as casesheet_allergies,
                cs.nursing_notes,
                cs.medical_notes,
                cs.preferred_departments,
                cs.status as casesheet_status,
                cs.created_at as casesheet_created_at,
                cs.updated_at as casesheet_updated_at,
                
                -- Appointment Details (if any)
                app.appointment_id,
                app.booking_number,
                app.status as appointment_status,
                app.notes as appointment_notes,
                app.created_at as appointment_created_at,

                -- Doctor Details from Appointment
                doc.employee_id as doctor_id,
                doc.first_name as doctor_first_name,
                doc.last_name as doctor_last_name,
                doc.specialization as doctor_specialization,
                doc.department as doctor_department,

                -- Check-in Details (if any)
                ci.check_in_id,
                ci.notes as check_in_notes,
                ci.check_in_type,
                ci.check_in_time

            FROM opd_visits ov
            LEFT JOIN patients p ON ov.patient_id = p.patient_id
            LEFT JOIN address a ON p.address_id = a.address_id
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN casesheets cs ON ov.case_sheet_id = cs.casesheet_id
            LEFT JOIN appointments app ON cs.appointment_id = app.appointment_id
            LEFT JOIN employees doc ON app.emp_id = doc.employee_id
            LEFT JOIN check_ins ci ON ov.patient_id = ci.patient_id AND ci.check_in_time::date = ov.visit_date::date
            ORDER BY ov.visit_date DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching OPD visits:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

//get opd visit today
export const getTodayOpdVisits = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                ov.visit_id,
                ov.visit_date,
                ov.visit_type,
                ov.visit_status,
                ov.cheif_complaint,
                
                -- Patient Details
                p.patient_id,
                p.first_name,
                p.last_name,
                p.date_of_birth,
                p.age,
                p.gender,
                p.blood_group,
                p.occupation,
                p.marital_status,
                p.spouse_name,
                p.attender_name,
                p.attender_ph_no,
                p.insurance_id,
                p.government_id,
                p.abha_id,
                p.photo_url,
                p.preferred_language,
                p.allergies,
                
                -- Address Details
                a.address_line1,
                a.address_line2,
                a.landmark,
                a.city,
                a.district,
                a.state,
                a.postal_code,
                a.country,
                
                -- Communication Details
                c.phone_number,
                c.emergency_contact_name,
                c.emergency_contact_no,
                c.email_id,
                c.guardian_name,
                c.guardian_contact_no,
                
                -- Casesheet Details
                cs.casesheet_id,
                cs.chief_complaint as casesheet_chief_complaint,
                cs.history_of_present_illness,
                cs.past_medical_history,
                cs.medications,
                cs.allergies as casesheet_allergies,
                cs.nursing_notes,
                cs.medical_notes,
                cs.preferred_departments,
                cs.status as casesheet_status,
                cs.created_at as casesheet_created_at,
                cs.updated_at as casesheet_updated_at,
                
                -- Appointment Details (if any)
                app.appointment_id,
                app.booking_number,
                app.status as appointment_status,
                app.notes as appointment_notes,
                app.created_at as appointment_created_at,

                -- Doctor Details from Appointment
                doc.employee_id as doctor_id,
                doc.first_name as doctor_first_name,
                doc.last_name as doctor_last_name,
                doc.specialization as doctor_specialization,
                doc.department as doctor_department,

                -- Check-in Details (if any)
                ci.check_in_id,
                ci.notes as check_in_notes,
                ci.check_in_type,
                ci.check_in_time

            FROM opd_visits ov
            LEFT JOIN patients p ON ov.patient_id = p.patient_id
            LEFT JOIN address a ON p.address_id = a.address_id
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN casesheets cs ON ov.case_sheet_id = cs.casesheet_id
            LEFT JOIN appointments app ON cs.appointment_id = app.appointment_id
            LEFT JOIN employees doc ON app.emp_id = doc.employee_id
            LEFT JOIN check_ins ci ON ov.patient_id = ci.patient_id AND ci.check_in_time::date = ov.visit_date::date
            WHERE ov.visit_date::date = CURRENT_DATE
            ORDER BY ov.visit_date DESC
        `);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching today\'s OPD visits:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Get OPD visits for a specific date
export const getOpdVisitsByDate = async (req, res) => {
    try {
        const { date } = req.query; // Expected format: YYYY-MM-DD
        
        if (!date) {
            return res.status(400).json({ message: 'Date parameter is required' });
        }

        // Validate date format
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(date)) {
            return res.status(400).json({ message: 'Invalid date format. Use YYYY-MM-DD' });
        }

        const result = await pool.query(`
            SELECT 
                ov.visit_id,
                ov.visit_date,
                ov.visit_type,
                ov.visit_status,
                ov.cheif_complaint,
                
                -- Patient Details
                p.patient_id,
                p.first_name,
                p.last_name,
                p.date_of_birth,
                p.age,
                p.gender,
                p.blood_group,
                p.occupation,
                p.marital_status,
                p.spouse_name,
                p.attender_name,
                p.attender_ph_no,
                p.insurance_id,
                p.government_id,
                p.abha_id,
                p.photo_url,
                p.preferred_language,
                p.allergies,
                
                -- Address Details
                a.address_line1,
                a.address_line2,
                a.landmark,
                a.city,
                a.district,
                a.state,
                a.postal_code,
                a.country,
                
                -- Communication Details
                c.phone_number,
                c.emergency_contact_name,
                c.emergency_contact_no,
                c.email_id,
                c.guardian_name,
                c.guardian_contact_no,
                
                -- Casesheet Details
                cs.casesheet_id,
                cs.chief_complaint as casesheet_chief_complaint,
                cs.history_of_present_illness,
                cs.past_medical_history,
                cs.medications,
                cs.allergies as casesheet_allergies,
                cs.nursing_notes,
                cs.medical_notes,
                cs.preferred_departments,
                cs.status as casesheet_status,
                cs.created_at as casesheet_created_at,
                cs.updated_at as casesheet_updated_at,
                
                -- Appointment Details (if any)
                app.appointment_id,
                app.booking_number,
                app.status as appointment_status,
                app.notes as appointment_notes,
                app.created_at as appointment_created_at,

                -- Doctor Details from Appointment
                doc.employee_id as doctor_id,
                doc.first_name as doctor_first_name,
                doc.last_name as doctor_last_name,
                doc.specialization as doctor_specialization,
                doc.department as doctor_department,

                -- Check-in Details (if any)
                ci.check_in_id,
                ci.notes as check_in_notes,
                ci.check_in_type,
                ci.check_in_time

            FROM opd_visits ov
            LEFT JOIN patients p ON ov.patient_id = p.patient_id
            LEFT JOIN address a ON p.address_id = a.address_id
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN casesheets cs ON ov.case_sheet_id = cs.casesheet_id
            LEFT JOIN appointments app ON cs.appointment_id = app.appointment_id
            LEFT JOIN employees doc ON app.emp_id = doc.employee_id
            LEFT JOIN check_ins ci ON ov.patient_id = ci.patient_id AND ci.check_in_time::date = ov.visit_date::date
            WHERE ov.visit_date::date = $1
            ORDER BY ov.visit_date DESC
        `, [date]);

        res.status(200).json({
            success: true,
            date: date,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching OPD visits by date:', error);
        res.status(500).json({ 
            success: false,
            message: 'Internal server error',
            error: error.message 
        });
    }
};

