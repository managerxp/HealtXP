import pool from "../config/database.js";

// Display all medicine categories
export const getMedicineCategories = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM medicine_categories ORDER BY category_name`
    );
    
    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error("Error fetching medicine categories:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// Create new medicine category
export const createMedicineCategory = async (req, res) => {
  try {
    const { category_name } = req.body;
    
    if (!category_name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required"
      });
    }
    
    const result = await pool.query(
      `INSERT INTO medicine_categories (category_name) 
       VALUES ($1) RETURNING *`,
      [category_name]
    );
    
    res.status(201).json({
      success: true,
      message: "Medicine category created successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error creating medicine category:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

// Edit medicine category
export const updateMedicineCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_name, is_active } = req.body;
    
    const result = await pool.query(
      `UPDATE medicine_categories 
       SET category_name = $1, is_active = $2 
       WHERE category_id = $3 RETURNING *`,
      [category_name, is_active, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine category not found"
      });
    }
    
    res.status(200).json({
      success: true,
      message: "Medicine category updated successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error updating medicine category:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};

//delete medicine category (optional)
export const deleteMedicineCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `DELETE FROM medicine_categories WHERE category_id = $1 RETURNING *`,
      [id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine category not found"
      });
    }
    res.status(200).json({
      success: true,
      message: "Medicine category deleted successfully"
    });
  }

  catch (error) {
    console.error("Error deleting medicine category:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
};
