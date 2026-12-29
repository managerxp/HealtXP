import pool from '../../config/database.js';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

// Get __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure upload directory exists
const uploadDir = 'uploads/lab_results';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, 'lab-result-' + uniqueSuffix + ext);
  }
});

const fileFilter = (req, file, cb) => {
  if (!file.originalname.match(/\.(jpg|JPG|jpeg|JPEG|png|PNG|gif|GIF|pdf|PDF)$/)) {
    req.fileValidationError = 'Only image and PDF files are allowed!';
    return cb(new Error('Only image and PDF files are allowed!'), false);
  }
  cb(null, true);
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
}).single('result_image');

// Middleware to handle file upload
export const uploadImage = (req, res, next) => {
  upload(req, res, function (err) {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        message: `File upload error: ${err.message}`
      });
    } else if (err) {
      return res.status(400).json({
        success: false,
        message: err.message
      });
    }

    if (req.fileValidationError) {
      return res.status(400).json({
        success: false,
        message: req.fileValidationError
      });
    }

    next();
  });
};

// Create lab test result entry
export const createLabTestResult = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      test_order_id,
      test_id,
      patient_id,
      casesheet_id,
      visit_id,
      hospital_id,
      umr_no,
      result_data,
      remarks,
      result_entered_by,
      ranges_data
    } = req.body;

    // Validate required fields - visit_id is optional
    if (!test_order_id || !test_id || !patient_id || !hospital_id || !umr_no) {
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        success: false,
        message: 'test_order_id, test_id, patient_id, hospital_id, and umr_no are required'
      });
    }

    let result_url = null;

    if (req.file) {
      result_url = `/uploads/lab_results/${req.file.filename}`;
    }

    let parsedResultData = null;
    if (result_data) {
      try {
        parsedResultData = typeof result_data === 'string'
          ? JSON.parse(result_data)
          : result_data;
      } catch (error) {
        if (req.file) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          success: false,
          message: 'Invalid JSON format for result_data'
        });
      }
    }

    let parsedRangesData = null;
    if (ranges_data) {
      try {
        parsedRangesData = typeof ranges_data === 'string'
          ? JSON.parse(ranges_data)
          : ranges_data;
      } catch (error) {
        if (req.file) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({
          success: false,
          message: 'Invalid JSON format for ranges_data'
        });
      }
    }

    await client.query("BEGIN");

    // First, get test name and patient details for QR code
    const getTestAndPatientQuery = `
      SELECT 
        ml.test_name,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.umr_no as patient_umr
      FROM master_lab_tests ml
      INNER JOIN patients p ON $2 = p.patient_id
      WHERE ml.test_id = $1;
    `;

    const testPatientResult = await client.query(getTestAndPatientQuery, [test_id, patient_id]);

    if (testPatientResult.rows.length === 0) {
      throw new Error("Test or patient not found");
    }

    const testName = testPatientResult.rows[0].test_name;
    const patientFirstName = testPatientResult.rows[0].patient_first_name;
    const patientLastName = testPatientResult.rows[0].patient_last_name;
    const dateOfBirth = testPatientResult.rows[0].date_of_birth;
    const gender = testPatientResult.rows[0].gender;
    const bloodGroup = testPatientResult.rows[0].blood_group;
    const patientUmr = testPatientResult.rows[0].patient_umr;

    // Calculate age from date of birth
    const calculateAge = (dob) => {
      if (!dob) return 'N/A';
      const birthDate = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age;
    };

    const patientAge = dateOfBirth ? calculateAge(dateOfBirth) : 'N/A';

    // Generate QR code for test result
    const qrCodeId = uuidv4();
    const now = new Date();

    // Format date and time in readable format
    const formattedDate = now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });

    const formattedTime = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    // Prepare test results summary
    let testResultsSummary = '';
    if (parsedResultData && typeof parsedResultData === 'object') {
      if (Array.isArray(parsedResultData)) {
        parsedResultData.slice(0, 4).forEach((result, index) => {
          const paramName = result.parameter || result.name || `Test ${index + 1}`;
          const value = result.value || result.result || 'N/A';
          const unit = result.unit || '';
          const status = result.status || result.result || '';

          testResultsSummary += `${paramName}: ${value}${unit ? ' ' + unit : ''}${status ? ' (' + status + ')' : ''}\n`;
        });
        if (parsedResultData.length > 4) {
          testResultsSummary += `+${parsedResultData.length - 4} more parameters\n`;
        }
      } else {
        const entries = Object.entries(parsedResultData);
        entries.slice(0, 4).forEach(([key, value], index) => {
          if (typeof value === 'object' && value !== null) {
            const paramValue = value.value || value.result || 'N/A';
            const unit = value.unit || '';
            const status = value.result || value.status || '';

            testResultsSummary += `${key}: ${paramValue}${unit ? ' ' + unit : ''}${status ? ' (' + status + ')' : ''}\n`;
          } else {
            testResultsSummary += `${key}: ${value}\n`;
          }
        });
        if (entries.length > 4) {
          testResultsSummary += `+${entries.length - 4} more parameters\n`;
        }
      }
    }

    // Create compact QR code data
    // Create compact QR code data
    const qrData = `
LAB TEST REPORT
===============
Hospital ID: ${hospital_id}
Patient: ${patientFirstName} ${patientLastName}
PID: ${patient_id} | UMR: ${patientUmr || umr_no}
Visit: ${visit_id || 'N/A'} | Age: ${patientAge} | ${gender}
Test: ${testName}
Order: #${test_order_id} | Test ID: ${test_id}
Case: #${casesheet_id || 'N/A'}
Date: ${formattedDate} ${formattedTime}
Status: Completed
${testResultsSummary ? '\nKey Results:\n' + testResultsSummary : ''}
${remarks ? 'Remarks: ' + remarks.substring(0, 50) + (remarks.length > 50 ? '...' : '') : ''}
Entered By: ${result_entered_by || 'Lab'}
QR ID: ${qrCodeId}
Generated: ${now.toISOString().split('T')[0]}
===============
`.trim();

    // Generate QR code as Data URL
    let qrCodeUrl;
    try {
      qrCodeUrl = await QRCode.toDataURL(qrData, {
        errorCorrectionLevel: 'L',
        margin: 1,
        scale: 6,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        },
        width: 256
      });
    } catch (qrError) {
      console.error("Error generating QR code:", qrError);

      const fallbackQrData = `
LAB TEST
Hospital: ${hospital_id}
Patient: ${patientFirstName} ${patientLastName}
UMR: ${patientUmr || umr_no}
Visit: ${visit_id || 'N/A'}
Test: ${testName}
Order: #${test_order_id}
Date: ${formattedDate}
Status: Complete
ID: ${qrCodeId}
      `.trim();

      try {
        qrCodeUrl = await QRCode.toDataURL(fallbackQrData, {
          errorCorrectionLevel: 'L',
          margin: 1,
          scale: 6,
          width: 256
        });
      } catch (fallbackError) {
        console.error("Fallback QR generation failed:", fallbackError);
        qrCodeUrl = null;
      }
    }

    // Insert test result with new schema fields
    const insertResultQuery = `
      INSERT INTO lab_test_result_entry 
        (test_order_id, test_id, patient_id, casesheet_id, visit_id, hospital_id, umr_no, 
         result_data, result_url, remarks, result_entered_by, qr_code_url, ranges_data)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *;
    `;

    const values = [
      test_order_id,
      test_id,
      patient_id,
      casesheet_id || null,
      visit_id || null,
      hospital_id,
      umr_no,
      parsedResultData,
      result_url,
      remarks,
      result_entered_by,
      qrCodeUrl,
      parsedRangesData
    ];

    const result = await client.query(insertResultQuery, values);

    // Update investigation_orders status to 'completed'
    const updateInvestigationQuery = `
      UPDATE investigation_orders 
      SET status = 'completed', 
          updated_at = CURRENT_TIMESTAMP,
          completed_at = CURRENT_TIMESTAMP
      WHERE order_id = $1
        AND hospital_id = $2
      RETURNING *;
    `;

    await client.query(updateInvestigationQuery, [test_order_id, hospital_id]);

    // Update lab_test_sample_collection status to 'completed'
    const updateSampleCollectionQuery = `
      UPDATE lab_test_sample_collection 
      SET status = 'completed'
      WHERE test_order_id = $1 
        AND test_id = $2 
        AND patient_id = $3 
        AND hospital_id = $4
        AND ($5::varchar IS NULL OR visit_id = $5::varchar OR visit_id IS NULL)
      RETURNING *;
    `;

    await client.query(updateSampleCollectionQuery, [
      test_order_id,
      test_id,
      patient_id,
      hospital_id,
      visit_id ? String(visit_id) : null
    ]);

    await client.query("COMMIT");

    // Get complete result with joins for response
    const getCompleteResultQuery = `
      SELECT 
        ltr.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no as patient_umr,
        ml.test_name,
        e.first_name as entered_by_first_name,
        e.last_name as entered_by_last_name,
        h.hospital_name
      FROM lab_test_result_entry ltr
      INNER JOIN patients p ON ltr.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON ltr.test_id = ml.test_id
      LEFT JOIN employees e ON ltr.result_entered_by = e.employee_id
      LEFT JOIN hospital_info h ON ltr.hospital_id = h.hospital_id
      WHERE ltr.result_id = $1;
    `;

    const completeResult = await client.query(getCompleteResultQuery, [result.rows[0].result_id]);

    // Prepare summary of test results for response
    let resultSummary = [];
    if (parsedResultData && typeof parsedResultData === 'object') {
      if (Array.isArray(parsedResultData)) {
        resultSummary = parsedResultData.map(result => ({
          parameter: result.parameter || result.name,
          value: result.value || result.result,
          unit: result.unit || '',
          status: result.result || result.status
        }));
      } else {
        resultSummary = Object.entries(parsedResultData).map(([key, value]) => ({
          parameter: key,
          value: value.value || value,
          unit: value.unit || '',
          status: value.result || value.status
        }));
      }
    }

    res.status(201).json({
      success: true,
      message: 'Lab test result created successfully',
      data: {
        ...completeResult.rows[0],
        qr_code_text: qrData,
        qr_code_url: qrCodeUrl,
        test_name: testName,
        patient_name: `${patientFirstName} ${patientLastName}`,
        patient_age: patientAge,
        patient_gender: gender,
        patient_blood_group: bloodGroup,
        patient_umr: patientUmr || umr_no,
        visit_id: visit_id,
        formatted_date: formattedDate,
        formatted_time: formattedTime,
        result_summary: resultSummary,
        has_qr_code: !!qrCodeUrl,
        hospital_id: hospital_id
      }
    });

  } catch (error) {
    await client.query("ROLLBACK");

    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    console.error('Error creating lab test result:', error);

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Foreign key constraint violation. Check if test_order, test, patient, visit, or hospital exists."
      });
    }

    if (error.message.includes("Test or patient not found")) {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating lab test result',
      error: error.message,
      code: error.code
    });
  } finally {
    client.release();
  }
};

