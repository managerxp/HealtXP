import pool from "../../config/database.js";
import QRCode from 'qrcode'; 
import { randomUUID } from 'crypto';

// --- 1. CREATE Sample Collection ---
export const createSampleCollection = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const {
      test_order_id,
      test_id,
      patient_id,
      hospital_id,
      visit_id,
      label_id,
      umr_no,
      sample_type,
      container_type,
      priority,
      status,
      rejection_reason,
      remarks,
      collected_by
    } = req.body;

    // Validate required fields
    if (!test_order_id || !test_id || !patient_id || !hospital_id ) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "test_order_id, test_id, patient_id, and hospital_id are required."
      });
    }

    // Check if investigation order exists and get current status
    console.log(`Checking investigation order: order_id=${test_order_id}, hospital_id=${hospital_id}`);
    
    const investigationCheck = await client.query(
      `SELECT order_id, status, test_id, test_name, patient_id, visit_id, umr_no 
       FROM investigation_orders 
       WHERE order_id = $1 AND hospital_id = $2`,
      [test_order_id, hospital_id]
    );

    console.log('Investigation query result:', investigationCheck.rows);

    if (investigationCheck.rows.length === 0) {
      // Debug: Check if any investigation orders exist for this hospital
      const allOrders = await client.query(
        `SELECT order_id, hospital_id, status FROM investigation_orders WHERE hospital_id = $1`,
        [hospital_id]
      );
      console.log(`All orders for hospital ${hospital_id}:`, allOrders.rows);
      
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: `Investigation order ${test_order_id} not found for hospital ${hospital_id}`,
        debug: {
          requested_order_id: test_order_id,
          requested_hospital_id: hospital_id,
          available_orders: allOrders.rows
        }
      });
    }

    const currentStatus = investigationCheck.rows[0].status;
    const investigationData = investigationCheck.rows[0];
    console.log(`Investigation found: order_id=${investigationData.order_id}, status=${currentStatus}`);

    // Check if sample collection already exists for this test order and test
    // const existingCollection = await client.query(
    //   `SELECT collection_id FROM lab_test_sample_collection 
    //    WHERE test_order_id = $1 AND test_id = $2`,
    //   [test_order_id, test_id]
    // );

    // if (existingCollection.rows.length > 0) {
    //   return res.status(409).json({
    //     success: false,
    //     message: "Sample collection already exists for this test order and test"
    //   });
    // }

    // If label_id is provided, check if it exists and is available
    if (label_id) {
      const labelCheck = await client.query(
        `SELECT label_id, is_used FROM lab_labels 
         WHERE label_id = $1 AND hospital_id = $2`,
        [label_id, hospital_id]
      );

      if (labelCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: `Label ID ${label_id} not found`
        });
      }

      if (labelCheck.rows[0].is_used === true) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Label ID ${label_id} is already used`
        });
      }
    }

    // Generate QR code data
    const qrCodeId = randomUUID();
    const now = new Date();
    const collectionDate = now.toLocaleDateString();
    const collectionTime = now.toLocaleTimeString();
    
    const qrData = `
