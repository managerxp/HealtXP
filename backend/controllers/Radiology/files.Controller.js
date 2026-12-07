import pool from '../../config/database.js';
import axios from 'axios';
import FormData from 'form-data';

// Orthanc PACS Configuration
const ORTHANC_CONFIG = {
  baseUrl: process.env.ORTHANC_URL || 'http://localhost:8042',
  username: process.env.ORTHANC_USERNAME,
  password: process.env.ORTHANC_PASSWORD,
  timeout: 30000
};

// Create axios instance for Orthanc
const getOrthancApi = () => {
  const config = {
    baseURL: ORTHANC_CONFIG.baseUrl,
    timeout: ORTHANC_CONFIG.timeout,
    headers: {
      'Accept': 'application/json'
    }
  };
  
  if (ORTHANC_CONFIG.username && ORTHANC_CONFIG.password) {
    config.auth = {
      username: ORTHANC_CONFIG.username,
      password: ORTHANC_CONFIG.password
    };
  }
  
  return axios.create(config);
};

// Helper function to check Orthanc connection
const checkOrthancConnection = async () => {
  try {
    const orthancApi = getOrthancApi();
    const response = await orthancApi.get('/system');
    console.log('✅ Orthanc connection successful. Version:', response.data.Version);
    console.log('Authentication:', response.data.AuthenticationEnabled ? 'Enabled' : 'Disabled');
    return true;
  } catch (error) {
    console.error('❌ Orthanc connection failed:', error.message);
    return false;
  }
};

// Helper function to upload DICOM to Orthanc using direct POST
const uploadToOrthanc = async (fileBuffer, fileName) => {
  try {
    console.log('📤 Uploading to Orthanc...');
    console.log('File:', fileName);
    console.log('Size:', (fileBuffer.length / 1024).toFixed(2), 'KB');
    
    const orthancApi = getOrthancApi();
    
    // Method 1: Using buffer directly with proper headers
    const response = await orthancApi.post('/instances', fileBuffer, {
      headers: {
        'Content-Type': 'application/dicom',
        'Accept': 'application/json'
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });

    console.log('✅ Orthanc upload response status:', response.status);
    console.log('Response headers:', response.headers);
    console.log('Response data type:', typeof response.data);
    console.log('Response data:', response.data);
    
    // Handle response - it might be a string or object
    let responseData = response.data;
    
    // If response is a string, try to parse it
    if (typeof responseData === 'string') {
      if (responseData === '') {
        // Empty response - we need to find the instance ID another way
        console.log('Empty response received, will try to find the latest instance');
        
        // Get the list of all instances and take the latest one
        const instancesResponse = await orthancApi.get('/instances');
        const instances = instancesResponse.data;
        
        if (instances && instances.length > 0) {
          const latestInstanceId = instances[instances.length - 1];
          console.log('Latest instance ID from list:', latestInstanceId);
          
          // Get instance details
          const instanceDetails = await orthancApi.get(`/instances/${latestInstanceId}`);
          const instanceData = instanceDetails.data;
          
          return {
            success: true,
            orthancInstanceId: latestInstanceId,
            orthancStudyId: instanceData.ParentStudy,
            orthancSeriesId: instanceData.ParentSeries
          };
        } else {
          throw new Error('No instances found in Orthanc after upload');
        }
      } else {
        try {
          responseData = JSON.parse(responseData);
        } catch (e) {
          console.log('Response is not JSON:', responseData);
        }
      }
    }
    
    // If we have JSON response
    if (responseData && typeof responseData === 'object') {
      const instanceId = responseData.ID || responseData.id;
      const studyId = responseData.ParentStudy || responseData.parentStudy;
      const seriesId = responseData.ParentSeries || responseData.parentSeries;
      
      if (!instanceId) {
        throw new Error(`Orthanc did not return a valid instance ID. Response: ${JSON.stringify(responseData)}`);
      }
      
      console.log('📦 Upload successful!');
      console.log('Instance ID:', instanceId);
      console.log('Study ID:', studyId);
      
      return {
        success: true,
        orthancInstanceId: instanceId,
        orthancStudyId: studyId,
        orthancSeriesId: seriesId
      };
    }
    
    throw new Error(`Unexpected response from Orthanc: ${JSON.stringify(responseData)}`);
    
  } catch (error) {
    console.error('❌ Orthanc upload failed:', error.message);
    if (error.response) {
      console.error('Response status:', error.response.status);
      console.error('Response data:', error.response.data);
    }
    throw new Error(`Failed to upload to PACS: ${error.message}`);
  }
};

// Alternative upload method using FormData (if the above doesn't work)
const uploadToOrthancWithFormData = async (fileBuffer, fileName) => {
  try {
    console.log('📤 Uploading to Orthanc with FormData...');
    
    const orthancApi = getOrthancApi();
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: fileName,
      contentType: 'application/dicom'
    });

    const response = await orthancApi.post('/instances', formData, {
      headers: {
        ...formData.getHeaders(),
        'Accept': 'application/json'
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });

    console.log('FormData upload response:', response.status);
    console.log('Response data:', response.data);
    
    let responseData = response.data;
    if (typeof responseData === 'string' && responseData !== '') {
      try {
        responseData = JSON.parse(responseData);
      } catch (e) {
        console.log('Could not parse response as JSON');
      }
    }
    
    if (responseData && typeof responseData === 'object') {
      const instanceId = responseData.ID || responseData.id;
      if (instanceId) {
        return {
          success: true,
          orthancInstanceId: instanceId,
          orthancStudyId: responseData.ParentStudy,
          orthancSeriesId: responseData.ParentSeries
        };
      }
    }
    
    // If no instance ID in response, try to get latest instance
    const instancesResponse = await orthancApi.get('/instances');
    const instances = instancesResponse.data;
    if (instances && instances.length > 0) {
      const latestInstanceId = instances[instances.length - 1];
      const instanceDetails = await orthancApi.get(`/instances/${latestInstanceId}`);
      
      return {
        success: true,
        orthancInstanceId: latestInstanceId,
        orthancStudyId: instanceDetails.data.ParentStudy,
        orthancSeriesId: instanceDetails.data.ParentSeries
      };
    }
    
    throw new Error('Could not get instance ID from Orthanc');
  } catch (error) {
    console.error('FormData upload failed:', error.message);
    throw error;
  }
};