// Get all lab test results with optional filters
export const getAllLabTestResults = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      hospital_id  // Added hospital_id from query params
    } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const offset = (page - 1) * limit;

    // Query with hospital_id filter
    const query = `
      SELECT 
        ltr.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ml.test_name,
        p.umr_no as patient_umr_no,
        (SELECT s.lable_id FROM lab_test_sample_collection s WHERE s.test_order_id = ltr.test_order_id AND s.hospital_id = ltr.hospital_id AND s.lable_id IS NOT NULL ORDER BY s.collection_id DESC LIMIT 1) AS sample_label,
        (SELECT s.collection_date FROM lab_test_sample_collection s WHERE s.test_order_id = ltr.test_order_id AND s.hospital_id = ltr.hospital_id AND s.lable_id IS NOT NULL ORDER BY s.collection_id DESC LIMIT 1) AS collected_at,
        e.first_name as entered_by_first_name,
        e.last_name as entered_by_last_name
      FROM lab_test_result_entry ltr
      INNER JOIN patients p ON ltr.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON ltr.test_id = ml.test_id
      LEFT JOIN employees e ON ltr.result_entered_by = e.employee_id
      WHERE ltr.hospital_id = $1  -- Added hospital_id filter
      ORDER BY ltr.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) 
      FROM lab_test_result_entry 
      WHERE hospital_id = $1  -- Added hospital_id filter
    `;

    // Execute both queries with hospital_id
    const [results, countResult] = await Promise.all([
      pool.query(query, [hospital_id, limit, offset]),
      pool.query(countQuery, [hospital_id])
    ]);

    const total = parseInt(countResult.rows[0].count);

    // Calculate age for each result
    const calculateAge = (dob) => {
      if (!dob) return null;
      const birthDate = new Date(dob);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      return age;
    };

    // Add calculated age to each result
    const resultsWithAge = results.rows.map(result => ({
      ...result,
      patient_age: calculateAge(result.date_of_birth)
    }));

    console.log(`📊 Lab Test Results Retrieved for Hospital ${hospital_id}:`, resultsWithAge.length, 'results');
    console.log('📋 Test Order IDs:', resultsWithAge.map(r => r.test_order_id));

    res.status(200).json({
      success: true,
      message: 'Lab test results retrieved successfully',
      data: resultsWithAge,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching lab test results:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching lab test results',
      error: error.message
    });
  }
};

