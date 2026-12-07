import pool from '../../config/database.js';

// Get all radiology records with pagination, search, and filters
export const getAllRadiology = async (req, res) => {
    try {
        const { is_active, search, page = 1, limit = 10, hospital_id, modality, service_id } = req.query;

        // Validate hospital_id is required
        if (!hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'hospital_id is required'
            });
        }

        let query = `
            SELECT r.*, 
                   CONCAT(e1.first_name, ' ', e1.last_name) as created_by_name,
                   CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name,
                   s.service_name,
                   s.service_type,
                   s.price AS service_price,
                   s.currency AS service_currency,
                   s.valid_from AS service_valid_from,
                   s.valid_to AS service_valid_to,
                   s.tax_id,
                   t.tax_name,
                   t.tax_percent,
                   t.tax_code
            FROM radiology_master r
            LEFT JOIN employees e1 ON r.created_by = e1.employee_id
            LEFT JOIN employees e2 ON r.updated_by = e2.employee_id
            LEFT JOIN service_item_mapping s ON r.service_id = s.service_id
            LEFT JOIN tax_master t ON s.tax_id = t.tax_id
            WHERE r.hospital_id = $1
        `;

        const values = [hospital_id];
        let valueCounter = 2;

        // Filter by active status
        if (is_active !== undefined) {
            query += ` AND r.is_active = $${valueCounter}`;
            values.push(is_active === 'true');
            valueCounter++;
        }

        // Filter by modality
        if (modality) {
            query += ` AND r.modality ILIKE $${valueCounter}`;
            values.push(`%${modality}%`);
            valueCounter++;
        }

        // Filter by service_id
        if (service_id) {
            query += ` AND r.service_id = $${valueCounter}`;
            values.push(service_id);
            valueCounter++;
        }

        // Search functionality
        if (search) {
            query += ` AND (r.radiology_name ILIKE $${valueCounter} 
                     OR r.modality ILIKE $${valueCounter}
                     OR r.description ILIKE $${valueCounter}
                     OR s.service_name ILIKE $${valueCounter})`;
            values.push(`%${search}%`);
            valueCounter++;
        }

        // Add sorting
        query += ` ORDER BY r.radiology_id DESC`;

        // Add pagination
        const offset = (page - 1) * limit;
        query += ` LIMIT $${valueCounter} OFFSET $${valueCounter + 1}`;
        values.push(limit, offset);

        const result = await pool.query(query, values);

        // Get total count for pagination
        let countQuery = `
            SELECT COUNT(*) 
            FROM radiology_master r
            LEFT JOIN service_item_mapping s ON r.service_id = s.service_id
            WHERE r.hospital_id = $1
        `;
        const countValues = [hospital_id];
        let countCounter = 2;

        if (is_active !== undefined) {
            countQuery += ` AND r.is_active = $${countCounter}`;
            countValues.push(is_active === 'true');
            countCounter++;
        }

        if (modality) {
            countQuery += ` AND r.modality ILIKE $${countCounter}`;
            countValues.push(`%${modality}%`);
            countCounter++;
        }

        if (service_id) {
            countQuery += ` AND r.service_id = $${countCounter}`;
            countValues.push(service_id);
            countCounter++;
        }

        if (search) {
            countQuery += ` AND (r.radiology_name ILIKE $${countCounter} 
                         OR r.modality ILIKE $${countCounter}
                         OR r.description ILIKE $${countCounter}
                         OR s.service_name ILIKE $${countCounter})`;
            countValues.push(`%${search}%`);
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
            },
            hospital_id: hospital_id
        });
    } catch (error) {
        console.error('Error in getAllRadiology:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Create a new radiology record
export const createRadiology = async (req, res) => {
    const client = await pool.connect();

    try {
        const {
            modality,
            radiology_name,
            description,
            is_active,
            created_by,
            hospital_id,
            // Option 1: Link to existing service_id from service_item_mapping
            service_id,
            // Option 2: Fields to auto-create linked service_item_mapping entry
            price,
            service_name,   // optional, defaults to radiology_name
            currency,       // optional, defaults to 'INR'
            tax_id,         // optional
            valid_from,     // required in service_item_mapping; defaults to current date (YYYY-MM-DD)
            valid_to        // optional date
        } = req.body;

        // Validate required fields
        if (!modality || !radiology_name || !hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'Modality, radiology name and hospital ID are required fields'
            });
        }

        let priceValue = null;
        let resolvedValidFrom = null;
        let resolvedValidTo = null;

        // If no existing service_id is provided, price is required to auto-create service
        if (!service_id) {
            if (price === undefined || price === null || price === '') {
                return res.status(400).json({
                    success: false,
                    message: 'Price is required to create a radiology service'
                });
            }

            priceValue = parseFloat(price);
            if (isNaN(priceValue) || priceValue < 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Price must be a valid non-negative number'
                });
            }

            // valid_from date validation (required NOT NULL in service_item_mapping)
            resolvedValidFrom = valid_from
                ? (typeof valid_from === 'string' ? valid_from.split('T')[0] : new Date(valid_from).toISOString().split('T')[0])
                : new Date().toISOString().split('T')[0];

            if (isNaN(new Date(resolvedValidFrom).getTime())) {
                return res.status(400).json({
                    success: false,
                    message: 'valid_from must be a valid date (YYYY-MM-DD)'
                });
            }

            // valid_to date validation (optional)
            if (valid_to) {
                resolvedValidTo = typeof valid_to === 'string' ? valid_to.split('T')[0] : new Date(valid_to).toISOString().split('T')[0];
                if (isNaN(new Date(resolvedValidTo).getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: 'valid_to must be a valid date (YYYY-MM-DD)'
                    });
                }
                if (resolvedValidTo < resolvedValidFrom) {
                    return res.status(400).json({
                        success: false,
                        message: 'valid_to date cannot be earlier than valid_from date'
                    });
                }
            }
        }

        await client.query('BEGIN');

        // Validate hospital exists
        const hospitalCheck = await client.query(
            'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
            [hospital_id]
        );

        if (hospitalCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Hospital not found'
            });
        }

        // Validate tax if provided
        if (tax_id) {
            const taxCheck = await client.query(
                'SELECT tax_id FROM tax_master WHERE tax_id = $1',
                [tax_id]
            );

            if (taxCheck.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({
                    success: false,
                    message: 'Tax not found'
                });
            }
        }

        // Check for duplicate radiology_name in same hospital
        const duplicateCheck = await client.query(
            'SELECT radiology_id FROM radiology_master WHERE hospital_id = $1 AND LOWER(TRIM(radiology_name)) = LOWER(TRIM($2))',
            [hospital_id, radiology_name]
        );

        if (duplicateCheck.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                success: false,
                message: 'Radiology name already exists for this hospital'
            });
        }

        let finalServiceId;

        if (service_id) {
            // Validate provided service exists for this hospital
            const serviceCheck = await client.query(
                'SELECT service_id FROM service_item_mapping WHERE service_id = $1 AND hospital_id = $2',
                [service_id, hospital_id]
            );

            if (serviceCheck.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({
                    success: false,
                    message: 'Selected service item not found for this hospital'
                });
            }

            finalServiceId = service_id;
        } else {
            // 1. Create the service_item_mapping entry according to the schema
            const resolvedServiceName = (service_name && service_name.trim())
                ? service_name.trim()
                : radiology_name.trim();

            const resolvedCurrency = currency || 'INR';

            const serviceInsertQuery = `
                INSERT INTO service_item_mapping (
                    hospital_id,
                    tax_id,
                    service_name,
                    service_type,
                    service_ref_id,
                    price,
                    currency,
                    valid_from,
                    valid_to,
                    is_active,
                    created_at
                ) VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP
                ) RETURNING service_id
            `;

            const serviceValues = [
                hospital_id,
                tax_id ? parseInt(tax_id) : null,
                resolvedServiceName,
                'radiology',
                0, // placeholder, will update after radiology insert
                priceValue,
                resolvedCurrency,
                resolvedValidFrom,
                resolvedValidTo,
                is_active !== undefined ? is_active : true
            ];

            const serviceResult = await client.query(serviceInsertQuery, serviceValues);
            finalServiceId = serviceResult.rows[0].service_id;
        }

        // 2. Insert radiology master with the service_id, created_by, updated_by
        const radiologyInsertQuery = `
            INSERT INTO radiology_master (
                hospital_id,
                service_id,
                modality,
                radiology_name,
                description,
                is_active,
                created_by,
                created_at,
                updated_by,
                updated_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8, CURRENT_TIMESTAMP)
            RETURNING *
        `;

        const radiologyValues = [
            hospital_id,
            finalServiceId,
            modality.trim(),
            radiology_name.trim(),
            description ? description.trim() : null,
            is_active !== undefined ? is_active : true,
            created_by || null,
            created_by || null
        ];

        const radiologyResult = await client.query(radiologyInsertQuery, radiologyValues);
        const radiologyId = radiologyResult.rows[0].radiology_id;

        // 3. Update service_ref_id to point to the radiology_id if auto-created
        if (!service_id) {
            await client.query(
                'UPDATE service_item_mapping SET service_ref_id = $1 WHERE service_id = $2',
                [radiologyId, finalServiceId]
            );
        }

        // Get created by name for response
        let createdByName = null;
        if (created_by) {
            const nameResult = await client.query(
                `SELECT CONCAT(first_name, ' ', last_name) as name FROM employees WHERE employee_id = $1`,
                [created_by]
            );
            createdByName = nameResult.rows[0]?.name || null;
        }

        // Get complete service & tax details
        const serviceDetailsResult = await client.query(
            `SELECT s.service_id, s.service_name, s.service_type, s.price, s.currency, 
                    s.valid_from, s.valid_to, s.service_ref_id, s.tax_id,
                    t.tax_name, t.tax_percent, t.tax_code
             FROM service_item_mapping s
             LEFT JOIN tax_master t ON s.tax_id = t.tax_id
             WHERE s.service_id = $1`,
            [finalServiceId]
        );

        await client.query('COMMIT');

        const serviceDetails = serviceDetailsResult.rows[0] || {};

        const responseData = {
            ...radiologyResult.rows[0],
            created_by_name: createdByName,
            updated_by_name: createdByName,
            service_id: finalServiceId,
            service_name: serviceDetails.service_name || null,
            service_type: serviceDetails.service_type || null,
            service_price: serviceDetails.price || null,
            service_currency: serviceDetails.currency || null,
            service_valid_from: serviceDetails.valid_from || null,
            service_valid_to: serviceDetails.valid_to || null,
            service_ref_id: serviceDetails.service_ref_id || null,
            tax_id: serviceDetails.tax_id || null,
            tax_name: serviceDetails.tax_name || null,
            tax_percent: serviceDetails.tax_percent || null,
            tax_code: serviceDetails.tax_code || null
        };

        res.status(201).json({
            success: true,
            message: 'Radiology record and service created successfully',
            data: responseData
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in createRadiology:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            details: error.detail || null,
            code: error.code || null
        });
    } finally {
        client.release();
    }
};

