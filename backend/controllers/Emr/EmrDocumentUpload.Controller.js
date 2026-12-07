import pool from '../../config/database.js';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure upload directory - use absolute path from backend folder
// __dirname is: backend/controllers/Emr
// We need to go up to backend folder: ../../
const BACKEND_DIR = path.join(__dirname, '../..');
const UPLOAD_DIR = path.join(BACKEND_DIR, 'uploads', 'emr-documents');

// Ensure upload directory exists
const ensureUploadDir = async () => {
  try {
    await fs.access(UPLOAD_DIR);
  } catch {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
  }
};

// Helper function to save file
const saveFile = async (file, patientId, docType) => {
  await ensureUploadDir();
  
  const timestamp = Date.now();
  const safeFileName = `${patientId}_${docType}_${timestamp}_${file.originalname}`;
  const filePath = path.join(UPLOAD_DIR, safeFileName);
  
  // Convert buffer to file
  await fs.writeFile(filePath, file.buffer);
  
  return {
    filename: safeFileName,
    originalname: file.originalname,
    path: `/uploads/emr-documents/${safeFileName}`,
    size: file.size,
    mimetype: file.mimetype
  };
};

// Helper function to delete file
const deleteFile = async (fileUrl) => {
  try {
    if (fileUrl && fileUrl.filename) {
      // Use the UPLOAD_DIR path directly instead of complex relative path
      const filePath = path.join(UPLOAD_DIR, fileUrl.filename);
      await fs.unlink(filePath);
    }
  } catch (error) {
    console.error('Error deleting file:', error);
  }
};

// Create document with multiple file uploads
export const createDocument = async (req, res) => {
  try {
    const { patient_id, doc_type, uploaded_by, docs_content: frontendDocsContent } = req.body;
    
    // Validate required fields
    if (!patient_id || !doc_type) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID and document type are required'
      });
    }
    
    // Check if patient exists
    const patientCheck = await pool.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );
    
    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }
    
    // Handle file uploads
    const files = req.files;
    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one file is required'
      });
    }
    
    // Process each file
    const uploadedFiles = [];
    for (const file of files) {
      // Validate file type
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({
          success: false,
          message: `Invalid file type: ${file.originalname}. Only JPEG, PNG, GIF images and PDF files are allowed`
        });
      }
      
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: `File too large: ${file.originalname}. Maximum size is 10MB`
        });
      }
      
      const savedFile = await saveFile(file, patient_id, doc_type);
      uploadedFiles.push(savedFile);
    }
    
    // Merge OCR extracted content from frontend with uploaded file information
    let docsContent = uploadedFiles;
    if (frontendDocsContent) {
      try {
        const frontendContent = typeof frontendDocsContent === 'string' 
          ? JSON.parse(frontendDocsContent) 
          : frontendDocsContent;
        
        // Merge frontend OCR data with uploaded file data
        docsContent = uploadedFiles.map((file, index) => {
          const frontendFile = frontendContent[index];
          if (frontendFile) {
            return {
              ...file,
              plainText: frontendFile.plainText || '',
              jsonOutput: frontendFile.jsonOutput || {},
              extractedAt: frontendFile.extractedAt || new Date().toISOString()
            };
          }
          return file;
        });
      } catch (parseError) {
        console.warn('Could not parse frontend docs_content, using uploaded files only:', parseError);
      }
    }
    
    // Insert document record into database
    const result = await pool.query(
      `INSERT INTO emr_documents (patient_id, doc_type, doc_Url, docs_content, uploaded_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [patient_id, doc_type, uploadedFiles[0]?.path || null, JSON.stringify(docsContent), uploaded_by || null]
    );
    
    res.status(201).json({
      success: true,
      message: 'Document created successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error creating document:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating document',
      error: error.message
    });
  }
};

// Get all documents with filters
export const getAllDocuments = async (req, res) => {
  try {
    const { patient_id, doc_type, page = 1, limit = 10 } = req.query;
    
    let query = `
      SELECT d.*, 
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.date_of_birth,
             p.gender,
             c.email_id as patient_email,
             c.phone_number as patient_phone,
             e.first_name as uploaded_by_name,
             e.last_name as uploaded_by_lastname
      FROM emr_documents d
      LEFT JOIN patients p ON d.patient_id = p.patient_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      LEFT JOIN employees e ON d.uploaded_by = e.employee_id
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 1;
    
    if (patient_id) {
      query += ` AND d.patient_id = $${paramCount}`;
      params.push(patient_id);
      paramCount++;
    }
    
    if (doc_type) {
      query += ` AND d.doc_type = $${paramCount}`;
      params.push(doc_type);
      paramCount++;
    }
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` ORDER BY d.uploaded_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    params.push(limit, offset);
    
    const result = await pool.query(query, params);
    
    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) FROM emr_documents d WHERE 1=1`;
    const countParams = [];
    let countParamCount = 1;
    
    if (patient_id) {
      countQuery += ` AND d.patient_id = $${countParamCount}`;
      countParams.push(patient_id);
      countParamCount++;
    }
    
    if (doc_type) {
      countQuery += ` AND d.doc_type = $${countParamCount}`;
      countParams.push(doc_type);
    }
    
    const totalCount = await pool.query(countQuery, countParams);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(parseInt(totalCount.rows[0].count) / limit),
        total_items: parseInt(totalCount.rows[0].count),
        items_per_page: parseInt(limit)
      }
    });
    
  } catch (error) {
    console.error('Error fetching documents:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching documents',
      error: error.message
    });
  }
};

