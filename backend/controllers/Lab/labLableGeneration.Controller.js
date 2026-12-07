import pool from '../../config/database.js';
import QRCode from 'qrcode';

// Helper function to generate QR code with only label_id
const generateQRCode = async (labelId) => {
  try {
    // Generate QR code with only label_id (plain text)
    const qrCodeUrl = await QRCode.toDataURL(labelId, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 300,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    });
    
    return qrCodeUrl;
  } catch (error) {
    console.error('Error generating QR code:', error);
    throw new Error('Failed to generate QR code');
  }
};

// Helper function to generate label ID
const generateLabelId = async (client, hospitalId, containerType) => {
  // Get first 3 letters of container type (uppercase)
  const prefix = containerType.substring(0, 3).toUpperCase();
  
  // Get the last sequence number for this hospital and container type
  const sequenceQuery = `
    SELECT label_id 
    FROM lab_labels 
    WHERE hospital_id = $1 
    AND label_id LIKE $2
    ORDER BY label_id DESC 
    LIMIT 1
  `;
  
  const pattern = `${prefix}%`;
  const result = await client.query(sequenceQuery, [hospitalId, pattern]);
  
  let sequenceNumber = 1;
  
  if (result.rows.length > 0) {
    // Extract the number from the last label_id
    const lastLabelId = result.rows[0].label_id;
    const lastNumber = parseInt(lastLabelId.substring(3));
    if (!isNaN(lastNumber)) {
      sequenceNumber = lastNumber + 1;
    }
  }
  
  // Format sequence number with leading zeros (6 digits)
  const sequenceStr = String(sequenceNumber).padStart(6, '0');
  
  return `${prefix}${sequenceStr}`;
};

