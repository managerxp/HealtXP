import pool from '../../config/database.js';

// Orthanc PACS Configuration
const ORTHANC_CONFIG = {
  baseUrl: process.env.ORTHANC_URL || 'http://localhost:8042',
  username: process.env.ORTHANC_USERNAME,
  password: process.env.ORTHANC_PASSWORD,
};

// Helper: normalize interpretation JSON payload
const parseInterpretationData = (data) => {
  if (!data) return {};
  if (typeof data === 'object') return data;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return { notes: data, findings: data };
    }
  }
  return {};
};

/**
 * Helper to build enriched PACS URLs for a study / instance
 */
const buildPacsUrls = (studyInstanceUid, orthancStudyId, orthancInstanceId) => {
  return {
    orthanc_study_url: orthancStudyId ? `${ORTHANC_CONFIG.baseUrl}/studies/${orthancStudyId}` : null,
    orthanc_instance_url: orthancInstanceId ? `${ORTHANC_CONFIG.baseUrl}/instances/${orthancInstanceId}` : null,
    orthanc_explorer_url: orthancStudyId ? `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${orthancStudyId}` : null,
    ohif_viewer_url: studyInstanceUid ? `${ORTHANC_CONFIG.baseUrl}/ohif/viewer?StudyInstanceUIDs=${studyInstanceUid}` : null,
    ohif_3d_viewer_url: studyInstanceUid ? `${ORTHANC_CONFIG.baseUrl}/ohif/viewer?StudyInstanceUIDs=${studyInstanceUid}&show3D=true&initialLayout=volumeViewport&viewportType=volume` : null
  };
};

/**
 * 1. CREATE / DRAFT RADIOLOGY INTERPRETATION
 * Supports upsert if an interpretation for the same order/file already exists in 'Created' status.
 */
