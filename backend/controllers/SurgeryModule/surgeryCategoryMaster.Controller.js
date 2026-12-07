import pool from '../../config/database.js'; 

// Create a new surgery category
export const createSurgeryCategory = async (req, res) => {
    try {
        const { category_name, description, created_by, is_active = true, hospital_id } = req.body;
        const resolvedHospitalId = parseInt(req.user?.hospital_id || hospital_id || req.query?.hospital_id || 1, 10);
        
        // Validate required fields
        if (!category_name) {
            return res.status(400).json({
                success: false,
                message: 'Category name is required'
            });
        }
        
        // Check if category already exists
        const checkQuery = 'SELECT category_id FROM surgery_category_master WHERE LOWER(category_name) = LOWER($1) AND hospital_id = $2';
        const existingCategory = await pool.query(checkQuery, [category_name.trim(), resolvedHospitalId]);
        
        if (existingCategory.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: 'Category with this name already exists'
            });
        }
        
        const query = `
            INSERT INTO surgery_category_master (hospital_id, category_name, description, created_by, is_active)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
        `;
        
        const values = [resolvedHospitalId, category_name.trim(), description || null, created_by || req.user?.employee_id || null, is_active];
        const result = await pool.query(query, values);
        
        res.status(201).json({
            success: true,
            message: 'Surgery category created successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error creating surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Edit/Update a surgery category
export const updateSurgeryCategory = async (req, res) => {
    try {
        const { id } = req.params;
        const { category_name, description, updated_by, is_active } = req.body;
        
        // Check if category exists
        const checkQuery = 'SELECT * FROM surgery_category_master WHERE category_id = $1';
        const existingCategory = await pool.query(checkQuery, [id]);
        
        if (existingCategory.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery category not found'
            });
        }
        
        // If updating name, check for duplicates
        if (category_name && category_name !== existingCategory.rows[0].category_name) {
            const duplicateCheck = 'SELECT category_id FROM surgery_category_master WHERE category_name = $1 AND category_id != $2';
            const duplicate = await pool.query(duplicateCheck, [category_name, id]);
            
            if (duplicate.rows.length > 0) {
                return res.status(409).json({
                    success: false,
                    message: 'Category with this name already exists'
                });
            }
        }
        
        // Build dynamic update query
        let updateFields = [];
        let values = [];
        let valueCounter = 1;
        
        if (category_name !== undefined) {
            updateFields.push(`category_name = $${valueCounter++}`);
            values.push(category_name);
        }
        if (description !== undefined) {
            updateFields.push(`description = $${valueCounter++}`);
            values.push(description);
        }
        if (updated_by !== undefined) {
            updateFields.push(`updated_by = $${valueCounter++}`);
            values.push(updated_by);
        }
        if (is_active !== undefined) {
            updateFields.push(`is_active = $${valueCounter++}`);
            values.push(is_active);
        }
        
        // Always update the updated_at timestamp
        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        
        if (updateFields.length === 1) { // Only updated_at was added
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }
        
        values.push(id);
        const query = `
            UPDATE surgery_category_master 
            SET ${updateFields.join(', ')}
            WHERE category_id = $${valueCounter}
            RETURNING *
        `;
        
        const result = await pool.query(query, values);
        
        res.status(200).json({
            success: true,
            message: 'Surgery category updated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error updating surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Display all surgery categories
export const getAllSurgeryCategories = async (req, res) => {
    try {
        const { is_active, search, page = 1, limit = 10 } = req.query;
        
        let query = `
            SELECT 
                scm.category_id,
                scm.category_name,
                scm.description,
                scm.is_active,
                scm.created_at,
                scm.created_by,
                scm.updated_at,
                scm.updated_by
            FROM surgery_category_master scm
            LEFT JOIN employees e1 ON scm.created_by = e1.employee_id
            LEFT JOIN employees e2 ON scm.updated_by = e2.employee_id
            WHERE 1=1
        `;
        
        const values = [];
        let valueCounter = 1;
        
        // Filter by active status
        if (is_active !== undefined) {
            query += ` AND scm.is_active = $${valueCounter++}`;
            values.push(is_active === 'true');
        }
        
        // Search functionality
        if (search) {
            query += ` AND (scm.category_name ILIKE $${valueCounter++} OR scm.description ILIKE $${valueCounter})`;
            values.push(`%${search}%`, `%${search}%`);
            valueCounter++;
        }
        
        // Add ordering
        query += ` ORDER BY scm.category_name ASC`;
        
        // Add pagination
        const offset = (page - 1) * limit;
        query += ` LIMIT $${valueCounter++} OFFSET $${valueCounter++}`;
        values.push(limit, offset);
        
        const result = await pool.query(query, values);
        
        // Get total count for pagination
        let countQuery = 'SELECT COUNT(*) as total FROM surgery_category_master WHERE 1=1';
        const countValues = [];
        let countCounter = 1;
        
        if (is_active !== undefined) {
            countQuery += ` AND is_active = $${countCounter++}`;
            countValues.push(is_active === 'true');
        }
        if (search) {
            countQuery += ` AND (category_name ILIKE $${countCounter++} OR description ILIKE $${countCounter++})`;
            countValues.push(`%${search}%`, `%${search}%`);
        }
        
        const totalCount = await pool.query(countQuery, countValues);
        
        res.status(200).json({
            success: true,
            message: 'Surgery categories retrieved successfully',
            data: result.rows,
            pagination: {
                current_page: parseInt(page),
                per_page: parseInt(limit),
                total: parseInt(totalCount.rows[0].total),
                total_pages: Math.ceil(parseInt(totalCount.rows[0].total) / limit)
            }
        });
    } catch (error) {
        console.error('Error fetching surgery categories:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Get single surgery category by ID
export const getSurgeryCategoryById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const query = `
            SELECT 
                scm.category_id,
                scm.category_name,
                scm.description,
                scm.is_active,
                scm.created_at,
                scm.created_by,
                scm.updated_at,
                scm.updated_by,
                e1.name as created_by_name,
                e2.name as updated_by_name
            FROM surgery_category_master scm
            LEFT JOIN employees e1 ON scm.created_by = e1.employee_id
            LEFT JOIN employees e2 ON scm.updated_by = e2.employee_id
            WHERE scm.category_id = $1
        `;
        
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery category not found'
            });
        }
        
        res.status(200).json({
            success: true,
            message: 'Surgery category retrieved successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error fetching surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Delete a surgery category (Soft delete - just deactivate)
export const deleteSurgeryCategory = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if category exists
        const checkQuery = 'SELECT * FROM surgery_category_master WHERE category_id = $1';
        const existingCategory = await pool.query(checkQuery, [id]);
        
        if (existingCategory.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery category not found'
            });
        }
        
        // Soft delete - just set is_active to false
        const query = `
            UPDATE surgery_category_master 
            SET is_active = false, updated_at = CURRENT_TIMESTAMP
            WHERE category_id = $1
            RETURNING *
        `;
        
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery category deactivated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error deleting surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Hard delete a surgery category (permanent deletion)
export const hardDeleteSurgeryCategory = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if category exists
        const checkQuery = 'SELECT * FROM surgery_category_master WHERE category_id = $1';
        const existingCategory = await pool.query(checkQuery, [id]);
        
        if (existingCategory.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Surgery category not found'
            });
        }
        
        // Hard delete - permanently remove from database
        const query = 'DELETE FROM surgery_category_master WHERE category_id = $1 RETURNING *';
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery category permanently deleted successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error hard deleting surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};

// Reactivate a deactivated surgery category
export const reactivateSurgeryCategory = async (req, res) => {
    try {
        const { id } = req.params;
        
        // Check if category exists and is inactive
        const checkQuery = 'SELECT * FROM surgery_category_master WHERE category_id = $1 AND is_active = false';
        const existingCategory = await pool.query(checkQuery, [id]);
        
        if (existingCategory.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Inactive surgery category not found'
            });
        }
        
        const query = `
            UPDATE surgery_category_master 
            SET is_active = true, updated_at = CURRENT_TIMESTAMP
            WHERE category_id = $1
            RETURNING *
        `;
        
        const result = await pool.query(query, [id]);
        
        res.status(200).json({
            success: true,
            message: 'Surgery category reactivated successfully',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error reactivating surgery category:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message
        });
    }
};