// Get single lab test result by ID
export const getLabTestResultById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        ltr.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no as patient_mrn,
        p.date_of_birth,
        p.gender,
        ml.test_name,
        NULL::text AS test_code,
        NULL::text AS test_description,
        NULL::text AS normal_range,
        e.first_name as entered_by_first_name,
        e.last_name as entered_by_last_name,
        (SELECT email_id FROM communication WHERE contact_id = e.contact_id) as entered_by_email
      FROM lab_test_result_entry ltr
      INNER JOIN patients p ON ltr.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON ltr.test_id = ml.test_id
      LEFT JOIN employees e ON ltr.result_entered_by = e.employee_id
      WHERE ltr.result_id = $1;
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Lab test result not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Lab test result retrieved successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching lab test result:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching lab test result'
    });
  }
};

//Get lab test result by casheet_id
export const getLabTestResultsByCaseSheetId = async (req, res) => {
  try {
    const { casesheet_id } = req.params;
    const query =
      `SELECT 
        ltr.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender
      FROM lab_test_result_entry ltr
      INNER JOIN patients p ON ltr.patient_id = p.patient_id
      WHERE ltr.casesheet_id = $1
      ORDER BY ltr.created_at DESC;`;
    const result = await pool.query(query, [casesheet_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No lab test results found for this case sheet'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Lab test results retrieved successfully',
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching lab test results by case sheet ID:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching lab test results by case sheet ID'
    });
  }
};