export const createInterpretation = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      order_id,
      file_id,
      hospital_id,
      interpretation,
      status = 'Created',
      emp_sign,
      created_by
    } = req.body;

    if (!order_id) {
      return res.status(400).json({
        success: false,
        message: 'order_id is required'
      });
    }

    await client.query('BEGIN');

    // Verify order exists and get hospital_id if not supplied
    const orderCheck = await client.query(
      `SELECT ro.*, rm.modality, rm.radiology_name 
       FROM radiology_orders ro 
       LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id 
       WHERE ro.order_id = $1`,
      [parseInt(order_id)]
    );

    if (orderCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: `Radiology order #${order_id} not found`
      });
    }

    const order = orderCheck.rows[0];
    const resolvedHospitalId = hospital_id ? parseInt(hospital_id) : order.hospital_id;

    // Resolve file_id: if not provided, find the latest file uploaded for this order
    let resolvedFileId = file_id ? parseInt(file_id) : null;
    if (!resolvedFileId) {
      const fileLookup = await client.query(
        `SELECT file_id FROM radiology_files WHERE order_id = $1 ORDER BY file_id DESC LIMIT 1`,
        [parseInt(order_id)]
      );
      if (fileLookup.rows.length > 0) {
        resolvedFileId = fileLookup.rows[0].file_id;
      }
    }

    const parsedInterpretation = parseInterpretationData(interpretation);
    const createdByInt = created_by ? parseInt(created_by) : null;

    // Check if an interpretation record already exists for this order/file
    let existingQuery = 'SELECT * FROM radiology_interpretation WHERE order_id = $1';
    const existingParams = [parseInt(order_id)];
    if (resolvedFileId) {
      existingQuery += ' AND (file_id = $2 OR file_id IS NULL)';
      existingParams.push(resolvedFileId);
    }
    existingQuery += ' ORDER BY interpretation_id DESC LIMIT 1';

    const existingCheck = await client.query(existingQuery, existingParams);

    let interpretationRecord;

    if (existingCheck.rows.length > 0 && ['Created', 'Draft', 'Rejected', 'Submitted'].includes(existingCheck.rows[0].status)) {
      // Update existing draft / rejected interpretation
      const existingId = existingCheck.rows[0].interpretation_id;
      const updateQuery = `
        UPDATE radiology_interpretation
        SET 
          file_id = COALESCE($1, file_id),
          interpretation = $2,
          status = $3,
          emp_sign = COALESCE($4, emp_sign),
          hospital_id = COALESCE($5, hospital_id),
          updated_by = $6,
          rejection_reason = CASE WHEN $3 IN ('Created', 'Submitted') THEN NULL ELSE rejection_reason END,
          updated_at = CURRENT_TIMESTAMP
        WHERE interpretation_id = $7
        RETURNING *
      `;
      const updateRes = await client.query(updateQuery, [
        resolvedFileId,
        parsedInterpretation,
        status,
        emp_sign || null,
        resolvedHospitalId,
        createdByInt,
        existingId
      ]);
      interpretationRecord = updateRes.rows[0];
    } else {
      // Insert new interpretation
      const insertQuery = `
        INSERT INTO radiology_interpretation (
          order_id,
          file_id,
          hospital_id,
          interpretation,
          status,
          emp_sign,
          created_by,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
        RETURNING *
      `;
      const insertRes = await client.query(insertQuery, [
        parseInt(order_id),
        resolvedFileId,
        resolvedHospitalId,
        parsedInterpretation,
        status,
        emp_sign || null,
        createdByInt
      ]);
      interpretationRecord = insertRes.rows[0];
    }

    // Keep order status as 'IN PROGRESS' if currently 'ORDERED'
    if (order.order_status === 'ORDERED') {
      await client.query(
        `UPDATE radiology_orders 
         SET order_status = 'IN PROGRESS', updated_date = CURRENT_TIMESTAMP, updated_by = $1 
         WHERE order_id = $2`,
        [createdByInt, parseInt(order_id)]
      );
    }

    // Optionally sync interpretation note back into radiology_files.interpretation_report for backward compatibility
    if (resolvedFileId) {
      try {
        await client.query(
          `UPDATE radiology_files 
           SET interpretation_report = $1 
           WHERE file_id = $2`,
          [parsedInterpretation, resolvedFileId]
        );
      } catch (syncErr) {
        console.warn('Syncing to radiology_files.interpretation_report skipped:', syncErr.message);
      }
    }

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Radiology interpretation saved successfully',
      data: interpretationRecord
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in createInterpretation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save radiology interpretation',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * 2. UPDATE INTERPRETATION
 * Edit findings, impressions, or notes for a created/draft interpretation.
 */