// Get single document by ID
export const getDocumentById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(
      `SELECT d.*, 
              e.first_name as uploaded_by_name,
              e.last_name as uploaded_by_lastname,
              p.first_name as patient_first_name,
              p.last_name as patient_last_name
       FROM emr_documents d
       LEFT JOIN employees e ON d.uploaded_by = e.employee_id
       LEFT JOIN patients p ON d.patient_id = p.patient_id
       WHERE d.doc_id = $1`,
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error fetching document:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching document',
      error: error.message
    });
  }
};

// Update document (add more files or update metadata)
export const updateDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const { doc_type, uploaded_by, docs_content: frontendDocsContent } = req.body;
    
    // Check if document exists
    const existingDoc = await pool.query(
      'SELECT * FROM emr_documents WHERE doc_id = $1',
      [id]
    );
    
    if (existingDoc.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }
    
    let updates = [];
    let params = [];
    let paramCount = 1;
    
    if (doc_type) {
      updates.push(`doc_type = $${paramCount}`);
      params.push(doc_type);
      paramCount++;
    }
    
    if (uploaded_by) {
      updates.push(`uploaded_by = $${paramCount}`);
      params.push(uploaded_by);
      paramCount++;
    }
    
    // Handle new file uploads (if any)
    let currentFiles = existingDoc.rows[0].docs_content ? JSON.parse(existingDoc.rows[0].docs_content) : [];
    if (req.files && req.files.length > 0) {
      const newFiles = [];
      for (const file of req.files) {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
        if (!allowedTypes.includes(file.mimetype)) {
          return res.status(400).json({
            success: false,
            message: `Invalid file type: ${file.originalname}`
          });
        }
        
        const savedFile = await saveFile(file, existingDoc.rows[0].patient_id, doc_type || existingDoc.rows[0].doc_type);
        newFiles.push(savedFile);
      }
      
      // Merge OCR extracted content from frontend with new uploaded files
      let newDocsContent = newFiles;
      if (frontendDocsContent) {
        try {
          const frontendContent = typeof frontendDocsContent === 'string' 
            ? JSON.parse(frontendDocsContent) 
            : frontendDocsContent;
          
          newDocsContent = newFiles.map((file, index) => {
            const frontendFile = frontendContent[index];
            if (frontendFile) {
              return {
                ...file,
                plainText: frontendFile.plainText || '',
                jsonOutput: frontendFile.jsonOutput || {},
                extractedAt: frontendFile.extractedAt || new Date().toISOString()
              };
            }
            return file;
          });
        } catch (parseError) {
          console.warn('Could not parse frontend docs_content, using new files only:', parseError);
        }
      }
      
      // Append new files to existing ones
      currentFiles = [...currentFiles, ...newDocsContent];
      updates.push(`doc_Url = $${paramCount}`);
      updates.push(`docs_content = $${paramCount + 1}`);
      params.push(newFiles[0]?.path || null, JSON.stringify(currentFiles));
      paramCount += 2;
    }
    
    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }
    
    params.push(id);
    
    const result = await pool.query(
      `UPDATE emr_documents 
       SET ${updates.join(', ')}
       WHERE doc_id = $${paramCount}
       RETURNING *`,
      params
    );
    
    res.status(200).json({
      success: true,
      message: 'Document updated successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error updating document:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating document',
      error: error.message
    });
  }
};