// Get lab test results pending interpretation
export const getPendingInterpretationResults = async (req, res) => {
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
        ltr.result_id,
        ltr.test_order_id,
        ltr.test_id,
        ltr.patient_id,
        ltr.casesheet_id,
        ltr.visit_id,
        ltr.umr_no,
        ltr.result_data,
        ltr.ranges_data,
        ltr.result_url,
        ltr.qr_code_url,
        ltr.result_entered_by,
        ltr.result_entry_date,
        ltr.remarks,
        ltr.is_interpretation_done,
        ltr.created_at,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.gender as patient_gender,
        p.age as patient_age,
        p.date_of_birth,
        p.blood_group,
        ml.test_name,
        e.first_name as entered_by_first_name,
        e.last_name as entered_by_last_name,
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint
      FROM lab_test_result_entry ltr
      INNER JOIN patients p ON ltr.patient_id = p.patient_id
      INNER JOIN master_lab_tests ml ON ltr.test_id = ml.test_id
      LEFT JOIN employees e ON ltr.result_entered_by = e.employee_id
      LEFT JOIN opd_visits ov ON ltr.visit_id = ov.visit_id
      WHERE ltr.hospital_id = $1
        AND ltr.is_interpretation_done = false
      ORDER BY ltr.result_entry_date DESC, ltr.created_at DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No pending interpretation results found',
        count: 0,
        data: []
      });
    }

    res.status(200).json({
      success: true,
      message: 'Pending interpretation results retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching pending interpretation results:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching pending interpretation results',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