export const updateInterpretation = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const {
      file_id,
      interpretation,
      status,
      emp_sign,
      remarks,
      updated_by
    } = req.body;

    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    await client.query('BEGIN');

    const checkQuery = await client.query(
      `SELECT * FROM radiology_interpretation WHERE interpretation_id = $1`,
      [parsedId]
    );

    if (checkQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    const currentRecord = checkQuery.rows[0];

    // Cannot modify issued/completed interpretation unless by an authorized admin/verifier
    if (currentRecord.status === 'Issued') {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Cannot edit an Issued/Finalized radiology interpretation'
      });
    }

    const parsedInterpretation = interpretation !== undefined 
      ? parseInterpretationData(interpretation) 
      : currentRecord.interpretation;

    const updatedByInt = updated_by ? parseInt(updated_by) : null;
    const resolvedFileId = file_id !== undefined ? (file_id ? parseInt(file_id) : null) : currentRecord.file_id;

    const updateQuery = `
      UPDATE radiology_interpretation
      SET 
        file_id = $1,
        interpretation = $2,
        status = COALESCE($3, status),
        emp_sign = COALESCE($4, emp_sign),
        remarks = COALESCE($5, remarks),
        updated_by = $6,
        updated_at = CURRENT_TIMESTAMP
      WHERE interpretation_id = $7
      RETURNING *
    `;

    const result = await client.query(updateQuery, [
      resolvedFileId,
      parsedInterpretation,
      status || null,
      emp_sign || null,
      remarks || null,
      updatedByInt,
      parsedId
    ]);

    // Backward compatibility sync with radiology_files
    if (resolvedFileId) {
      await client.query(
        `UPDATE radiology_files 
         SET interpretation_report = $1 
         WHERE file_id = $2`,
        [parsedInterpretation, resolvedFileId]
      );
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Radiology interpretation updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in updateInterpretation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update radiology interpretation',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * 3. VERIFY INTERPRETATION
 * Radiologist verifies the interpretation with signature and verification remarks.
 */
export const verifyInterpretation = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const {
      verified_by,
      emp_sign,
      remarks
    } = req.body;

    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    if (!emp_sign && !verified_by) {
      return res.status(400).json({
        success: false,
        message: 'Doctor signature (emp_sign) or verified_by is required for verification'
      });
    }

    await client.query('BEGIN');

    // Get current interpretation with employee signature fallback
    const checkQuery = await client.query(
      `SELECT ri.*, e.signature_url as employee_signature
       FROM radiology_interpretation ri
       LEFT JOIN employees e ON e.employee_id = $2
       WHERE ri.interpretation_id = $1`,
      [parsedId, verified_by ? parseInt(verified_by) : null]
    );

    if (checkQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    const record = checkQuery.rows[0];
    const finalSign = emp_sign || record.emp_sign || record.employee_signature || 'Electronically Verified';

    const updateQuery = `
      UPDATE radiology_interpretation
      SET 
        status = 'Verified',
        emp_sign = $1,
        verified_by = $2,
        verified_at = CURRENT_TIMESTAMP,
        remarks = COALESCE($3, remarks),
        updated_at = CURRENT_TIMESTAMP
      WHERE interpretation_id = $4
      RETURNING *
    `;

    const result = await client.query(updateQuery, [
      finalSign,
      verified_by ? parseInt(verified_by) : null,
      remarks || null,
      parsedId
    ]);

    // Also mark file as approved
    if (record.file_id) {
      await client.query(
        `UPDATE radiology_files 
         SET is_approved = TRUE, is_rejected = FALSE 
         WHERE file_id = $1`,
        [record.file_id]
      );
    }

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Radiology interpretation verified and signed successfully',
      data: result.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in verifyInterpretation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify radiology interpretation',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * 4. ISSUE RADIOLOGY REPORT
 * Issues the finalized radiology report, completes the radiology order, and approves the PACS DICOM file.
 */
export const issueRadiologyReport = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const {
      issued_by,
      emp_sign,
      remarks
    } = req.body;

    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    await client.query('BEGIN');

    const checkQuery = await client.query(
      `SELECT ri.*, e.signature_url as employee_signature 
       FROM radiology_interpretation ri
       LEFT JOIN employees e ON e.employee_id = $2
       WHERE ri.interpretation_id = $1`,
      [parsedId, issued_by ? parseInt(issued_by) : null]
    );

    if (checkQuery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    const currentRecord = checkQuery.rows[0];
    const finalSign = emp_sign || currentRecord.emp_sign || currentRecord.employee_signature || 'Issued & Authenticated';
    const issuedByInt = issued_by ? parseInt(issued_by) : null;

    // Update interpretation to 'Issued'
    const updateInterpretationQuery = `
      UPDATE radiology_interpretation
      SET 
        status = 'Issued',
        emp_sign = $1,
        issued_by = $2,
        issued_at = CURRENT_TIMESTAMP,
        verified_by = COALESCE(verified_by, $2),
        verified_at = COALESCE(verified_at, CURRENT_TIMESTAMP),
        remarks = COALESCE($3, remarks),
        updated_at = CURRENT_TIMESTAMP
      WHERE interpretation_id = $4
      RETURNING *
    `;

    const interpRes = await client.query(updateInterpretationQuery, [
      finalSign,
      issuedByInt,
      remarks || null,
      parsedId
    ]);

    const updatedInterp = interpRes.rows[0];

    // Mark radiology order as 'COMPLETED'
    await client.query(
      `UPDATE radiology_orders
       SET 
         order_status = 'COMPLETED',
         updated_date = CURRENT_TIMESTAMP,
         updated_by = $1
       WHERE order_id = $2`,
      [issuedByInt, updatedInterp.order_id]
    );

    // Mark radiology file as approved
    if (updatedInterp.file_id) {
      await client.query(
        `UPDATE radiology_files
         SET 
           is_approved = TRUE,
           is_rejected = FALSE
         WHERE file_id = $1`,
        [updatedInterp.file_id]
      );
    }

    await client.query('COMMIT');

    // Fetch full enriched report details for response
    const fullReport = await getDetailedInterpretationById(parsedId);

    res.status(200).json({
      success: true,
      message: 'Radiology report issued successfully. Order marked COMPLETED.',
      data: fullReport
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in issueRadiologyReport:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to issue radiology report',
      error: error.message
    });
  } finally {
    client.release();
  }
};

/**
 * Helper to fetch detailed interpretation by ID with full joins
 */
const getDetailedInterpretationById = async (interpretationId) => {
  const query = `
    SELECT 
      ri.*,
      -- Patient Demographics
      p.patient_id,
      CONCAT(p.first_name, ' ', p.last_name) as patient_name,
      p.gender as patient_gender,
      p.date_of_birth as patient_dob,
      p.age as patient_age,
      p.blood_group as patient_blood_group,
      p.umr_no,
      -- Order Details
      ro.ordered_date,
      ro.order_status,
      ro.notes as clinical_order_notes,
      ro.casesheet_id,
      ro.invoice_id,
      -- Radiology Master Details
      rm.radiology_id,
      rm.radiology_name,
      rm.modality as master_modality,
      rm.description as test_description,
      -- DICOM File / PACS Details
      rf.file_id,
      rf.modality as dicom_modality,
      rf.study_date as dicom_study_date,
      rf.study_instance_uid,
      rf.orthanc_study_id,
      rf.orthnanc_instance_id,
      rf.is_approved as dicom_approved,
      -- Employees Info
      CONCAT(creator.first_name, ' ', creator.last_name) as created_by_name,
      creator.designation as created_by_designation,
      CONCAT(verifier.first_name, ' ', verifier.last_name) as verified_by_name,
      verifier.designation as verified_by_designation,
      CONCAT(issuer.first_name, ' ', issuer.last_name) as issued_by_name,
      issuer.designation as issued_by_designation
    FROM radiology_interpretation ri
    INNER JOIN radiology_orders ro ON ri.order_id = ro.order_id
    LEFT JOIN patients p ON ro.patient_id = p.patient_id
    LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
    LEFT JOIN radiology_files rf ON ri.file_id = rf.file_id
    LEFT JOIN employees creator ON ri.created_by = creator.employee_id
    LEFT JOIN employees verifier ON ri.verified_by = verifier.employee_id
    LEFT JOIN employees issuer ON ri.issued_by = issuer.employee_id
    WHERE ri.interpretation_id = $1
  `;

  const result = await pool.query(query, [interpretationId]);
  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const pacsUrls = buildPacsUrls(row.study_instance_uid, row.orthanc_study_id, row.orthnanc_instance_id);

  return {
    ...row,
    ...pacsUrls
  };
};

/**
 * 5. GET INTERPRETATION BY ID
 */
export const getInterpretationById = async (req, res) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);

    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    const data = await getDetailedInterpretationById(parsedId);
    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error in getInterpretationById:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve radiology interpretation',
      error: error.message
    });
  }
};