// Helper function to get DICOM tags from Orthanc
const getDicomTags = async (instanceId) => {
  try {
    if (!instanceId) return null;
    const orthancApi = getOrthancApi();
    const response = await orthancApi.get(`/instances/${instanceId}/tags`);
    return response.data;
  } catch (error) {
    console.error('Error fetching DICOM tags:', error.message);
    return null;
  }
};

// Upload DICOM file to Orthanc PACS
export const uploadDicomToPacs = async (req, res) => {
  try {
    const { order_id, created_by } = req.body;
    const file = req.file;
    
    console.log('📥 Upload request received:', { order_id, created_by, hasFile: !!file });
    
    if (!file) {
      return res.status(400).json({
        success: false,
        message: 'No DICOM file uploaded'
      });
    }
    
    if (!order_id) {
      return res.status(400).json({
        success: false,
        message: 'Order ID is required'
      });
    }
    
    // Check Orthanc connection
    const orthancConnected = await checkOrthancConnection();
    if (!orthancConnected) {
      return res.status(503).json({
        success: false,
        message: 'PACS server is not accessible'
      });
    }
    
    // Validate created_by
    let createdByInt = null;
    if (created_by && created_by !== 'undefined' && created_by !== 'null' && created_by !== '') {
      createdByInt = parseInt(created_by);
      if (isNaN(createdByInt)) createdByInt = null;
    }
    
    // Check if order exists
    const orderCheck = await pool.query(
      'SELECT order_id FROM radiology_orders WHERE order_id = $1',
      [parseInt(order_id)]
    );
    
    if (orderCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology order not found'
      });
    }
    
    // Try to upload with direct buffer first
    let uploadResult;
    try {
      uploadResult = await uploadToOrthanc(file.buffer, file.originalname);
    } catch (directError) {
      console.log('Direct upload failed, trying with FormData...');
      try {
        uploadResult = await uploadToOrthancWithFormData(file.buffer, file.originalname);
      } catch (formDataError) {
        throw new Error(`Both upload methods failed: ${directError.message}, ${formDataError.message}`);
      }
    }
    
    console.log('✅ Upload result:', uploadResult);
    
    // Get DICOM tags
    let dicomTags = null;
    let studyDate = null;
    let studyInstanceUID = null;
    let modality = null;
    
    if (uploadResult.orthancInstanceId) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      try {
        dicomTags = await getDicomTags(uploadResult.orthancInstanceId);
        
        if (dicomTags) {
          if (dicomTags['0008,0020']) {
            const dateStr = dicomTags['0008,0020'].Value;
            if (dateStr && dateStr.length >= 8) {
              const year = dateStr.substring(0, 4);
              const month = dateStr.substring(4, 6);
              const day = dateStr.substring(6, 8);
              studyDate = new Date(`${year}-${month}-${day}`);
            }
          }
          
          if (dicomTags['0020,000d']) {
            studyInstanceUID = dicomTags['0020,000d'].Value;
          }
          
          if (dicomTags['0008,0060']) {
            modality = dicomTags['0008,0060'].Value;
          }
        }
      } catch (tagError) {
        console.error('Error extracting DICOM tags:', tagError.message);
      }
    }
    
    // Insert into database
    const query = `
      INSERT INTO radiology_files (
        order_id,
        modality,
        study_date,
        study_instance_uid,
        orthanc_study_id,
        orthnanc_instance_id,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    
    const values = [
      parseInt(order_id),
      modality || null,
      studyDate,
      studyInstanceUID || null,
      uploadResult.orthancStudyId,
      uploadResult.orthancInstanceId,
      createdByInt
    ];
    
    console.log('💾 Saving to database:', {
      order_id: values[0],
      orthanc_study_id: values[4],
      orthnanc_instance_id: values[5]
    });
    
    const result = await pool.query(query, values);
    
    // Update radiology order status to 'IN PROGRESS'
    try {
      await pool.query(
        'UPDATE radiology_orders SET order_status = $1, updated_date = CURRENT_TIMESTAMP, updated_by = $2 WHERE order_id = $3',
        ['IN PROGRESS', createdByInt, parseInt(order_id)]
      );
      console.log('✅ Radiology order status updated to IN PROGRESS for order_id:', order_id);
    } catch (updateError) {
      console.error('⚠️ Warning: Failed to update radiology order status:', updateError.message);
    }
    
    res.status(201).json({
      success: true,
      message: 'DICOM file uploaded to PACS successfully',
      data: {
        ...result.rows[0],
        orthanc_study_url: uploadResult.orthancStudyId ? 
          `${ORTHANC_CONFIG.baseUrl}/studies/${uploadResult.orthancStudyId}` : null,
        orthanc_instance_url: uploadResult.orthancInstanceId ? 
          `${ORTHANC_CONFIG.baseUrl}/instances/${uploadResult.orthancInstanceId}` : null,
        dicom_viewer_url: uploadResult.orthancStudyId ?
          `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${uploadResult.orthancStudyId}` : null
      }
    });
  } catch (error) {
    console.error('❌ Error in uploadDicomToPacs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload DICOM file',
      error: error.message
    });
  }
};

// Get all radiology files
export const getAllRadiologyFiles = async (req, res) => {
  try {
    const { order_id, modality, page = 1, limit = 20, hospital_id } = req.query;  // Added hospital_id
    
    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }
    
    let query = `
      SELECT 
        rf.*,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
        ri.interpretation_id,
        ri.interpretation as interpretation_data,
        ri.status as interpretation_status,
        ri.emp_sign as interpretation_sign,
        ri.verified_at as interpretation_verified_at,
        ri.issued_at as interpretation_issued_at,
        CONCAT(v.first_name, ' ', v.last_name) as interpretation_verified_by_name,
        CONCAT(iss.first_name, ' ', iss.last_name) as interpretation_issued_by_name
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN employees e ON rf.created_by = e.employee_id
      LEFT JOIN LATERAL (
        SELECT interpretation_id, interpretation, status, emp_sign, verified_at, issued_at, verified_by, issued_by
        FROM radiology_interpretation
        WHERE file_id = rf.file_id OR order_id = rf.order_id
        ORDER BY interpretation_id DESC
        LIMIT 1
      ) ri ON TRUE
      LEFT JOIN employees v ON ri.verified_by = v.employee_id
      LEFT JOIN employees iss ON ri.issued_by = iss.employee_id
      WHERE ro.hospital_id = $1  -- Added hospital_id filter
        AND rf.is_approved = FALSE 
        AND rf.is_rejected = FALSE
    `;
    
    const values = [hospital_id];
    let valueCounter = 2;
    
    if (order_id) {
      query += ` AND rf.order_id = $${valueCounter}`;
      values.push(parseInt(order_id));
      valueCounter++;
    }
    
    if (modality) {
      query += ` AND rf.modality ILIKE $${valueCounter}`;
      values.push(`%${modality}%`);
      valueCounter++;
    }
    
    query += ` ORDER BY rf.file_id DESC`;
    
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueCounter} OFFSET $${valueCounter + 1}`;
    values.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, values);
    
    let countQuery = `
      SELECT COUNT(*) 
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      WHERE ro.hospital_id = $1
    `;
    const countValues = [hospital_id];
    let countCounter = 2;
    
    if (order_id) {
      countQuery += ` AND rf.order_id = $${countCounter}`;
      countValues.push(parseInt(order_id));
      countCounter++;
    }
    
    if (modality) {
      countQuery += ` AND rf.modality ILIKE $${countCounter}`;
      countValues.push(`%${modality}%`);
      countCounter++;
    }
    
    const countResult = await pool.query(countQuery, countValues);
    const totalCount = parseInt(countResult.rows[0].count);
    
    const enrichedData = result.rows.map(file => ({
      ...file,
      orthanc_study_url: file.orthanc_study_id ? 
        `${ORTHANC_CONFIG.baseUrl}/studies/${file.orthanc_study_id}` : null,
      orthanc_instance_url: file.orthnanc_instance_id ? 
        `${ORTHANC_CONFIG.baseUrl}/instances/${file.orthnanc_instance_id}` : null,
      dicom_viewer_url: file.orthanc_study_id ?
        `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${file.orthanc_study_id}` : null
    }));
    
    res.status(200).json({
      success: true,
      data: enrichedData,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
        itemsPerPage: parseInt(limit)
      },
      hospital_id: hospital_id  // Added hospital_id to response
    });
  } catch (error) {
    console.error('Error in getAllRadiologyFiles:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get radiology file by ID
export const getRadiologyFileById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        rf.*,
        ro.radiology_name,
        ro.modality as order_modality,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
        ri.interpretation_id,
        ri.interpretation as interpretation_data,
        ri.status as interpretation_status,
        ri.emp_sign as interpretation_sign,
        ri.verified_at as interpretation_verified_at,
        ri.issued_at as interpretation_issued_at,
        CONCAT(v.first_name, ' ', v.last_name) as interpretation_verified_by_name,
        CONCAT(iss.first_name, ' ', iss.last_name) as interpretation_issued_by_name
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN employees e ON rf.created_by = e.employee_id
      LEFT JOIN LATERAL (
        SELECT interpretation_id, interpretation, status, emp_sign, verified_at, issued_at, verified_by, issued_by
        FROM radiology_interpretation
        WHERE file_id = rf.file_id OR order_id = rf.order_id
        ORDER BY interpretation_id DESC
        LIMIT 1
      ) ri ON TRUE
      LEFT JOIN employees v ON ri.verified_by = v.employee_id
      LEFT JOIN employees iss ON ri.issued_by = iss.employee_id
      WHERE rf.file_id = $1
    `;
    
    const result = await pool.query(query, [parseInt(id)]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = result.rows[0];
    
    let dicomTags = null;
    if (file.orthnanc_instance_id) {
      try {
        dicomTags = await getDicomTags(file.orthnanc_instance_id);
      } catch (error) {
        console.error('Error fetching DICOM tags:', error.message);
      }
    }
    
    res.status(200).json({
      success: true,
      data: {
        ...file,
        orthanc_study_url: file.orthanc_study_id ? 
          `${ORTHANC_CONFIG.baseUrl}/studies/${file.orthanc_study_id}` : null,
        orthanc_instance_url: file.orthnanc_instance_id ? 
          `${ORTHANC_CONFIG.baseUrl}/instances/${file.orthnanc_instance_id}` : null,
        dicom_viewer_url: file.orthanc_study_id ?
          `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${file.orthanc_study_id}` : null,
        dicom_tags: dicomTags
      }
    });
  } catch (error) {
    console.error('Error in getRadiologyFileById:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get DICOM image preview
// Enhanced getDicomPreview function
export const getDicomPreview = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID is a number
    const fileId = parseInt(id);
    if (isNaN(fileId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID'
      });
    }
    
    console.log('Fetching preview for file ID:', fileId);
    
    const fileQuery = await pool.query(
      'SELECT orthnanc_instance_id, orthanc_study_id, modality FROM radiology_files WHERE file_id = $1',
      [fileId]
    );
    
    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = fileQuery.rows[0];
    
    if (!file.orthnanc_instance_id) {
      return res.status(404).json({
        success: false,
        message: 'No DICOM instance found in PACS'
      });
    }
    
    console.log('Orthanc Instance ID:', file.orthnanc_instance_id);
    
    const orthancApi = getOrthancApi();
    
    // Try multiple preview endpoints
    const previewUrls = [
      `/instances/${file.orthnanc_instance_id}/preview`,
      `/instances/${file.orthnanc_instance_id}/rendered`,
      `/instances/${file.orthnanc_instance_id}/preview?quality=100`
    ];
    
    let previewData = null;
    let success = false;
    
    for (const url of previewUrls) {
      try {
        console.log('Trying URL:', url);
        const response = await orthancApi.get(url, {
          responseType: 'arraybuffer',
          timeout: 10000
        });
        
        if (response.data && response.data.length > 0) {
          previewData = response.data;
          success = true;
          console.log('Success with URL:', url);
          break;
        }
      } catch (err) {
        console.log(`Failed with ${url}:`, err.message);
      }
    }
    
    if (!success || !previewData) {
      // If no preview, try to get the DICOM file and convert (fallback)
      try {
        console.log('Trying to get DICOM file as fallback...');
        const response = await orthancApi.get(`/instances/${file.orthnanc_instance_id}/file`, {
          responseType: 'arraybuffer'
        });
        
        // Return a placeholder image with DICOM info
        const svgPlaceholder = `
          <svg width="400" height="300" xmlns="http://www.w3.org/2000/svg">
            <rect width="400" height="300" fill="#f0f0f0"/>
            <text x="200" y="150" font-family="Arial" font-size="16" fill="#333" text-anchor="middle">
              DICOM Image
            </text>
            <text x="200" y="180" font-family="Arial" font-size="12" fill="#666" text-anchor="middle">
              Modality: ${file.modality || 'Unknown'}
            </text>
            <text x="200" y="200" font-family="Arial" font-size="12" fill="#666" text-anchor="middle">
              Instance ID: ${file.orthnanc_instance_id.substring(0, 20)}...
            </text>
            <text x="200" y="230" font-family="Arial" font-size="12" fill="#999" text-anchor="middle">
              Click "Open in Orthanc" to view
            </text>
          </svg>
        `;
        
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(svgPlaceholder);
        return;
        
      } catch (dicomError) {
        console.error('Failed to get DICOM file:', dicomError.message);
        throw new Error('No preview available');
      }
    }
    
    // Determine content type from response or default to PNG
    let contentType = 'image/png';
    const signature = previewData.slice(0, 8);
    
    // Check for PNG signature
    if (signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4E && signature[3] === 0x47) {
      contentType = 'image/png';
    }
    // Check for JPEG signature
    else if (signature[0] === 0xFF && signature[1] === 0xD8) {
      contentType = 'image/jpeg';
    }
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.send(previewData);
    
  } catch (error) {
    console.error('Error in getDicomPreview:', error);
    
    // Return a fallback SVG image
    const fallbackSvg = `
      <svg width="500" height="400" xmlns="http://www.w3.org/2000/svg">
        <rect width="500" height="400" fill="#f8f9fa"/>
        <rect x="50" y="50" width="400" height="300" fill="#e9ecef" rx="10"/>
        <text x="250" y="180" font-family="Arial" font-size="18" fill="#6c757d" text-anchor="middle">
          ⚠️ Preview Not Available
        </text>
        <text x="250" y="220" font-family="Arial" font-size="14" fill="#6c757d" text-anchor="middle">
          The DICOM image preview could not be generated
        </text>
        <text x="250" y="250" font-family="Arial" font-size="12" fill="#adb5bd" text-anchor="middle">
          Use the "Open in Orthanc" button to view the image
        </text>
      </svg>
    `;
    
    res.setHeader('Content-Type', 'image/svg+xml');
    res.status(200).send(fallbackSvg);
  }
};

// Get DICOM file
export const getDicomFile = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID is a number
    const fileId = parseInt(id);
    if (isNaN(fileId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID'
      });
    }
    
    console.log('Fetching DICOM file for ID:', fileId);
    
    const fileQuery = await pool.query(
      'SELECT orthnanc_instance_id FROM radiology_files WHERE file_id = $1',
      [fileId]
    );
    
    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = fileQuery.rows[0];
    
    if (!file.orthnanc_instance_id) {
      return res.status(404).json({
        success: false,
        message: 'No DICOM instance found in PACS'
      });
    }
    
    const orthancApi = getOrthancApi();
    const response = await orthancApi.get(
      `/instances/${file.orthnanc_instance_id}/file`,
      {
        responseType: 'stream'
      }
    );
    
    res.setHeader('Content-Type', 'application/dicom');
    res.setHeader('Content-Disposition', `attachment; filename="dicom-${fileId}.dcm"`);
    response.data.pipe(res);
  } catch (error) {
    console.error('Error in getDicomFile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get DICOM file',
      error: error.message
    });
  }
};

// Get study details
export const getStudyDetails = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ID is a number
    const fileId = parseInt(id);
    if (isNaN(fileId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid file ID'
      });
    }
    
    console.log('Getting study details for file ID:', fileId);
    
    const fileQuery = await pool.query(
      'SELECT orthanc_study_id FROM radiology_files WHERE file_id = $1',
      [fileId]
    );
    
    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = fileQuery.rows[0];
    
    if (!file.orthanc_study_id) {
      return res.status(404).json({
        success: false,
        message: 'No study found in PACS'
      });
    }
    
    const orthancApi = getOrthancApi();
    const studyResponse = await orthancApi.get(`/studies/${file.orthanc_study_id}`);
    const instancesResponse = await orthancApi.get(`/studies/${file.orthanc_study_id}/instances`);
    
    res.status(200).json({
      success: true,
      data: {
        study_details: studyResponse.data,
        instances: instancesResponse.data,
        viewer_url: `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${file.orthanc_study_id}`
      }
    });
  } catch (error) {
    console.error('Error in getStudyDetails:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};;

// Delete radiology file
export const deleteRadiologyFile = async (req, res) => {
  try {
    const { id } = req.params;
    
    const fileQuery = await pool.query(
      'SELECT orthnanc_instance_id, orthanc_study_id FROM radiology_files WHERE file_id = $1',
      [parseInt(id)]
    );
    
    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = fileQuery.rows[0];
    
    if (file.orthnanc_instance_id) {
      try {
        const orthancApi = getOrthancApi();
        await orthancApi.delete(`/instances/${file.orthnanc_instance_id}`);
      } catch (error) {
        console.error('Error deleting from Orthanc:', error.message);
      }
    }
    
    const deleteQuery = 'DELETE FROM radiology_files WHERE file_id = $1 RETURNING *';
    const result = await pool.query(deleteQuery, [parseInt(id)]);
    
    res.status(200).json({
      success: true,
      message: 'Radiology file deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error in deleteRadiologyFile:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get statistics
export const getFileStatistics = async (req, res) => {
  try {
    const { hospital_id } = req.query;  // Added hospital_id from query params
    
    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }
    
    const query = `
      SELECT 
        COUNT(*) as total_files,
        COUNT(DISTINCT rf.order_id) as total_orders,
        COUNT(DISTINCT rf.orthanc_study_id) as total_studies,
        COUNT(CASE WHEN rf.orthnanc_instance_id IS NOT NULL THEN 1 END) as stored_in_pacs,
        COUNT(DISTINCT rf.modality) as unique_modalities
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      WHERE ro.hospital_id = $1  -- Added hospital_id filter
    `;
    
    const result = await pool.query(query, [hospital_id]);
    
    const modalityQuery = `
      SELECT 
        rf.modality,
        COUNT(*) as count
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      WHERE rf.modality IS NOT NULL
        AND ro.hospital_id = $1  -- Added hospital_id filter
      GROUP BY rf.modality
      ORDER BY count DESC
    `;
    
    const modalityResult = await pool.query(modalityQuery, [hospital_id]);
    
    res.status(200).json({
      success: true,
      data: {
        statistics: result.rows[0],
        modality_distribution: modalityResult.rows
      },
      hospital_id: hospital_id  // Added hospital_id to response
    });
  } catch (error) {
    console.error('Error in getFileStatistics:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

export const getStudyInstances = async (req, res) => {
  try {
    const { id } = req.params;
    
    const fileQuery = await pool.query(
      'SELECT orthanc_study_id FROM radiology_files WHERE file_id = $1',
      [parseInt(id)]
    );
    
    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }
    
    const file = fileQuery.rows[0];
    
    if (!file.orthanc_study_id) {
      return res.status(404).json({
        success: false,
        message: 'No study found in PACS'
      });
    }
    
    const orthancApi = getOrthancApi();
    const instancesResponse = await orthancApi.get(`/studies/${file.orthanc_study_id}/instances`);
    
    res.status(200).json({
      success: true,
      data: {
        instances: instancesResponse.data,
        study_id: file.orthanc_study_id
      }
    });
    
  } catch (error) {
    console.error('Error in getStudyInstances:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get study instances',
      error: error.message
    });
  }
};

// Add/Update interpretation note by file ID
export const updateInterpretationNoteByFileId = async (req, res) => {
  try {
    const { file_id } = req.params;
    const { interpretation_report } = req.body;

    const parsedFileId = parseInt(file_id);
    if (isNaN(parsedFileId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid file ID is required'
      });
    }

    if (interpretation_report === undefined || interpretation_report === null) {
      return res.status(400).json({
        success: false,
        message: 'interpretation_report is required'
      });
    }

    let reportPayload = interpretation_report;
    if (typeof interpretation_report === 'string') {
      try {
        reportPayload = JSON.parse(interpretation_report);
      } catch (error) {
        reportPayload = { note: interpretation_report };
      }
    }

    const jsonPayload = JSON.stringify(reportPayload);

    const updateQuery = `
      UPDATE radiology_files
      SET interpretation_report = $1
      WHERE file_id = $2
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [jsonPayload, parsedFileId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Interpretation note updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error in updateInterpretationNoteByFileId:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update interpretation note',
      error: error.message
    });
  }
};