SAMPLE COLLECTION
=================
Collection ID: ${qrCodeId}
Hospital ID: ${hospital_id}
Visit ID: ${visit_id}
Test Order: #${test_order_id}
Test ID: ${test_id}
Patient ID: ${patient_id}
UMR No: ${umr_no || 'N/A'}
Sample: ${sample_type || 'Not Specified'}
Container: ${container_type || 'Not Specified'}
Label ID: ${label_id || 'Not Assigned'}
Priority: ${priority || 'Routine'}
Status: ${status || 'Pending'}
Date: ${collectionDate}
Time: ${collectionTime}
Remarks: ${remarks || 'None'}
Collected By: ${collected_by || 'Not Specified'}
=================
Generated: ${now.toISOString()}
    `.trim();

    // Generate QR code as Data URL
    let qrCodeUrl;
    try {
      qrCodeUrl = await QRCode.toDataURL(qrData, {
        errorCorrectionLevel: 'H',
        margin: 2,
        scale: 10,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });
    } catch (qrError) {
      console.error("Error generating QR code:", qrError);
      throw new Error("Failed to generate QR code");
    }

    // Insert into lab_test_sample_collection
    const sampleCollectionQuery = `
      INSERT INTO lab_test_sample_collection (
        test_order_id,
        test_id,
        patient_id,
        casesheet_id,
        visit_id,
        hospital_id,
        lable_id,
        umr_no,
        sample_type,
        container_type,
        priority,
        status,
        rejection_reason,
        remarks,
        collected_by,
        qr_code_url,
        sample_collected,
        collection_date,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, CURRENT_TIMESTAMP)
      RETURNING *;
    `;

    const sampleCollectionValues = [
      test_order_id,
      test_id,
      patient_id,
      null,
      visit_id,
      hospital_id,
      label_id || null,
      umr_no,
      sample_type || null,
      container_type || null,
      priority || 'Routine',
      status || 'Pending',
      rejection_reason || null,
      remarks || null,
      collected_by || null,
      qrCodeUrl,
      true,
      status === 'Collected' ? new Date() : null
    ];

    const sampleResult = await client.query(sampleCollectionQuery, sampleCollectionValues);
    const sampleCollection = sampleResult.rows[0];

    // Mark the label as used if label_id was provided
    if (label_id) {
      const updateLabelQuery = `
        UPDATE lab_labels 
        SET is_used = true 
        WHERE label_id = $1 AND hospital_id = $2
        RETURNING label_id, is_used
      `;
      
      await client.query(updateLabelQuery, [label_id, hospital_id]);
      console.log(`Label ${label_id} marked as used`);
    }

    // ALWAYS update investigation_orders status to 'sample collected'
    const updateInvestigationQuery = `
      UPDATE investigation_orders 
      SET status = 'sample collected', 
          updated_at = CURRENT_TIMESTAMP
      WHERE order_id = $1
      RETURNING order_id, status, updated_at
    `;

    const investigationUpdateResult = await client.query(updateInvestigationQuery, [test_order_id]);
    console.log(`Investigation order ${test_order_id} status updated to 'sample collected'`);

    // Create patient encounter record
    const encounterQuery = `
      INSERT INTO patient_encounters (
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by,
        hospital_id
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *;
    `;
    
    // Prepare encounter details
    const encounterDetails = {
      action: 'sample_collected',
      sample_collection_id: sampleCollection.collection_id,
      hospital_id: hospital_id,
      visit_id: visit_id,
      label_id: label_id,
      label_marked_used: !!label_id,
      previous_investigation_status: currentStatus,
      new_investigation_status: 'sample collected',
      investigation: {
        order_id: test_order_id,
        test_id: test_id,
        test_name: investigationData.test_name || 'Not Available',
        test_type: investigationData.test_type || 'Not Available'
      },
      sample_details: {
        sample_type: sample_type,
        container_type: container_type,
        label_id: label_id,
        umr_no: umr_no,
        priority: priority || 'Routine',
        status: status || 'Pending'
      },
      collection_info: {
        collected_by: collected_by,
        remarks: remarks,
        qr_code_id: qrCodeId,
        collection_timestamp: new Date().toISOString()
      },
      timestamp: new Date().toISOString()
    };
    
    const encounterValues = [
      patient_id,
      null,
      'lab_sample_collection',
      encounterDetails,
      collected_by || null,
      hospital_id
    ];
    
    await client.query(encounterQuery, encounterValues);

    await client.query("COMMIT");
    
    // Return the created sample collection with QR code
    res.status(201).json({
      success: true,
      message: label_id ? "Sample collection created successfully with QR code. Label marked as used. Investigation status updated to 'sample collected'." : "Sample collection created successfully with QR code. Investigation status updated to 'sample collected'.",
      data: {
        sample_collection: {
          ...sampleCollection,
          label_id: sampleCollection.lable_id,
          qr_code_text: qrData,
          qr_code_url: qrCodeUrl
        },
        investigation_updated: {
          order_id: test_order_id,
          previous_status: currentStatus,
          new_status: 'sample collected'
        },
        label_updated: label_id ? true : false,
        label_id: label_id || null
      }
    });
    
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating sample collection:", error);
    
    if (error.code === "23503") {
      return res.status(400).json({ 
        success: false,
        message: "Foreign key constraint violation. Check if test_order, test, patient, visit, label, or hospital exists."
      });
    }
    
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Duplicate entry. Sample collection already exists."
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: "Internal server error.",
      error: error.message 
    });
  } finally {
    client.release();
  }
};

// --- 2. UPDATE Sample Collection (Edit) ---
export const updateSampleCollection = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;
  const {
    sample_type,
    container_type,
    container_id,
    priority,
    status,
    rejection_reason,
    remarks,
    sample_collected,
    collected_by,
    collection_date
  } = req.body;

  try {
    await client.query("BEGIN");

    // If marking as collected, validate required fields
    if (sample_collected === true) {
      if (!collected_by) {
        return res.status(400).json({
          error: "collected_by is required when marking sample as collected."
        });
      }
      if (!collection_date) {
        req.body.collection_date = new Date(); // Set current date if not provided
      }
    }

    const query = `
      UPDATE lab_test_sample_collection
      SET
        sample_type = COALESCE($1, sample_type),
        container_type = COALESCE($2, container_type),
        container_id = COALESCE($3, container_id),
        priority = COALESCE($4, priority),
        status = COALESCE($5, status),
        rejection_reason = COALESCE($6, rejection_reason),
        remarks = COALESCE($7, remarks),
        sample_collected = COALESCE($8, sample_collected),
        collected_by = COALESCE($9, collected_by),
        collection_date = CASE 
          WHEN $10::timestamptz IS NOT NULL THEN $10::timestamptz
          WHEN $8 = true AND collection_date IS NULL THEN CURRENT_TIMESTAMP
          ELSE collection_date
        END
      WHERE collection_id = $11
      RETURNING *;
    `;

    const values = [
      sample_type,
      container_type,
      container_id,
      priority,
      status,
      rejection_reason,
      remarks,
      sample_collected,
      collected_by,
      collection_date,
      id
    ];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Sample collection not found." });
    }

    await client.query("COMMIT");
    res.status(200).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating sample collection:", error);
    if (error.code === "23503") {
      return res.status(400).json({ 
        error: "Foreign key constraint violation. Check if collected_by employee exists."
      });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 3. GET Sample Collection by ID ---
export const getSampleCollectionById = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;

  try {
    const query = `
      SELECT sc.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
              p.patient_id as patient_code,
             ml.test_name,
             ml.test_id as test_code,
             e.first_name as collector_first_name,
             e.last_name as collector_last_name
      FROM lab_test_sample_collection sc
      LEFT JOIN patients p ON sc.patient_id = p.patient_id
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      WHERE sc.collection_id = $1;
    `;
    
    const values = [id];
    const result = await client.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Sample collection not found." });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Error fetching sample collection:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 4. GET Sample Collections by Test Order ID ---
export const getSampleCollectionsByTestOrderId = async (req, res) => {
  const client = await pool.connect();
  const { test_order_id } = req.params;

  try {
    const query = `
      SELECT sc.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             ml.test_name,
             ml.test_id as test_code,
             e.first_name as collector_first_name,
             e.last_name as collector_last_name
      FROM lab_test_sample_collection sc
      LEFT JOIN patients p ON sc.patient_id = p.patient_id
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      WHERE sc.test_order_id = $1

    `;
    
    const values = [test_order_id];
    const result = await client.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: "No sample collections found for this test order." 
      });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching sample collections by test order:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 5. GET Sample Collections by Patient ID ---
export const getSampleCollectionsByPatientId = async (req, res) => {
  const client = await pool.connect();
  const { patient_id } = req.params;

  try {
    const query = `
      SELECT sc.*,
             ml.test_name,
             ml.test_id as test_code,
             e.first_name as collector_first_name,
             e.last_name as collector_last_name
      FROM lab_test_sample_collection sc
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      WHERE sc.patient_id = $1
      ORDER BY sc.created_at DESC;
    `;
    
    const values = [patient_id];
    const result = await client.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: "No sample collections found for this patient." 
      });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching sample collections by patient:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 6. GET Sample Collections by Status ---
export const getSampleCollectionsByStatus = async (req, res) => {
  const client = await pool.connect();
  const { status } = req.params;

  try {
    const query = `
      SELECT sc.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             ml.test_name,
             ml.test_id as test_code
      FROM lab_test_sample_collection sc
      LEFT JOIN patients p ON sc.patient_id = p.patient_id
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      WHERE sc.status = $1
      ORDER BY 
        CASE WHEN sc.priority = 'STAT' THEN 1
             WHEN sc.priority = 'Urgent' THEN 2
             ELSE 3
        END,
        sc.created_at ASC;
    `;
    
    const values = [status];
    const result = await client.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: `No sample collections found with status: ${status}` 
      });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching sample collections by status:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 7. DELETE Sample Collection ---
export const deleteSampleCollection = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;

  try {
    const query = `
      DELETE FROM lab_test_sample_collection 
      WHERE collection_id = $1 
      RETURNING *;
    `;
    
    const values = [id];
    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Sample collection not found." });
    }

    res.status(200).json({
      message: "Sample collection deleted successfully.",
      deletedRecord: result.rows[0]
    });
  } catch (error) {
    console.error("Error deleting sample collection:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 8. GET All Sample Collections (with filters) ---
export const getAllSampleCollections = async (req, res) => {
  const client = await pool.connect();
  const { 
    status, 
    priority, 
    sample_collected, 
    from_date, 
    to_date,
    hospital_id,  // Added hospital_id to destructuring
    page = 1,
    limit = 50
  } = req.query;

  try {
    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        error: "hospital_id is required."
      });
    }

    let query = `
      SELECT sc.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.patient_id,
             ml.test_name,
             ml.test_id,
             e.first_name as collector_first_name,
             e.last_name as collector_last_name,
             h.hospital_name  -- Added hospital name for context
      FROM lab_test_sample_collection sc
      LEFT JOIN patients p ON sc.patient_id = p.patient_id
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      LEFT JOIN hospital_info h ON sc.hospital_id = h.hospital_id  -- Added hospital join
      WHERE sc.hospital_id = $1  -- Always filter by hospital_id
    `;
    
    const values = [hospital_id];
    let paramCount = 1;

    // Apply filters
    if (status) {
      paramCount++;
      query += ` AND sc.status = $${paramCount}`;
      values.push(status);
    }
    
    if (priority) {
      paramCount++;
      query += ` AND sc.priority = $${paramCount}`;
      values.push(priority);
    }
    
    if (sample_collected !== undefined) {
      paramCount++;
      query += ` AND sc.sample_collected = $${paramCount}`;
      values.push(sample_collected === 'true');
    }
    
    if (from_date) {
      paramCount++;
      query += ` AND sc.created_at >= $${paramCount}`;
      values.push(from_date);
    }
    
    if (to_date) {
      paramCount++;
      query += ` AND sc.created_at <= $${paramCount}`;
      values.push(to_date);
    }

    // Add ordering
    query += ` ORDER BY sc.created_at DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    values.push(limit);
    
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    values.push(offset);

    console.log('Executing query for hospital:', hospital_id, 'with filters:', { status, priority, sample_collected });

    const result = await client.query(query, values);
    
    // Get total count for pagination info (optional but helpful)
    const countQuery = `
      SELECT COUNT(*) as total
      FROM lab_test_sample_collection sc
      WHERE sc.hospital_id = $1
    `;
    const countResult = await client.query(countQuery, [hospital_id]);
    const totalCount = parseInt(countResult.rows[0].total);

    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        current_page: parseInt(page),
        per_page: parseInt(limit),
        total_count: totalCount,
        total_pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Error fetching all sample collections:", error);
    res.status(500).json({ 
      success: false,
      error: "Internal server error.",
      message: error.message 
    });
  } finally {
    client.release();
  }
};