// Get radiology by ID
export const getRadiologyById = async (req, res) => {
    try {
        const { id } = req.params;

        const query = `
            SELECT r.*, 
                   CONCAT(e1.first_name, ' ', e1.last_name) as created_by_name,
                   CONCAT(e2.first_name, ' ', e2.last_name) as updated_by_name,
                   s.service_name,
                   s.service_type,
                   s.price AS service_price,
                   s.currency AS service_currency,
                   s.valid_from AS service_valid_from,
                   s.valid_to AS service_valid_to,
                   s.tax_id,
                   t.tax_name,
                   t.tax_percent,
                   t.tax_code,
                   h.hospital_name,
                   h.hospital_code
            FROM radiology_master r
            LEFT JOIN employees e1 ON r.created_by = e1.employee_id
            LEFT JOIN employees e2 ON r.updated_by = e2.employee_id
            LEFT JOIN service_item_mapping s ON r.service_id = s.service_id
            LEFT JOIN tax_master t ON s.tax_id = t.tax_id
            LEFT JOIN hospital_info h ON r.hospital_id = h.hospital_id
            WHERE r.radiology_id = $1
        `;

        const result = await pool.query(query, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology record not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error in getRadiologyById:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Update radiology record
export const updateRadiology = async (req, res) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const {
            modality,
            radiology_name,
            description,
            is_active,
            updated_by,
            service_id,
            // Fields to update linked service_item_mapping
            price,
            service_name,
            currency,
            tax_id,
            valid_from,
            valid_to
        } = req.body;

        await client.query('BEGIN');

        // Check if record exists
        const checkResult = await client.query(
            'SELECT * FROM radiology_master WHERE radiology_id = $1',
            [id]
        );

        if (checkResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Radiology record not found'
            });
        }

        const existingRecord = checkResult.rows[0];

        // Validate service if being changed
        if (service_id !== undefined && service_id !== existingRecord.service_id) {
            const serviceCheck = await client.query(
                'SELECT service_id FROM service_item_mapping WHERE service_id = $1',
                [service_id]
            );

            if (serviceCheck.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(404).json({
                    success: false,
                    message: 'Service not found'
                });
            }
        }

        // Check for duplicate radiology_name if being changed
        if (radiology_name && radiology_name.trim().toLowerCase() !== existingRecord.radiology_name.trim().toLowerCase()) {
            const duplicateCheck = await client.query(
                'SELECT radiology_id FROM radiology_master WHERE hospital_id = $1 AND LOWER(TRIM(radiology_name)) = LOWER(TRIM($2)) AND radiology_id != $3',
                [existingRecord.hospital_id, radiology_name, id]
            );

            if (duplicateCheck.rows.length > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: 'Radiology name already exists for this hospital'
                });
            }
        }

        // Build dynamic update query for radiology_master
        const updates = [];
        const values = [];
        let valueCounter = 1;

        if (modality !== undefined) {
            updates.push(`modality = $${valueCounter}`);
            values.push(modality.trim());
            valueCounter++;
        }

        if (radiology_name !== undefined) {
            updates.push(`radiology_name = $${valueCounter}`);
            values.push(radiology_name.trim());
            valueCounter++;
        }

        if (description !== undefined) {
            updates.push(`description = $${valueCounter}`);
            values.push(description ? description.trim() : null);
            valueCounter++;
        }

        if (is_active !== undefined) {
            updates.push(`is_active = $${valueCounter}`);
            values.push(is_active);
            valueCounter++;
        }

        if (updated_by !== undefined) {
            updates.push(`updated_by = $${valueCounter}`);
            values.push(updated_by);
            valueCounter++;
        }

        if (service_id !== undefined) {
            updates.push(`service_id = $${valueCounter}`);
            values.push(service_id);
            valueCounter++;
        }

        // Always update updated_at timestamp
        updates.push(`updated_at = CURRENT_TIMESTAMP`);

        const query = `
            UPDATE radiology_master 
            SET ${updates.join(', ')}
            WHERE radiology_id = $${valueCounter}
            RETURNING *
        `;

        values.push(id);

        const result = await client.query(query, values);

        // Update linked service_item_mapping if service fields are provided
        const targetServiceId = service_id !== undefined ? service_id : existingRecord.service_id;
        const serviceUpdates = [];
        const serviceValues = [];
        let serviceCounter = 1;

        if (price !== undefined && price !== null && price !== '') {
            const priceVal = parseFloat(price);
            if (isNaN(priceVal) || priceVal < 0) {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    success: false,
                    message: 'Price must be a valid non-negative number'
                });
            }
            serviceUpdates.push(`price = $${serviceCounter}`);
            serviceValues.push(priceVal);
            serviceCounter++;
        }

        if (service_name !== undefined) {
            serviceUpdates.push(`service_name = $${serviceCounter}`);
            serviceValues.push(service_name.trim());
            serviceCounter++;
        }

        if (currency !== undefined) {
            serviceUpdates.push(`currency = $${serviceCounter}`);
            serviceValues.push(currency);
            serviceCounter++;
        }

        if (tax_id !== undefined) {
            serviceUpdates.push(`tax_id = $${serviceCounter}`);
            serviceValues.push(tax_id ? parseInt(tax_id) : null);
            serviceCounter++;
        }

        if (valid_from !== undefined && valid_from !== null && valid_from !== '') {
            const vFrom = typeof valid_from === 'string' ? valid_from.split('T')[0] : new Date(valid_from).toISOString().split('T')[0];
            serviceUpdates.push(`valid_from = $${serviceCounter}`);
            serviceValues.push(vFrom);
            serviceCounter++;
        }

        if (valid_to !== undefined) {
            const vTo = valid_to ? (typeof valid_to === 'string' ? valid_to.split('T')[0] : new Date(valid_to).toISOString().split('T')[0]) : null;
            serviceUpdates.push(`valid_to = $${serviceCounter}`);
            serviceValues.push(vTo);
            serviceCounter++;
        }

        if (is_active !== undefined) {
            serviceUpdates.push(`is_active = $${serviceCounter}`);
            serviceValues.push(is_active);
            serviceCounter++;
        }

        if (serviceUpdates.length > 0) {
            serviceValues.push(targetServiceId);
            await client.query(
                `UPDATE service_item_mapping SET ${serviceUpdates.join(', ')} WHERE service_id = $${serviceCounter}`,
                serviceValues
            );
        }

        // Get updated by name for response
        let updatedByName = null;
        if (updated_by) {
            const nameResult = await client.query(
                `SELECT CONCAT(first_name, ' ', last_name) as name FROM employees WHERE employee_id = $1`,
                [updated_by]
            );
            updatedByName = nameResult.rows[0]?.name || null;
        }

        // Get complete updated service details with tax
        const serviceResult = await client.query(
            `SELECT s.service_id, s.service_name, s.service_type, s.price, s.currency,
                    s.valid_from, s.valid_to, s.service_ref_id, s.tax_id,
                    t.tax_name, t.tax_percent, t.tax_code
             FROM service_item_mapping s
             LEFT JOIN tax_master t ON s.tax_id = t.tax_id
             WHERE s.service_id = $1`,
            [targetServiceId]
        );

        await client.query('COMMIT');

        const serviceDetails = serviceResult.rows[0] || {};

        const responseData = {
            ...result.rows[0],
            updated_by_name: updatedByName,
            service_id: targetServiceId,
            service_name: serviceDetails.service_name || null,
            service_type: serviceDetails.service_type || null,
            service_price: serviceDetails.price || null,
            service_currency: serviceDetails.currency || null,
            service_valid_from: serviceDetails.valid_from || null,
            service_valid_to: serviceDetails.valid_to || null,
            service_ref_id: serviceDetails.service_ref_id || null,
            tax_id: serviceDetails.tax_id || null,
            tax_name: serviceDetails.tax_name || null,
            tax_percent: serviceDetails.tax_percent || null,
            tax_code: serviceDetails.tax_code || null
        };

        res.status(200).json({
            success: true,
            message: 'Radiology record updated successfully',
            data: responseData
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in updateRadiology:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
            details: error.detail || null,
            code: error.code || null
        });
    } finally {
        client.release();
    }
};

