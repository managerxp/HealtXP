import pool from "../../../config/database.js";

// CREATE - Add new category
export const createCategory = async (req, res) => {
  const client = await pool.connect();
  const hospital_id = req.user?.hospital_id;
  
  try {
    if (!hospital_id) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Hospital context missing"
      });
    }

    await client.query("BEGIN");

    const { category_name, description, created_by } = req.body;

    // Validate required fields
    if (!category_name || !created_by) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Category name and created by are required fields"
      });
    }

    const query = `
      INSERT INTO items_category_master 
      (hospital_id, category_name, description, created_by, updated_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    
    // Handle description - if not provided, set to null
    const values = [
      hospital_id,
      category_name, 
      description || null,  // This will set to null if description is undefined/null/empty
      created_by, 
      created_by
    ];
    
    const result = await client.query(query, values);
    
    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating category:", error);
    
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: "Category name already exists"
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// DISPLAY - Get all categories
export const getAllCategories = async (req, res) => {
  const hospital_id = req.user?.hospital_id || req.query?.hospital_id;
  
  try {
    if (!hospital_id) {
      return res.status(403).json({
        success: false,
        message: "Hospital context missing"
      });
    }

    const query = "SELECT * FROM items_category_master WHERE hospital_id = $1 ORDER BY created_at DESC";
    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// EDIT - Update category
export const updateCategory = async (req, res) => {
  const client = await pool.connect();
  const hospital_id = req.user?.hospital_id;
  
  try {
    if (!hospital_id) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Hospital context missing"
      });
    }

    await client.query("BEGIN");

    const { id } = req.params;
    const { category_name, description, is_active, updated_by } = req.body;

    if (!updated_by) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Updated by is required"
      });
    }

    const query = `
      UPDATE items_category_master 
      SET category_name = $1, 
          description = $2, 
          is_active = $3, 
          updated_by = $4, 
          updated_at = CURRENT_TIMESTAMP                         
      WHERE category_id = $5
        AND hospital_id = $6
      RETURNING *
    `;
    
    const values = [category_name, description, is_active, updated_by, id, hospital_id];
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Category not found"
      });
    }
    
    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating category:", error);
    
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: "Category name already exists"
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// DELETE - Delete category
export const deleteCategory = async (req, res) => {
  const client = await pool.connect();
  const hospital_id = req.user?.hospital_id;
  
  try {
    if (!hospital_id) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Hospital context missing"
      });
    }

    await client.query("BEGIN");

    const { id } = req.params;

    // Check if category exists
    const checkQuery = "SELECT * FROM items_category_master WHERE category_id = $1 AND hospital_id = $2";
    const checkResult = await client.query(checkQuery, [id, hospital_id]);

    if (checkResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Category not found"
      });
    }

    // Delete category
    const deleteQuery = "DELETE FROM items_category_master WHERE category_id = $1 AND hospital_id = $2 RETURNING *";
    const result = await client.query(deleteQuery, [id, hospital_id]);
    
    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error deleting category:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};