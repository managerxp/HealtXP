import pool from "../config/database.js";

// 🟢 Get all equipment names with their category
export const getAllEquipmentNames = async (req, res) => {
  try {
    const query = `
      SELECT 
        en.equipment_name_id, 
        en.equipment_name, 
        en.prefix, 
        en.created_by,
        en.created_at,
        en.updated_by,
        en.updated_at,
        ec.category_id, 
        ec.name,
        en.status
      FROM equipment_name_master en
      LEFT JOIN category_master ec ON en.category_id = ec.category_id
      ORDER BY en.equipment_name_id DESC
    `;
    const result = await pool.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("❌ Error fetching equipment names:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// 🟢 Get by ID
export const getEquipmentNameById = async (req, res) => {
  const { id } = req.params;
  try {
    const query = `
      SELECT 
        en.equipment_name_id, 
        en.equipment_name, 
        en.prefix, 
        en.created_by,
        en.created_at,
        en.updated_by,
        en.updated_at,
        ec.category_id, 
        ec.name AS category_name
      FROM equipment_name_master en
      LEFT JOIN category_master ec ON en.category_id = ec.category_id
      WHERE en.equipment_name_id = $1
    `;
    const result = await pool.query(query, [id]);
    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("❌ Error fetching equipment name:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// 🟢 Add new equipment name (only created_by & created_at)
export const addEquipmentName = async (req, res) => {
  const { equipment_name, prefix, category_id, created_by } = req.body;
  try {
    const query = `
      INSERT INTO equipment_name_master 
        (equipment_name, prefix, category_id, created_by, created_at)
      VALUES 
        ($1, $2, $3, $4, NOW())
      RETURNING *
    `;
    const result = await pool.query(query, [equipment_name, prefix, category_id, created_by]);
    res.status(201).json({
      message: "✅ Equipment Name added successfully",
      equipmentName: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Error adding equipment name:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// 🟢 Update equipment name (with updated_by & updated_at)
export const updateEquipmentName = async (req, res) => {
  const { id } = req.params;
  const { equipment_name, prefix, category_id, updated_by } = req.body;
  try {
    const query = `
      UPDATE equipment_name_master
      SET equipment_name = $1, 
          prefix = $2, 
          category_id = $3,
          updated_by = $4,
          updated_at = NOW()
      WHERE equipment_name_id = $5
      RETURNING *
    `;
    const result = await pool.query(query, [equipment_name, prefix, category_id, updated_by, id]);
    if (!result.rowCount) return res.status(404).json({ message: "Equipment name not found" });
    res.status(200).json({
      message: "✅ Equipment Name updated successfully",
      equipmentName: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Error updating equipment name:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// 🟢 Delete equipment name (permanent delete)
export const deleteEquipmentName = async (req, res) => {
  const { id } = req.params;
  try {
    const query = `
      DELETE FROM equipment_name_master
      WHERE equipment_name_id = $1
      RETURNING *
    `;
    const result = await pool.query(query, [id]);
    if (!result.rowCount) return res.status(404).json({ message: "Equipment name not found" });
    res.status(200).json({
      message: "🗑️ Equipment Name deleted successfully",
      equipmentName: result.rows[0],
    });
  } catch (error) {
    console.error("❌ Error deleting equipment name:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};