// --- 9. UPDATE Sample Collection Status ---
export const updateSampleCollectionStatus = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;
  const { status, rejection_reason } = req.body;

  if (!status) {
    return res.status(400).json({ error: "Status is required." });
  }

  try {
    await client.query("BEGIN");

    const query = `
      UPDATE lab_test_sample_collection
      SET 
        status = $1,
        rejection_reason = $2,
        sample_collected = CASE 
          WHEN $1 = 'Collected' THEN true 
          ELSE sample_collected 
        END
      WHERE collection_id = $3
      RETURNING *;
    `;

    const values = [
      status,
      rejection_reason,
      id
    ];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Sample collection not found." });
    }

    await client.query("COMMIT");
    res.status(200).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating sample collection status:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 10. VERIFY/REJECT Sample Collection ---
export const verifySampleCollection = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;
  const { status, rejection_reason, verified_by, remarks } = req.body;

  // Validate required fields
  if (!status || !['Verified', 'Rejected'].includes(status)) {
    return res.status(400).json({
      error: "Status is required and must be either 'Verified' or 'Rejected'."
    });
  }

  if (status === 'Rejected' && !rejection_reason) {
    return res.status(400).json({
      error: "Rejection reason is required when status is 'Rejected'."
    });
  }

  if (!verified_by) {
    return res.status(400).json({
      error: "verified_by (employee ID) is required."
    });
  }

  try {
    await client.query("BEGIN");

    // 1. First, fetch the existing sample collection details
    const fetchQuery = `
      SELECT sc.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.patient_id,
             ml.test_name,
             ml.test_id,
             io.order_id,
             io.test_name as order_test_name,
             cs.casesheet_id,
             io.status as investigation_status
      FROM lab_test_sample_collection sc
      LEFT JOIN patients p ON sc.patient_id = p.patient_id
      LEFT JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      LEFT JOIN investigation_orders io ON sc.test_order_id = io.order_id
      LEFT JOIN casesheets cs ON sc.casesheet_id = cs.casesheet_id
      WHERE sc.collection_id = $1;
    `;

    const fetchResult = await client.query(fetchQuery, [id]);

    if (fetchResult.rows.length === 0) {
      return res.status(404).json({ error: "Sample collection not found." });
    }

    const sample = fetchResult.rows[0];

    // 2. Check if sample is already verified/rejected
    if (sample.status === 'Verified' || sample.status === 'Rejected') {
      return res.status(400).json({
        error: `Sample collection is already ${sample.status.toLowerCase()}.`
      });
    }

    // 3. Generate new QR code with updated status
    const now = new Date();
    const verificationDate = now.toLocaleDateString();
    const verificationTime = now.toLocaleTimeString();

    // Create updated QR code data with verification info
    const qrData = `
SAMPLE COLLECTION - ${status.toUpperCase()}
=================
Collection ID: ${sample.collection_id}
Test Order: #${sample.test_order_id}
Test: ${sample.test_name || sample.test_id}
Patient: ${sample.patient_first_name} ${sample.patient_last_name} (ID: ${sample.patient_id})
Case Sheet: #${sample.casesheet_id}
=================
SAMPLE DETAILS
-----------------
Sample Type: ${sample.sample_type || 'Not Specified'}
Container: ${sample.container_id || 'Not Assigned'} (${sample.container_type || 'Not Specified'})
Priority: ${sample.priority || 'Routine'}
Original Status: ${sample.status || 'Pending'}
New Status: ${status}
Rejection Reason: ${rejection_reason || 'N/A'}
Remarks: ${remarks || 'None'}
=================
VERIFICATION INFO
-----------------
Verified/Rejected By: ${verified_by}
Date: ${verificationDate}
Time: ${verificationTime}
Collection Date: ${sample.collection_date ? new Date(sample.collection_date).toLocaleDateString() : 'Not Collected'}
Collected By: ${sample.collected_by || 'Not Specified'}
=================
TIMESTAMPS
-----------------
Created: ${new Date(sample.created_at).toLocaleString()}
Verified/Rejected: ${now.toLocaleString()}
    `.trim();

    // Generate new QR code
    let qrCodeUrl;
    try {
      qrCodeUrl = await QRCode.toDataURL(qrData, {
        errorCorrectionLevel: 'H',
        margin: 2,
        scale: 10,
        color: {
          dark: status === 'Rejected' ? '#FF0000' : '#000000',
          light: '#FFFFFF'
        }
      });
    } catch (qrError) {
      console.error("Error generating QR code:", qrError);
      throw new Error("Failed to generate QR code");
    }

    // 4. Update the sample collection with new status and QR code
    const updateQuery = `
      UPDATE lab_test_sample_collection
      SET 
        status = $1,
        rejection_reason = $2,
        remarks = COALESCE($3, remarks),
        qr_code_url = $4
      WHERE collection_id = $5
      RETURNING *;
    `;

    const updateValues = [
      status,
      rejection_reason,
      remarks,
      qrCodeUrl,
      id
    ];

    const updateResult = await client.query(updateQuery, updateValues);

    // 5. Update investigation_orders status based on sample verification
    let investigationStatus;
    if (status === 'Verified') {
      investigationStatus = 'in_progress';
    } else if (status === 'Rejected') {
      investigationStatus = 'ordered';
    }

    const updateInvestigationQuery = `
      UPDATE investigation_orders 
      SET status = $1, 
          updated_at = CURRENT_TIMESTAMP
      WHERE order_id = $2
      RETURNING *;
    `;

    const investigationUpdateResult = await client.query(updateInvestigationQuery, [
      investigationStatus,
      sample.test_order_id
    ]);

    // 6. If rejected, also update to mark sample_collected as false
    if (status === 'Rejected') {
      await client.query(
        `UPDATE lab_test_sample_collection 
         SET sample_collected = FALSE 
         WHERE collection_id = $1`,
        [id]
      );
    }

    await client.query("COMMIT");

    // 7. Get verifier details for response
    const verifierQuery = `
      SELECT first_name, last_name, designation
      FROM employees
      WHERE employee_id = $1;
    `;
    
    const verifierResult = await client.query(verifierQuery, [verified_by]);
    const verifier = verifierResult.rows[0] || {};

    // 8. Return the updated sample collection with new QR code
    res.status(200).json({
      sample_collection: {
        ...updateResult.rows[0],
        qr_code_text: qrData,
        qr_code_url: qrCodeUrl,
        verification_details: {
          verified_by: verified_by,
          verifier_name: `${verifier.first_name || ''} ${verifier.last_name || ''}`.trim(),
          verifier_designation: verifier.designation,
          verified_at: new Date().toISOString(),
          status: status,
          rejection_reason: rejection_reason
        }
      },
      updated_investigation_order: investigationUpdateResult.rows[0],
      message: `Sample collection ${status.toLowerCase()} successfully.`
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error verifying sample collection:", error);

    if (error.code === "23503") {
      return res.status(400).json({ 
        error: "Foreign key constraint violation. Check if verified_by employee exists."
      });
    }

    if (error.message.includes("QR code")) {
      return res.status(500).json({ 
        error: error.message 
      });
    }

    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};


// --- 1. GET Pending Sample Collections ---
export const getPendingSampleCollections = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        error: "hospital_id is required."
      });
    }

    const query = `
      SELECT 
        sc.collection_id,
        sc.sample_type,
        sc.container_type,
        sc.priority,
        sc.status,
        sc.collected_by,
        sc.collection_date,
        sc.qr_code_url,
        sc.created_at as collection_created_at,
        sc.rejection_reason,
        sc.remarks,
        sc.sample_collected,
        sc.lable_id,
        sc.umr_no,
        sc.visit_id,
        
        ml.test_id,
        ml.test_name,
        ml.parameters as test_parameters,
        
        io.order_id,
        io.test_type,
        io.test_name as order_test_name,
        io.priority as order_priority,
        io.status as order_status,
        io.notes as order_notes,
        io.created_at as order_created_at,
        io.ordered_by,
        
        p.patient_id,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender,
        p.date_of_birth,
        p.blood_group,
        p.age,
        
        cs.casesheet_id,
        cs.chief_complaint
        
      FROM lab_test_sample_collection sc
      INNER JOIN patients p ON sc.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      INNER JOIN investigation_orders io ON sc.test_order_id = io.order_id
      LEFT JOIN casesheets cs ON sc.casesheet_id = cs.casesheet_id
      WHERE sc.hospital_id = $1
        AND sc.status = 'Collected'
        AND sc.sample_collected = true
      ORDER BY 
        CASE 
          WHEN sc.priority = 'STAT' THEN 1
          WHEN sc.priority = 'Urgent' THEN 2
          ELSE 3
        END,
        sc.created_at ASC;
    `;
    
    const result = await client.query(query, [hospital_id]);
    
    if (result.rows.length === 0) {
      return res.status(200).json({ 
        success: true,
        message: "No pending sample collections found.",
        count: 0,
        data: []
      });
    }
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error("Error fetching pending sample collections:", error);
    res.status(500).json({ 
      success: false,
      error: "Internal server error.",
      message: error.message 
    });
  } finally {
    client.release();
  }
};