// Delete document (and associated files)
export const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get document details before deletion
    const document = await pool.query(
      'SELECT * FROM emr_documents WHERE doc_id = $1',
      [id]
    );
    
    if (document.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }
    
    // Delete associated files from storage
    const files = document.rows[0].docs_content ? JSON.parse(document.rows[0].docs_content) : [];
    if (files && Array.isArray(files)) {
      for (const file of files) {
        await deleteFile(file);
      }
    }
    
    // Delete from database
    await pool.query(
      'DELETE FROM emr_documents WHERE doc_id = $1',
      [id]
    );
    
    res.status(200).json({
      success: true,
      message: 'Document deleted successfully'
    });
    
  } catch (error) {
    console.error('Error deleting document:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting document',
      error: error.message
    });
  }
};

// Delete specific file from document
export const deleteDocumentFile = async (req, res) => {
  try {
    const { id } = req.params;
    const { file_index } = req.body; // Index of file to delete in the array
    
    // Get document details
    const document = await pool.query(
      'SELECT * FROM emr_documents WHERE doc_id = $1',
      [id]
    );
    
    if (document.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Document not found'
      });
    }
    
    const files = document.rows[0].docs_content ? JSON.parse(document.rows[0].docs_content) : [];
    if (!files || !Array.isArray(files) || file_index >= files.length) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file index'
      });
    }
    
    // Delete the file from storage
    const fileToDelete = files[file_index];
    await deleteFile(fileToDelete);
    
    // Remove file from array
    files.splice(file_index, 1);
    
    // Update database
    const result = await pool.query(
      'UPDATE emr_documents SET doc_Url = $1, docs_content = $2 WHERE doc_id = $3 RETURNING *',
      [files[0]?.path || null, JSON.stringify(files), id]
    );
    
    res.status(200).json({
      success: true,
      message: 'File deleted successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting file',
      error: error.message
    });
  }
};

// Get all documents by patient ID
export const getDocumentsByPatientId = async (req, res) => {
  try {
    // Get patient_id from URL params or request body
    const patient_id = req.params.patient_id || req.body?.patient_id;
    
    // Validate patient_id
    if (!patient_id) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID is required'
      });
    }
    
    // Check if patient exists
    const patientCheck = await pool.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );
    
    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }
    
    // Fetch all documents for the patient
    const result = await pool.query(
      `SELECT d.*, 
              p.first_name as patient_first_name,
              p.last_name as patient_last_name,
              p.date_of_birth,
              p.gender,
              c.email_id as patient_email,
              c.phone_number as patient_phone,
              e.first_name as uploaded_by_name,
              e.last_name as uploaded_by_lastname
       FROM emr_documents d
       LEFT JOIN patients p ON d.patient_id = p.patient_id
       LEFT JOIN communication c ON p.contact_id = c.contact_id
       LEFT JOIN employees e ON d.uploaded_by = e.employee_id
       WHERE d.patient_id = $1
       ORDER BY d.uploaded_at DESC`,
      [patient_id]
    );
    
    res.status(200).json({
      success: true,
      message: 'Documents retrieved successfully',
      data: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching documents by patient ID:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching documents',
      error: error.message
    });
  }
};