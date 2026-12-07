import pool from "../../config/database.js";

// Create new drug item
export const createDrugItem = async (req, res) => {
  try {
    const {
      item_id,
      generic_name,
      scientific_name,
      strength,
      brand_name,
      manufacturer,
      form,
      no_of_units_per_pack,
      unit_of_measure,
      indications,
      contraindications,
      side_effects,
      storage_instructions
    } = req.body;

    // Required field check
    if (!item_id) {
      return res.status(400).json({ message: "item_id is required." });
    }

    const insertQuery = `
      INSERT INTO drugs_items (
        item_id, generic_name, scientific_name, strength, brand_name, 
        manufacturer, form, no_of_units_per_pack, unit_of_measure, 
        indications, contraindications, side_effects, storage_instructions
      ) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;

    const result = await pool.query(insertQuery, [
      item_id,
      generic_name || null,
      scientific_name || null,
      strength || null,
      brand_name || null,
      manufacturer || null,
      form || null,
      no_of_units_per_pack || null,
      unit_of_measure || null,
      indications || null,
      contraindications || null,
      side_effects || null,
      storage_instructions || null
    ]);

    res.status(201).json({
      success: true,
      message: "Drug item created successfully.",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Create Drug Item Error:", error);

    // Handle foreign key constraint violation
    if (error.code === '23503') {
      return res.status(400).json({ message: "Invalid item_id. Item does not exist." });
    }

    res.status(500).json({ message: "Internal server error." });
  }
};

// Get all drug items
export const getAllDrugItems = async (req, res) => {
  try {
    const query = `
      SELECT 
        di.*,
        im.item_name,
        im.item_code,
        im.description as item_description,
        im.barcode_url
      FROM drugs_items di
      LEFT JOIN items_master im ON di.item_id = im.item_id
      ORDER BY di.drug_id DESC
    `;

    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Get All Drug Items Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

// Get drug item by ID
export const getDrugItemById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        di.*,
        im.item_name,
        im.item_code,
        im.description as item_description
      FROM drugs_items di
      LEFT JOIN items_master im ON di.item_id = im.item_id
      WHERE di.drug_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Drug item not found." });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Get Drug Item By ID Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

// Update drug item
export const updateDrugItem = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      item_id,
      generic_name,
      scientific_name,
      strength,
      brand_name,
      manufacturer,
      form,
      no_of_units_per_pack,
      unit_of_measure,
      indications,
      contraindications,
      side_effects,
      storage_instructions
    } = req.body;

    // Check if drug item exists
    const existing = await pool.query(
      `SELECT * FROM drugs_items WHERE drug_id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Drug item not found." });
    }

    // Required field check
    if (!item_id) {
      return res.status(400).json({ message: "item_id is required." });
    }

    const updateQuery = `
      UPDATE drugs_items 
      SET 
        item_id = $1,
        generic_name = $2,
        scientific_name = $3,
        strength = $4,
        brand_name = $5,
        manufacturer = $6,
        form = $7,
        no_of_units_per_pack = $8,
        unit_of_measure = $9,
        indications = $10,
        contraindications = $11,
        side_effects = $12,
        storage_instructions = $13
      WHERE drug_id = $14
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [
      item_id,
      generic_name || null,
      scientific_name || null,
      strength || null,
      brand_name || null,
      manufacturer || null,
      form || null,
      no_of_units_per_pack || null,
      unit_of_measure || null,
      indications || null,
      contraindications || null,
      side_effects || null,
      storage_instructions || null,
      id
    ]);

    res.status(200).json({
      success: true,
      message: "Drug item updated successfully.",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Update Drug Item Error:", error);

    // Handle foreign key constraint violation
    if (error.code === '23503') {
      return res.status(400).json({ message: "Invalid item_id. Item does not exist." });
    }

    res.status(500).json({ message: "Internal server error." });
  }
};

// Delete drug item
export const deleteDrugItem = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if drug item exists
    const existing = await pool.query(
      `SELECT * FROM drugs_items WHERE drug_id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Drug item not found." });
    }

    await pool.query(`DELETE FROM drugs_items WHERE drug_id = $1`, [id]);

    res.status(200).json({
      success: true,
      message: "Drug item deleted successfully."
    });

  } catch (error) {
    console.error("Delete Drug Item Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

// Get drug items by item_id (optional - useful for getting all drugs under a specific item)
export const getDrugItemsByItemId = async (req, res) => {
  try {
    const { item_id } = req.params;

    const query = `
      SELECT 
        di.*,
        im.item_name,
        im.item_code
      FROM drugs_items di
      LEFT JOIN items_master im ON di.item_id = im.item_id
      WHERE di.item_id = $1
      ORDER BY di.drug_id DESC
    `;

    const result = await pool.query(query, [item_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Get Drug Items By Item ID Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};