// --- 2. GET Verification History for Sample Collection ---
export const getSampleVerificationHistory = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        error: "hospital_id is required."
      });
    }

    const query = `
      SELECT 
        sc.collection_id,
        sc.sample_type,
        sc.container_type,
        sc.priority,
        sc.status,
        sc.collected_by,
        sc.collection_date,
        sc.qr_code_url,
        sc.created_at as collection_created_at,
        sc.rejection_reason,
        sc.remarks,
        sc.sample_collected,
        sc.lable_id,
        sc.umr_no,
        sc.visit_id,
        
        ml.test_id,
        ml.test_name,
        ml.parameters as test_parameters,
        
        io.order_id,
        io.test_type,
        io.test_name as order_test_name,
        io.priority as order_priority,
        io.status as order_status,
        io.notes as order_notes,
        io.created_at as order_created_at,
        io.ordered_by,
        
        p.patient_id,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender,
        p.date_of_birth,
        p.blood_group,
        p.age,
        
        cs.casesheet_id,
        cs.chief_complaint,
        
        e.first_name as collector_first_name,
        e.last_name as collector_last_name,
        e.designation as collector_designation
        
      FROM lab_test_sample_collection sc
      INNER JOIN patients p ON sc.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      INNER JOIN investigation_orders io ON sc.test_order_id = io.order_id
      LEFT JOIN casesheets cs ON sc.casesheet_id = cs.casesheet_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      WHERE sc.hospital_id = $1
        AND sc.status = 'Verified'
        AND sc.sample_collected = true
      ORDER BY 
        sc.collection_date DESC,
        CASE 
          WHEN sc.priority = 'STAT' THEN 1
          WHEN sc.priority = 'Urgent' THEN 2
          ELSE 3
        END,
        sc.created_at DESC;
    `;
    
    const result = await client.query(query, [hospital_id]);
    
    if (result.rows.length === 0) {
      return res.status(200).json({ 
        success: true,
        message: "No verified sample collections found.",
        count: 0,
        data: []
      });
    }
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error("Error fetching sample verification history:", error);
    res.status(500).json({ 
      success: false,
      error: "Internal server error.",
      message: error.message 
    });
  } finally {
    client.release();
  }
};

