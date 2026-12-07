import pool from "../config/database.js";

export const getAllQualifications = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    let query = `SELECT * FROM qualifications WHERE 1=1`;
    const params = [];
    
    if (hospital_id) {
      query += ` AND hospital_id = $1`;
      params.push(hospital_id);
    }
    
    query += ` ORDER BY qualification_name ASC`;
    const result = await pool.query(query, params);

    res.status(200).json({
      message: "Qualifications retrieved successfully",
      qualifications: result.rows
    });
  } catch (error) {
    console.error("Error fetching qualifications:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const createQualification = async (req, res) => {
  const { qualification: qualification_name, hospital_id } = req.body;
  const newQualificationName = qualification_name ? qualification_name.trim() : "";

  // Validate required fields
  if (!newQualificationName) {
    return res.status(400).json({
      message: "Qualification name cannot be empty.",
    });
  }

  if (!hospital_id) {
    return res.status(400).json({
      message: "Hospital ID is required.",
    });
  }

  try {
    // Check if qualification already exists for this hospital
    const existing = await pool.query(
      `SELECT qualification_id
       FROM qualifications
       WHERE LOWER(qualification_name) = LOWER($1)
       AND hospital_id = $2`,
      [newQualificationName, hospital_id],
    );

    if (existing.rowCount > 0) {
      return res.status(409).json({
        message: "Qualification already exists for this hospital.",
      });
    }

    // Insert new qualification
    const result = await pool.query(
      `INSERT INTO qualifications (qualification_name, hospital_id)
       VALUES ($1, $2)
       RETURNING *`,
      [newQualificationName, hospital_id],
    );

    res.status(201).json({
      message: "Qualification created successfully",
      qualification: result.rows[0],
    });
  } catch (error) {
    console.error("Create error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const updateQualification = async (req, res) => {
  const { id } = req.params;
  const { qualification: qualification_name, hospital_id } = req.body;
  const newQualificationName = qualification_name ? qualification_name.trim() : "";

  // Validate required fields
  if (!newQualificationName) {
    return res.status(400).json({
      message: "Qualification name cannot be empty.",
    });
  }

  if (!hospital_id) {
    return res.status(400).json({
      message: "Hospital ID is required.",
    });
  }

  try {
    // Check if qualification exists and belongs to this hospital
    const checkQuery = `
      SELECT * FROM qualifications 
      WHERE qualification_id = $1 
      AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [id, hospital_id]);

    if (checkResult.rowCount === 0) {
      return res.status(404).json({
        message: "Qualification not found or does not belong to this hospital",
      });
    }

    // Check for duplicate qualification name (excluding current one)
    const duplicate = await pool.query(
      `SELECT qualification_id
       FROM qualifications
       WHERE LOWER(qualification_name) = LOWER($1)
       AND hospital_id = $2
       AND qualification_id <> $3`,
      [newQualificationName, hospital_id, id],
    );

    if (duplicate.rowCount > 0) {
      return res.status(409).json({
        message: "Qualification name already exists for this hospital.",
      });
    }

    // Update qualification
    const result = await pool.query(
      `UPDATE qualifications
       SET qualification_name = $1
       WHERE qualification_id = $2
       AND hospital_id = $3
       RETURNING *`,
      [newQualificationName, id, hospital_id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Qualification not found" });
    }

    res.status(200).json({
      message: "Qualification updated successfully",
      qualification: result.rows[0],
    });
  } catch (error) {
    console.error("Update error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

export const deleteQualification = async (req, res) => {
  const { id } = req.params;
  const { hospital_id } = req.body;

  if (!hospital_id) {
    return res.status(400).json({
      message: "Hospital ID is required.",
    });
  }

  try {
    // Check if qualification exists and belongs to this hospital
    const checkQuery = `
      SELECT * FROM qualifications 
      WHERE qualification_id = $1 
      AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [id, hospital_id]);

    if (checkResult.rowCount === 0) {
      return res.status(404).json({
        message: "Qualification not found or does not belong to this hospital",
      });
    }

    // Delete qualification (hard delete since no is_active field)
    const result = await pool.query(
      "DELETE FROM qualifications WHERE qualification_id = $1 AND hospital_id = $2 RETURNING *",
      [id, hospital_id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Qualification not found" });
    }

    res.status(200).json({
      message: "Qualification deleted successfully",
      qualification: result.rows[0],
    });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// // Optional: Get qualifications by hospital ID
// export const getQualificationsByHospital = async (req, res) => {
//   const { hospital_id } = req.params;

//   if (!hospital_id) {
//     return res.status(400).json({
//       message: "Hospital ID is required.",
//     });
//   }

//   try {
//     const result = await pool.query(
//       `SELECT * FROM qualifications 
//        WHERE hospital_id = $1 
//        ORDER BY qualification_name ASC`,
//       [hospital_id],
//     );

//     res.status(200).json({
//       message: "Qualifications retrieved successfully",
//       qualifications: result.rows,
//     });
//   } catch (error) {
//     console.error("Error fetching qualifications:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };

// // Optional: Add is_active field migration
// export const addIsActiveToQualifications = async (req, res) => {
//   try {
//     await pool.query(`
//       ALTER TABLE qualifications 
//       ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE
//     `);

//     res.status(200).json({
//       message: "is_active column added successfully",
//     });
//   } catch (error) {
//     console.error("Migration error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };

// // Optional: Soft delete qualification (if is_active column exists)
// export const softDeleteQualification = async (req, res) => {
//   const { id } = req.params;
//   const { hospital_id } = req.body;

//   if (!hospital_id) {
//     return res.status(400).json({
//       message: "Hospital ID is required.",
//     });
//   }

//   try {
//     // Check if qualification exists and belongs to this hospital
//     const checkQuery = `
//       SELECT * FROM qualifications 
//       WHERE qualification_id = $1 
//       AND hospital_id = $2
//     `;
//     const checkResult = await pool.query(checkQuery, [id, hospital_id]);

//     if (checkResult.rowCount === 0) {
//       return res.status(404).json({
//         message: "Qualification not found or does not belong to this hospital",
//       });
//     }

//     const result = await pool.query(
//       `UPDATE qualifications 
//        SET is_active = false 
//        WHERE qualification_id = $1 
//        AND hospital_id = $2 
//        RETURNING *`,
//       [id, hospital_id],
//     );

//     res.status(200).json({
//       message: "Qualification soft deleted successfully",
//       qualification: result.rows[0],
//     });
//   } catch (error) {
//     console.error("Soft delete error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };

// // Optional: Reactivate qualification
// export const reactivateQualification = async (req, res) => {
//   const { id } = req.params;
//   const { hospital_id } = req.body;

//   if (!hospital_id) {
//     return res.status(400).json({
//       message: "Hospital ID is required.",
//     });
//   }

//   try {
//     const result = await pool.query(
//       `UPDATE qualifications 
//        SET is_active = true 
//        WHERE qualification_id = $1 
//        AND hospital_id = $2 
//        RETURNING *`,
//       [id, hospital_id],
//     );

//     if (result.rowCount === 0) {
//       return res.status(404).json({
//         message: "Qualification not found or does not belong to this hospital",
//       });
//     }

//     res.status(200).json({
//       message: "Qualification reactivated successfully",
//       qualification: result.rows[0],
//     });
//   } catch (error) {
//     console.error("Reactivation error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// };