// Verify/Approve radiology file
export const verifyRadiologyFile = async (req, res) => {
  try {
    const { file_id } = req.params;
    const { verified_by } = req.body;

    console.log('📋 Verify request received for file_id:', file_id, 'verified_by:', verified_by);

    if (!file_id) {
      return res.status(400).json({
        success: false,
        message: 'File ID is required'
      });
    }

    // Get the radiology file with its order_id
    const fileQuery = await pool.query(
      'SELECT file_id, order_id, is_approved FROM radiology_files WHERE file_id = $1',
      [parseInt(file_id)]
    );

    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }

    const radiologyFile = fileQuery.rows[0];
    const orderId = radiologyFile.order_id;

    // Update radiology file status to approved
    const updateFileQuery = `
      UPDATE radiology_files 
      SET is_approved = TRUE, is_rejected = FALSE
      WHERE file_id = $1
      RETURNING *
    `;

    const fileResult = await pool.query(updateFileQuery, [parseInt(file_id)]);

    // Update radiology order status to 'COMPLETED'
    const updateOrderQuery = `
      UPDATE radiology_orders 
      SET order_status = $1, updated_date = CURRENT_TIMESTAMP, updated_by = $2
      WHERE order_id = $3
      RETURNING *
    `;

    const orderResult = await pool.query(updateOrderQuery, [
      'COMPLETED',
      verified_by ? parseInt(verified_by) : null,
      orderId
    ]);

    console.log('✅ Radiology file verified successfully for order_id:', orderId);

    res.status(200).json({
      success: true,
      message: 'Radiology file verified and approved successfully',
      data: {
        file: fileResult.rows[0],
        order: orderResult.rows[0]
      }
    });
  } catch (error) {
    console.error('❌ Error in verifyRadiologyFile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify radiology file',
      error: error.message
    });
  }
};