/**
 * 6. GET INTERPRETATION BY ORDER ID
 */
export const getInterpretationByOrderId = async (req, res) => {
  try {
    const { order_id } = req.params;
    const parsedOrderId = parseInt(order_id);

    if (isNaN(parsedOrderId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid order_id is required'
      });
    }

    const query = `
      SELECT interpretation_id 
      FROM radiology_interpretation 
      WHERE order_id = $1 
      ORDER BY interpretation_id DESC 
      LIMIT 1
    `;
    const check = await pool.query(query, [parsedOrderId]);

    if (check.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: null,
        message: 'No interpretation found for this order'
      });
    }

    const data = await getDetailedInterpretationById(check.rows[0].interpretation_id);

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error in getInterpretationByOrderId:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve interpretation by order ID',
      error: error.message
    });
  }
};

/**
 * 7. GET INTERPRETATION BY FILE ID (Used directly by DICOM Viewer)
 */
export const getInterpretationByFileId = async (req, res) => {
  try {
    const { file_id } = req.params;
    const parsedFileId = parseInt(file_id);

    if (isNaN(parsedFileId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid file_id is required'
      });
    }

    // Try finding by direct file_id first
    let query = `
      SELECT interpretation_id 
      FROM radiology_interpretation 
      WHERE file_id = $1 
      ORDER BY interpretation_id DESC 
      LIMIT 1
    `;
    let check = await pool.query(query, [parsedFileId]);

    // If not linked directly by file_id, check by order_id from the file
    if (check.rows.length === 0) {
      const fileOrderLookup = await pool.query(
        `SELECT order_id FROM radiology_files WHERE file_id = $1`,
        [parsedFileId]
      );
      if (fileOrderLookup.rows.length > 0 && fileOrderLookup.rows[0].order_id) {
        check = await pool.query(
          `SELECT interpretation_id 
           FROM radiology_interpretation 
           WHERE order_id = $1 
           ORDER BY interpretation_id DESC 
           LIMIT 1`,
          [fileOrderLookup.rows[0].order_id]
        );
      }
    }

    if (check.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: null,
        message: 'No interpretation recorded yet for this DICOM file'
      });
    }

    const data = await getDetailedInterpretationById(check.rows[0].interpretation_id);

    res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error in getInterpretationByFileId:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve interpretation by file ID',
      error: error.message
    });
  }
};

