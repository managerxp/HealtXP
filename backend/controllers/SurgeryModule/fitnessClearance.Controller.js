import pool from '../../config/database.js'; 

// Create a new fitness clearance record
export const createFitnessClearance = async (req, res) => {
    try {
        const {
            patient_id,
            casheet_id,
            surgery_id,
            surgery_order_id,
            height_cm,
            weight_kg,
            bmi,
            blood_pressure,
            heart_rate,
            respiratory_rate,
            temperature,
            spo2,
            dibetic_status,
            hypertension_status,
            cardiac_issues,
            pulmonary_issues,
            renal_issues,
            hepatic_issues,
            other_comorbidities,
            blood_sugar_level,
            previous_surgeries,
            fitness_status,
            recommendations,
            created_by
        } = req.body;

        // Validate required fields
        if (!patient_id) {
            return res.status(400).json({ 
                success: false, 
                message: 'patient_id is required' 
            });
        }

        // Handle JSONB fields - safely parse with deep unescaping
        const safeParseJSON = (input) => {
            if (!input) return null;
            if (typeof input === 'object') return input;
            
            if (typeof input === 'string') {
                let strInput = input.trim();
                // Skip parsing if it's just plain text (no braces or brackets)
                if (!strInput.startsWith('{') && !strInput.startsWith('[')) {
                    return null;
                }
                
                // Handle multiple levels of escaping by repeatedly trying to parse
                let attempts = 0;
                let lastErr = null;
                
                while (typeof strInput === 'string' && attempts < 10) {
                    try {
                        const parsed = JSON.parse(strInput);
                        return parsed; // Successfully parsed
                    } catch (e) {
                        lastErr = e;
                        // If parsing failed and string still looks escaped, try unescape and parse again
                        if (strInput.includes('\\\\') || strInput.includes('\\"')) {
                            // Try removing one level of escaping
                            strInput = strInput
                                .replace(/\\\\/g, '\\')
                                .replace(/\\"/g, '"');
                            attempts++;
                        } else {
                            break;
                        }
                    }
                }
                
                // If all else fails, return null
                return null;
            }
            return null;
        };

        let parsedComorbidities = safeParseJSON(other_comorbidities);
        let parsedSurgeries = safeParseJSON(previous_surgeries);

        // For JSONB columns in postgres, explicitly stringify objects/arrays to prevent escaping issues
        const comorbidForDb = parsedComorbidities ? JSON.stringify(parsedComorbidities) : null;
        const surgeriesForDb = parsedSurgeries ? JSON.stringify(parsedSurgeries) : null;
        
        // Ensure casheet_id is not null (use null if not provided)
        const finalCasheetId = casheet_id || null;

        const query = `
            INSERT INTO fitness_clearance_master (
                patient_id, casheet_id, surgery_id, surgery_order_id, height_cm, weight_kg, bmi,
                blood_pressure, heart_rate, respiratory_rate, temperature, spo2,
                dibetic_status, hypertension_status, cardiac_issues, pulmonary_issues,
                renal_issues, hepatic_issues, other_comorbidities, blood_sugar_level,
                prevoius_surgeries, fitness_status, recommendations, created_by
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24)
            RETURNING *;
        `;

        const values = [
            patient_id, finalCasheetId, surgery_id, surgery_order_id, height_cm, weight_kg, bmi,
            blood_pressure, heart_rate, respiratory_rate, temperature, spo2,
            dibetic_status, hypertension_status, cardiac_issues, pulmonary_issues,
            renal_issues, hepatic_issues, comorbidForDb, blood_sugar_level,
            surgeriesForDb, fitness_status, recommendations, created_by
        ];

        const result = await pool.query(query, values);
        
        // Update surgery order status to "Fitness Clearance" if surgery_order_id is provided
        if (surgery_order_id) {
            try {
                await pool.query(
                    `UPDATE surgery_orders SET status = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE order_id = $3`,
                    ['Fitness Clearance', created_by, surgery_order_id]
                );
            } catch (err) {
                console.warn('Warning: Could not update surgery order status:', err.message);
                // Don't fail the request if surgery order update fails
            }
        }
        
        res.status(201).json({
            success: true,
            message: 'Fitness clearance record created successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating fitness clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get all fitness clearance records
export const getAllFitnessClearances = async (req, res) => {
    try {
        // Add pagination support
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        // Optional filters
        const { patient_id, fitness_status, surgery_id } = req.query;
        
        let query = `
            SELECT 
                fcm.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                e.first_name as created_by_name,
                e.last_name as created_by_last_name
            FROM fitness_clearance_master fcm
            LEFT JOIN patients p ON fcm.patient_id = p.patient_id
            LEFT JOIN employees e ON fcm.created_by = e.employee_id
            WHERE 1=1
        `;
        
        const values = [];
        let valueIndex = 1;
        
        if (patient_id) {
            query += ` AND fcm.patient_id = $${valueIndex}`;
            values.push(patient_id);
            valueIndex++;
        }
        
        if (fitness_status) {
            query += ` AND fcm.fitness_status = $${valueIndex}`;
            values.push(fitness_status);
            valueIndex++;
        }
        
        if (surgery_id) {
            query += ` AND fcm.surgery_id = $${valueIndex}`;
            values.push(surgery_id);
            valueIndex++;
        }
        
        query += ` ORDER BY fcm.created_at DESC LIMIT $${valueIndex} OFFSET $${valueIndex + 1}`;
        values.push(limit, offset);
        
        // Get total count for pagination
        let countQuery = `SELECT COUNT(*) FROM fitness_clearance_master WHERE 1=1`;
        const countValues = [];
        let countIndex = 1;
        
        if (patient_id) {
            countQuery += ` AND patient_id = $${countIndex}`;
            countValues.push(patient_id);
            countIndex++;
        }
        
        if (fitness_status) {
            countQuery += ` AND fitness_status = $${countIndex}`;
            countValues.push(fitness_status);
            countIndex++;
        }
        
        const countResult = await pool.query(countQuery, countValues);
        const totalCount = parseInt(countResult.rows[0].count);
        
        const result = await pool.query(query, values);
        
        res.status(200).json({
            success: true,
            message: 'Fitness clearance records retrieved successfully',
            data: result.rows,
            pagination: {
                current_page: page,
                total_pages: Math.ceil(totalCount / limit),
                total_records: totalCount,
                records_per_page: limit
            }
        });
    } catch (error) {
        console.error('Error fetching fitness clearances:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get a single fitness clearance record by ID
export const getFitnessClearanceById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const query = `
            SELECT 
                fcm.*,
                p.first_name as patient_first_name,
                p.last_name as patient_last_name,
                cs.casheet_number,
                sm.surgery_name,
                e.created_by as created_by_name
            FROM fitness_clearance_master fcm
            LEFT JOIN patients p ON fcm.patient_id = p.patient_id
            LEFT JOIN casesheets cs ON fcm.casheet_id = cs.casesheet_id
            LEFT JOIN surgery_master sm ON fcm.surgery_id = sm.surgery_id
            LEFT JOIN employees e ON fcm.created_by = e.employee_id
            WHERE fcm.clearance_id = $1
        `;
        
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Fitness clearance record not found'
            });
        }
        
        res.status(200).json({
            success: true,
            message: 'Fitness clearance record retrieved successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching fitness clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update a fitness clearance record
export const updateFitnessClearance = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            patient_id,
            casheet_id,
            surgery_id,
            surgery_order_id,
            height_cm,
            weight_kg,
            bmi,
            blood_pressure,
            heart_rate,
            respiratory_rate,
            temperature,
            spo2,
            dibetic_status,
            hypertension_status,
            cardiac_issues,
            pulmonary_issues,
            renal_issues,
            hepatic_issues,
            other_comorbidities,
            blood_sugar_level,
            previous_surgeries,
            fitness_status,
            recommendations,
            updated_by
        } = req.body;
        
        // Check if record exists
        const checkQuery = 'SELECT * FROM fitness_clearance_master WHERE clearance_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Fitness clearance record not found'
            });
        }

        // Handle JSONB fields - safely parse with deep unescaping
        const safeParseJSON = (input) => {
            if (!input) return null;
            if (typeof input === 'object') return input;
            
            if (typeof input === 'string') {
                let strInput = input.trim();
                // Skip parsing if it's just plain text (no braces or brackets)
                if (!strInput.startsWith('{') && !strInput.startsWith('[')) {
                    return null;
                }
                
                // Handle multiple levels of escaping by repeatedly trying to parse
                let attempts = 0;
                let lastErr = null;
                
                while (typeof strInput === 'string' && attempts < 10) {
                    try {
                        const parsed = JSON.parse(strInput);
                        return parsed; // Successfully parsed
                    } catch (e) {
                        lastErr = e;
                        // If parsing failed and string still looks escaped, try unescape and parse again
                        if (strInput.includes('\\\\') || strInput.includes('\\"')) {
                            // Try removing one level of escaping
                            strInput = strInput
                                .replace(/\\\\/g, '\\')
                                .replace(/\\"/g, '"');
                            attempts++;
                        } else {
                            break;
                        }
                    }
                }
                
                // If all else fails, return null
                return null;
            }
            return null;
        };

        let parsedComorbidities = safeParseJSON(other_comorbidities);
        let parsedSurgeries = safeParseJSON(previous_surgeries);

        // For JSONB columns in postgres, explicitly stringify objects/arrays to prevent escaping issues
        const comorbidForDb = parsedComorbidities ? JSON.stringify(parsedComorbidities) : null;
        const surgeriesForDb = parsedSurgeries ? JSON.stringify(parsedSurgeries) : null;
        
        // Ensure casheet_id is not null (use null if not provided)
        const finalCasheetId = casheet_id || null;
        
        const query = `
            UPDATE fitness_clearance_master 
            SET 
                patient_id = COALESCE($1, patient_id),
                casheet_id = COALESCE($2, casheet_id),
                surgery_id = COALESCE($3, surgery_id),
                surgery_order_id = COALESCE($4, surgery_order_id),
                height_cm = COALESCE($5, height_cm),
                weight_kg = COALESCE($6, weight_kg),
                bmi = COALESCE($7, bmi),
                blood_pressure = COALESCE($8, blood_pressure),
                heart_rate = COALESCE($9, heart_rate),
                respiratory_rate = COALESCE($10, respiratory_rate),
                temperature = COALESCE($11, temperature),
                spo2 = COALESCE($12, spo2),
                dibetic_status = COALESCE($13, dibetic_status),
                hypertension_status = COALESCE($14, hypertension_status),
                cardiac_issues = COALESCE($15, cardiac_issues),
                pulmonary_issues = COALESCE($16, pulmonary_issues),
                renal_issues = COALESCE($17, renal_issues),
                hepatic_issues = COALESCE($18, hepatic_issues),
                other_comorbidities = COALESCE($19, other_comorbidities),
                blood_sugar_level = COALESCE($20, blood_sugar_level),
                prevoius_surgeries = COALESCE($21, prevoius_surgeries),
                fitness_status = COALESCE($22, fitness_status),
                recommendations = COALESCE($23, recommendations),
                updated_by = COALESCE($24, updated_by),
                updated_at = CURRENT_TIMESTAMP
            WHERE clearance_id = $25
            RETURNING *;
        `;
        
        const values = [
            patient_id, finalCasheetId, surgery_id, surgery_order_id, height_cm, weight_kg, bmi,
            blood_pressure, heart_rate, respiratory_rate, temperature, spo2,
            dibetic_status, hypertension_status, cardiac_issues, pulmonary_issues,
            renal_issues, hepatic_issues, comorbidForDb, blood_sugar_level,
            surgeriesForDb, fitness_status, recommendations, updated_by, id
        ];
        
        const result = await pool.query(query, values);
        
        // Update surgery order status to "Fitness Clearance" if surgery_order_id is provided
        if (surgery_order_id) {
            try {
                await pool.query(
                    `UPDATE surgery_orders SET status = $1, updated_at = CURRENT_TIMESTAMP, updated_by = $2 WHERE order_id = $3`,
                    ['Fitness Clearance', updated_by, surgery_order_id]
                );
            } catch (err) {
                console.warn('Warning: Could not update surgery order status:', err.message);
                // Don't fail the request if surgery order update fails
            }
        }
        
        res.status(200).json({
            success: true,
            message: 'Fitness clearance record updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating fitness clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete a fitness clearance record
export const deleteFitnessClearance = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if record exists
        const checkQuery = 'SELECT * FROM fitness_clearance_master WHERE clearance_id = $1';
        const checkResult = await pool.query(checkQuery, [id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Fitness clearance record not found'
            });
        }
        
        const query = 'DELETE FROM fitness_clearance_master WHERE clearance_id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Fitness clearance record deleted successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error deleting fitness clearance:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get fitness clearance by patient ID
export const getFitnessClearanceByPatientId = async (req, res) => {
    try {
        const { patientId } = req.params;
        
        const query = `
            SELECT * FROM fitness_clearance_master 
            WHERE patient_id = $1 
            ORDER BY created_at DESC
        `;
        
        const result = await pool.query(query, [patientId]);
        
        res.status(200).json({
            success: true,
            message: 'Fitness clearance records retrieved successfully',
            data: result.rows
        });
    } catch (error) {
        console.error('Error fetching fitness clearance by patient:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

//get gitclerance by surgery order id
export const getFitnessClearanceBySurgeryOrderId = async (req, res) => {
    try {
        const { surgeryOrderId } = req.params;                                                          
        const query = `
            SELECT * FROM fitness_clearance_master
            WHERE surgery_order_id = $1
            ORDER BY created_at DESC
        `;
        const result = await pool.query(query, [surgeryOrderId]);
        res.status(200).json({
            success: true,  
            message: 'Fitness clearance records retrieved successfully',
            data: result.rows
        });
    }
    catch (error) {
        console.error('Error fetching fitness clearance by surgery order id:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};