// --- 3. GET Rejected Sample Collections ---
export const getSampleRejectedVerificationHistory = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id, sample_collected } = req.query;
  
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        error: "hospital_id is required."
      });
    }

    let query = `
      SELECT 
        sc.collection_id,
        sc.sample_type,
        sc.container_type,
        sc.priority,
        sc.status,
        sc.collected_by,
        sc.collection_date,
        sc.qr_code_url,
        sc.created_at as collection_created_at,
        sc.rejection_reason,
        sc.remarks,
        sc.sample_collected,
        sc.lable_id,
        sc.umr_no,
        sc.visit_id,
        
        ml.test_id,
        ml.test_name,
        ml.parameters as test_parameters,
        
        io.order_id,
        io.test_type,
        io.test_name as order_test_name,
        io.priority as order_priority,
        io.status as order_status,
        io.notes as order_notes,
        io.created_at as order_created_at,
        io.ordered_by,
        
        p.patient_id,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender,
        p.date_of_birth,
        p.blood_group,
        p.age,
        
        cs.casesheet_id,
        cs.chief_complaint,
        
        e.first_name as collector_first_name,
        e.last_name as collector_last_name,
        e.designation as collector_designation
        
      FROM lab_test_sample_collection sc
      INNER JOIN patients p ON sc.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON sc.test_id = ml.test_id
      INNER JOIN investigation_orders io ON sc.test_order_id = io.order_id
      LEFT JOIN casesheets cs ON sc.casesheet_id = cs.casesheet_id
      LEFT JOIN employees e ON sc.collected_by = e.employee_id
      WHERE sc.hospital_id = $1
        AND sc.status = 'Rejected'
    `;
    
    const values = [hospital_id];
    let paramCount = 1;
    
    if (sample_collected !== undefined) {
      paramCount++;
      query += ` AND sc.sample_collected = $${paramCount}`;
      values.push(sample_collected === 'true');
    }
    
    query += `
      ORDER BY 
        sc.created_at DESC,
        CASE 
          WHEN sc.priority = 'STAT' THEN 1
          WHEN sc.priority = 'Urgent' THEN 2
          ELSE 3
        END;
    `;
    
    const result = await client.query(query, values);
    
    if (result.rows.length === 0) {
      return res.status(200).json({ 
        success: true,
        message: "No rejected sample collections found.",
        count: 0,
        data: []
      });
    }
    
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error("Error fetching rejected sample collections:", error);
    res.status(500).json({ 
      success: false,
      error: "Internal server error.",
      message: error.message 
    });
  } finally {
    client.release();
  }
};