// Delete radiology record (Soft delete)
export const deleteRadiology = async (req, res) => {
    try {
        const { id } = req.params;
        const { updated_by } = req.body;

        // Check if record exists
        const checkResult = await pool.query(
            'SELECT * FROM radiology_master WHERE radiology_id = $1',
            [id]
        );

        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology record not found'
            });
        }

        // Soft delete by setting is_active to false
        const query = `
            UPDATE radiology_master 
            SET is_active = false, 
                updated_by = $1, 
                updated_at = CURRENT_TIMESTAMP
            WHERE radiology_id = $2
            RETURNING *
        `;

        const result = await pool.query(query, [updated_by || null, id]);

        res.status(200).json({
            success: true,
            message: 'Radiology record deleted successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error in deleteRadiology:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Hard delete radiology record (Permanent deletion)
export const hardDeleteRadiology = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if record exists
        const checkResult = await pool.query(
            'SELECT * FROM radiology_master WHERE radiology_id = $1',
            [id]
        );

        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology record not found'
            });
        }

        // Permanent deletion
        const query = 'DELETE FROM radiology_master WHERE radiology_id = $1 RETURNING *';
        const result = await pool.query(query, [id]);

        res.status(200).json({
            success: true,
            message: 'Radiology record permanently deleted',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error in hardDeleteRadiology:', error);

        // Handle foreign key constraint errors
        if (error.code === '23503') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete radiology record because it is referenced by other records',
                error: error.detail || null,
                code: error.code
            });
        }

        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Bulk delete (Soft delete multiple records)
