import pool from '../../config/database.js';

// create interpretation for a lab result
export const createLabResultInterpretation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      hospital_id,
      result_id,
      test_id,
      patient_id,
      visit_id,
      umr_no,
      interpretation_data,
      interpretation_entered_by,
      remarks
    } = req.body;

    // Validate required fields - visit_id is optional
    if (!hospital_id || !result_id || !test_id || !patient_id || !umr_no) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id, result_id, test_id, patient_id, and umr_no are required'
      });
    }

    await client.query('BEGIN');

    // Parse interpretation_data if it's a string
    let parsedInterpretationData = null;
    if (interpretation_data) {
      try {
        parsedInterpretationData = typeof interpretation_data === 'string' 
          ? JSON.parse(interpretation_data) 
          : interpretation_data;
      } catch (error) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'Invalid JSON format for interpretation_data'
        });
      }
    }

    // Insert interpretation
    const insertQuery = `
      INSERT INTO lab_result_interpretation (
        hospital_id,
        result_id,
        test_id,
        patient_id,
        visit_id,
        umr_no,
        interpretation_data,
        interpretation_entered_by,
        interpretation_date,
        remarks,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, $9, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const values = [
      hospital_id,
      result_id,
      test_id,
      patient_id,
      visit_id || null,
      umr_no,
      parsedInterpretationData,
      interpretation_entered_by || null,
      remarks || null
    ];

    const result = await client.query(insertQuery, values);

    // Update lab_test_result_entry to set is_interpretation_done = true
    const updateResultQuery = `
      UPDATE lab_test_result_entry 
      SET is_interpretation_done = true
      WHERE result_id = $1 AND hospital_id = $2
      RETURNING result_id, is_interpretation_done
    `;

    const updateResult = await client.query(updateResultQuery, [result_id, hospital_id]);

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Lab result interpretation created successfully',
      data: {
        interpretation: result.rows[0],
        result_updated: updateResult.rows[0]
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating lab result interpretation:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error creating lab result interpretation',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// Get pending verifications (is_verified = false and status = 'Interpreted')
export const getPendingVerifications = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT 
        li.interpretation_id,
        li.hospital_id,
        li.result_id,
        li.test_id,
        li.patient_id,
        li.visit_id,
        li.umr_no,
        li.interpretation_data,
        li.interpretation_entered_by,
        li.interpretation_date,
        li.remarks,
        li.status,
        li.rejection_reason,
        li.verified_by,
        li.verification_date,
        li.verification_remarks,
        li.is_verified,
        COALESCE(li.verfication_authority_signature, li.verification_authority_signature) as verfication_authority_signature,
        COALESCE(li.verification_authority_signature, li.verfication_authority_signature) as verification_authority_signature,
        li.created_at,
        -- Patient Details
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender as patient_gender,
        p.age as patient_age,
        p.date_of_birth,
        p.blood_group,
        -- Test Details
        ml.test_name,
        -- Result Details
        ltr.result_data,
        ltr.ranges_data,
        ltr.result_entry_date,
        -- Entered By Employee
        e1.first_name as entered_by_first_name,
        e1.last_name as entered_by_last_name,
        -- Verified By Employee (if any)
        e2.first_name as verified_by_first_name,
        e2.last_name as verified_by_last_name,
        -- Visit Details
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint
      FROM lab_result_interpretation li
      INNER JOIN patients p ON li.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON li.test_id = ml.test_id
      INNER JOIN lab_test_result_entry ltr ON li.result_id = ltr.result_id
      LEFT JOIN employees e1 ON li.interpretation_entered_by = e1.employee_id
      LEFT JOIN employees e2 ON li.verified_by = e2.employee_id
      LEFT JOIN opd_visits ov ON li.visit_id = ov.visit_id
      WHERE li.hospital_id = $1
        AND li.is_verified = false
        AND li.status = 'Interpreted'
      ORDER BY li.interpretation_date ASC, li.created_at ASC
    `;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No pending verifications found',
        count: 0,
        data: []
      });
    }

    res.status(200).json({
      success: true,
      message: 'Pending verifications retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching pending verifications:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending verifications',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Verify or reject an interpretation
export const verifyInterpretation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { interpretation_id } = req.params;
    const {
      hospital_id,
      verified_by,
      verification_remarks,
      verfication_authority_signature,
      status, // 'Verified' or 'Rejected'
      rejection_reason // Required if status is 'Rejected'
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    if (!interpretation_id) {
      return res.status(400).json({
        success: false,
        message: 'interpretation_id is required'
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'status is required (Verified or Rejected)'
      });
    }

    // Validate status value
    const validStatuses = ['Verified', 'Rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be Verified or Rejected'
      });
    }

    // If status is Rejected, rejection_reason is required
    if (status === 'Rejected' && !rejection_reason) {
      return res.status(400).json({
        success: false,
        message: 'rejection_reason is required when status is Rejected'
      });
    }

    // Check if interpretation exists and get result_id
    const checkQuery = `
      SELECT interpretation_id, status, is_verified, result_id
      FROM lab_result_interpretation 
      WHERE interpretation_id = $1 AND hospital_id = $2
    `;
    const checkResult = await client.query(checkQuery, [interpretation_id, hospital_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Interpretation not found'
      });
    }

    // Check if already verified
    if (checkResult.rows[0].is_verified === true) {
      return res.status(400).json({
        success: false,
        message: 'Interpretation is already verified'
      });
    }

    const resultId = checkResult.rows[0].result_id;

    await client.query('BEGIN');

    // Build update query
    const updateFields = [];
    const values = [];
    let paramIndex = 1;

    // Status
    updateFields.push(`status = $${paramIndex}`);
    values.push(status);
    paramIndex++;

    // is_verified = true
    updateFields.push(`is_verified = $${paramIndex}`);
    values.push(true);
    paramIndex++;

    // verified_by (if provided)
    if (verified_by) {
      updateFields.push(`verified_by = $${paramIndex}`);
      values.push(verified_by);
      paramIndex++;
    }

    // verification_date
    updateFields.push(`verification_date = CURRENT_TIMESTAMP`);

    // verification_remarks (if provided)
    if (verification_remarks) {
      updateFields.push(`verification_remarks = $${paramIndex}`);
      values.push(verification_remarks);
      paramIndex++;
    }

    // verfication_authority_signature (if provided)
    const signature = verfication_authority_signature || req.body.verification_authority_signature;
    if (signature) {
      updateFields.push(`verfication_authority_signature = $${paramIndex}`);
      values.push(signature);
      paramIndex++;
      updateFields.push(`verification_authority_signature = $${paramIndex}`);
      values.push(signature);
      paramIndex++;
    }

    // rejection_reason (only if status is Rejected)
    if (status === 'Rejected') {
      updateFields.push(`rejection_reason = $${paramIndex}`);
      values.push(rejection_reason);
      paramIndex++;
    }

    // Execute update on interpretation
    const updateQuery = `
      UPDATE lab_result_interpretation 
      SET ${updateFields.join(', ')}
      WHERE interpretation_id = $${paramIndex} AND hospital_id = $${paramIndex + 1}
      RETURNING *
    `;

    values.push(interpretation_id, hospital_id);
    
    console.log('Update Query:', updateQuery);
    console.log('Values:', values);

    const result = await client.query(updateQuery, values);

    // If status is Rejected, update lab_test_result_entry
    if (status === 'Rejected' && resultId) {
      // Get current remarks to append rejection reason
      const currentResult = await client.query(
        'SELECT remarks FROM lab_test_result_entry WHERE result_id = $1 AND hospital_id = $2',
        [resultId, hospital_id]
      );
      
      const currentRemarks = currentResult.rows[0]?.remarks || '';
      const rejectionNote = `Rejected: ${rejection_reason || 'No reason provided'}`;
      const updatedRemarks = currentRemarks ? `${currentRemarks} | ${rejectionNote}` : rejectionNote;
      
      // Update is_interpretation_done to false
      const updateResultQuery = `
        UPDATE lab_test_result_entry 
        SET is_interpretation_done = false,
            remarks = $1
        WHERE result_id = $2 AND hospital_id = $3
        RETURNING result_id, is_interpretation_done, remarks
      `;
      
      const updateResult = await client.query(updateResultQuery, [
        updatedRemarks,
        resultId,
        hospital_id
      ]);
      
      console.log('Result entry updated:', updateResult.rows[0]);
    }

    await client.query('COMMIT');

    // Get complete updated interpretation
    const getCompleteQuery = `
      SELECT 
        li.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        ml.test_name,
        e1.first_name as entered_by_first_name,
        e1.last_name as entered_by_last_name,
        e2.first_name as verified_by_first_name,
        e2.last_name as verified_by_last_name,
        ltr.is_interpretation_done,
        ltr.remarks as result_remarks
      FROM lab_result_interpretation li
      INNER JOIN patients p ON li.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON li.test_id = ml.test_id
      LEFT JOIN employees e1 ON li.interpretation_entered_by = e1.employee_id
      LEFT JOIN employees e2 ON li.verified_by = e2.employee_id
      LEFT JOIN lab_test_result_entry ltr ON li.result_id = ltr.result_id
      WHERE li.interpretation_id = $1
    `;

    const completeResult = await client.query(getCompleteQuery, [interpretation_id]);

    res.status(200).json({
      success: true,
      message: `Interpretation ${status.toLowerCase()} successfully`,
      data: completeResult.rows[0],
      result_updated: status === 'Rejected' ? {
        is_interpretation_done: false,
        message: 'Result entry marked for reinterpretation'
      } : null
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error verifying interpretation:', error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Foreign key constraint violation. Check if employee exists.'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Error verifying interpretation',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// Get lab results with verified interpretations
export const getVerifiedInterpretations = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT 
        li.interpretation_id,
        li.hospital_id,
        li.result_id,
        li.test_id,
        li.patient_id,
        li.visit_id,
        li.umr_no,
        li.interpretation_data,
        li.interpretation_entered_by,
        li.interpretation_date,
        li.remarks as interpretation_remarks,
        li.status,
        li.rejection_reason,
        li.verified_by,
        li.verification_date,
        li.verification_remarks,
        li.is_verified,
        COALESCE(li.verfication_authority_signature, li.verification_authority_signature) as verfication_authority_signature,
        COALESCE(li.verification_authority_signature, li.verfication_authority_signature) as verification_authority_signature,
        li.created_at as interpretation_created_at,
        
        -- Patient Details
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender as patient_gender,
        (SELECT sc.lable_id FROM lab_test_sample_collection sc JOIN lab_test_result_entry rr ON rr.test_order_id = sc.test_order_id AND rr.hospital_id = sc.hospital_id
          WHERE rr.result_id = li.result_id AND sc.lable_id IS NOT NULL ORDER BY sc.collection_id DESC LIMIT 1) AS sample_label,
        p.age as patient_age,
        p.date_of_birth,
        p.blood_group,
        
        -- Test Details
        ml.test_name,
        
        -- Result Details
        ltr.result_data,
        ltr.ranges_data,
        ltr.result_entry_date,
        ltr.is_interpretation_done,
        ltr.remarks as result_remarks,
        
        -- Entered By Employee
        e1.first_name as entered_by_first_name,
        e1.last_name as entered_by_last_name,
        
        -- Verified By Employee
        e2.first_name as verified_by_first_name,
        e2.last_name as verified_by_last_name,
        
        -- Visit Details
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint
        
      FROM lab_result_interpretation li
      INNER JOIN patients p ON li.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON li.test_id = ml.test_id
      INNER JOIN lab_test_result_entry ltr ON li.result_id = ltr.result_id
      LEFT JOIN employees e1 ON li.interpretation_entered_by = e1.employee_id
      LEFT JOIN employees e2 ON li.verified_by = e2.employee_id
      LEFT JOIN opd_visits ov ON li.visit_id = ov.visit_id
      WHERE li.hospital_id = $1
        AND li.is_verified = true
        AND li.status = 'Verified'
      ORDER BY li.verification_date DESC, li.interpretation_date DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No verified interpretations found',
        count: 0,
        data: []
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verified interpretations retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching verified interpretations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching verified interpretations',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};