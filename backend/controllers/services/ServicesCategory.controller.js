import pool from "../../config/database.js";

//  create a new Service Category (POST /servicesCategory)
export const createCategory = async (req, res) => {
  const { name: category_name } = req.body;

  if (!category_name) {
    return res.status(400).json({ error: "category_name is required" });
  }

  try {
    await pool.query("BEGIN");

    // 1. Check if category already exists
    const checkQuery = `
      SELECT 1 FROM service_category 
      WHERE LOWER(category_name) = LOWER($1)
      LIMIT 1
    `;
    const checkResult = await pool.query(checkQuery, [category_name]);

    if (checkResult.rowCount > 0) {
      await pool.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        error: "Category name already exists.",
      });
    }

    // 2. Insert new category
    const insertQuery = `
      INSERT INTO service_category (category_name)
      VALUES ($1)
      RETURNING *
    `;
    const insertResult = await pool.query(insertQuery, [category_name]);

    await pool.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Category Created.",
      newCategory: insertResult.rows[0],
    });
  } catch (error) {
    pool.commit("ROLLBACK");
    console.error("Error creating category:", error);
    // Handle specific DB errors, like UNIQUE constraint violation (code 23505 in postgres)
    if (error.code === "23505") {
      return res.status(409).json({ error: "Category name already exists." });
    }
    res.status(500).json({ error: "Failed to create category" });
  }
};

//getCategories
export const getCategories = async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM service_category");
    return res.status(200).json({
      success: true,
      categories: result.rows,
    });
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to retrieve categories" });
  }
};

//update
export const updateCategory = async (req, res) => {
  const { category_id } = req.params;
  const { name: category_name } = req.body;

  if (!category_id || !category_name) {
    return res
      .status(400)
      .json({ error: "category_id and category_name are required" });
  }

  try {
    await pool.query("BEGIN");

    // check if category exists
    const existingCategory = await pool.query(
      "SELECT 1 FROM service_category WHERE category_id = $1",
      [category_id]
    );

    if (existingCategory.rowCount === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({ error: "Category not found" });
    }

    // check for duplicate name
    const duplicateCheck = await pool.query(
      `SELECT 1 FROM service_category 
       WHERE LOWER(category_name) = LOWER($1) AND category_id <> $2`,
      [category_name.toLowerCase(), category_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await pool.query("ROLLBACK");
      return res.status(409).json({ error: "Category name already exists" });
    }

    // update category
    const updateResult = await pool.query(
      `UPDATE service_category
       SET category_name = $1
       WHERE category_id = $2
       RETURNING *`,
      [category_name, category_id]
    );

    await pool.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      updatedCategory: updateResult.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error updating category:", error);
    res.status(500).json({ error: "Failed to update category" });
  }
};

//delete
export const deleteCategory = async (req, res) => {
  const { category_id } = req.params;

  if (!category_id) {
    return res.status(400).json({ error: "category_id is required" });
  }

  try {
    await pool.query("BEGIN");

    const result = await pool.query(
      `DELETE FROM service_category
       WHERE category_id = $1
       RETURNING *`,
      [category_id]
    );

    if (result.rowCount === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({ error: "Category not found" });
    }

    await pool.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      deletedCategory: result.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error deleting category:", error);
    res.status(500).json({ error: "Failed to delete category" });
  }
};
