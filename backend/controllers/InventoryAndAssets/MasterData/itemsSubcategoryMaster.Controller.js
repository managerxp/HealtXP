import pool from "../../../config/database.js";

export const createSubcategory = async (req, res) => {
  try {
    const {
      category_id,
      subcategory_name,
      description,
      created_by,
      updated_by,
    } = req.body;

    // Required fields check
    if (!category_id || !subcategory_name) {
      return res
        .status(400)
        .json({ message: "category and subcategory_name are required." });
    }

    // Trim & normalize
    const formattedName = subcategory_name.trim().toLowerCase();

    // Duplicate check (subcategory_name must be unique within same category)
    const duplicateQuery = `
      SELECT 1 
      FROM items_subcategory_master 
      WHERE LOWER(subcategory_name) = $1 AND category_id = $2
    `;
    const duplicateResult = await pool.query(duplicateQuery, [
      formattedName,
      category_id,
    ]);

    if (duplicateResult.rows.length > 0) {
      return res
        .status(409)
        .json({ message: "Subcategory already exists in this category." });
    }

    const insertQuery = `
      INSERT INTO items_subcategory_master (category_id, subcategory_name, description,  created_by, updated_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const newSubcategory = await pool.query(insertQuery, [
      category_id,
      subcategory_name.trim(),
      description || null,
      created_by,
      updated_by,
    ]);

    res.status(201).json({
      success: true,
      message: "Subcategory created successfully.",
      data: newSubcategory.rows[0],
    });
  } catch (error) {
    console.error("Create Subcategory Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getAllSubcategories = async (req, res) => {
  try {
    const hospital_id = req.query?.hospital_id || req.user?.hospital_id;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital ID is required in query string."
      });
    }

    const query = `
      SELECT 
        sm.subcategory_id,
        sm.category_id,
        sm.subcategory_name,
        sm.description,
        sm.is_active,
        sm.created_by,
        sm.created_at,
        sm.updated_by,
        sm.updated_at,
        cm.category_name,
        cm.hospital_id
      FROM items_subcategory_master sm
      INNER JOIN items_category_master cm 
        ON sm.category_id = cm.category_id
      WHERE cm.hospital_id = $1
      ORDER BY sm.subcategory_id DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get All Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};
export const getSubcategoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `SELECT * FROM items_subcategory_master WHERE subcategory_id = $1`;
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Subcategory not found." });
    }

    res.status(200).json({
      success: true,
      subCategory: result.rows[0],
    });
  } catch (error) {
    console.error("Get Subcategory Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const updateSubcategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, subcategory_name, description, updated_by } = req.body;

    // Check if record exists
    const existing = await pool.query(
      `SELECT * FROM items_subcategory_master WHERE subcategory_id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Subcategory not found." });
    }

    // Check required fields
    if (!category_id || !subcategory_name) {
      return res
        .status(400)
        .json({ message: "category_id and subcategory_name are required." });
    }

    // Duplicate check (exclude current record)
    const duplicateQuery = `
      SELECT 1 
      FROM items_subcategory_master 
      WHERE LOWER(subcategory_name) = $1 AND category_id = $2 AND subcategory_id != $3
    `;
    const formattedName = subcategory_name.trim().toLowerCase();
    const duplicateResult = await pool.query(duplicateQuery, [
      formattedName,
      category_id,
      id,
    ]);

    if (duplicateResult.rows.length > 0) {
      return res.status(409).json({
        message:
          "Another subcategory with this name already exists in the same category.",
      });
    }

    const updateQuery = `
      UPDATE items_subcategory_master 
      SET category_id = $1,
          subcategory_name = $2,
          description = $3,
          updated_by = $4
      WHERE subcategory_id = $5
      RETURNING *
    `;

    const updated = await pool.query(updateQuery, [
      category_id,
      subcategory_name.trim(),
      description || null,
      updated_by,
      id,
    ]);

    res.status(200).json({
      success: true,
      message: "Subcategory updated successfully.",
      data: updated.rows[0],
    });
  } catch (error) {
    console.error("Update Subcategory Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const deleteSubcategory = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await pool.query(
      `SELECT * FROM items_subcategory_master WHERE subcategory_id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Subcategory not found." });
    }

    await pool.query(
      `DELETE FROM items_subcategory_master WHERE subcategory_id = $1`,
      [id]
    );

    res.status(200).json({ message: "Subcategory deleted successfully." });
  } catch (error) {
    console.error("Delete Subcategory Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getAllCategories = async (req, res) => {
  try {
    const query = `
      SELECT * FROM items_category_master
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get All Categories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getsubcategoriesByCategory = async (req, res) => {
  try {
    const { category_id } = req.params;

    const query = `SELECT * FROM items_subcategory_master WHERE category_id = $1 ORDER BY subcategory_id DESC`;
    const result = await pool.query(query, [category_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Subcategories by Category Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};


// Category-specific retrieval functions

export const getDrugsSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Drugs'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Drugs",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Drugs Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getSurgicalConsumablesSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Surgical Consumables'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Surgical Consumables",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Surgical Consumables Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getGeneralConsumablesSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'General Consumables'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "General Consumables",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get General Consumables Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getPPESubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'PPE'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "PPE",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get PPE Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getHousekeepingSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Housekeeping'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Housekeeping",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Housekeeping Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getLaboratorySubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Laboratory'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Laboratory",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Laboratory Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getRadiologySubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Radiology'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Radiology",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Radiology Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getBiomedicalSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Biomedical'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Biomedical",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Biomedical Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getGeneralSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'General'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "General",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get General Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};

export const getLinenSubcategories = async (req, res) => {
  try {
    const query = `
      SELECT sc.* 
      FROM items_subcategory_master sc
      JOIN items_category_master cm ON sc.category_id = cm.category_id
      WHERE cm.category_name = 'Linen'
      ORDER BY sc.subcategory_id DESC
    `;
    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      category_name: "Linen",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Get Linen Subcategories Error:", error);
    res.status(500).json({ message: "Internal server error." });
  }
};