import pool from "../config/database.js";
import readXlsxFile from "read-excel-file/node";



// Equipment ID auto-generator
const generateEquipmentId = async (equipmentNameId) => {
  const prefixQuery = await pool.query(
    "SELECT prefix FROM equipment_name_master WHERE equipment_name_id = $1",
    [equipmentNameId]
  );

  if (prefixQuery.rows.length === 0) {
    throw new Error(`No prefix found for equipmentNameId ${equipmentNameId}`);
  }

  const prefix = prefixQuery.rows[0].prefix;

  const countQuery = await pool.query(
    "SELECT COUNT(*) AS count FROM equipments WHERE equipment_name_id = $1",
    [equipmentNameId]
  );

  const nextNumber = parseInt(countQuery.rows[0].count) + 1;
  return `${prefix}-${String(nextNumber).padStart(3, "0")}`;
};

// ---------------- Bulk Upload ----------------
export const bulkUploadEquipment = async (req, res) => {
  try {
    const {
      category,
      name,
      equipmentNameId,
      manufacturer,
      currentStatus,
      createdby,
    } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded." });
    }

    // Read Excel directly from buffer
    const rows = await readXlsxFile(req.file.buffer);
    if (!rows || rows.length <= 1) {
      return res
        .status(400)
        .json({ message: "Excel file is empty or invalid." });
    }

    // Map headers
    const headers = rows[0].map((h) => String(h || "").trim().toLowerCase());
    const dataRows = rows.slice(1);
    const colIndex = {};
    headers.forEach((h, i) => (colIndex[h] = i));

    const getCell = (row, headerName) => {
      const idx = colIndex[headerName.toLowerCase()];
      return typeof idx === "number" ? row[idx] : undefined;
    };

    const excelDateToISO = (value) => {
      if (value == null || value === "") return null;
      if (value instanceof Date) return value.toISOString().split("T")[0];
      if (typeof value === "number") {
        const date = new Date((value - 25569) * 86400 * 1000);
        return date.toISOString().split("T")[0];
      }
      if (typeof value === "string") {
        const d = value.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
        if (d) {
          const [_, dd, mm, yyyy] = d;
          return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
        }
      }
      return null;
    };

    const insertQuery = `
      INSERT INTO equipments
      (equipment_id, name, category_id, manufacturer, model, serial_number, purchase_date,
       warranty_expiry, manufactured_date, amc_vendor, amc_start_date, amc_end_date, amc_cost,
       amc_contact, cost, description, current_status, created_by, equipment_name_id)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19);
    `;

    let insertedCount = 0;
    const errorRows = [];
    const preview = [];

    for (const [i, row] of dataRows.entries()) {
      const rowNumber = i + 2;
      if (!row || row.every((c) => c == null || String(c).trim() === "")) continue;

      // Extract columns safely
      const Model = getCell(row, "model");
      const SerialNumber =
        getCell(row, "serialnumber") || getCell(row, "serial number");
      const PurchaseDate = excelDateToISO(
        getCell(row, "purchase date") || getCell(row, "purchasedate")
      );
      const WarrantyExpiry = excelDateToISO(
        getCell(row, "warrantyexpiry") || getCell(row, "warranty expiry")
      );
      const ManufacturedDate = excelDateToISO(
        getCell(row, "manufactureddate") || getCell(row, "manufactured date")
      );
      const AMCVendor = getCell(row, "amcvendor");
      const AMCStartDate = excelDateToISO(
        getCell(row, "amcstartdate") || getCell(row, "amc start date")
      );
      const AMCEndDate = excelDateToISO(
        getCell(row, "amcenddate") || getCell(row, "amc end date")
      );
      const AMCCost = getCell(row, "amccost");
      const AMCContact = getCell(row, "amccontact");
      const Cost = getCell(row, "cost");
      const Description = getCell(row, "description");

      if (!Model || !SerialNumber) {
        errorRows.push({ rowNumber, reason: "Missing Model or SerialNumber" });
        continue;
      }

      try {
        const equipmentId = await generateEquipmentId(equipmentNameId);

        await pool.query(insertQuery, [
          equipmentId,
          name,
          category,
          manufacturer,
          Model || null,
          SerialNumber || null,
          PurchaseDate || null,
          WarrantyExpiry || null,
          ManufacturedDate || null,
          AMCVendor || null,
          AMCStartDate || null,
          AMCEndDate || null,
          AMCCost || null,
          AMCContact || null,
          Cost || null,
          Description || null,
          currentStatus || "Available",
          createdby || "Admin",
          equipmentNameId,
        ]);

        insertedCount++;

        if (preview.length < 2) {
          preview.push({
            rowNumber,
            equipmentId,
            Model,
            SerialNumber,
            PurchaseDate,
            WarrantyExpiry,
            ManufacturedDate,
          });
        }
      } catch (err) {
        errorRows.push({ rowNumber, reason: err.message });
      }
    }

    return res.status(200).json({
      message: `Bulk upload completed.`,
      totalRows: dataRows.length,
      inserted: insertedCount,
      failed: errorRows.length,
      errors: errorRows,
      samplePreview: preview,
    });
  } catch (error) {
    console.error("Bulk upload error:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};


// ✅ Updated: Read Excel directly from memory (no file path or fs)
// export const bulkUploadEquipment = async (req, res) => {
//   try {
//     if (!req.file) {
//       return res.status(400).json({ error: "No Excel file uploaded" });
//     }

//     // ✅ Read Excel from memory buffer
//     const rows = await readXlsxFile(req.file.buffer);
//     const headers = rows[0];
//     const dataRows = rows.slice(1);

//     const {
//       category,
//       name,
//       equipmentNameId,
//       manufacturer,
//       currentStatus,
//       createdby,
//     } = req.body;

//     const insertQuery = `
//       INSERT INTO equipments (
//         equipment_id, name, category_id, manufacturer, model, serial_number, purchase_date,
//         warranty_expiry, manufactured_date, amc_vendor, amc_start_date, amc_end_date,
//         amc_cost, amc_contact, cost, description, current_status, created_by, equipment_name_id
//       )
//       VALUES
//       ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
//     `;

//     let insertedCount = 0;

//     for (const row of dataRows) {
//       const [
//         Model,
//         SerialNumber,
//         PurchaseDate,
//         WarrantyExpiry,
//         ManufacturedDate,
//         AMCVendor,
//         AMCStartDate,
//         AMCEndDate,
//         AMCCost,
//         AMCContact,
//         Cost,
//         Description,
//       ] = row;

//       // Generate a unique Equipment ID for each row
//       const equipmentId = await generateEquipmentId(equipmentNameId);

//       await pool.query(insertQuery, [
//         equipmentId,
//         name,
//         category,
//         manufacturer,
//         Model || null,
//         SerialNumber || null,
//         PurchaseDate || null,
//         WarrantyExpiry || null,
//         ManufacturedDate || null,
//         AMCVendor || null,
//         AMCStartDate || null,
//         AMCEndDate || null,
//         AMCCost || null,
//         AMCContact || null,
//         Cost || null,
//         Description || null,
//         currentStatus || "Available",
//         createdby || "Admin",
//         equipmentNameId,
//       ]);

//       insertedCount++;
//     }

//     res.json({
//       message: "Bulk upload successful",
//       count: insertedCount,
//     });
//   } catch (err) {
//     console.error("Bulk Upload Error:", err.message);
//     res.status(500).json({ error: "Error processing bulk upload" });
//   }
// };

// Get all equipment
export const getAllEquipment = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM equipments ORDER BY id DESC');
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// Get equipment by ID
export const getEquipmentById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM equipments WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

export const getEquipmentNamesByCategory = async (req, res) => {
  const { category_id } = req.params;
  //console.log("Category ID:", category_id);
  try {
    const result = await pool.query('SELECT * FROM equipment_name_master WHERE category_id = $1', [category_id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'No equipment found for this category' });
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

export const getEquipmentsByequipmentId = async (req, res) => {
  const { category_id } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM equipments WHERE equipment_name_id = $1 ORDER BY id DESC',
      [category_id]
    );

    // Always return an array, even if empty
    res.json(result.rows || []);
  } catch (err) {
    console.error("Server error:", err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// Add new equipment
export const addEquipment = async (req, res) => {
  try {
    const {
      equipmentId,
      name,
      category,
      manufacturer,
      model,
      serialNumber,
      purchaseDate,
      warrantyExpiry,
      currentStatus,
      cost,
      description,
      isActive = true,
      manufacturedDate,
      amcVendor,
      amcStartDate,
      amcEndDate,
      amcCost,
      amcContact,
      createdby,
      equipmentNameId
    } = req.body;

    if (!String(name || req.body.equipment_name || equipmentNameId || "").trim()) {
      return res.status(400).json({ success: false, message: "equipment name is required" });
    }

    const result = await pool.query(
      `INSERT INTO equipments
      (equipment_id, name, category_id, manufacturer, model, serial_number, purchase_date, warranty_expiry, current_status, cost, description, is_active, manufactured_date,
       amc_vendor, amc_start_date, amc_end_date, amc_cost, amc_contact, created_by, equipment_name_id)
       VALUES
      ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
      RETURNING *`,
      [
        equipmentId,
        name,
        category,
        manufacturer,
        model,
        serialNumber,
        purchaseDate || null,
        warrantyExpiry || null,
        currentStatus,
        cost || null,
        description,
        isActive,
        manufacturedDate || null,
        amcVendor,
        amcStartDate || null,
        amcEndDate || null,
        amcCost || null,
        amcContact,
        createdby,
        equipmentNameId
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Add Equipment Error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};


// Update equipment
export const updateEquipment = async (req, res) => {
  const { id } = req.params;
  const {
    equipmentId,
    name,
    category,
    manufacturer,
    model,
    serialNumber,
    purchaseDate,
    warrantyExpiry,
    currentStatus,
    cost,
    description,
    isActive,
    manufacturedDate,
    amcVendor,
    amcStartDate,
    amcEndDate,
    amcCost,
    amcContact,
    updatedby,
    equipmentNameId
  } = req.body;

  try {
    const result = await pool.query(
      `UPDATE equipments
       SET equipment_id = COALESCE($1, equipment_id),
           name = COALESCE($2, name),
           category_id = COALESCE($3, category_id),
           manufacturer = COALESCE($4, manufacturer),
           model = COALESCE($5, model),
           serial_number = COALESCE($6, serial_number),
           purchase_date = COALESCE($7, purchase_date),
           warranty_expiry = COALESCE($8, warranty_expiry),
           current_status = COALESCE($9, current_status),
           cost = COALESCE($10, cost),
           description = COALESCE($11, description),
           is_active = COALESCE($12, is_active),
           manufactured_date = COALESCE($13, manufactured_date),
           amc_vendor = COALESCE($14, amc_vendor),
           amc_start_date = COALESCE($15, amc_start_date),
           amc_end_date = COALESCE($16, amc_end_date),
           amc_cost = COALESCE($17, amc_cost),
           amc_contact = COALESCE($18, amc_contact),
           updated_by = COALESCE($19, updated_by),
           equipment_name_id = COALESCE($20, equipment_name_id),
           updated_at = NOW()
          
       WHERE id = $21
       RETURNING *`,
      [
        equipmentId,
        name,
        category,
        manufacturer,
        model,
        serialNumber,
        purchaseDate || null,
        warrantyExpiry || null,
        currentStatus,
        cost || null,
        description,
        isActive,
        manufacturedDate || null,
        amcVendor,
        amcStartDate || null,
        amcEndDate || null,
        amcCost || null,
        amcContact,
        updatedby,
        equipmentNameId,
        id

      ]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
};


// Delete equipment
export const deleteEquipment = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM equipments WHERE id=$1 RETURNING *', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    res.json({ message: 'Equipment deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

