import pool from "../../config/database.js";

export const createDietType = async (req, res) => {
  const {
    diet_name,
    description,
    allowed_foods,
    restricted_foods,
    calorie_range,
    status,
    hospital_id,
  } = req.body;

  if (!diet_name) {
    return res.status(400).json({ error: "Diet name is required." });
  }

  try {
    // Check for duplicate diet_name before insert
    const duplicateCheck = await pool.query(
      `SELECT 1 FROM diet_type_master WHERE LOWER(diet_name) = LOWER($1) AND hospital_id = $2`,
      [diet_name, hospital_id]
    );

    if (duplicateCheck.rowCount > 0) {
      return res.status(400).json({ error: "Diet type name already exists." });
    }

    const query = `
            INSERT INTO diet_type_master (
                diet_name, description, allowed_foods, restricted_foods, calorie_range, status, hospital_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *;
        `;

    const stringedAllowedFoods = JSON.stringify(allowed_foods);
    const stringedRestrictedFoods = JSON.stringify(restricted_foods);

    const values = [
      diet_name,
      description || null,
      stringedAllowedFoods || null,
      stringedRestrictedFoods || null,
      calorie_range || null,
      status !== undefined ? status : "Active",
      hospital_id || null,
    ];

    const result = await pool.query(query, values);

    // Respond with the newly created record
    res.status(201).json({
      message: "Diet type created successfully.",
      dietType: result.rows[0],
    });
  } catch (error) {
    console.error("Error creating diet type:", error.message);
    res.status(500).json({ error: "Failed to create diet type." });
  }
};

// GET /api/diet-types
export const getDietTypes = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
            SELECT 
                diet_type_id, diet_name, description, allowed_foods, 
                restricted_foods, calorie_range, status, created_at, updated_at
            FROM diet_type_master
            WHERE hospital_id = $1
            ORDER BY diet_name ASC;
        `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      count: result.rowCount,
      dietTypes: result.rows,
    });
  } catch (error) {
    console.error("Error reading diet types:", error.message);
    res.status(500).json({ error: "Failed to retrieve diet types." });
  }
};

// GET /api/diet-types/:id
export const getDietTypeById = async (req, res) => {
  const { id } = req.params;

  try {
    const query = `
            SELECT * FROM diet_type_master 
            WHERE diet_type_id = $1;
        `;
    const result = await pool.query(query, [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Diet type not found." });
    }

    res.status(200).json({
      dietType: result.rows[0],
    });
  } catch (error) {
    console.error("Error reading diet type by ID:", error.message);
    res.status(500).json({ error: "Failed to retrieve diet type." });
  }
};

// PUT/PATCH /api/diet-types/:id
export const updateDietType = async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  // Check for duplicate diet_name
  if (updates.diet_name) {
    const duplicateCheck = await pool.query(
      `SELECT 1 FROM diet_type_master WHERE LOWER(diet_name) = LOWER($1) AND diet_type_id != $2`,
      [updates.diet_name, id]
    );

    if (duplicateCheck.rowCount > 0) {
      return res.status(400).json({ error: "Diet type name already exists." });
    }
  }

  // Check if there are any fields to update
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No fields provided for update." });
  }

  try {
    const setClauses = [];
    const values = [];
    let paramIndex = 1;

    // Dynamically build SET clauses and values array
    for (const key in updates) {
      if (updates.hasOwnProperty(key)) {
        // Ignore audit columns and primary key if sent in body
        if (["diet_type_id", "created_at"].includes(key)) continue;

        if (key === "allowed_foods" || key === "restricted_foods") {
          setClauses.push(`${key} = $${paramIndex}::jsonb`);
          values.push(JSON.stringify(updates[key]));
        } else {
          setClauses.push(`${key} = $${paramIndex}`);
          values.push(updates[key]);
        }

        paramIndex++;
      }
    }

    // // Add updated_at timestamp automatically (best done via a DB trigger, but added here for a simple controller)
    // setClauses.push(`updated_at = CURRENT_TIMESTAMP`);

    // Add the ID for the WHERE clause
    values.push(id);

    const query = `
            UPDATE diet_type_master
            SET ${setClauses.join(", ")}
            WHERE diet_type_id = $${paramIndex}
            RETURNING *;
        `;

    const result = await pool.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Diet type not found for update." });
    }

    res.status(200).json({
      message: "Diet type updated successfully.",
      dietType: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating diet type:", error.message);
    res.status(500).json({ error: "Failed to update diet type." });
  }
};

// DELETE /api/diet-types/:id
export const deleteDietType = async (req, res) => {
  const { id } = req.params;

  try {
    const query = `
            DELETE FROM diet_type_master
            WHERE diet_type_id = $1
            RETURNING diet_name; -- Return the name of the deleted item for confirmation
        `;
    const result = await pool.query(query, [id]);

    if (result.rowCount === 0) {
      return res
        .status(404)
        .json({ error: "Diet type not found for deletion." });
    }

    res.status(200).json({
      message: `Diet type "${result.rows[0].diet_name}" deleted successfully.`,
      deletedId: id,
    });
  } catch (error) {
    // This will catch errors like the foreign key constraint violation (if dependent templates exist)
    console.error("Error deleting diet type:", error.message);
    res.status(500).json({
      error:
        "Failed to delete diet type. Check for dependencies (e.g., meal templates).",
    });
  }
};