// // --- 4. GET All Sample Collections (with filters) ---
// export const getAllSampleCollections = async (req, res) => {
//   const client = await pool.connect();
//   const { 
//     hospital_id, 
//     status, 
//     priority, 
//     sample_type,
//     search,
//     limit = 50,
//     offset = 0 
//   } = req.query;
  
//   try {
//     if (!hospital_id) {
//       return res.status(400).json({
//         success: false,
//         error: "hospital_id is required."
//       });
//     }

//     let query = `
//       SELECT 
//         -- Sample Collection Details
//         sc.collection_id,
//         sc.sample_type,
//         sc.container_type,
//         sc.priority,
//         sc.status,
//         sc.collected_by,
//         sc.collection_date,
//         sc.qr_code_url,
//         sc.created_at as collection_created_at,
//         sc.rejection_reason,
//         sc.remarks,
//         sc.sample_collected,
//         sc.lable_id,
//         sc.umr_no,
//         sc.visit_id,
        
//         -- Test Details
//         ml.test_id,
//         ml.test_name,
//         ml.parameters as test_parameters,
        
//         -- Investigation Order Details
//         io.order_id,
//         io.test_type,
//         io.test_name as order_test_name,
//         io.priority as order_priority,
//         io.status as order_status,
//         io.notes as order_notes,
//         io.created_at as order_created_at,
//         io.ordered_by,
        
