import pool from "../config/database.js";

export const getDesignations = async (req, res) => {
    try {
        const { hospital_id } = req.query;
        
        // Validate hospital_id
        if (!hospital_id) {
            return res.status(400).json({
                message: "Hospital ID is required"
            });
        }

        const query = `
            SELECT * FROM designations 
            WHERE hospital_id = $1 
            AND is_active = true 
            ORDER BY designation
        `;
        
        const result = await pool.query(query, [hospital_id]);

        res.status(200).json({
            message: "Designations Retrieved Successfully",
            designations: result.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const addDesignation = async (req, res) => {
    const { designation, hospital_id } = req.body;
    const newDesignationName = designation ? designation.trim() : "";

    // Validate required fields
    if (!newDesignationName) {
        return res.status(400).json({ 
            message: "Designation name cannot be empty." 
        });
    }

    if (!hospital_id) {
        return res.status(400).json({ 
            message: "Hospital ID is required." 
        });
    }

    try {
        // Check if designation already exists for this hospital
        const checkQuery = `
            SELECT 1 FROM designations 
            WHERE LOWER(designation) = LOWER($1) 
            AND hospital_id = $2 
            AND is_active = true
        `;
        const existingResult = await pool.query(checkQuery, [newDesignationName, hospital_id]);

        if (existingResult.rows.length > 0) {
            return res.status(409).json({
                message: "Designation already exists for this hospital."
            });
        }

        // Insert new designation
        const query = `
            INSERT INTO designations (designation, hospital_id) 
            VALUES ($1, $2) 
            RETURNING *
        `;
        const result = await pool.query(query, [newDesignationName, hospital_id]);
        
        res.status(201).json({
            message: "Designation added successfully",
            designation: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const updateDesignation = async (req, res) => {
    const { id } = req.params;
    const { designation, hospital_id } = req.body;
    const newDesignationName = designation ? designation.trim() : "";

    // Validate required fields
    if (!newDesignationName) {
        return res.status(400).json({ 
            message: "Designation name cannot be empty." 
        });
    }

    if (!hospital_id) {
        return res.status(400).json({ 
            message: "Hospital ID is required." 
        });
    }

    try {
        // Check if designation exists and belongs to this hospital
        const checkQuery = `
            SELECT * FROM designations 
            WHERE did = $1 
            AND hospital_id = $2 
            AND is_active = true
        `;
        const checkResult = await pool.query(checkQuery, [id, hospital_id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                message: "Designation not found or does not belong to this hospital"
            });
        }

        // Check if another designation with same name exists (excluding current one)
        const duplicateCheck = `
            SELECT 1 FROM designations 
            WHERE LOWER(designation) = LOWER($1) 
            AND hospital_id = $2 
            AND did != $3 
            AND is_active = true
        `;
        const duplicateResult = await pool.query(duplicateCheck, [
            newDesignationName, 
            hospital_id, 
            id
        ]);

        if (duplicateResult.rows.length > 0) {
            return res.status(409).json({
                message: "Another designation with this name already exists for this hospital."
            });
        }

        // Update designation
        const query = `
            UPDATE designations 
            SET designation = $1 
            WHERE did = $2 
            AND hospital_id = $3 
            RETURNING *
        `;
        const result = await pool.query(query, [newDesignationName, id, hospital_id]);
        
        res.status(200).json({
            message: "Designation updated successfully",
            designation: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

export const deleteDesignation = async (req, res) => {
    const { id } = req.params;
    const { hospital_id } = req.body;

    if (!hospital_id) {
        return res.status(400).json({ 
            message: "Hospital ID is required." 
        });
    }

    try {
        // Check if designation exists and belongs to this hospital
        const checkQuery = `
            SELECT * FROM designations 
            WHERE did = $1 
            AND hospital_id = $2 
            AND is_active = true
        `;
        const checkResult = await pool.query(checkQuery, [id, hospital_id]);
        
        if (checkResult.rows.length === 0) {
            return res.status(404).json({
                message: "Designation not found or does not belong to this hospital"
            });
        }

        // Soft delete designation
        const query = `
            UPDATE designations 
            SET is_active = false 
            WHERE did = $1 
            AND hospital_id = $2 
            RETURNING *
        `;
        const result = await pool.query(query, [id, hospital_id]);
        
        res.status(200).json({
            message: "Designation deleted successfully",
            designation: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Optional: Get designations by hospital ID
export const getDesignationsByHospital = async (req, res) => {
    const { hospital_id } = req.params;
    
    if (!hospital_id) {
        return res.status(400).json({ 
            message: "Hospital ID is required." 
        });
    }

    try {
        const query = `
            SELECT * FROM designations 
            WHERE hospital_id = $1 
            AND is_active = true 
            ORDER BY designation
        `;
        const result = await pool.query(query, [hospital_id]);
        
        res.status(200).json({
            message: "Designations Retrieved Successfully",
            designations: result.rows,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// // Optional: Reactivate a designation
// export const reactivateDesignation = async (req, res) => {
//     const { id } = req.params;
//     const { hospital_id } = req.body;

//     if (!hospital_id) {
//         return res.status(400).json({ 
//             message: "Hospital ID is required." 
//         });
//     }

//     try {
//         const query = `
//             UPDATE designations 
//             SET is_active = true 
//             WHERE did = $1 
//             AND hospital_id = $2 
//             RETURNING *
//         `;
//         const result = await pool.query(query, [id, hospital_id]);
        
//         if (result.rows.length === 0) {
//             return res.status(404).json({
//                 message: "Designation not found or does not belong to this hospital"
//             });
//         }

//         res.status(200).json({
//             message: "Designation reactivated successfully",
//             designation: result.rows[0]
//         });
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ message: "Internal Server Error" });
//     }
// };

// // Optional: Bulk add designations
// export const bulkAddDesignations = async (req, res) => {
//     const { designations, hospital_id } = req.body;

//     if (!hospital_id) {
//         return res.status(400).json({ 
//             message: "Hospital ID is required." 
//         });
//     }

//     if (!designations || !Array.isArray(designations) || designations.length === 0) {
//         return res.status(400).json({ 
//             message: "Please provide an array of designations." 
//         });
//     }

//     try {
//         const results = [];
//         const errors = [];

//         for (const designation of designations) {
//             const trimmedName = designation.trim();
//             if (!trimmedName) continue;

//             try {
//                 // Check if exists
//                 const checkQuery = `
//                     SELECT 1 FROM designations 
//                     WHERE LOWER(designation) = LOWER($1) 
//                     AND hospital_id = $2 
//                     AND is_active = true
//                 `;
//                 const existingResult = await pool.query(checkQuery, [trimmedName, hospital_id]);

//                 if (existingResult.rows.length > 0) {
//                     errors.push(`${trimmedName} already exists`);
//                     continue;
//                 }

//                 // Insert
//                 const query = `
//                     INSERT INTO designations (designation, hospital_id) 
//                     VALUES ($1, $2) 
//                     RETURNING *
//                 `;
//                 const result = await pool.query(query, [trimmedName, hospital_id]);
//                 results.push(result.rows[0]);
//             } catch (error) {
//                 errors.push(`${trimmedName}: ${error.message}`);
//             }
//         }

//         res.status(201).json({
//             message: "Bulk add completed",
//             added: results,
//             errors: errors.length > 0 ? errors : undefined,
//             totalAdded: results.length,
//             totalErrors: errors.length
//         });
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ message: "Internal Server Error" });
//     }
// };