// Reject radiology file
export const rejectRadiologyFile = async (req, res) => {
  try {
    const { file_id } = req.params;
    const { rejection_reason, rejected_by } = req.body;

    console.log('❌ Reject request received for file_id:', file_id, 'rejected_by:', rejected_by);

    if (!file_id) {
      return res.status(400).json({
        success: false,
        message: 'File ID is required'
      });
    }

    if (!rejection_reason) {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required'
      });
    }

    // Get the radiology file with its order_id
    const fileQuery = await pool.query(
      'SELECT file_id, order_id, is_rejected FROM radiology_files WHERE file_id = $1',
      [parseInt(file_id)]
    );

    if (fileQuery.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Radiology file not found'
      });
    }

    const radiologyFile = fileQuery.rows[0];
    const orderId = radiologyFile.order_id;

    // Update radiology file status to rejected
    const updateFileQuery = `
      UPDATE radiology_files 
      SET is_rejected = TRUE, is_approved = FALSE, rejection_reason = $1
      WHERE file_id = $2
      RETURNING *
    `;

    const fileResult = await pool.query(updateFileQuery, [rejection_reason, parseInt(file_id)]);

    // Update radiology order status back to 'ORDERED'
    const updateOrderQuery = `
      UPDATE radiology_orders 
      SET order_status = $1, updated_date = CURRENT_TIMESTAMP, updated_by = $2
      WHERE order_id = $3
      RETURNING *
    `;

    const orderResult = await pool.query(updateOrderQuery, [
      'ORDERED',
      rejected_by ? parseInt(rejected_by) : null,
      orderId
    ]);

    console.log('✅ Radiology file rejected for order_id:', orderId, 'Reason:', rejection_reason);

    res.status(200).json({
      success: true,
      message: 'Radiology file rejected successfully',
      data: {
        file: fileResult.rows[0],
        order: orderResult.rows[0]
      }
    });
  } catch (error) {
    console.error('❌ Error in rejectRadiologyFile:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject radiology file',
      error: error.message
    });
  }
};

