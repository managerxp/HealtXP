import pool from "../config/database.js";

export const getRoles = async (req, res) => {
    try {
        const { hospital_id } = req.query;
        
        // Validate hospital_id
        if (!hospital_id) {
            return res.status(400).json({
                message: "Hospital ID is required"
            });
        }

        const query = `SELECT * FROM roles WHERE hospital_id = $1 AND is_active = true`;
        const result = await pool.query(query, [hospital_id]);

        res.status(200).json({
            message: "Roles Retrieved Successfully",
            roles: result.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const addRole = async (req, res) => {
    const { role, hospital_id } = req.body;
    
    // Validate required fields
    if (!role || !hospital_id) {
        return res.status(400).json({ 
            message: "Role and hospital_id are required" 
        });
    }
    
    try {
        // Check if role already exists for this hospital
        const checkQuery = `
            SELECT 1 FROM roles 
            WHERE LOWER(role) = LOWER($1) 
            AND hospital_id = $2 
            AND is_active = true
        `;
        const checkResult = await pool.query(checkQuery, [role.trim(), hospital_id]);

        if (checkResult.rows.length > 0) {
            return res.status(409).json({
                message: "Role already exists for this hospital"
            });
        }

        const query = `INSERT INTO roles (role, hospital_id) VALUES ($1, $2) RETURNING *`;
        const result = await pool.query(query, [role.trim(), hospital_id]);
        res.status(201).json({
            message: "Role added successfully",
            role: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const updateRole = async (req, res) => {
    const { id } = req.params;
    const { role, hospital_id } = req.body;
    
    if (!role) {
        return res.status(400).json({ 
            message: "Role name is required" 
        });
    }

    if (!hospital_id) {
        return res.status(400).json({ 
            message: "Hospital ID is required" 
        });
    }
    
    try {
        // Check if another role with same name exists for this hospital (excluding current one)
        const duplicateCheck = `
            SELECT 1 FROM roles 
            WHERE LOWER(role) = LOWER($1) 
            AND hospital_id = $2 
            AND rid != $3 
            AND is_active = true
        `;
        const duplicateResult = await pool.query(duplicateCheck, [role.trim(), hospital_id, id]);

        if (duplicateResult.rows.length > 0) {
            return res.status(409).json({
                message: "Another role with this name already exists for this hospital"
            });
        }

        const query = `UPDATE roles SET role = $1 WHERE rid = $2 AND is_active = true RETURNING *`;
        const result = await pool.query(query, [role.trim(), id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ 
                message: "Role not found or already inactive" 
            });
        }
        
        res.status(200).json({
            message: "Role updated successfully",
            role: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const deleteRole = async (req, res) => {
    const { id } = req.params;
    
    try {
        const query = `UPDATE roles SET is_active = false WHERE rid = $1 AND is_active = true RETURNING *`;
        const result = await pool.query(query, [id]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ 
                message: "Role not found or already deleted" 
            });
        }
        
        res.status(200).json({
            message: "Role deleted successfully",
            role: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Optional: Get roles by hospital ID
export const getRolesByHospital = async (req, res) => {
    const { hospital_id } = req.params;
    
    try {
        const query = `SELECT * FROM roles WHERE hospital_id = $1 AND is_active = true`;
        const result = await pool.query(query, [hospital_id]);
        
        res.status(200).json({
            message: "Roles Retrieved Successfully",
            roles: result.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};