import pool from "../../config/database.js";
import bcrypt from 'bcrypt';
import { sendHospitalOnboardingEmail } from "../../services/mailerService.js";
import { provisionNewHospital } from "../../services/masterProvisioning.js";
import { syncView } from "../../utils/seats.js";
import { viewFor } from "../../utils/teamPrice.js";
import { isSuperAdmin } from "../../middleware/authz.js";

const yes = (v) => v === true || v === "true";
const doctorCount = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 500 ? n : null; };

export const createHospital = async (req, res) => {
  const client = await pool.connect(); // Use client for transaction
  
  try {
    const { 
      country_id, 
      hospital_name, 
      address, 
      contact_number, 
      email,
      password, // Add password parameter
      admin_first_name,
      admin_last_name,
      admin_phone_number,
      admin_gender,
      admin_dob,
      admin_designation,
      admin_specialization,
      admin_qualification,
      admin_department,
      admin_experience_years
    } = req.body;
    // the number of doctors and "do patients stay overnight?" decide the menu; an older form still sends the type itself
    const asked = req.body.doctors !== undefined;
    const doctors = asked ? doctorCount(req.body.doctors) : null;
    if (asked && !doctors) return res.status(400).json({ success: false, message: "Enter the number of doctors, from 1 to 500." });
    const overnight = asked ? yes(req.body.overnight_stays) : null;
    const facility = asked ? viewFor(doctors, overnight) : req.body.facility_type === 'clinic' ? 'clinic' : 'hospital';

    // Validate required fields
    if (!hospital_name || !country_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital name and country_id are required"
      });
    }

    // Validate admin fields
    if (!admin_first_name || !admin_last_name || !password) {
      return res.status(400).json({
        success: false,
        message: "Admin first name, last name, and password are required"
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email format"
      });
    }

    // Start transaction
    await client.query('BEGIN');

    // Hash the password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Get logo URL from uploaded file
    const logo_url = req.file ? `${req.protocol}://${req.get('host')}/uploads/hospital/${req.file.filename}` : null;

    // Parse address if it's a JSON string or use as is
    let addressData = {};
    if (typeof address === 'string') {
      try {
        addressData = JSON.parse(address);
      } catch (e) {
        addressData = { address_line1: address };
      }
    } else {
      addressData = address || {};
    }

    // 1. Create Hospital FIRST to get hospital_id
    const hospitalQuery = `
      INSERT INTO hospital_info (country_id, hospital_name, address, contact_number, email, logo_url, facility_type, planned_doctors, overnight_stays, is_active, date_created, date_updated)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING hospital_id, hospital_name, email, contact_number;
    `;

    const hospitalResult = await client.query(hospitalQuery, [
      country_id, 
      hospital_name, 
      addressData.address_line1 || address || null, 
      contact_number, 
      email, 
      logo_url,
      facility,
      doctors,
      overnight
    ]);
    const hospitalId = hospitalResult.rows[0].hospital_id;

    // 2. Create Address for Hospital with hospital_id reference
    const addressQuery = `
      INSERT INTO address (hospital_id, address_line1, address_line2, landmark, city, district, state, postal_code, country, address_type, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING address_id;
    `;
    
    const addressResult = await client.query(addressQuery, [
      hospitalId, // hospital_id reference
      addressData.address_line1 || address || null,
      addressData.address_line2 || null,
      addressData.landmark || null,
      addressData.city || null,
      addressData.district || null,
      addressData.state || null,
      addressData.postal_code || null,
      addressData.country || null,
      'hospital'
    ]);
    const hospitalAddressId = addressResult.rows[0].address_id;

    // 3. Create Communication for Admin with hospital_id reference
    const communicationQuery = `
      INSERT INTO communication (hospital_id, phone_number, emergency_contact_name, emergency_contact_no, email_id, password, contact_type, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING contact_id;
    `;
    
    const communicationResult = await client.query(communicationQuery, [
      hospitalId, // hospital_id reference
      admin_phone_number || contact_number || null,
      null, // emergency_contact_name
      null, // emergency_contact_no
      email,
      hashedPassword, // Store hashed password
      'work'
    ]);
    const adminContactId = communicationResult.rows[0].contact_id;

    // 4. Create Address for Admin with hospital_id reference
    const adminAddressResult = await client.query(addressQuery, [
      hospitalId, // hospital_id reference
      addressData.address_line1 || address || null,
      addressData.address_line2 || null,
      addressData.landmark || null,
      addressData.city || null,
      addressData.district || null,
      addressData.state || null,
      addressData.postal_code || null,
      addressData.country || null,
      'work'
    ]);
    const adminAddressId = adminAddressResult.rows[0].address_id;

    // 5. Create Admin Employee with is_admin = TRUE
    const employeeQuery = `
      INSERT INTO employees (
        hospital_id, 
        first_name, 
        last_name, 
        gender, 
        dob,
        designation,
        specialization,
        experience_years,
        qualification,
        department,
        role, 
        address_id, 
        contact_id, 
        is_active,
        is_admin,
        joining_date,
        employment_type,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true, true, CURRENT_DATE, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING employee_id, first_name, last_name, role, is_admin;
    `;

    const employeeResult = await client.query(employeeQuery, [
      hospitalId,
      admin_first_name,
      admin_last_name,
      admin_gender || 'other',
      admin_dob || null,
      admin_designation || 'Hospital Administrator',
      admin_specialization || null,
      admin_experience_years || 0,
      admin_qualification || null,
      admin_department || 'Administration',
      'admin',
      adminAddressId,
      adminContactId,
      'full-time'
    ]);

    // what kind of practice this is; decides which speciality screens the menu shows
    if (req.body.master_template) await client.query('UPDATE hospital_info SET speciality = $2 WHERE hospital_id = $1', [hospitalId, String(req.body.master_template).slice(0, 60)]);

    // Default masters (roles, departments, ...): on unless the form switched it off. A failure here never blocks the hospital.
    const off = ["false", "0", "off", "no"].includes(String(req.body.initialize_masters).toLowerCase());
    let masters = null;
    if (!off) {
      const j = (v) => { try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return undefined; } };
      masters = await provisionNewHospital(client, hospitalId, { template: req.body.master_template, facility, modules: j(req.body.modules), exclude: j(req.body.master_exclude), extra: j(req.body.master_extra) });
    }

    // Commit transaction
    await client.query('COMMIT');

    // Fetch complete hospital details with employee info
    const getHospitalQuery = `
      SELECT 
        h.hospital_id,
        h.hospital_name,
        h.address,
        h.contact_number,
        h.email,
        h.logo_url,
        h.is_active,
        h.date_created,
        c.country_name,
        c.currency_code,
        e.employee_id,
        e.first_name as admin_first_name,
        e.last_name as admin_last_name,
        e.role as admin_role,
        e.is_admin,
        e.gender as admin_gender,
        e.designation as admin_designation,
        e.qualification as admin_qualification,
        comm.email_id as admin_email,
        comm.phone_number as admin_phone
      FROM hospital_info h
      LEFT JOIN country_currency c ON c.country_id = h.country_id
      LEFT JOIN employees e ON e.hospital_id = h.hospital_id AND e.is_admin = true
      LEFT JOIN communication comm ON comm.contact_id = e.contact_id
      WHERE h.hospital_id = $1
    `;
    
    const finalResult = await client.query(getHospitalQuery, [hospitalId]);

    const recipientEmail =
      email || finalResult.rows[0]?.admin_email || finalResult.rows[0]?.email;
    if (recipientEmail) {
      sendHospitalOnboardingEmail({
        to: recipientEmail,
        hospitalName: finalResult.rows[0]?.hospital_name || hospital_name,
        adminName: `${admin_first_name || ""} ${admin_last_name || ""}`.trim(),
        hospitalId,
      }).catch((err) =>
        console.error("Failed to send hospital onboarding email:", err.message)
      );
    }

    res.status(201).json({
      success: true,
      message: "Hospital created successfully with admin employee",
      masters,
      data: {
        hospital: {
          id: finalResult.rows[0].hospital_id,
          name: finalResult.rows[0].hospital_name,
          address: finalResult.rows[0].address,
          contact_number: finalResult.rows[0].contact_number,
          email: finalResult.rows[0].email,
          logo_url: finalResult.rows[0].logo_url,
          is_active: finalResult.rows[0].is_active,
          date_created: finalResult.rows[0].date_created,
          country: {
            name: finalResult.rows[0].country_name,
            currency_code: finalResult.rows[0].currency_code,
            currency_symbol: finalResult.rows[0].currency_symbol
          }
        },
        admin: {
          employee_id: employeeResult.rows[0].employee_id,
          name: `${admin_first_name} ${admin_last_name}`,
          first_name: admin_first_name,
          last_name: admin_last_name,
          email: email,
          phone: admin_phone_number || contact_number,
          role: 'admin',
          is_admin: true,
          gender: admin_gender || 'other',
          designation: admin_designation || 'Hospital Administrator',
          qualification: admin_qualification || null
        }
      },
      credentials: {
        email: email,
        password: password, // Only send this in response for first-time setup
        message: "Please change your password on first login"
      }
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error("Error creating hospital with admin:", error);
    
    // Check for duplicate email error (PostgreSQL error code 23505)
    if (error.code === '23505') {
      // Check which constraint was violated
      if (error.constraint === 'hospital_info_email_key') {
        return res.status(409).json({
          success: false,
          message: "Hospital email already exists. Please use a different email address.",
          error: error.message
        });
      } else if (error.constraint === 'communication_email_id_key') {
        return res.status(409).json({
          success: false,
          message: "Admin email already exists. Please use a different email address.",
          error: error.message
        });
      }
    }
    
    res.status(500).json({
      success: false,
      message: "Error creating hospital",
      error: error.message
    });
  } finally {
    client.release(); // Release the client back to the pool
  }
};