// Create a new lab label
export const createLabLabel = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      hospital_id,
      container_type,
      created_by
    } = req.body;

    // Validate required fields
    if (!hospital_id || !container_type) {
      return res.status(400).json({
        success: false,
        message: "hospital_id and container_type are required"
      });
    }

    // Validate hospital exists
    const hospitalCheck = await client.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );
    if (hospitalCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    // Validate employee exists if provided
    if (created_by) {
      const employeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [created_by]
      );
      if (employeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Employee not found"
        });
      }
    }

    // Generate label_id with format: {first 3 letters of container}{6-digit sequence}
    const labelId = await generateLabelId(client, hospital_id, container_type);

    // Insert the label
    const insertQuery = `
      INSERT INTO lab_labels (
        label_id,
        hospital_id,
        container_type,
        is_used,
        created_by
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const insertValues = [
      labelId,
      hospital_id,
      container_type,
      false, // is_used default is false
      created_by || null
    ];

    const result = await client.query(insertQuery, insertValues);
    const label = result.rows[0];

    // Generate QR code with only label_id (plain text)
    const qrCodeUrl = await generateQRCode(label.label_id);

    // Update the label with QR code URL
    const updateQuery = `
      UPDATE lab_labels 
      SET qr_code_url = $1 
      WHERE label_id = $2
      RETURNING *
    `;

    const updateResult = await client.query(updateQuery, [qrCodeUrl, label.label_id]);
    const updatedLabel = updateResult.rows[0];

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Lab label created successfully",
      data: updatedLabel
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating lab label:", error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: "Invalid hospital_id or created_by reference",
        error: error.detail
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create lab label",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// Display/Get all lab labels with optional filters
export const getLabLabels = async (req, res) => {
  try {
    const { 
      hospital_id, 
      container_type, 
      is_used,
      start_date,
      end_date,
      limit = 50,
      offset = 0
    } = req.query;

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    // Validate hospital exists
    const hospitalCheck = await pool.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );
    if (hospitalCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    // Build the WHERE clause
    let whereConditions = ['ll.hospital_id = $1'];
    let values = [hospital_id];
    let paramIndex = 2;

    // Filter by container_type
    if (container_type) {
      whereConditions.push(`ll.container_type ILIKE $${paramIndex}`);
      values.push(`%${container_type}%`);
      paramIndex++;
    }

    // Filter by is_used
    if (is_used !== undefined && is_used !== '') {
      whereConditions.push(`ll.is_used = $${paramIndex}`);
      values.push(is_used === 'true');
      paramIndex++;
    }

    // Filter by date range
    if (start_date) {
      whereConditions.push(`ll.created_at >= $${paramIndex}`);
      values.push(start_date);
      paramIndex++;
    }

    if (end_date) {
      whereConditions.push(`ll.created_at <= $${paramIndex}`);
      values.push(end_date);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    // Query to get total count
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM lab_labels ll
      WHERE ${whereClause}
    `;
    const countResult = await pool.query(countQuery, values);
    const totalCount = parseInt(countResult.rows[0].total);

    // Main query with pagination and employee details
    const query = `
      SELECT 
        ll.*,
        CONCAT(e.first_name, ' ', e.last_name) AS created_by_name,
        e.designation AS created_by_designation
      FROM lab_labels ll
      LEFT JOIN employees e ON ll.created_by = e.employee_id
      WHERE ${whereClause}
      ORDER BY ll.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const queryValues = [...values, parseInt(limit), parseInt(offset)];
    const result = await pool.query(query, queryValues);

    // Calculate summary statistics
    const summary = {
      total_labels: totalCount,
      used_labels: result.rows.filter(label => label.is_used).length,
      unused_labels: result.rows.filter(label => !label.is_used).length,
      container_types: [...new Set(result.rows.map(label => label.container_type))].length
    };

    // Parse QR code URL if needed (it's already a URL string)
    const formattedData = result.rows.map(row => ({
      ...row,
      qr_code_url: row.qr_code_url || null
    }));

    res.status(200).json({
      success: true,
      message: "Lab labels retrieved successfully",
      data: formattedData,
      pagination: {
        currentPage: Math.floor(offset / limit) + 1,
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
        itemsPerPage: parseInt(limit),
        currentOffset: parseInt(offset)
      },
      summary: summary
    });

  } catch (error) {
    console.error("Error fetching lab labels:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch lab labels",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get a single lab label by ID
export const getLabLabelById = async (req, res) => {
  try {
    const { label_id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    const query = `
      SELECT 
        ll.*,
        CONCAT(e.first_name, ' ', e.last_name) AS created_by_name,
        e.designation AS created_by_designation
      FROM lab_labels ll
      LEFT JOIN employees e ON ll.created_by = e.employee_id
      WHERE ll.label_id = $1 AND ll.hospital_id = $2
    `;

    const result = await pool.query(query, [label_id, hospital_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Lab label not found for this hospital"
      });
    }

    res.status(200).json({
      success: true,
      message: "Lab label retrieved successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching lab label:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch lab label",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Mark a label as used
export const markLabelAsUsed = async (req, res) => {
  try {
    const { label_id } = req.params;
    const { hospital_id } = req.body;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required"
      });
    }

    // Check if label exists and belongs to hospital
    const checkQuery = `
      SELECT * FROM lab_labels 
      WHERE label_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [label_id, hospital_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Lab label not found for this hospital"
      });
    }

    if (checkResult.rows[0].is_used) {
      return res.status(400).json({
        success: false,
        message: "Label is already marked as used"
      });
    }

    // Update the label
    const updateQuery = `
      UPDATE lab_labels 
      SET is_used = true 
      WHERE label_id = $1 AND hospital_id = $2
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [label_id, hospital_id]);

    res.status(200).json({
      success: true,
      message: "Label marked as used successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error marking label as used:", error);
    res.status(500).json({
      success: false,
      message: "Failed to mark label as used",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Delete a lab label
export const deleteLabLabel = async (req, res) => {
  try {
    const { label_id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    // Check if label exists and belongs to hospital
    const checkQuery = `
      SELECT * FROM lab_labels 
      WHERE label_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [label_id, hospital_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Lab label not found for this hospital"
      });
    }

    // Delete the label
    const deleteQuery = `
      DELETE FROM lab_labels 
      WHERE label_id = $1 AND hospital_id = $2
      RETURNING *
    `;

    const result = await pool.query(deleteQuery, [label_id, hospital_id]);

    res.status(200).json({
      success: true,
      message: "Lab label deleted successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error deleting lab label:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete lab label",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Generate QR code for a label without creating a new label
export const generateQRCodeOnly = async (req, res) => {
  try {
    const { label_id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    // Check if label exists
    const checkQuery = `
      SELECT * FROM lab_labels 
      WHERE label_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [label_id, hospital_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Lab label not found for this hospital"
      });
    }

    // Generate QR code with only label_id
    const qrCodeUrl = await generateQRCode(label_id);

    res.status(200).json({
      success: true,
      message: "QR code generated successfully",
      data: {
        label_id: label_id,
        qr_code_url: qrCodeUrl
      }
    });

  } catch (error) {
    console.error("Error generating QR code:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate QR code",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get next sequence number for a container type (preview)
export const getNextLabelSequence = async (req, res) => {
  try {
    const { hospital_id, container_type } = req.query;

    if (!hospital_id || !container_type) {
      return res.status(400).json({
        success: false,
        message: "hospital_id and container_type are required"
      });
    }

    const client = await pool.connect();
    try {
      const prefix = container_type.substring(0, 3).toUpperCase();
      
      const sequenceQuery = `
        SELECT label_id 
        FROM lab_labels 
        WHERE hospital_id = $1 
        AND label_id LIKE $2
        ORDER BY label_id DESC 
        LIMIT 1
      `;
      
      const pattern = `${prefix}%`;
      const result = await client.query(sequenceQuery, [hospital_id, pattern]);
      
      let sequenceNumber = 1;
      
      if (result.rows.length > 0) {
        const lastLabelId = result.rows[0].label_id;
        const lastNumber = parseInt(lastLabelId.substring(3));
        if (!isNaN(lastNumber)) {
          sequenceNumber = lastNumber + 1;
        }
      }
      
      const sequenceStr = String(sequenceNumber).padStart(6, '0');
      const nextLabelId = `${prefix}${sequenceStr}`;
      
      res.status(200).json({
        success: true,
        message: "Next label sequence generated",
        data: {
          prefix: prefix,
          next_sequence: sequenceNumber,
          next_label_id: nextLabelId
        }
      });
      
    } finally {
      client.release();
    }

  } catch (error) {
    console.error("Error generating next label sequence:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate next label sequence",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get available lab labels (is_used = false)
export const getAvailableLabLabels = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required"
      });
    }

    const query = `
      SELECT 
        label_id,
        container_type,
        qr_code_url,
        created_at
      FROM lab_labels
      WHERE hospital_id = $1 AND is_used = false
      ORDER BY created_at DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      message: "Available lab labels retrieved successfully",
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching available lab labels:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch available lab labels",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};