//get Verified files
export const getVerifiedRadiologyFiles = async (req, res) => {
  try {
    const { order_id, modality, patient_id, page = 1, limit = 20, hospital_id } = req.query;  // Added hospital_id and patient_id
    
    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }
    
    let query = `
      SELECT 
        rf.*,
        ro.patient_id,
        p.umr_no,
        p.umr_no as uhid,
        p.gender,
        p.date_of_birth,
        p.age,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
        ri.interpretation_id,
        ri.interpretation as interpretation_data,
        ri.status as interpretation_status,
        ri.emp_sign as interpretation_sign,
        ri.verified_at as interpretation_verified_at,
        ri.issued_at as interpretation_issued_at,
        CONCAT(v.first_name, ' ', v.last_name) as interpretation_verified_by_name,
        CONCAT(iss.first_name, ' ', iss.last_name) as interpretation_issued_by_name
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      LEFT JOIN employees e ON rf.created_by = e.employee_id
      LEFT JOIN LATERAL (
        SELECT interpretation_id, interpretation, status, emp_sign, verified_at, issued_at, verified_by, issued_by
        FROM radiology_interpretation
        WHERE file_id = rf.file_id OR order_id = rf.order_id
        ORDER BY interpretation_id DESC
        LIMIT 1
      ) ri ON TRUE
      LEFT JOIN employees v ON ri.verified_by = v.employee_id
      LEFT JOIN employees iss ON ri.issued_by = iss.employee_id
      WHERE ro.hospital_id = $1
        AND rf.is_approved = TRUE 
        AND rf.is_rejected = FALSE
    `;
    
    const values = [hospital_id];
    let valueCounter = 2;
    
    if (order_id) {
      query += ` AND rf.order_id = $${valueCounter}`;
      values.push(parseInt(order_id));
      valueCounter++;
    }

    if (patient_id) {
      const isNum = !isNaN(parseInt(patient_id)) && !isNaN(Number(patient_id));
      if (isNum) {
        query += ` AND (ro.patient_id = $${valueCounter} OR p.umr_no ILIKE $${valueCounter + 1})`;
        values.push(parseInt(patient_id), `%${patient_id}%`);
        valueCounter += 2;
      } else {
        query += ` AND p.umr_no ILIKE $${valueCounter}`;
        values.push(`%${patient_id}%`);
        valueCounter++;
      }
    }
    
    if (modality) {
      query += ` AND rf.modality ILIKE $${valueCounter}`;
      values.push(`%${modality}%`);
      valueCounter++;
    }
    
    query += ` ORDER BY rf.file_id DESC`;
    
    const offset = (page - 1) * limit;
    query += ` LIMIT $${valueCounter} OFFSET $${valueCounter + 1}`;
    values.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, values);
    
    let countQuery = `
      SELECT COUNT(*) 
      FROM radiology_files rf
      LEFT JOIN radiology_orders ro ON rf.order_id = ro.order_id
      LEFT JOIN patients p ON ro.patient_id = p.patient_id
      WHERE ro.hospital_id = $1
        AND rf.is_approved = TRUE 
        AND rf.is_rejected = FALSE
    `;
    const countValues = [hospital_id];
    let countCounter = 2;
    
    if (order_id) {
      countQuery += ` AND rf.order_id = $${countCounter}`;
      countValues.push(parseInt(order_id));
      countCounter++;
    }

    if (patient_id) {
      const isNum = !isNaN(parseInt(patient_id)) && !isNaN(Number(patient_id));
      if (isNum) {
        countQuery += ` AND (ro.patient_id = $${countCounter} OR p.umr_no ILIKE $${countCounter + 1})`;
        countValues.push(parseInt(patient_id), `%${patient_id}%`);
        countCounter += 2;
      } else {
        countQuery += ` AND p.umr_no ILIKE $${countCounter}`;
        countValues.push(`%${patient_id}%`);
        countCounter++;
      }
    }
    
    if (modality) {
      countQuery += ` AND rf.modality ILIKE $${countCounter}`;
      countValues.push(`%${modality}%`);
      countCounter++;
    }
    
    const countResult = await pool.query(countQuery, countValues);
    const totalCount = parseInt(countResult.rows[0].count);
    
    const enrichedData = result.rows.map(file => ({
      ...file,
      orthanc_study_url: file.orthanc_study_id ? 
        `${ORTHANC_CONFIG.baseUrl}/studies/${file.orthanc_study_id}` : null,
      orthanc_instance_url: file.orthnanc_instance_id ? 
        `${ORTHANC_CONFIG.baseUrl}/instances/${file.orthnanc_instance_id}` : null,
      dicom_viewer_url: file.orthanc_study_id ?
        `${ORTHANC_CONFIG.baseUrl}/app/explorer.html#study=${file.orthanc_study_id}` : null
    }));
    
    res.status(200).json({
      success: true,
      data: enrichedData,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / limit),
        totalItems: totalCount,
        itemsPerPage: parseInt(limit)
      },
      hospital_id: hospital_id  // Added hospital_id to response
    });
  } catch (error) {
    console.error('Error in getVerifiedRadiologyFiles:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};