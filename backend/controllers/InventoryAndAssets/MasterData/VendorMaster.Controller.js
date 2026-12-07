import pool from '../../../config/database.js';

// Helper to build address string from components
const buildAddress = ({ building_street, city, district, state, country, pin_no }) => {
  const parts = [
    building_street,
    city,
    district,
    state,
    country,
    pin_no
  ].filter(part => part && String(part).trim() !== '');
  
  return parts.length > 0 ? parts.join(', ') : null;
};

// Helper to parse address string back into components (best effort)
const parseAddress = (address) => {
  if (!address) {
    return {
      building_street: null,
      city: null,
      district: null,
      state: null,
      country: null,
      pin_no: null
    };
  }
  
  const parts = address.split(',').map(p => p.trim());
  return {
    building_street: parts[0] || null,
    city: parts[1] || null,
    district: parts[2] || null,
    state: parts[3] || null,
    country: parts[4] || null,
    pin_no: parts[5] || null
  };
};

// 1. Create a new vendor
export const createVendor = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      company_name,
      vendor_code,
      vendor_name,
      tax_no,
      contact_number,
      email,
      building_street,
      city,
      district,
      state,
      country,
      pin_no,
      is_active = true
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!company_name) {
      return res.status(400).json({
        success: false,
        message: 'Company name is required'
      });
    }

    if (!vendor_name) {
      return res.status(400).json({
        success: false,
        message: 'Vendor name is required'
      });
    }

    // Validate email format if provided
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid email format'
        });
      }
    }

    // Validate contact number if provided
    if (contact_number) {
      const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
      if (!phoneRegex.test(contact_number)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid contact number format'
        });
      }
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate hospital exists
    const hospitalCheck = await client.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );

    if (hospitalCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    // Check for duplicate vendor_code
    if (vendor_code) {
      const codeCheck = await client.query(
        'SELECT vendor_id FROM vendor_master WHERE vendor_code = $1',
        [vendor_code]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Vendor code already exists'
        });
      }
    }

    // Build address from components
    const address = buildAddress({
      building_street,
      city,
      district,
      state,
      country,
      pin_no
    });

    // Insert vendor
    const query = `
      INSERT INTO vendor_master (
        hospital_id,
        company_name,
        vendor_code,
        vendor_name,
        "tax_no",
        contact_number,
        email,
        address,
        is_active,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      hospital_id,
      company_name,
      vendor_code || null,
      vendor_name,
      tax_no || null,
      contact_number || null,
      email || null,
      address,
      is_active
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    // Parse address back into components for response
    const vendor = result.rows[0];
    const addressComponents = parseAddress(vendor.address);

    res.status(201).json({
      success: true,
      message: 'Vendor created successfully',
      data: {
        ...vendor,
        ...addressComponents
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating vendor:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating vendor',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all vendors (with hospital_id in query params)
export const getVendors = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      search,
      is_active,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    // Validate hospital_id (required in query params)
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query params'
      });
    }

    // Build WHERE conditions
    let whereConditions = ['v.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (is_active !== undefined && is_active !== '') {
      whereConditions.push(`v.is_active = $${paramCounter}`);
      queryParams.push(is_active === 'true' || is_active === true);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(v.company_name ILIKE $${paramCounter} OR 
         v.vendor_name ILIKE $${paramCounter} OR 
         v.vendor_code ILIKE $${paramCounter} OR 
         v."tax_no" ILIKE $${paramCounter} OR 
         v.email ILIKE $${paramCounter} OR 
         v.contact_number ILIKE $${paramCounter} OR
         v.address ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM vendor_master v
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'company_name', 'vendor_name', 'vendor_code'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        v.vendor_id,
        v.hospital_id,
        v.company_name,
        v.vendor_code,
        v.vendor_name,
        v."tax_no",
        v.contact_number,
        v.email,
        v.address,
        v.is_active,
        v.created_at,
        v.updated_at,
        h.hospital_name,
        h.hospital_code
      FROM vendor_master v
      LEFT JOIN hospital_info h ON v.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY v.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    // Parse address for each vendor
    const vendors = result.rows.map(vendor => {
      const addressComponents = parseAddress(vendor.address);
      return {
        ...vendor,
        ...addressComponents
      };
    });

    res.status(200).json({
      success: true,
      message: 'Vendors retrieved successfully',
      data: vendors,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching vendors:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching vendors',
      error: error.message
    });
  }
};

// 3. Edit a vendor
export const updateVendor = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      company_name,
      vendor_code,
      vendor_name,
      tax_no,
      contact_number,
      email,
      building_street,
      city,
      district,
      state,
      country,
      pin_no,
      is_active
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Vendor ID is required'
      });
    }

    // Validate email format if provided
    if (email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid email format'
        });
      }
    }

    // Validate contact number if provided
    if (contact_number) {
      const phoneRegex = /^[0-9+\-\s()]{7,20}$/;
      if (!phoneRegex.test(contact_number)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid contact number format'
        });
      }
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if vendor exists
    const vendorCheck = await client.query(
      'SELECT vendor_id, hospital_id, vendor_code, address FROM vendor_master WHERE vendor_id = $1',
      [id]
    );

    if (vendorCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Vendor not found'
      });
    }

    const existingVendor = vendorCheck.rows[0];

    // Check for duplicate vendor_code if it's being changed
    if (vendor_code && vendor_code !== existingVendor.vendor_code) {
      const codeCheck = await client.query(
        'SELECT vendor_id FROM vendor_master WHERE vendor_code = $1 AND vendor_id != $2',
        [vendor_code, id]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Vendor code already exists'
        });
      }
    }

    // Handle address - if any address component is provided, rebuild the address
    let address = existingVendor.address;
    const hasAddressComponents = [
      building_street,
      city,
      district,
      state,
      country,
      pin_no
    ].some(comp => comp !== undefined);

    if (hasAddressComponents) {
      // Parse existing address as fallback
      const existingComponents = parseAddress(existingVendor.address);
      
      // Merge with new components
      const mergedComponents = {
        building_street: building_street !== undefined ? building_street : existingComponents.building_street,
        city: city !== undefined ? city : existingComponents.city,
        district: district !== undefined ? district : existingComponents.district,
        state: state !== undefined ? state : existingComponents.state,
        country: country !== undefined ? country : existingComponents.country,
        pin_no: pin_no !== undefined ? pin_no : existingComponents.pin_no
      };

      address = buildAddress(mergedComponents);
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (company_name !== undefined) {
      updates.push(`company_name = $${paramCounter}`);
      values.push(company_name);
      paramCounter++;
    }

    if (vendor_code !== undefined) {
      updates.push(`vendor_code = $${paramCounter}`);
      values.push(vendor_code);
      paramCounter++;
    }

    if (vendor_name !== undefined) {
      updates.push(`vendor_name = $${paramCounter}`);
      values.push(vendor_name);
      paramCounter++;
    }

    if (tax_no !== undefined) {
      updates.push(`"tax_no" = $${paramCounter}`);
      values.push(tax_no);
      paramCounter++;
    }

    if (contact_number !== undefined) {
      updates.push(`contact_number = $${paramCounter}`);
      values.push(contact_number);
      paramCounter++;
    }

    if (email !== undefined) {
      updates.push(`email = $${paramCounter}`);
      values.push(email);
      paramCounter++;
    }

    if (hasAddressComponents) {
      updates.push(`address = $${paramCounter}`);
      values.push(address);
      paramCounter++;
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCounter}`);
      values.push(is_active);
      paramCounter++;
    }

    if (updates.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE vendor_master 
      SET ${updates.join(', ')}
      WHERE vendor_id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    // Parse address back into components for response
    const vendor = result.rows[0];
    const addressComponents = parseAddress(vendor.address);

    res.status(200).json({
      success: true,
      message: 'Vendor updated successfully',
      data: {
        ...vendor,
        ...addressComponents
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating vendor:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating vendor',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a vendor
export const deleteVendor = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Vendor ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if vendor exists
    const vendorCheck = await client.query(
      'SELECT vendor_id, company_name, vendor_name, vendor_code FROM vendor_master WHERE vendor_id = $1',
      [id]
    );

    if (vendorCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Vendor not found'
      });
    }

    const vendor = vendorCheck.rows[0];

    // Delete vendor
    await client.query(
      'DELETE FROM vendor_master WHERE vendor_id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Vendor "${vendor.company_name}" deleted successfully`,
      data: {
        vendor_id: parseInt(id),
        company_name: vendor.company_name,
        vendor_name: vendor.vendor_name,
        vendor_code: vendor.vendor_code
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting vendor:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete vendor because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting vendor',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};