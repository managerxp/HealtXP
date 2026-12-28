import { tenant } from "../config/tenant.js";
import { billingId } from "../utils/branches.js";
import pool from "../config/database.js";

export const getDepartments = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    
    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        message: "Hospital ID is required"
      });
    }

    const query = `SELECT * FROM departments WHERE hospital_id = $1 AND is_active = true ORDER BY department`;
    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({
      message: "Departments Retrieved Successfully",
      departments: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const addDepartment = async (req, res) => {
  const { department, hospital_id } = req.body;
  const newDepartmentName = department ? department.trim() : "";

  // Validate required fields
  if (!newDepartmentName) {
    return res.status(400).json({ 
      message: "Department name cannot be empty." 
    });
  }

  if (!hospital_id) {
    return res.status(400).json({ 
      message: "Hospital ID is required." 
    });
  }

  try {
    // Check if department already exists for this hospital
    const checkQuery = `
      SELECT 1 FROM departments 
      WHERE LOWER(department) = LOWER($1) 
      AND hospital_id = $2 
      AND is_active = true
    `;
    const existingResult = await pool.query(checkQuery, [newDepartmentName, hospital_id]);

    if (existingResult.rows.length > 0) {
      return res.status(409).json({
        message: "Department already exists for this hospital.",
      });
    }

    const planOf = await billingId(hospital_id); // a covered branch has its main clinic's limit, counted per location
    const limit = (await tenant.exit(() => pool.query(`SELECT p.max_departments, (SELECT COUNT(*)::int FROM departments d WHERE d.hospital_id = $1 AND d.is_active = true) AS have
      FROM hospital_subscriptions s JOIN plans p ON p.plan_id = s.plan_id WHERE s.hospital_id = $2 AND s.status = 'active' AND s.ends_at > CURRENT_TIMESTAMP ORDER BY s.ends_at DESC, s.subscription_id DESC LIMIT 1`, [hospital_id, planOf]))).rows[0];
    if (limit?.max_departments && limit.have >= limit.max_departments) {
      return res.status(409).json({ message: `Your plan allows ${limit.max_departments} departments. See My Plan to upgrade.`, department_limit: true });
    }

    // Insert new department
    const query = `
      INSERT INTO departments (department, hospital_id) 
      VALUES ($1, $2) 
      RETURNING *
    `;
    const result = await pool.query(query, [newDepartmentName, hospital_id]);
    
    res.status(201).json({
      message: "Department added successfully",
      department: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const updateDepartment = async (req, res) => {
  const { id } = req.params;
  const { department, hospital_id } = req.body;
  const newDepartmentName = department ? department.trim() : "";

  // Validate required fields
  if (!newDepartmentName) {
    return res.status(400).json({ 
      message: "Department name cannot be empty." 
    });
  }

  if (!hospital_id) {
    return res.status(400).json({ 
      message: "Hospital ID is required." 
    });
  }

  try {
    // Check if department exists and belongs to this hospital
    const checkQuery = `
      SELECT * FROM departments 
      WHERE dept_id = $1 
      AND hospital_id = $2 
      AND is_active = true
    `;
    const checkResult = await pool.query(checkQuery, [id, hospital_id]);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        message: "Department not found or does not belong to this hospital",
      });
    }

    // Check if another department with same name exists (excluding current one)
    const duplicateCheck = `
      SELECT 1 FROM departments 
      WHERE LOWER(department) = LOWER($1) 
      AND hospital_id = $2 
      AND dept_id != $3 
      AND is_active = true
    `;
    const duplicateResult = await pool.query(duplicateCheck, [
      newDepartmentName, 
      hospital_id, 
      id
    ]);

    if (duplicateResult.rows.length > 0) {
      return res.status(409).json({
        message: "Another department with this name already exists for this hospital.",
      });
    }

    // Update department
    const query = `
      UPDATE departments 
      SET department = $1 
      WHERE dept_id = $2 
      AND hospital_id = $3 
      RETURNING *
    `;
    const result = await pool.query(query, [newDepartmentName, id, hospital_id]);
    
    res.status(200).json({
      message: "Department updated successfully",
      department: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const deleteDepartment = async (req, res) => {
  const { id } = req.params;

  try {
    // Check if department exists and is active
    const checkQuery = `
      SELECT * FROM departments 
      WHERE dept_id = $1 
      AND is_active = true
    `;
    const checkResult = await pool.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        message: "Department not found or already deleted",
      });
    }

    // Soft delete department
    const query = `
      UPDATE departments 
      SET is_active = false 
      WHERE dept_id = $1 
      RETURNING *
    `;
    const result = await pool.query(query, [id]);
    
    res.status(200).json({
      message: "Department deleted successfully",
      department: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Optional: Get departments by hospital ID
export const getDepartmentsByHospital = async (req, res) => {
  const { hospital_id } = req.params;
  
  if (!hospital_id) {
    return res.status(400).json({ 
      message: "Hospital ID is required." 
    });
  }

  try {
    const query = `
      SELECT * FROM departments 
      WHERE hospital_id = $1 
      AND is_active = true 
      ORDER BY department
    `;
    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({
      message: "Departments Retrieved Successfully",
      departments: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Optional: Reactivate a department
export const reactivateDepartment = async (req, res) => {
  const { id } = req.params;
  const { hospital_id } = req.body;

  if (!hospital_id) {
    return res.status(400).json({ 
      message: "Hospital ID is required." 
    });
  }

  try {
    const query = `
      UPDATE departments 
      SET is_active = true 
      WHERE dept_id = $1 
      AND hospital_id = $2 
      RETURNING *
    `;
    const result = await pool.query(query, [id, hospital_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Department not found or does not belong to this hospital",
      });
    }

    res.status(200).json({
      message: "Department reactivated successfully",
      department: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};