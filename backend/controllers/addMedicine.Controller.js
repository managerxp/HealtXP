import pool from "../config/database.js"; 
import multer from "multer";
import path from "path";
import fs from "fs";

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = "uploads/invoices/";
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename with timestamp
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, "invoice-" + uniqueSuffix + ext);
  },
});

// File filter for PDF and images
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/gif",
    "application/pdf",
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "Invalid file type. Only JPEG, PNG, GIF, and PDF files are allowed."
      ),
      false
    );
  }
};

export const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: fileFilter,
});

// Create Medicine
export const createMedicine = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const {
      medicine_name,
      category_id,
      manufacturer_name,
      strength,
      scientific_name,
      mfd_date,
      exp_date,
      batch_no,
      purchase_date,
      invoice_no,
      notes,
      is_active = true,
    } = req.body;

    // Check if medicine already exists
    const existingMedicine = await client.query(
      `SELECT medicine_id FROM medicines_add 
       WHERE medicine_name = $1 AND batch_no = $2`,
      [medicine_name, batch_no]
    );

    if (existingMedicine.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Medicine with this name and batch number already exists",
      });
    }

    // Handle file upload
    let invoice_upload = null;
    if (req.file) {
      invoice_upload = req.file.path;
    }

    // Insert medicine
    const result = await client.query(
      `INSERT INTO medicines_add (
        medicine_name, category_id, manufacturer_name, strength, 
        scientific_name, mfd_date, exp_date, batch_no, purchase_date, 
        invoice_no, invoice_upload, notes, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        medicine_name,
        category_id,
        manufacturer_name,
        strength,
        scientific_name,
        mfd_date,
        exp_date,
        batch_no,
        purchase_date,
        invoice_no,
        invoice_upload,
        notes,
        is_active,
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Medicine created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating medicine:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Get All Medicines with Pagination and Filters
export const getAllMedicines = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      category_id,
      is_active,
      sort_by = "medicine_name",
      sort_order = "ASC",
    } = req.query;

    const offset = (page - 1) * limit;

    // Build WHERE clause
    let whereClause = "WHERE 1=1";
    const queryParams = [];
    let paramCount = 0;

    if (search) {
      paramCount++;
      whereClause += ` AND (m.medicine_name ILIKE $${paramCount} OR m.scientific_name ILIKE $${paramCount} OR m.manufacturer_name ILIKE $${paramCount})`;
      queryParams.push(`%${search}%`);
    }

    if (category_id) {
      paramCount++;
      whereClause += ` AND m.category_id = $${paramCount}`;
      queryParams.push(category_id);
    }

    if (is_active !== undefined) {
      paramCount++;
      whereClause += ` AND m.is_active = $${paramCount}`;
      queryParams.push(is_active === "true");
    }

    // Count total records
    const countQuery = `
      SELECT COUNT(*) as total_count 
      FROM medicines_add m
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const totalCount = parseInt(countResult.rows[0].total_count);

    // Get medicines with category name
    const medicinesQuery = `
      SELECT 
        m.*,
        mc.category_name
      FROM medicines_add m
      LEFT JOIN medicine_categories mc ON m.category_id = mc.category_id
      ${whereClause}
      ORDER BY ${sort_by} ${sort_order}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `;

    queryParams.push(parseInt(limit), offset);
    const medicinesResult = await pool.query(medicinesQuery, queryParams);

    res.json({
      success: true,
      data: medicinesResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / limit),
        total_records: totalCount,
        has_next: page < Math.ceil(totalCount / limit),
        has_prev: page > 1,
      },
    });
  } catch (error) {
    console.error("Error fetching medicines:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get Medicine by ID
export const getMedicineById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT 
        m.*,
        mc.category_name
       FROM medicines_add m
       LEFT JOIN medicine_categories mc ON m.category_id = mc.category_id
       WHERE m.medicine_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error fetching medicine:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Update Medicine
export const updateMedicine = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const {
      medicine_name,
      category_id,
      manufacturer_name,
      strength,
      scientific_name,
      mfd_date,
      exp_date,
      batch_no,
      purchase_date,
      invoice_no,
      notes,
      is_active,
    } = req.body;

    // Check if medicine exists
    const existingMedicine = await client.query(
      "SELECT medicine_id, invoice_upload FROM medicines_add WHERE medicine_id = $1",
      [id]
    );

    if (existingMedicine.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    // Check for duplicate medicine name and batch number
    const duplicateCheck = await client.query(
      `SELECT medicine_id FROM medicines_add 
       WHERE medicine_name = $1 AND batch_no = $2 AND medicine_id != $3`,
      [medicine_name, batch_no, id]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Another medicine with this name and batch number already exists",
      });
    }

    // Handle file upload - if new file uploaded, use it; otherwise keep existing
    let invoice_upload = existingMedicine.rows[0].invoice_upload;
    if (req.file) {
      // Delete old file if it exists
      if (invoice_upload && fs.existsSync(invoice_upload)) {
        fs.unlinkSync(invoice_upload);
      }
      invoice_upload = req.file.path;
    }

    // Update medicine
    const result = await client.query(
      `UPDATE medicines_add SET
        medicine_name = $1,
        category_id = $2,
        manufacturer_name = $3,
        strength = $4,
        scientific_name = $5,
        mfd_date = $6,
        exp_date = $7,
        batch_no = $8,
        purchase_date = $9,
        invoice_no = $10,
        invoice_upload = $11,
        notes = $12,
        is_active = $13,
        created_at = created_at
      WHERE medicine_id = $14
      RETURNING *`,
      [
        medicine_name,
        category_id,
        manufacturer_name,
        strength,
        scientific_name,
        mfd_date,
        exp_date,
        batch_no,
        purchase_date,
        invoice_no,
        invoice_upload,
        notes,
        is_active,
        id,
      ]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Medicine updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating medicine:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Delete Medicine
export const deleteMedicine = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const { id } = req.params;

    // Check if medicine exists
    const existingMedicine = await client.query(
      "SELECT medicine_id, invoice_upload FROM medicines_add WHERE medicine_id = $1",
      [id]
    );

    if (existingMedicine.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    // Delete associated invoice file
    const invoice_upload = existingMedicine.rows[0].invoice_upload;
    if (invoice_upload && fs.existsSync(invoice_upload)) {
      fs.unlinkSync(invoice_upload);
    }

    // Delete medicine
    await client.query("DELETE FROM medicines_add WHERE medicine_id = $1", [id]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Medicine deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error deleting medicine:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Soft Delete Medicine (Toggle active status)
export const toggleMedicineStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE medicines_add 
       SET is_active = NOT is_active 
       WHERE medicine_id = $1 
       RETURNING medicine_id, medicine_name, is_active`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medicine not found",
      });
    }

    const status = result.rows[0].is_active ? "activated" : "deactivated";

    res.json({
      success: true,
      message: `Medicine ${status} successfully`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error toggling medicine status:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Get Medicine Categories
export const getMedicineCategories = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM medicine_categories WHERE is_active = true ORDER BY category_name"
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching medicine categories:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// Serve Invoice File
export const getInvoiceFile = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "SELECT invoice_upload FROM medicines_add WHERE medicine_id = $1",
      [id]
    );

    if (result.rows.length === 0 || !result.rows[0].invoice_upload) {
      return res.status(404).json({
        success: false,
        message: "Invoice file not found",
      });
    }

    const filePath = result.rows[0].invoice_upload;

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: "Invoice file not found on server",
      });
    }

    // Set appropriate headers based on file type
    const ext = path.extname(filePath).toLowerCase();
    const mimeTypes = {
      ".pdf": "application/pdf",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
    };

    const mimeType = mimeTypes[ext] || "application/octet-stream";
    
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${path.basename(filePath)}"`);
    
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error("Error serving invoice file:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};