// Get All Hospitals
export const getAllHospitals = async (req, res) => {
  try {
    const query = `
      SELECT 
        h.hospital_id,
        h.country_id,
        h.hospital_name,
        h.hospital_code,
        h.address,
        h.contact_number,
        h.email,
        h.logo_url,
        h.facility_type,
        h.planned_doctors,
        h.overnight_stays,
        h.speciality,
        h.registration_fee,
        h.is_active,
        h.date_created,
        h.date_updated,
        c.country_name,
        c.country_code,
        c.currency_name,
        c.currency_code
      FROM hospital_info h
      LEFT JOIN country_currency c ON h.country_id = c.country_id
      ORDER BY h.date_created DESC;
    `;

    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      message: "Hospitals retrieved successfully",
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error("Error fetching hospitals:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching hospitals",
      error: error.message
    });
  }
};

// Get Hospital By ID
export const getHospitalById = async (req, res) => {
  try {
    const { hospital_id } = req.params;

    const query = `
      SELECT 
        h.hospital_id,
        h.country_id,
        h.hospital_name,
        h.hospital_code,
        h.address,
        h.contact_number,
        h.email,
        h.logo_url,
        h.drug_license_no,
        h.is_active,
        h.date_created,
        h.date_updated,
        c.country_name,
        c.country_code,
        c.currency_name,
        c.currency_code
      FROM hospital_info h
      LEFT JOIN country_currency c ON h.country_id = c.country_id
      WHERE h.hospital_id = $1;
    `;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Hospital retrieved successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error fetching hospital:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching hospital",
      error: error.message
    });
  }
};

