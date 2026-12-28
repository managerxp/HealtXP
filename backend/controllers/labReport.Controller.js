// controllers/labReportController.js
import pool from '../config/database.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { notifyReportReady } from '../services/reportNotify.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure multer for PDF storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads/lab-reports');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    console.log('📝 Generating filename for:', file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = `report-${req.params.orderId}-${uniqueSuffix}.pdf`;
    console.log('📄 Generated filename:', filename);
    cb(null, filename);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    console.log('📁 File received in multer:', {
      fieldname: file.fieldname,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size
    });

    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      console.log('❌ Invalid file type:', file.mimetype);
      cb(new Error('Only PDF files are allowed'), false);
    }
  },
  limits: {
    fileSize: 900 * 1024 * 1024
  }
});

export const storePDF = upload.single('pdfFile');

// MODIFIED: Always creates new report based on order_id
export const handleStorePDF = async (req, res) => {
  console.log('🚀 storePDF function called');

  try {
    const { orderId } = req.params;
    const { generated_by, hospital_id } = req.body;  // Added hospital_id from request body

    console.log('🔍 Validating request for order:', orderId);
    console.log('📦 Request body:', req.body);
    console.log('📁 Request file:', req.file ? req.file.filename : 'No file');
    
    // Validate required fields - added hospital_id validation
    if (!orderId) {
      console.log('❌ Order ID is missing');
      return res.status(400).json({
        success: false,
        message: 'Order ID is required'
      });
    }

    if (!hospital_id) {
      console.log('❌ Hospital ID is missing');
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    if (!req.file) {
      console.log('❌ No file received in request');
      return res.status(400).json({
        success: false,
        message: 'PDF file is required'
      });
    }

    if (!req.file.filename) {
      console.log('❌ File has no filename - multer issue');
      return res.status(500).json({
        success: false,
        message: 'File processing error'
      });
    }

    const fileUrl = `/uploads/lab-reports/${req.file.filename}`;
    console.log('📄 File URL generated:', fileUrl);

    // Check if file actually exists
    const filePath = path.join(__dirname, '../uploads/lab-reports', req.file.filename);
    if (!fs.existsSync(filePath)) {
      console.log('❌ File does not exist at path:', filePath);
      return res.status(500).json({
        success: false,
        message: 'File was not saved properly'
      });
    }

    console.log('✅ File verified at:', filePath);

    // Get case_sheet_id and test_type from investigation_orders table with hospital_id filter
    console.log('🔍 Getting case sheet ID for order:', orderId, 'and hospital:', hospital_id);
    
    const orderResult = await pool.query(
      `SELECT casesheet_id, patient_id, test_type FROM investigation_orders 
       WHERE order_id = $1 AND hospital_id = $2`,  // Added hospital_id filter
      [orderId, hospital_id]
    );

    if (orderResult.rows.length === 0) {
      console.log('❌ Order not found for hospital:', hospitalId);
      
      // Clean up uploaded file since order doesn't exist
      if (req.file && req.file.path) {
        try {
          fs.unlinkSync(req.file.path);
          console.log('🧹 Cleaned up uploaded file - order not found');
        } catch (cleanupError) {
          console.error('Error cleaning up file:', cleanupError);
        }
      }
      
      return res.status(404).json({
        success: false,
        message: 'Order not found for this hospital'
      });
    }

    const caseSheetId = orderResult.rows[0].casesheet_id;
    const testType = orderResult.rows[0].test_type;
    
    console.log('✅ Found order - Case Sheet:', caseSheetId, 'Test Type:', testType);

    // Check if a report already exists for this order and hospital
    console.log('🔍 Checking for existing report for order:', orderId, 'and hospital:', hospital_id);

    const existingReport = await pool.query(
      `SELECT report_id, report_file_url FROM lab_test_reports 
       WHERE order_id = $1 AND hospital_id = $2  -- Added hospital_id filter
       ORDER BY created_at DESC 
       LIMIT 1`,
      [orderId, hospital_id]
    );

    // Proper JSON object for notes column
    const notesData = {
      type: 'complete_investigation_report',
      description: `Report for ${testType} tests`,
      generated_at: new Date().toISOString(),
      tests_included: 'all_completed_tests',
      order_id: orderId,
      test_type: testType,
      hospital_id: hospital_id  // Added hospital_id to notes
    };

    if (existingReport.rows.length > 0) {
      console.log('⚠️ Report already exists for this order. Updating existing report.');

      const oldFileUrl = existingReport.rows[0].report_file_url;

      // Update existing report with new file URL
      const updateResult = await pool.query(
        `UPDATE lab_test_reports 
         SET report_file_url = $1, generated_by = $2, reported_at = CURRENT_TIMESTAMP, notes = $3
         WHERE report_id = $4 AND hospital_id = $5`,  // Added hospital_id filter
        [fileUrl, generated_by, notesData, existingReport.rows[0].report_id, hospital_id]
      );

      console.log('✅ Updated existing report');
      notifyReportReady(orderResult.rows[0].patient_id, hospital_id);

      // Delete the old file if it exists and is different
      if (oldFileUrl && oldFileUrl !== fileUrl) {
        const oldFilePath = path.join(__dirname, '..', oldFileUrl);
        try {
          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath);
            console.log('🗑️ Deleted old file:', oldFilePath);
          }
        } catch (deleteError) {
          console.error('⚠️ Could not delete old file:', deleteError.message);
        }
      }

      return res.json({
        success: true,
        message: 'PDF report updated successfully',
        data: {
          file_url: fileUrl,
          download_url: `${process.env.BASE_URL || "http://localhost:5000"}${fileUrl}`,
          report_id: existingReport.rows[0].report_id,
          order_id: orderId,
          case_sheet_id: caseSheetId,
          hospital_id: hospital_id,  // Added hospital_id to response
          action: 'updated'
        }
      });
    }

    // Create new report for this order
    console.log('💾 Creating new report for order:', orderId, 'and hospital:', hospital_id);

    const result = await pool.query(
      `INSERT INTO lab_test_reports 
       (order_id, case_sheet_id, hospital_id, report_file_url, generated_by, reported_at, notes)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6)  -- Added hospital_id
       RETURNING report_id`,
      [orderId, caseSheetId, hospital_id, fileUrl, generated_by, notesData]  // Added hospital_id
    );

    console.log('✅ New report created with ID:', result.rows[0].report_id);
    notifyReportReady(orderResult.rows[0].patient_id, hospital_id);

    res.json({
      success: true,
      message: 'PDF report stored successfully',
      data: {
        file_url: fileUrl,
        download_url: `${process.env.BASE_URL || "http://localhost:5000"}${fileUrl}`,
        report_id: result.rows[0].report_id,
        order_id: orderId,
        case_sheet_id: caseSheetId,
        hospital_id: hospital_id,  // Added hospital_id to response
        action: 'created'
      }
    });

  } catch (error) {
    console.error('❌ Error storing PDF:', error);

    // Clean up the uploaded file if there was an error
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
        console.log('🧹 Cleaned up uploaded file due to error');
      } catch (cleanupError) {
        console.error('Error cleaning up file:', cleanupError);
      }
    }

    res.status(500).json({
      success: false,
      message: 'Error storing PDF',
      error: error.message
    });
  }
};

