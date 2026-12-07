import pool from "../../config/database.js";

// POST /api/food-items
export const createFoodItem = async (req, res) => {
  const {
    item_name,
    category,
    calories_per_serving,
    unit_of_measure,
    default_portion_size,
    allergens,
    is_active,
    hospital_id,
  } = req.body;

  if (!item_name || !category) {
    return res
      .status(400)
      .json({ error: "Item name and category are required." });
  }

  try {
    // Check for duplicate food item before insert
    const duplicateCheck = await pool.query(
      `SELECT 1 FROM food_item_master WHERE LOWER(item_name) = LOWER($1) AND hospital_id = $2`,
      [item_name, hospital_id]
    );

    if (duplicateCheck.rowCount > 0) {
      return res.status(400).json({ error: "Food Item already exists." });
    }

    const query = `
            INSERT INTO food_item_master (
                item_name, category, calories_per_serving, unit_of_measure, 
                default_portion_size, allergens, is_active, hospital_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *;
        `;
    const values = [
      item_name,
      category,
      calories_per_serving || null,
      unit_of_measure || null,
      default_portion_size || null,
      allergens || null,
      is_active !== undefined ? is_active : true,
      hospital_id,
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      message: "Food item created successfully.",
      foodItem: result.rows[0],
    });
  } catch (error) {
    console.error("Error creating food item:", error.message);
    res.status(500).json({
      error: "Failed to create food item. Check category field value.",
    });
  }
};

// GET /api/food-items
export const getAllFoodItems = async (req, res) => {
    const { hospital_id } = req.query;
  try {
    const query = `
            SELECT * FROM food_item_master
            WHERE hospital_id = $1
            ORDER BY item_name ASC;
        `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      count: result.rowCount,
      foodItems: result.rows,
    });
  } catch (error) {
    console.error("Error reading food items:", error.message);
    res.status(500).json({ error: "Failed to retrieve food items." });
  }
};

// GET /api/food-items/:id
export const getFoodItemById = async (req, res) => {
  const { id } = req.params;

  try {
    const query = `
            SELECT * FROM food_item_master 
            WHERE food_item_id = $1;
        `;
    const result = await pool.query(query, [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Food item not found." });
    }

    res.status(200).json({
      foodItem: result.rows[0],
    });
  } catch (error) {
    console.error("Error reading food item by ID:", error.message);
    res.status(500).json({ error: "Failed to retrieve food item." });
  }
};

// PUT/PATCH /api/food-items/:id
export const updateFoodItem = async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  // Check for duplicate food item
  if (updates.item_name) {
    const duplicateCheck = await pool.query(
      `SELECT 1 FROM food_item_master WHERE LOWER(item_name) = LOWER($1) AND food_item_id != $2 AND hospital_id = $3`,
      [updates.item_name, id, updates.hospital_id]
    );

    if (duplicateCheck.rowCount > 0) {
      return res.status(400).json({ error: "Food Item name already exists." });
    }
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "No fields provided for update." });
  }

  try {
    const setClauses = [];
    const values = [];
    let paramIndex = 1;

    // Dynamically build SET clauses
    for (const key in updates) {
      if (updates.hasOwnProperty(key)) {
        // Ignore key/audit columns
        if (["food_item_id", "created_at"].includes(key)) continue;

        setClauses.push(`${key} = $${paramIndex}`);
        values.push(updates[key]);
        paramIndex++;
      }
    }

    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id); // ID is the last parameter

    const query = `
            UPDATE food_item_master
            SET ${setClauses.join(", ")}
            WHERE food_item_id = $${paramIndex}
            RETURNING *;
        `;

    const result = await pool.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Food item not found for update." });
    }

    res.status(200).json({
      message: "Food item updated successfully.",
      foodItem: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating food item:", error.message);
    res.status(500).json({
      error: "Failed to update food item. Check category field value.",
    });
  }
};

// DELETE /api/food-items/:id
export const deleteFoodItem = async (req, res) => {
  const { id } = req.params;

  try {
    const query = `
            DELETE FROM food_item_master
            WHERE food_item_id = $1
            RETURNING item_name;
        `;
    const result = await pool.query(query, [id]);

    if (result.rowCount === 0) {
      return res
        .status(404)
        .json({ error: "Food item not found for deletion." });
    }

    res.status(200).json({
      message: `Food item "${result.rows[0].item_name}" deleted successfully.`,
      deletedId: id,
    });
  } catch (error) {
    // This is where a foreign key constraint from meal_template_items will block deletion
    console.error("Error deleting food item:", error.message);
    res.status(500).json({
      error:
        "Failed to delete food item. It may be linked to existing meal templates.",
    });
  }
};