/**
 * 8. GET ALL INTERPRETATIONS (With Search, Filtering & Pagination)
 */
export const getAllInterpretations = async (req, res) => {
  try {
    const {
      hospital_id,
      status,
      modality,
      patient_id,
      order_id,
      from_date,
      to_date,
      search,
      page = 1,
      limit = 20
    } = req.query;

    let query = `
      SELECT 
        ri.*,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.gender as patient_gender,
        p.age as patient_age,
        p.umr_no,
        ro.ordered_date,
        ro.order_status,
        rm.radiology_name,
        rm.modality as master_modality,
        rf.study_instance_uid,
        rf.orthanc_study_id,
        rf.orthnanc_instance_id,
        CONCAT(c.first_name, ' ', c.last_name) as created_by_name,
        CONCAT(v.first_name, ' ', v.last_name) as verified_by_name,
        CONCAT(i.first_name, ' ', i.last_name) as issued_by_name
      FROM radiology_interpretation ri
      INNER JOIN radiology_orders ro ON ri.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
      LEFT JOIN radiology_files rf ON ri.file_id = rf.file_id
      LEFT JOIN employees c ON ri.created_by = c.employee_id
      LEFT JOIN employees v ON ri.verified_by = v.employee_id
      LEFT JOIN employees i ON ri.issued_by = i.employee_id
      WHERE 1=1
    `;

    const values = [];
    let counter = 1;

    if (hospital_id) {
      query += ` AND (ro.hospital_id = $${counter} OR ri.hospital_id = $${counter})`;
      values.push(parseInt(hospital_id));
      counter++;
    }

    if (status) {
      query += ` AND ri.status ILIKE $${counter}`;
      values.push(status);
      counter++;
    }

    if (modality) {
      query += ` AND (rm.modality ILIKE $${counter} OR rf.modality ILIKE $${counter})`;
      values.push(`%${modality}%`);
      counter++;
    }

    if (patient_id) {
      query += ` AND ro.patient_id = $${counter}`;
      values.push(parseInt(patient_id));
      counter++;
    }

    if (order_id) {
      query += ` AND ri.order_id = $${counter}`;
      values.push(parseInt(order_id));
      counter++;
    }

    if (from_date) {
      query += ` AND ri.created_at >= $${counter}`;
      values.push(from_date);
      counter++;
    }

    if (to_date) {
      query += ` AND ri.created_at <= $${counter}`;
      values.push(to_date);
      counter++;
    }

    if (search) {
      query += ` AND (
        p.first_name ILIKE $${counter} OR 
        p.last_name ILIKE $${counter} OR 
        p.umr_no ILIKE $${counter} OR 
        rm.radiology_name ILIKE $${counter} OR
        rf.study_instance_uid ILIKE $${counter}
      )`;
      values.push(`%${search}%`);
      counter++;
    }

    // Count query
    let countQuery = `
      SELECT COUNT(*)
      FROM radiology_interpretation ri
      INNER JOIN radiology_orders ro ON ri.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
      LEFT JOIN radiology_files rf ON ri.file_id = rf.file_id
      WHERE 1=1
    `;
    const countValues = [...values];
    // Reconstruct WHERE conditions for count
    for (let i = 1; i < counter; i++) {
      // already in values
    }
    const countWhereIdx = query.indexOf('WHERE 1=1');
    const countWhereClause = query.substring(countWhereIdx);
    countQuery = `
      SELECT COUNT(*)
      FROM radiology_interpretation ri
      INNER JOIN radiology_orders ro ON ri.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
      LEFT JOIN radiology_files rf ON ri.file_id = rf.file_id
      ${countWhereClause}
    `;

    query += ` ORDER BY ri.interpretation_id DESC`;

    const offset = (page - 1) * limit;
    query += ` LIMIT $${counter} OFFSET $${counter + 1}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(query, values);
    const countResult = await pool.query(countQuery, countValues);
    const totalCount = parseInt(countResult.rows[0].count);

    const enrichedRows = result.rows.map(item => ({
      ...item,
      ...buildPacsUrls(item.study_instance_uid, item.orthanc_study_id, item.orthnanc_instance_id)
    }));

    res.status(200).json({
      success: true,
      data: enrichedRows,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Error in getAllInterpretations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve radiology interpretations',
      error: error.message
    });
  }
};

/**
 * 9. GET PENDING INTERPRETATIONS (Studies with DICOM uploaded, waiting for Radiologist Interpretation)
 */
export const getPendingInterpretations = async (req, res) => {
  try {
    const { hospital_id, modality, limit = 50 } = req.query;

    let query = `
      SELECT 
        rf.file_id,
        rf.order_id,
        rf.modality,
        rf.study_date,
        rf.study_instance_uid,
        rf.orthanc_study_id,
        rf.orthnanc_instance_id,
        rf.created_at as dicom_uploaded_at,
        ro.ordered_date,
        ro.order_status,
        rm.radiology_name,
        p.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.gender,
        p.age,
        p.umr_no,
        ri.interpretation_id,
        ri.interpretation,
        ri.status as interpretation_status,
        ri.rejection_reason,
        ri.emp_sign,
        ri.updated_at as interpretation_updated_at
      FROM radiology_files rf
      INNER JOIN radiology_orders ro ON rf.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
      LEFT JOIN LATERAL (
        SELECT interpretation_id, interpretation, status, rejection_reason, emp_sign, updated_at
        FROM radiology_interpretation
        WHERE file_id = rf.file_id OR order_id = rf.order_id
        ORDER BY interpretation_id DESC
        LIMIT 1
      ) ri ON TRUE
      WHERE (ri.interpretation_id IS NULL OR ri.status IN ('Created', 'Draft', 'Rejected'))
        AND (rf.is_approved IS NOT TRUE)
    `;

    const values = [];
    let counter = 1;

    if (hospital_id) {
      query += ` AND ro.hospital_id = $${counter}`;
      values.push(parseInt(hospital_id));
      counter++;
    }

    if (modality) {
      query += ` AND (rf.modality ILIKE $${counter} OR rm.modality ILIKE $${counter})`;
      values.push(`%${modality}%`);
      counter++;
    }

    query += ` ORDER BY rf.file_id DESC LIMIT $${counter}`;
    values.push(parseInt(limit));

    const result = await pool.query(query, values);

    const enriched = result.rows.map(item => ({
      ...item,
      ...buildPacsUrls(item.study_instance_uid, item.orthanc_study_id, item.orthnanc_instance_id)
    }));

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (error) {
    console.error('Error in getPendingInterpretations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve pending interpretations',
      error: error.message
    });
  }
};

/**
 * 10. GET PENDING VERIFICATIONS (Interpretations in 'Created' / 'Submitted' status waiting for Consultant Sign-off)
 */
export const getPendingVerifications = async (req, res) => {
  try {
    const { hospital_id, limit = 50 } = req.query;

    let query = `
      SELECT 
        ri.*,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.gender as patient_gender,
        p.age as patient_age,
        p.umr_no,
        ro.ordered_date,
        rm.radiology_name,
        rm.modality as master_modality,
        rf.file_id,
        rf.study_instance_uid,
        rf.orthanc_study_id,
        rf.orthnanc_instance_id,
        CONCAT(c.first_name, ' ', c.last_name) as created_by_name
      FROM radiology_interpretation ri
      INNER JOIN radiology_orders ro ON ri.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN radiology_master rm ON ro.radiology_id = rm.radiology_id
      LEFT JOIN LATERAL (
        SELECT file_id, study_instance_uid, orthanc_study_id, orthnanc_instance_id
        FROM radiology_files
        WHERE file_id = ri.file_id OR order_id = ri.order_id
        ORDER BY file_id DESC
        LIMIT 1
      ) rf ON TRUE
      LEFT JOIN employees c ON ri.created_by = c.employee_id
      WHERE ri.status IN ('Created', 'Submitted')
    `;

    const values = [];
    let counter = 1;

    if (hospital_id) {
      query += ` AND (ro.hospital_id = $${counter} OR ri.hospital_id = $${counter})`;
      values.push(parseInt(hospital_id));
      counter++;
    }

    query += ` ORDER BY ri.interpretation_id DESC LIMIT $${counter}`;
    values.push(parseInt(limit));

    const result = await pool.query(query, values);

    const enriched = result.rows.map(item => ({
      ...item,
      ...buildPacsUrls(item.study_instance_uid, item.orthanc_study_id, item.orthnanc_instance_id)
    }));

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (error) {
    console.error('Error in getPendingVerifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve pending verifications',
      error: error.message
    });
  }
};

/**
 * 11. REJECT INTERPRETATION
 */
export const rejectInterpretation = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejection_reason, rejected_by } = req.body;

    const parsedId = parseInt(id);
    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    if (!rejection_reason) {
      return res.status(400).json({
        success: false,
        message: 'rejection_reason is required'
      });
    }

    const updateQuery = `
      UPDATE radiology_interpretation
      SET 
        status = 'Rejected',
        rejection_reason = $1,
        updated_by = $2,
        updated_at = CURRENT_TIMESTAMP
      WHERE interpretation_id = $3
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [
      rejection_reason,
      rejected_by ? parseInt(rejected_by) : null,
      parsedId
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Radiology interpretation rejected',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error in rejectInterpretation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject interpretation',
      error: error.message
    });
  }
};

/**
 * 12. DELETE INTERPRETATION (Draft only)
 */
export const deleteInterpretation = async (req, res) => {
  try {
    const { id } = req.params;
    const parsedId = parseInt(id);

    if (isNaN(parsedId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid interpretation_id is required'
      });
    }

    const check = await pool.query(
      `SELECT status FROM radiology_interpretation WHERE interpretation_id = $1`,
      [parsedId]
    );

    if (check.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology interpretation not found'
      });
    }

    if (['Verified', 'Issued'].includes(check.rows[0].status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete a ${check.rows[0].status} interpretation record`
      });
    }

    await pool.query(`DELETE FROM radiology_interpretation WHERE interpretation_id = $1`, [parsedId]);

    res.status(200).json({
      success: true,
      message: 'Radiology interpretation deleted successfully'
    });
  } catch (error) {
    console.error('Error in deleteInterpretation:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete interpretation',
      error: error.message
    });
  }
};