//display pdf file in browser by casesheet id
export const displayPDF = async (req, res) => {
  try {
    const { casesheetId } = req.params;

    console.log('🔍 Searching for report for casesheet:', casesheetId);

    const result = await pool.query(
      `SELECT report_file_url FROM lab_test_reports
       WHERE case_sheet_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [casesheetId]
    );

    if (result.rows.length === 0) {
      console.log('❌ No report found for casesheet:', casesheetId);
      return res.status(404).json({
        success: false,
        message: 'No report found for this casesheet'
      });
    }

    const fileUrl = result.rows[0].report_file_url;
    console.log('📄 Found report file:', fileUrl);

    const filePath = path.join(__dirname, '..', fileUrl);
    console.log('🔍 Looking for file at path:', filePath);

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      console.log('❌ File not found at path:', filePath);
      return res.status(404).json({
        success: false,
        message: 'PDF file not found on server'
      });
    }

    console.log('✅ File found, sending PDF...');

    // Set appropriate headers for PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="report-${casesheetId}.pdf"`);

    // Stream the file to response
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);

  } catch (error) {
    console.error('❌ Error displaying PDF:', error);
    res.status(500).json({
      success: false,
      message: 'Error displaying PDF',
      error: error.message
    });
  }
};

//get all report 
export const getAllReports = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, io.test_name, p.umr_no, TRIM(CONCAT(p.first_name, ' ', p.last_name)) AS patient_name
         FROM lab_test_reports r
         LEFT JOIN investigation_orders io ON io.order_id = r.order_id
         LEFT JOIN patients p ON p.patient_id = io.patient_id
        ORDER BY r.created_at DESC`);
    res.json({
      success: true,
      data: result.rows
    });
  }
  catch (error) {
    console.error('❌ Error fetching reports:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reports',
      error: error.message
    });
  }
};

export const getLabReportByOrderId = async (req, res) => {
  try {
    const { orderId } = req.params;

    const result = await pool.query(
      `SELECT * FROM lab_test_reports WHERE order_id = $1`,
      [orderId]
    );

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};

export const getLabReportByCaseSheetId = async (req, res) => {
  try {
    console.log('Full params:', req.params);
    console.log('caseSheetId:', req.params.caseSheetId);
    
    const { caseSheetId } = req.params;

    // Check if it's undefined
    if (!caseSheetId) {
      return res.status(400).json({
        success: false,
        message: 'caseSheetId parameter is missing'
      });
    }

    // Convert to number safely
    const id = Number(caseSheetId);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid caseSheetId: "${caseSheetId}" is not a number`
      });
    }

    const result = await pool.query(
      `SELECT * FROM lab_test_reports WHERE case_sheet_id = $1`,
      [id]
    );

    res.json({
      success: true,
      data: result.rows,
      queryParam: id // For debugging
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
};