import { isDoctor, seatProblem, syncView } from "../utils/seats.js";
import fs from "fs";
import pool from "../config/database.js";
import path from "path";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { sendWelcomeUserEmail } from "../services/mailerService.js";

// extra specializations arrive as "A,B"; the main one stays in employees.specialization
async function syncSpecializations(client, employeeId, extra) {
  if (extra === undefined) return;
  await client.query("DELETE FROM doctor_specializations WHERE employee_id = $1", [employeeId]);
  const names = [...new Set(String(extra || "").split(",").map((x) => x.trim()).filter(Boolean))];
  for (const n of names)
    await client.query("INSERT INTO doctor_specializations (hospital_id, employee_id, specialization) SELECT hospital_id, employee_id, $2 FROM employees WHERE employee_id = $1", [employeeId, n.slice(0, 100)]);
}

export const createEmployee = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const {
      hospital_id,
      firstName,
      lastName,
      gender,
      dob,
      designation,
      specialization,
      experienceYears,
      qualification,
      department,
      role,

      // Address fields
      addressLine1,
      addressLine2,
      landmark,
      city,
      district,
      state,
      postalCode,
      country,
      addressType,

      // Contact fields
      phoneNumber,
      emergencyContactName,
      emergencyContactNo,
      emailId,
      guardianName,
      guardianContactNo,
      contactType,
      isActive,

      //bank details
      accountHolderName,
      bankName,
      accountNumber,
      ifscCode,
      branchName,

      // HR fields
      joiningDate,
      employmentType,
    } = req.body;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital ID is required",
      });
    }

    if (isDoctor(role)) {
      const full = await seatProblem(client, hospital_id);
      if (full) {
        await client.query("ROLLBACK");
        return res.status(409).json({ success: false, message: full, seat_limit: true });
      }
    }

    // Handle image and signature upload
    const photo = req.files?.photo?.[0];

    const photo_url = photo ? photo.path : null;
    const signature_url =
      req.files?.signature?.[0]?.path.replace(/\\/g, "/") || null;

    // Validate required fields
    if (!firstName || !lastName) {
      return res.status(400).json({
        success: false,
        message: "First name and last name are required",
      });
    }

    // 1. Address (always create a record with hospital_id)
    let addressId;
    if (addressLine1 && city) {
      const addressQuery = `
        INSERT INTO address (
          hospital_id, address_line1, address_line2, landmark,
          city, district, state, postal_code, country, address_type, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING address_id;
      `;
      const addressValues = [
        hospital_id, // Added hospital_id
        addressLine1,
        addressLine2 || null,
        landmark || null,
        city,
        district || null,
        state || null,
        postalCode || null,
        country || null,
        addressType || "Work",
      ];
      const addressResult = await client.query(addressQuery, addressValues);
      addressId = addressResult.rows[0].address_id;
    } else {
      const addressQuery = `
        INSERT INTO address (hospital_id, address_type, created_at, updated_at) 
        VALUES ($1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) 
        RETURNING address_id
      `;
      const addressResult = await client.query(addressQuery, [
        hospital_id,
        "Work",
      ]);
      addressId = addressResult.rows[0].address_id;
    }

    // 2. Communication (always create a record with hospital_id)
    let contactId;
    // a new random one for every person: shown once to the admin and emailed
    const plainPassword = crypto.randomBytes(9).toString("base64url");
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    if (phoneNumber || emailId) {
      const communicationQuery = `
        INSERT INTO communication (
          hospital_id, phone_number, email_id,
          emergency_contact_name, emergency_contact_no,
          guardian_name, guardian_contact_no, contact_type, is_active, password, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING contact_id;
      `;

      const communicationValues = [
        hospital_id, // Added hospital_id
        phoneNumber || null,
        emailId || null,
        emergencyContactName || null,
        emergencyContactNo || null,
        guardianName || null,
        guardianContactNo || null,
        contactType || "Work",
        isActive !== undefined ? isActive : true,
        hashedPassword,
      ];
      const communicationResult = await client.query(
        communicationQuery,
        communicationValues,
      );
      contactId = communicationResult.rows[0].contact_id;
    } else {
      const communicationQuery = `
        INSERT INTO communication (hospital_id, contact_type, is_active, created_at, updated_at) 
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) 
        RETURNING contact_id
      `;
      const communicationResult = await client.query(communicationQuery, [
        hospital_id,
        "Work",
        true,
      ]);
      contactId = communicationResult.rows[0].contact_id;
    }

    // 3. Insert employee
    const employeeQuery = `
      INSERT INTO employees (
        first_name, last_name, gender, dob, designation, specialization, experience_years, qualification,
        department, role, photo_url, address_id, contact_id, joining_date, employment_type, hospital_id, signature_url,
        is_active, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING employee_id;
    `;

    const employeeValues = [
      firstName,
      lastName,
      gender || null,
      dob || null,
      designation || null,
      specialization || null,
      experienceYears || null,
      qualification || null,
      department || null,
      role || "staff",
      photo_url,
      addressId,
      contactId,
      joiningDate || null,
      employmentType || "full-time",
      hospital_id,
      signature_url,
    ];

    const employeeResult = await client.query(employeeQuery, employeeValues);
    const employeeId = employeeResult.rows[0].employee_id;

    // 4. Insert employee bank details
    if (
      accountHolderName &&
      bankName &&
      accountNumber &&
      ifscCode &&
      branchName
    ) {
      const bankDetailsQuery = `
        INSERT INTO employee_bank_details (
          employee_id, account_holder_name, bank_name, account_number, ifsc_code, branch_name, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING bank_detail_id;
      `;
      const bankDetailsValues = [
        employeeId,
        accountHolderName,
        bankName,
        accountNumber,
        ifscCode,
        branchName,
      ];
      await client.query(bankDetailsQuery, bankDetailsValues);
    }

    await syncSpecializations(client, employeeId, req.body.additional_specializations);
    await client.query("COMMIT");
    if (isDoctor(role)) await syncView(hospital_id);

    // Fetch complete employee data with joins
    const completeEmployeeQuery = `
      SELECT 
        e.*,
        a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
        c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no,
        c.guardian_name, c.guardian_contact_no,
        ebd.account_holder_name, ebd.bank_name, ebd.account_number, ebd.ifsc_code, ebd.branch_name
      FROM employees e
      LEFT JOIN address a ON e.address_id = a.address_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      LEFT JOIN employee_bank_details ebd ON e.employee_id = ebd.employee_id
      WHERE e.employee_id = $1;
    `;

    const completeResult = await pool.query(completeEmployeeQuery, [
      employeeId,
    ]);

    if (emailId) {
      pool
        .query(`SELECT hospital_name FROM hospital_info WHERE hospital_id = $1`, [
          hospital_id,
        ])
        .then((hospRes) =>
          sendWelcomeUserEmail({
            to: emailId,
            name: `${firstName || ""} ${lastName || ""}`.trim(),
            role: role || "staff",
            hospitalName: hospRes.rows[0]?.hospital_name || "",
            temporaryPassword: plainPassword,
          })
        )
        .catch((err) =>
          console.error("Failed to send welcome employee email:", err.message)
        );
    }

    res.status(201).json({
      success: true,
      message: "Employee created successfully",
      data: completeResult.rows[0],
      credentials: {
        email: emailId || null,
        password: plainPassword,
        message: "Temporary password, shown only once. Change it with Forgot password.",
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create employee error:", error);

    // Delete uploaded file if transaction fails
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting file:", err);
      });
    }

    // Handle duplicate email or phone
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email ID or Phone Number already exists",
        error: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