export const bulkDeleteRadiology = async (req, res) => {
    try {
        const { ids, updated_by } = req.body;

        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please provide an array of radiology IDs to delete'
            });
        }

        const query = `
            UPDATE radiology_master 
            SET is_active = false, 
                updated_by = $1, 
                updated_at = CURRENT_TIMESTAMP
            WHERE radiology_id = ANY($2::int[])
            RETURNING *
        `;

        const result = await pool.query(query, [updated_by || null, ids]);

        res.status(200).json({
            success: true,
            message: `${result.rows.length} radiology records deleted successfully`,
            data: result.rows
        });
    } catch (error) {
        console.error('Error in bulkDeleteRadiology:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get radiology by modality
export const getRadiologyByModality = async (req, res) => {
    try {
        const { modality } = req.params;
        const { is_active = true, hospital_id } = req.query;

        // Validate hospital_id is required
        if (!hospital_id) {
            return res.status(400).json({
                success: false,
                message: 'hospital_id is required'
            });
        }

        const query = `
            SELECT r.*,
                   s.service_name,
                   s.service_type,
                   s.price AS service_price,
                   s.currency AS service_currency,
                   s.valid_from AS service_valid_from,
                   s.valid_to AS service_valid_to,
                   s.tax_id,
                   t.tax_name,
                   t.tax_percent,
                   t.tax_code
            FROM radiology_master r
            LEFT JOIN service_item_mapping s ON r.service_id = s.service_id
            LEFT JOIN tax_master t ON s.tax_id = t.tax_id
            WHERE r.modality ILIKE $1 
            AND r.is_active = $2
            AND r.hospital_id = $3
            ORDER BY r.radiology_name
        `;

        const result = await pool.query(query, [`%${modality}%`, is_active === 'true', hospital_id]);

        res.status(200).json({
            success: true,
            count: result.rows.length,
            data: result.rows,
            hospital_id: hospital_id
        });
    } catch (error) {
        console.error('Error in getRadiologyByModality:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Toggle active status
export const toggleRadiologyStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { updated_by } = req.body;

        // Get current status
        const currentRecord = await pool.query(
            'SELECT is_active FROM radiology_master WHERE radiology_id = $1',
            [id]
        );

        if (currentRecord.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Radiology record not found'
            });
        }

        const newStatus = !currentRecord.rows[0].is_active;

        const query = `
            UPDATE radiology_master 
            SET is_active = $1, 
                updated_by = $2, 
                updated_at = CURRENT_TIMESTAMP
            WHERE radiology_id = $3
            RETURNING *
        `;

        const result = await pool.query(query, [newStatus, updated_by || null, id]);

        res.status(200).json({
            success: true,
            message: `Radiology record ${newStatus ? 'activated' : 'deactivated'} successfully`,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error in toggleRadiologyStatus:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};