//         -- Patient Details
//         p.patient_id,
//         p.first_name as patient_first_name,
//         p.last_name as patient_last_name,
//         p.gender,
//         p.date_of_birth,
//         p.blood_group,
//         p.age,
        
//         -- Casesheet Details
//         cs.casesheet_id,
//         cs.chief_complaint,
        
//         -- Collector Details
//         e.first_name as collector_first_name,
//         e.last_name as collector_last_name,
//         e.designation as collector_designation
        
//       FROM lab_test_sample_collection sc
//       INNER JOIN patients p ON sc.patient_id = p.patient_id
//       INNER JOIN master_lab_tests ml ON sc.test_id = ml.test_id
//       INNER JOIN investigation_orders io ON sc.test_order_id = io.order_id
//       LEFT JOIN casesheets cs ON sc.casesheet_id = cs.casesheet_id
//       LEFT JOIN employees e ON sc.collected_by = e.employee_id
//       WHERE sc.hospital_id = $1
//     `;
    
//     const values = [hospital_id];
//     let paramCount = 1;
    
//     if (status) {
//       paramCount++;
//       query += ` AND sc.status = $${paramCount}`;
//       values.push(status);
//     }
    
//     if (priority) {
//       paramCount++;
//       query += ` AND sc.priority = $${paramCount}`;
//       values.push(priority);
//     }
    