export const getAllEmployees = async (req, res) => {
  const { hospital_id } = req.query;

  try {
    const query = `
  SELECT e.*,
         a.address_id, a.address_line1, a.address_line2, a.landmark,
         a.city, a.district, a.state, a.postal_code, a.country,
         c.contact_id, c.phone_number, c.email_id,
         c.emergency_contact_name, c.emergency_contact_no,
         c.guardian_name, c.guardian_contact_no
  FROM employees e
  LEFT JOIN address a ON e.address_id = a.address_id
  LEFT JOIN communication c ON e.contact_id = c.contact_id
  WHERE e.hospital_id = $1
      AND e.role != 'admin'
  ORDER BY e.created_at DESC;
`;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      message: "Employees Retrieved Successfully!",
      employees: result.rows,
    });
  } catch (error) {
    console.error("Error in get employee", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getEmployeeById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
  SELECT e.*, 
         a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
         c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no, c. guardian_name,
         c.guardian_contact_no, ebd.account_holder_name, ebd.bank_name, ebd.account_number, ebd.ifsc_code, ebd.branch_name
  FROM employees e
  LEFT JOIN address a ON e.address_id = a.address_id
  LEFT JOIN communication c ON e.contact_id = c.contact_id
  LEFT JOIN employee_bank_details ebd ON e.employee_id = ebd.employee_id
  WHERE e.employee_id = $1;
`;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // the "also practises" list for the edit screen, as a comma string
    const extra = await pool.query("SELECT specialization FROM doctor_specializations WHERE employee_id = $1 ORDER BY id", [id]);
    result.rows[0].additional_specializations = extra.rows.map((r) => r.specialization).join(",");

    res.status(200).json({
      message: "Employee retrieved successfully",
      employee: result.rows[0],
    });
  } catch (error) {
    console.error("Get employee error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteEmployee = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;

    //get employee data first;
    const employeeQuery =
      'SELECT "photo_url", "address_id", "contact_id" FROM employees WHERE "employee_id" = $1';
    const employeeResult = await client.query(employeeQuery, [id]);

    if (employeeResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Employee Not Found" });
    }

    const addressId = employeeResult.rows[0].address_id;
    const contactId = employeeResult.rows[0].contact_id;

    // Delete the employee
    const deleteQuery =
      'DELETE FROM employees WHERE "employee_id" = $1 RETURNING *';
    await client.query(deleteQuery, [id]);

    //Delete related address if exsists
    if (addressId) {
      await client.query(
        'DELETE FROM address WHERE "address_id" = $1 RETURNING *',
        [addressId],
      );
    }

    // Delete related communication if exists
    if (contactId) {
      await client.query('DELETE FROM communication WHERE "contact_id" = $1', [
        contactId,
      ]);
    }

    await client.query("COMMIT");

    // Delete associated image file
    const photoUrl = employeeResult.rows[0].photo_url;
    if (photoUrl) {
      const imagePath = path.join(
        process.cwd(),
        "uploads/employees/",
        path.basename(photoUrl),
      );
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    res.status(200).json({
      message: "Employee deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in deleteEmployee Controller:", error);
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    client.release();
  }
};

export const updateEmployee = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { id } = req.params;
    const {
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

      // Address fields
      address_line1,
      address_line2,
      landmark,
      city,
      district,
      state,
      postal_code,
      country,
      address_type,

      // Contact fields
      phone_number,
      emergency_contact_name,
      emergency_contact_no,
      email_id,
      guardian_name,
      guardian_contact_no,
      contact_type,
      is_active,

      //bank details
      account_holder_name,
      bank_name,
      account_number,
      ifsc_code,
      branch_name,

      // HR fields
      joining_date,
      employment_type,
    } = req.body;

    // Check if employee exists and get current address and contact IDs
    const existingEmployee = await client.query(
      'SELECT "photo_url", "signature_url", "address_id", "contact_id", role, is_active, hospital_id FROM employees WHERE "employee_id" = $1',
      [id],
    );

    if (existingEmployee.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Employee not found" });
    }

    // changing someone into a doctor takes a seat; editing a doctor who already has one never does
    const before = existingEmployee.rows[0];
    if (isDoctor(role) && !isDoctor(before.role) && before.is_active !== false) {
      const full = await seatProblem(client, before.hospital_id, Number(id));
      if (full) {
        await client.query("ROLLBACK");
        return res.status(409).json({ success: false, message: full, seat_limit: true });
      }
    }

    const currentAddressId = existingEmployee.rows[0].address_id;
    const currentContactId = existingEmployee.rows[0].contact_id;
    let addressId = currentAddressId;
    let contactId = currentContactId;

    // Handle image upload
    let photoURL = existingEmployee.rows[0].photo_url;

    if (req.files?.photo?.length) {
      // Delete old image if exists
      if (photoURL) {
        const oldImagePath = path.join(
          process.cwd(),
          "uploads/employees/",
          path.basename(photoURL),
        );
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
       photoURL = `uploads/employees/${req.files.photo[0].filename}`;
    }

    // Handle signature upload
    let signatureURL = existingEmployee.rows[0].signature_url;
    
    
    if (req.files?.signature?.length) {
      // Delete old signature
      if (signatureURL) {
        const oldSignaturePath = path.join(
          process.cwd(),
          "uploads/employees",
          path.basename(signatureURL),
        );

        if (fs.existsSync(oldSignaturePath)) {
          fs.unlinkSync(oldSignaturePath);
        }
      }

      signatureURL = `uploads/employees/${req.files.signature[0].filename}`;
    }

    // 1. Update address (always ensure we have an address record)
    if (!currentAddressId) {
      // Create new address if none exists
      const insertAddressQuery = `
        INSERT INTO address DEFAULT VALUES RETURNING "address_id"
      `;
      const addressResult = await client.query(insertAddressQuery);
      addressId = addressResult.rows[0].address_id;
    }

    // Update address data if provided
    if (address_line1 || city) {
      const updateAddressQuery = `
  UPDATE address SET 
    address_line1 = COALESCE($1, address_line1),
    address_line2 = COALESCE($2, address_line2),
    landmark = COALESCE($3, landmark),
    city = COALESCE($4, city),
    district = COALESCE($5, district),
    state = COALESCE($6, state),
    postal_code = COALESCE($7, postal_code),
    country = COALESCE($8, country),
    address_type = COALESCE($9, address_type),
    updated_at = CURRENT_TIMESTAMP
  WHERE address_id = $10;
`;

      await client.query(updateAddressQuery, [
        address_line1,
        address_line2,
        landmark,
        city,
        district,
        state,
        postal_code,
        country,
        address_type,
        addressId,
      ]);
    }

    // 2. Update communication (always ensure we have a communication record)
    if (!currentContactId) {
      // Create new communication if none exists
      const insertCommQuery = `
        INSERT INTO communication DEFAULT VALUES RETURNING "contact_id"
      `;
      const communicationResult = await client.query(insertCommQuery);
      contactId = communicationResult.rows[0].contact_id;
    }

    // Update communication data if provided
    if (phone_number || email_id) {
      const updateCommQuery = `
  UPDATE communication SET 
    phone_number = COALESCE($1, phone_number),
    email_id = COALESCE($2, email_id),
    emergency_contact_name = COALESCE($3, emergency_contact_name),
    emergency_contact_no = COALESCE($4, emergency_contact_no),
    guardian_name = COALESCE($5, guardian_name),
    guardian_contact_no = COALESCE($6, guardian_contact_no),
    contact_type = COALESCE($7, contact_type),
    updated_at = CURRENT_TIMESTAMP
  WHERE contact_id = $8;
`;

      await client.query(updateCommQuery, [
        phone_number,
        email_id,
        emergency_contact_name,
        emergency_contact_no,
        guardian_name,
        guardian_contact_no,
        contact_type || "Primary",
        contactId,
      ]);
    }

    // 3. Update employee table
    const employeeQuery = `
  UPDATE employees SET
    first_name = $1,
    last_name = $2,
    gender = $3,
    dob = $4,
    designation = $5,
    specialization = $6,
    experience_years = $7,
    qualification = $8,
    department = $9,
    role = $10,
    photo_url = $11,
    updated_at = CURRENT_TIMESTAMP,
    address_id = $12,
    contact_id = $13,
    joining_date = $14,
    employment_type = $15,
    signature_url = $16
  WHERE employee_id = $17;
`;

    const employeeValues = [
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
      photoURL,
      addressId,
      contactId,
      joining_date || null,
      employment_type || "full-time",
      signatureURL,
      id,
    ];

    await client.query(employeeQuery, employeeValues);

    // 4. Update Insert employee bank details
    if (
      account_holder_name &&
      bank_name &&
      account_number &&
      ifsc_code &&
      branch_name
    ) {
      const bankDetailsQuery = `
        INSERT INTO employee_bank_details (
          employee_id,
          account_holder_name,
          bank_name,
          account_number,
          ifsc_code,
          branch_name
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (employee_id)
        DO UPDATE SET
          account_holder_name = EXCLUDED.account_holder_name,
          bank_name = EXCLUDED.bank_name,
          account_number = EXCLUDED.account_number,
          ifsc_code = EXCLUDED.ifsc_code,
          branch_name = EXCLUDED.branch_name
      `;

      await client.query(bankDetailsQuery, [
        id,
        account_holder_name,
        bank_name,
        account_number,
        ifsc_code,
        branch_name,
      ]);
    }

    await syncSpecializations(client, id, req.body.additional_specializations);
    await client.query("COMMIT");
    if (isDoctor(role) && !isDoctor(before.role)) await syncView(before.hospital_id);

    // Fetch updated employee data
    const completeEmployeeQuery = `
  SELECT e.*, 
         a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
         c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no,
         c.guardian_name, c.guardian_contact_no, ebd.account_holder_name, ebd.bank_name, ebd.account_number, ebd.ifsc_code, ebd.branch_name
  FROM employees e
  LEFT JOIN address a ON e.address_id = a.address_id
  LEFT JOIN communication c ON e.contact_id = c.contact_id
  LEFT JOIN employee_bank_details ebd ON e.employee_id = ebd.employee_id
  WHERE e.employee_id = $1;
`;

    const completeResult = await pool.query(completeEmployeeQuery, [id]);

    res.status(200).json({
      message: "Employee updated successfully",
      employee: completeResult.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in updateEmployee Controller", error);

    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error("Error deleting file:", err);
      });
    }
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email ID or Phone Number already exists",
      });
    }
    res.status(500).json({ message: "Internal Server Error" });
  } finally {
    client.release();
  }
};

export const getDoctors = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        message: "Hospital ID is required",
      });
    }

    const query = `
      SELECT e.*,
             a.address_id, a.address_line1, a.address_line2, a.landmark,
             a.city, a.district, a.state, a.postal_code, a.country,
             c.contact_id, c.phone_number, c.email_id,
             c.emergency_contact_name, c.emergency_contact_no,
             c.guardian_name, c.guardian_contact_no,
             cmas.consultation_id,
             cmas.price
      FROM employees e
      LEFT JOIN address a ON e.address_id = a.address_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      LEFT JOIN consultation_master cmas ON e.employee_id = cmas.emp_id
      WHERE e.hospital_id = $1
        AND (LOWER(e.designation) LIKE '%doctor%' 
           OR LOWER(e.designation) LIKE '%dr%'
           OR LOWER(e.designation) LIKE '%dentist%'
           OR LOWER(e.role) LIKE '%doctor%')
        AND LOWER(e.role) NOT LIKE '%nurse%'
      ORDER BY e.first_name, e.last_name;
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      message: "Doctors Retrieved Successfully!",
      doctors: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error in getDoctors", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getEmployeeByRole = async (req, res) => {
  const { role } = req.params;
  const { hospital_id } = req.query;
  try {
    const query = `
      SELECT *
      FROM employees
       WHERE hospital_id = $2
      AND(
       role = $1
         OR role LIKE $1 || ',%'
         OR role LIKE '%,' || $1
         OR role LIKE '%,' || $1 || ',%'
       )
    `;

    const { rows } = await pool.query(query, [role, hospital_id]);

    res.status(200).json({ employee: rows });
  } catch (error) {
    console.error("Error fetching employees by role:", error);
    res.status(500).json({ error: "Internal Server Error" });
    throw error;
  }
};

// Alternative: More specific doctor filter if you have specific designations
export const getDoctorsByDesignation = async (req, res) => {
  try {
    const { designation } = req.params;

    const query = `
            SELECT e.*,
                   a.address_id, a.address_line1, a.address_line2, a.landmark,
                   a.city, a.district, a.state, a.postal_code, a.country,
                   c.contact_id, c.phone_number, c.email_id,
                   c.emergency_contact_name, c.emergency_contact_no,
                   c.guardian_name, c.guardian_contact_no
            FROM employees e
            LEFT JOIN address a ON e.address_id = a.address_id
            LEFT JOIN communication c ON e.contact_id = c.contact_id
            WHERE LOWER(e.designation) = LOWER($1)
            ORDER BY e.first_name, e.last_name;
        `;

    const result = await pool.query(query, [designation]);

    res.status(200).json({
      message: `Doctors with designation ${designation} Retrieved Successfully!`,
      doctors: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error in getDoctorsByDesignation", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Get doctors by specialization
export const getDoctorsBySpecialization = async (req, res) => {
  try {
    const { specialization } = req.params;

    const query = `
            SELECT e.*,
                   a.address_id, a.address_line1, a.address_line2, a.landmark,
                   a.city, a.district, a.state, a.postal_code, a.country,
                   c.contact_id, c.phone_number, c.email_id,
                   c.emergency_contact_name, c.emergency_contact_no,
                   c.guardian_name, c.guardian_contact_no
            FROM employees e
            LEFT JOIN address a ON e.address_id = a.address_id
            LEFT JOIN communication c ON e.contact_id = c.contact_id
            WHERE LOWER(e.specialization) = LOWER($1)
            ORDER BY e.first_name, e.last_name;
        `;

    const result = await pool.query(query, [specialization]);

    res.status(200).json({
      message: `Doctors with specialization ${specialization} Retrieved Successfully!`,
      doctors: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error in getDoctorsBySpecialization", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAllEmployeesWithNameandrole = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
        SELECT 
    employee_id,
    COALESCE(first_name,'') || ' ' || COALESCE(last_name,'') || ' (' || COALESCE(role,'') || ')' AS full_name_with_role,
    role
  FROM employees
  WHERE hospital_id = $1
    AND LOWER(role) NOT IN ('doctor', 'admin')
  ORDER BY created_at DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      message: "Employees Retrieved Successfully!",
      employees: result.rows,
    });
  } catch (error) {
    console.error("Error in get employee", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// getEmployeesByDesignation for Housekeeping purpose with work location
export const getEmployeesByDesignation = async (req, res) => {
  const client = await pool.connect();

  try {
    const { designation } = req.query;

    if (!designation) {
      return res.status(400).json({
        success: false,
        message: "Please provide a designation, e.g. ?designation=Housekeeper",
      });
    }

    const query = `
      SELECT 
          e.employee_id AS id,
          CONCAT(e.first_name, ' ', e.last_name) AS name,
          COALESCE(
              wl.location_text,
              'Not Assigned'
          ) AS "currentAssignment"
      FROM employees e
      LEFT JOIN schedule_details sd 
          ON e.employee_id = sd.employee_id 
          AND sd.date = CURRENT_DATE
          AND sd.status = 'Scheduled'
      LEFT JOIN work_locations wl 
          ON sd.work_location_id = wl.location_id
      WHERE LOWER(e.designation) = LOWER($1)
      ORDER BY e.employee_id;
    `;

    const result = await client.query(query, [designation]);

    res.status(200).json({
      success: true,
      designation,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching employees by designation:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch employees by designation",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Get employees by department
export const getEmployeesByDepartment = async (req, res) => {
  const client = await pool.connect();

  try {
    const { department } = req.query;

    if (!department) {
      return res.status(400).json({
        success: false,
        message: "Please provide a department",
      });
    }

    const query = `
      SELECT 
          e.employee_id,
          e.first_name,
          e.last_name,
          CONCAT(e.first_name, ' ', e.last_name) AS full_name,
          e.designation,
          e.role,
          e.department,
          e.specialization
      FROM employees e
      WHERE LOWER(e.department) = LOWER($1)
      ORDER BY e.first_name ASC;
    `;

    const result = await client.query(query, [department]);

    res.status(200).json({
      success: true,
      department,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching employees by department:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch employees by department",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

export const getDoctorsWithHighExperience = async (req, res) => {
  const { hospital_id } = req.query;

  try {
    const query = `
      SELECT
        employee_id AS id,
        CONCAT('Dr. ', first_name, ' ', last_name) AS name,
        specialization AS specialty,
        photo_url AS image,
        experience_years
      FROM employees
      WHERE hospital_id = $1
      AND (
        role ILIKE 'Doctor'
        OR role ILIKE 'Doctor,%'
        OR role ILIKE '%,Doctor'
        OR role ILIKE '%,Doctor,%'
      )
        AND is_active = TRUE
      ORDER BY experience_years DESC NULLS LAST, first_name, last_name
      LIMIT 4;
    `;

    const { rows } = await pool.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching doctors:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch doctors",
    });
  }
};

export const getEmployeeAnalytics = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    const { 
      start_date, 
      end_date,
      department: departmentFilter,
      role: roleFilter,
      period = 'monthly'
    } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    // Parse dates or use defaults
    const startDate = start_date ? new Date(start_date) : new Date(new Date().setDate(new Date().getDate() - 90));
    const endDate = end_date ? new Date(end_date) : new Date();

    // Build filter conditions
    let filterConditions = ['e.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramIndex = 2;

    if (departmentFilter) {
      filterConditions.push(`e.department = $${paramIndex}`);
      queryParams.push(departmentFilter);
      paramIndex++;
    }

    if (roleFilter) {
      filterConditions.push(`e.role = $${paramIndex}`);
      queryParams.push(roleFilter);
      paramIndex++;
    }

    const filterClause = filterConditions.join(' AND ');
    const aggregateFilterClause = filterConditions
      .map(condition => condition.replaceAll('e.', 'e2.'))
      .join(' AND ');

    // 1. EMPLOYEE OVERVIEW STATISTICS
    const overviewQuery = `
      SELECT 
        COUNT(*) AS total_employees,
        COUNT(CASE WHEN role = 'doctor' THEN 1 END) AS total_doctors,
        COUNT(CASE WHEN role = 'nurse' THEN 1 END) AS total_nurses,
        COUNT(CASE WHEN role = 'receptionist' THEN 1 END) AS total_receptionists,
        COUNT(CASE WHEN role = 'admin' THEN 1 END) AS total_admins,
        COUNT(CASE WHEN is_active = true THEN 1 END) AS active_employees,
        COUNT(CASE WHEN is_active = false THEN 1 END) AS inactive_employees,
        COUNT(CASE WHEN is_admin = true THEN 1 END) AS admin_users
      FROM employees e
      WHERE ${filterClause}
    `;

    // 2. DEPARTMENT DISTRIBUTION
    const departmentQuery = `
      SELECT 
        department,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage,
        COUNT(CASE WHEN role = 'doctor' THEN 1 END) AS doctors_count,
        COUNT(CASE WHEN role = 'nurse' THEN 1 END) AS nurses_count,
        COUNT(CASE WHEN is_active = true THEN 1 END) AS active_count
      FROM employees e
      WHERE ${filterClause}
      GROUP BY department
      ORDER BY count DESC
    `;

    // 3. ROLE DISTRIBUTION
    const roleQuery = `
      SELECT 
        role,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage,
        COUNT(CASE WHEN is_active = true THEN 1 END) AS active_count
      FROM employees e
      WHERE ${filterClause}
      GROUP BY role
      ORDER BY count DESC
    `;

    // 4. GENDER DISTRIBUTION
    const genderQuery = `
      SELECT 
        gender,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
        AND gender IS NOT NULL
      GROUP BY gender
    `;

    // 5. EMPLOYEE JOINING TREND
    const joiningTrendQuery = `
      SELECT 
        DATE_TRUNC('month', joining_date) AS joining_month,
        COUNT(*) AS new_employees,
        SUM(COUNT(*)) OVER (ORDER BY DATE_TRUNC('month', joining_date)) AS cumulative_employees
      FROM employees e
      WHERE ${filterClause}
        AND joining_date IS NOT NULL
        AND joining_date BETWEEN $${paramIndex} AND $${paramIndex + 1}
      GROUP BY DATE_TRUNC('month', joining_date)
      ORDER BY joining_month
    `;

    // Add date parameters for joining trend
    const joiningParams = [...queryParams, startDate, endDate];

    // 6. EXPERIENCE DISTRIBUTION
    const experienceQuery = `
      SELECT 
        CASE 
          WHEN experience_years < 1 THEN 'Fresher (<1 year)'
          WHEN experience_years BETWEEN 1 AND 3 THEN 'Junior (1-3 years)'
          WHEN experience_years BETWEEN 4 AND 7 THEN 'Mid-Level (4-7 years)'
          WHEN experience_years BETWEEN 8 AND 15 THEN 'Senior (8-15 years)'
          WHEN experience_years > 15 THEN 'Expert (>15 years)'
          ELSE 'Not Specified'
        END AS experience_level,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
      GROUP BY experience_level
      ORDER BY MIN(experience_years)
    `;

    // 7. SPECIALIZATION DISTRIBUTION
    const specializationQuery = `
      SELECT 
        specialization,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause} AND e2.role = 'doctor'), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
        AND role = 'doctor'
        AND specialization IS NOT NULL
        AND specialization != ''
      GROUP BY specialization
      ORDER BY count DESC
      LIMIT 10
    `;

    // 8. DOCTOR WORKLOAD (visits handled)
    const workloadQuery = `
      SELECT 
        e.employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
        e.role,
        e.department,
        e.designation,
        COUNT(ov.visit_id) AS total_visits_handled,
        COUNT(CASE WHEN ov.visit_type = 'new' THEN 1 END) AS new_visits,
        COUNT(CASE WHEN ov.visit_type = 'followup' THEN 1 END) AS followup_visits,
        COUNT(DISTINCT ov.patient_id) AS unique_patients
      FROM employees e
      LEFT JOIN opd_visits ov ON e.employee_id = ov.created_by 
        AND ov.hospital_id = $1
        AND ov.visit_date BETWEEN $${paramIndex} AND $${paramIndex + 1}
      WHERE ${filterClause}
        AND e.role = 'doctor'
      GROUP BY e.employee_id, e.first_name, e.last_name, e.role, e.department, e.designation
      ORDER BY total_visits_handled DESC
      LIMIT 20
    `;

    // Add date parameters for workload
    const workloadParams = [...queryParams, startDate, endDate];

    // 9. EMPLOYEE AGE GROUP DISTRIBUTION
    const ageGroupQuery = `
      SELECT 
        CASE 
          WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) < 25 THEN 'Under 25'
          WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) BETWEEN 25 AND 35 THEN '25-35'
          WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) BETWEEN 36 AND 45 THEN '36-45'
          WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) BETWEEN 46 AND 55 THEN '46-55'
          WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)) > 55 THEN 'Above 55'
          ELSE 'Not Specified'
        END AS age_group,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
        AND dob IS NOT NULL
      GROUP BY age_group
      ORDER BY MIN(EXTRACT(YEAR FROM AGE(CURRENT_DATE, dob)))
    `;

    // 10. EMPLOYMENT TYPE DISTRIBUTION
    const employmentTypeQuery = `
      SELECT 
        employment_type,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
      GROUP BY employment_type
    `;

    // 11. QUALIFICATION DISTRIBUTION
    const qualificationQuery = `
      SELECT 
        qualification,
        COUNT(*) AS count,
        ROUND((COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM employees e2 WHERE ${aggregateFilterClause}), 0)), 2) AS percentage
      FROM employees e
      WHERE ${filterClause}
        AND qualification IS NOT NULL
        AND qualification != ''
      GROUP BY qualification
      ORDER BY count DESC
      LIMIT 10
    `;

    // 12. DOCTOR FOLLOW-UP ANALYSIS
    const followUpQuery = `
      SELECT 
        e.employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS doctor_name,
        COUNT(DISTINCT f.follow_up_id) AS total_follow_ups,
        COUNT(DISTINCT f.patient_id) AS unique_followup_patients,
        COUNT(DISTINCT DATE(f.created_at)) AS active_followup_days
      FROM employees e
      LEFT JOIN follow_ups f ON e.employee_id = f.employee_id
        AND f.hospital_id = $1
        AND f.created_at BETWEEN $${paramIndex} AND $${paramIndex + 1}
      WHERE ${filterClause}
        AND e.role = 'doctor'
      GROUP BY e.employee_id, e.first_name, e.last_name
      ORDER BY total_follow_ups DESC
      LIMIT 10
    `;

    // Execute all queries in parallel
    const [
      overview,
      departmentDistribution,
      roleDistribution,
      gender,
      joiningTrend,
      experience,
      specialization,
      workload,
      ageGroup,
      employmentType,
      qualification,
      followUp
    ] = await Promise.all([
      pool.query(overviewQuery, queryParams),
      pool.query(departmentQuery, queryParams),
      pool.query(roleQuery, queryParams),
      pool.query(genderQuery, queryParams),
      pool.query(joiningTrendQuery, joiningParams),
      pool.query(experienceQuery, queryParams),
      pool.query(specializationQuery, queryParams),
      pool.query(workloadQuery, workloadParams),
      pool.query(ageGroupQuery, queryParams),
      pool.query(employmentTypeQuery, queryParams),
      pool.query(qualificationQuery, queryParams),
      pool.query(followUpQuery, workloadParams)
    ]);

    // Calculate additional stats
    const totalEmployees = overview.rows[0]?.total_employees || 0;
    const activeEmployees = overview.rows[0]?.active_employees || 0;

    // Prepare response
    const analytics = {
      summary: {
        total_employees: parseInt(totalEmployees),
        total_doctors: parseInt(overview.rows[0]?.total_doctors) || 0,
        total_nurses: parseInt(overview.rows[0]?.total_nurses) || 0,
        total_receptionists: parseInt(overview.rows[0]?.total_receptionists) || 0,
        total_admins: parseInt(overview.rows[0]?.total_admins) || 0,
        active_employees: parseInt(activeEmployees),
        inactive_employees: parseInt(overview.rows[0]?.inactive_employees) || 0,
        admin_users: parseInt(overview.rows[0]?.admin_users) || 0,
        active_percentage: totalEmployees > 0 ? Math.round((activeEmployees / totalEmployees) * 100) : 0
      },
      distribution: {
        by_department: departmentDistribution.rows,
        by_role: roleDistribution.rows,
        by_gender: gender.rows,
        by_age_group: ageGroup.rows,
        by_employment_type: employmentType.rows,
        by_experience: experience.rows,
        by_qualification: qualification.rows
      },
      professional: {
        top_specializations: specialization.rows
      },
      trends: {
        joining_trend: joiningTrend.rows
      },
      performance: {
        doctor_workload: workload.rows,
        doctor_followups: followUp.rows
      },
      filters: {
        department: departmentFilter || 'All',
        role: roleFilter || 'All',
        date_range: {
          start_date: startDate.toISOString().split('T')[0],
          end_date: endDate.toISOString().split('T')[0]
        }
      }
    };

    return res.status(200).json({
      success: true,
      message: 'Employee analytics retrieved successfully',
      data: analytics
    });

  } catch (error) {
    console.error('Error fetching employee analytics:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching employee analytics',
      error: error.message
    });
  }
};