// Update Hospital Info
export const updateHospital = async (req, res) => {
  try {
    const { hospital_id } = req.params;
    const { country_id, hospital_name, hospital_code, address, contact_number, email, drug_license_no } = req.body;
    const fee = Number(req.body.registration_fee);
    const registration_fee = req.body.registration_fee !== undefined && req.body.registration_fee !== '' && fee >= 0 && fee < 1e7 ? fee : null; // first-visit fee; empty keeps the current one

    // Get current hospital to preserve logo if not uploading new one
    const currentHospital = await pool.query(
      "SELECT logo_url FROM hospital_info WHERE hospital_id = $1",
      [hospital_id]
    );

    if (currentHospital.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    // Use new logo or keep existing
    let logo_url = currentHospital.rows[0].logo_url;
    if (req.file) {
      logo_url = `${req.protocol}://${req.get('host')}/uploads/hospital/${req.file.filename}`;
    }

    const query = `
      UPDATE hospital_info 
      SET 
        country_id = COALESCE($2, country_id),
        hospital_name = COALESCE($3, hospital_name),
        hospital_code = COALESCE($4, hospital_code),
        address = COALESCE($5, address),
        contact_number = COALESCE($6, contact_number),
        email = COALESCE($7, email),
        logo_url = $8,
        drug_license_no = COALESCE($9, drug_license_no),
        registration_fee = COALESCE($10, registration_fee),
        date_updated = CURRENT_TIMESTAMP
      WHERE hospital_id = $1
      RETURNING *;
    `;

    const result = await pool.query(query, [
      hospital_id, 
      country_id, 
      hospital_name, 
      hospital_code, 
      address, 
      contact_number, 
      email, 
      logo_url,
      drug_license_no,
      registration_fee
    ]);
    if (req.body.speciality !== undefined && result.rows[0]) // '' clears it: the menu then shows everything
      result.rows[0].speciality = (await pool.query('UPDATE hospital_info SET speciality = NULLIF($2, \'\') WHERE hospital_id = $1 RETURNING speciality', [hospital_id, String(req.body.speciality).slice(0, 60)])).rows[0]?.speciality;

    // the menu is never set directly: the super admin changes the answers it follows from
    if (isSuperAdmin(req.user) && doctorCount(req.body.doctors) && req.body.overnight_stays !== undefined) {
      await pool.query("UPDATE hospital_info SET planned_doctors = $2, overnight_stays = $3 WHERE hospital_id = $1", [hospital_id, doctorCount(req.body.doctors), yes(req.body.overnight_stays)]);
      await syncView(Number(hospital_id));
      result.rows[0] = (await pool.query("SELECT * FROM hospital_info WHERE hospital_id = $1", [hospital_id])).rows[0];
    }

    res.status(200).json({
      success: true,
      message: "Hospital updated successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error updating hospital:", error);
    
    if (error.code === '23505' && error.constraint === 'hospital_info_email_key') {
      return res.status(409).json({
        success: false,
        message: "Email already exists. Please use a different email address.",
        error: error.message
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Error updating hospital",
      error: error.message
    });
  }
};

// Toggle Hospital Active Status
export const toggleHospitalStatus = async (req, res) => {
  try {
    const { hospital_id } = req.params;
    const { is_active } = req.body;

    const query = `
      UPDATE hospital_info 
      SET 
        is_active = $2,
        date_updated = CURRENT_TIMESTAMP
      WHERE hospital_id = $1
      RETURNING *;
    `;

    const result = await pool.query(query, [hospital_id, is_active]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Hospital status updated successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error updating hospital status:", error);
    res.status(500).json({
      success: false,
      message: "Error updating hospital status",
      error: error.message
    });
  }
};

// Delete Hospital
export const deleteHospital = async (req, res) => {
  try {
    const { hospital_id } = req.params;

    const query = `
      DELETE FROM hospital_info 
      WHERE hospital_id = $1
      RETURNING *;
    `;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hospital not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Hospital deleted successfully",
      data: result.rows[0]
    });
  } catch (error) {
    console.error("Error deleting hospital:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting hospital",
      error: error.message
    });
  }
};

// // Search Hospitals
// export const searchHospitals = async (req, res) => {
//   try {
//     const { searchTerm, country_id, is_active } = req.query;
    
//     let query = `
//       SELECT 
//         h.hospital_id,
//         h.country_id,
//         h.hospital_name,
//         h.hospital_code,
//         h.address,
//         h.contact_number,
//         h.email,
//         h.logo_url,
//         h.is_active,
//         h.date_created,
//         h.date_updated,
//         c.country_name,
//         c.country_code,
//         c.currency_name,
//         c.currency_code
//       FROM hospital_info h
//       LEFT JOIN country_currency c ON h.country_id = c.country_id
//       WHERE 1=1
//     `;
    
//     const params = [];
//     let paramIndex = 1;
    
//     if (searchTerm) {
//       query += ` AND (h.hospital_name ILIKE $${paramIndex} OR h.hospital_code ILIKE $${paramIndex} OR h.email ILIKE $${paramIndex})`;
//       params.push(`%${searchTerm}%`);
//       paramIndex++;
//     }
    
//     if (country_id) {
//       query += ` AND h.country_id = $${paramIndex}`;
//       params.push(country_id);
//       paramIndex++;
//     }
    
//     if (is_active !== undefined && is_active !== null) {
//       query += ` AND h.is_active = $${paramIndex}`;
//       params.push(is_active === 'true' || is_active === true);
//       paramIndex++;
//     }
    
//     query += ` ORDER BY h.date_created DESC`;
    
//     const result = await pool.query(query, params);
    
//     res.status(200).json({
//       success: true,
//       message: "Hospitals retrieved successfully",
//       count: result.rows.length,
//       data: result.rows
//     });
//   } catch (error) {
//     console.error("Error searching hospitals:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error searching hospitals",
//       error: error.message
//     });
//   }
// };

// // Get Hospital Statistics
// export const getHospitalStats = async (req, res) => {
//   try {
//     const query = `
//       SELECT 
//         COUNT(*) as total_hospitals,
//         COUNT(CASE WHEN is_active = true THEN 1 END) as active_hospitals,
//         COUNT(CASE WHEN is_active = false THEN 1 END) as inactive_hospitals,
//         COUNT(DISTINCT country_id) as total_countries
//       FROM hospital_info
//     `;
    
//     const result = await pool.query(query);
    
//     res.status(200).json({
//       success: true,
//       message: "Hospital statistics retrieved successfully",
//       data: result.rows[0]
//     });
//   } catch (error) {
//     console.error("Error fetching hospital statistics:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error fetching hospital statistics",
//       error: error.message
//     });
//   }
// };