//     if (sample_type) {
//       paramCount++;
//       query += ` AND sc.sample_type = $${paramCount}`;
//       values.push(sample_type);
//     }
    
//     if (search) {
//       paramCount++;
//       query += ` AND (p.first_name ILIKE $${paramCount} OR p.last_name ILIKE $${paramCount} OR sc.umr_no ILIKE $${paramCount})`;
//       values.push(`%${search}%`);
//     }
    
//     query += `
//       ORDER BY 
//         CASE 
//           WHEN sc.priority = 'STAT' THEN 1
//           WHEN sc.priority = 'Urgent' THEN 2
//           ELSE 3
//         END,
//         sc.created_at DESC
//       LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
//     `;
    
//     values.push(parseInt(limit), parseInt(offset));
    
//     const result = await client.query(query, values);
    
//     // Get total count
//     let countQuery = `
//       SELECT COUNT(*) as total 
//       FROM lab_test_sample_collection sc
//       INNER JOIN patients p ON sc.patient_id = p.patient_id
//       WHERE sc.hospital_id = $1
//     `;
//     const countValues = [hospital_id];
//     let countParam = 1;
    
//     if (status) {
//       countParam++;
//       countQuery += ` AND sc.status = $${countParam}`;
//       countValues.push(status);
//     }
    
//     if (priority) {
//       countParam++;
//       countQuery += ` AND sc.priority = $${countParam}`;
//       countValues.push(priority);
//     }
    
//     if (sample_type) {
//       countParam++;
//       countQuery += ` AND sc.sample_type = $${countParam}`;
//       countValues.push(sample_type);
//     }
    
//     if (search) {
//       countParam++;
//       countQuery += ` AND (p.first_name ILIKE $${countParam} OR p.last_name ILIKE $${countParam} OR sc.umr_no ILIKE $${countParam})`;
//       countValues.push(`%${search}%`);
//     }
    
//     const countResult = await client.query(countQuery, countValues);
//     const total = parseInt(countResult.rows[0].total);
    
//     res.status(200).json({
//       success: true,
//       count: result.rows.length,
//       total: total,
//       data: result.rows
//     });
//   } catch (error) {
//     console.error("Error fetching sample collections:", error);
//     res.status(500).json({ 
//       success: false,
//       error: "Internal server error.",
//       message: error.message 
//     });
//   } finally {
//     client.release();
//   }
// };