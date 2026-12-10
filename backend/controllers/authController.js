import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import pool from "../config/database.js";
import { getHospitalSubscriptionState } from "./common/plan.Controller.js";
import {
  generateOtp,
  storeOtp,
  verifyStoredOtp,
} from "../services/otpService.js";
import { sendSmsOtp } from "../services/smsService.js";

// login function only for admin and employees
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    // Check if credentials match admin credentials from environment
    if (
      email === process.env.ADMIN_EMAIL &&
      password === process.env.ADMIN_PASSWORD
    ) {
      // Generate JWT token
      const token = jwt.sign(
        {
          email: process.env.ADMIN_EMAIL,
          role: process.env.ADMIN_ROLE,
        },
        process.env.JWT_SECRET,
        { expiresIn: "24h" },
      );

      return res.status(200).json({
        message: "Login successful",
        token,
        user: {
          id: 1,
          email: process.env.ADMIN_EMAIL,
          role: process.env.ADMIN_ROLE,
        },
      });
    }

    // If not admin credentials, check database
    const emailQuery = "SELECT * FROM communication WHERE email_id = $1";
    const emailResult = await pool.query(emailQuery, [email]);

    if (emailResult.rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const isPasswordValid = await bcryptjs.compare(
      password,
      emailResult.rows[0].password,
    );

    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Getting employee if credentials matches
    const userQuery = "SELECT * FROM employees WHERE contact_id = $1";
    const userResult = await pool.query(userQuery, [
      emailResult.rows[0].contact_id,
    ]);
    const user = userResult.rows[0];

    // Check if employee exists
    if (!user) {
      return res.status(404).json({
        message: "Employee record not found for this user"
      });
    }

    // Check if employee is active
    if (user.is_active === false) {
      return res.status(403).json({
        message: "Your account is inactive. Please contact administrator."
      });
    }

    // Fetch hospital details with country and currency
    const hospitalQuery = `
      SELECT 
        h.hospital_id,
        h.hospital_name,
        h.hospital_code,
        h.logo_url,
        h.is_active as hospital_active,
        h.address,
        c.country_name,
        c.country_code,
        c.currency_name,
        c.currency_code
      FROM hospital_info h
      LEFT JOIN country_currency c ON h.country_id = c.country_id
      WHERE h.hospital_id = $1
    `;

    const hospitalResult = await pool.query(hospitalQuery, [user.hospital_id]);

    if (hospitalResult.rows.length === 0) {
      return res.status(404).json({
        message: "Hospital not found for this user"
      });
    }

    const hospital = hospitalResult.rows[0];

    // Check if hospital is active
    if (!hospital.hospital_active) {
      return res.status(403).json({
        message: "Hospital account is inactive. Please contact administrator."
      });
    }

    // Check hospital subscription status & free trial eligibility
    const subState = await getHospitalSubscriptionState(pool, user.hospital_id);

    // Fetch assigned store for this employee
    let userStore = null;
    const inchargeCheck = await pool.query(
      `SELECT sm.store_id, sm.hospital_id, sm.store_name, sm.store_code, sm.store_type 
       FROM store_incharge si 
       JOIN store_master sm ON sm.store_id = si.store_id 
       WHERE si.employee_id = $1 AND si.is_active = TRUE AND sm.is_active = TRUE 
       ORDER BY si.is_main_incharge DESC, si.created_at DESC LIMIT 1`,
      [user.employee_id]
    );
    if (inchargeCheck.rows.length > 0) {
      userStore = inchargeCheck.rows[0];
    } else {
      const defaultStoreRes = await pool.query(
        `SELECT sm.store_id, sm.hospital_id, sm.store_name, sm.store_code, sm.store_type 
         FROM store_master sm 
         WHERE sm.hospital_id = $1 AND sm.is_active = TRUE 
         ORDER BY CASE WHEN sm.store_type ILIKE '%PHARMACY%' THEN 0 ELSE 1 END, sm.store_id ASC LIMIT 1`,
        [user.hospital_id]
      );
      if (defaultStoreRes.rows.length > 0) {
        userStore = defaultStoreRes.rows[0];
      }
    }

    // Generate JWT token with all details
    const token = jwt.sign(
      {
        // Employee details
        id: user.employee_id,
        hospital_id: user.hospital_id,
        first_name: user.first_name,
        last_name: user.last_name,
        name: `${user.first_name} ${user.last_name}`,
        email: email,
        role: user.role,
        department: user.department,
        signatureUrl: user.signature_url,
        store: userStore,

        // Hospital details
        hospital_name: hospital.hospital_name,
        hospital_code: hospital.hospital_code,
        hospital_logo: hospital.logo_url,
        hospital_address: hospital.address,

        // Country and Currency details
        country_name: hospital.country_name,
        country_code: hospital.country_code,
        currency_name: hospital.currency_name,
        currency: hospital.currency_code,
        address: `${hospital.address}, ${hospital.country_name}`,
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" },
    );

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.employee_id,
        hospital_id: user.hospital_id,
        first_name: user.first_name,
        last_name: user.last_name,
        name: `${user.first_name} ${user.last_name}`,
        email: email,
        role: user.role,
        department: user.department,
        signatureUrl: user.signature_url,
        store: userStore,

        // Hospital details
        hospital_name: hospital.hospital_name,
        hospital_code: hospital.hospital_code,
        hospital_logo: hospital.logo_url,
        hospital_address: hospital.address,


        // Country and Currency details
        country_name: hospital.country_name,
        country_code: hospital.country_code,
        currency_name: hospital.currency_name,
        currency: `${hospital.currency_code} (${hospital.currency_name})`,
        address: `${hospital.address}, ${hospital.country_name}`,

        // Subscription details
        has_active_subscription: subState.has_active_subscription,
        subscription: subState.active_subscription,
        has_used_free_trial: subState.has_used_free_trial,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message
    });
  }
};

export const verifyToken = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    let subState = {
      has_active_subscription: true,
      active_subscription: null,
      has_used_free_trial: false,
    };
    const isSuper = decoded.role?.toLowerCase() === "super admin";
    if (!isSuper && decoded.hospital_id) {
      subState = await getHospitalSubscriptionState(pool, decoded.hospital_id);
    }

    res.status(200).json({
      message: "Token is valid",
      user: {
        id: decoded.id,
        hospital_id: decoded.hospital_id,
        name: decoded.name,
        email: decoded.email,
        role: decoded.role,
        department: decoded.department,
        signatureUrl: decoded.signatureUrl,
        store: decoded.store,

        // Hospital details
        hospital_name: decoded.hospital_name,
        hospital_code: decoded.hospital_code,
        hospital_logo: decoded.hospital_logo,
        hospital_address: decoded.hospital_address,

        // Country and Currency details
        country_name: decoded.country_name,
        country_code: decoded.country_code,
        currency_name: decoded.currency_name,
        currency: decoded.currency,
        address: decoded.address,

        // Live subscription state
        has_active_subscription: subState.has_active_subscription,
        subscription: subState.active_subscription,
        has_used_free_trial: subState.has_used_free_trial,
      },
    });
  } catch (error) {
    console.error("Token verification error:", error);
    res.status(401).json({ message: "Invalid token" });
  }
};

export const sendOtp = async (req, res) => {
  const { PhoneNumber, mode, hospital_id } = req.body;

  //console.log(
  //   `Received request to send OTP for ${PhoneNumber} in mode: ${mode}, hospital_id: ${hospital_id}`
  // );

  try {
    if (!PhoneNumber) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required",
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital ID is required",
      });
    }

    let patientName = "User";

    const result = await pool.query(
      `
      SELECT
          p.patient_id,
          CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
          c.contact_id
      FROM communication c
      INNER JOIN patients p
          ON p.contact_id = c.contact_id
      WHERE c.hospital_id = $1
        AND c.phone_number = $2
      `,
      [hospital_id, PhoneNumber]
    );

    if (mode === "login") {
      // Patient must exist
      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Phone number not registered. Please register first.",
        });
      }

      patientName = result.rows[0].patient_name;
    } else if (mode === "register") {
      // Patient should NOT exist
      if (result.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Phone number is already registered. Please login.",
        });
      }

      patientName = "User";
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid mode. Use 'login' or 'register'.",
      });
    }

    const otp = generateOtp();

    await storeOtp(hospital_id, PhoneNumber, otp);

    await sendSmsOtp(PhoneNumber, patientName, otp);

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully",
    });

  } catch (err) {
    console.error("Error in sendOtp:", err);

    return res.status(500).json({
      success: false,
      message: "Could not send OTP",
    });
  }
};

export const verifyOtp = async (req, res) => {
  const { PhoneNumber, otp, mode, hospital_id } = req.body;

  try {
    if (!PhoneNumber || !otp || !hospital_id || !mode) {
      return res.status(400).json({
        success: false,
        message: "Phone number, OTP, hospital_id and mode are required",
      });
    }

    // Verify OTP
    const otpResult = await verifyStoredOtp(
      hospital_id,
      PhoneNumber,
      otp
    );

    if (!otpResult.success) {
      return res.status(400).json(otpResult);
    }

    // if mode is register, we don't need to fetch patient details, just return success

    if (mode === "register") {
      return res.status(200).json({
        success: true,
        message: "OTP verified successfully.",
      });
    }

    // if mode is login, we need to fetch patient details and return token

    const commResult = await pool.query(
      `
      SELECT contact_id
      FROM communication
      WHERE hospital_id = $1
        AND phone_number = $2
      `,
      [hospital_id, PhoneNumber]
    );

    if (commResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Phone number not registered.",
      });
    }

    const contactId = commResult.rows[0].contact_id;

    const patientResult = await pool.query(
      `
      SELECT 
        p.patient_id, p.hospital_id, p.umr_no, p.first_name, p.last_name,
        p.date_of_birth, p.age, p.gender, p.blood_group, p.photo_url,
        p.is_main_profile, p.relationship, p.parent_patient_id,
        c.phone_number, c.email_id
      FROM patients p
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.contact_id = $1
      ORDER BY p.is_main_profile DESC, p.created_at ASC
      `,
      [contactId]
    );

    if (patientResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient record not found.",
      });
    }

    // Default active profile: main profile or the first profile
    const activePatient =
      patientResult.rows.find((p) => p.is_main_profile) || patientResult.rows[0];

    const token = jwt.sign(
      {
        id: activePatient.patient_id,
        hospital_id: activePatient.hospital_id,
        is_main_profile: activePatient.is_main_profile,
        relationship: activePatient.relationship,
        role: "patient",
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "24h",
      }
    );

    const profiles = patientResult.rows.map((p) => ({
      id: p.patient_id,
      patient_id: p.patient_id,
      hospital_id: p.hospital_id,
      first_name: p.first_name,
      last_name: p.last_name,
      name: `${p.first_name} ${p.last_name}`,
      date_of_birth: p.date_of_birth,
      age: p.age,
      gender: p.gender,
      blood_group: p.blood_group,
      is_main_profile: p.is_main_profile,
      relationship: p.relationship,
      photo_url: p.photo_url,
      umr_no: p.umr_no,
    }));

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully.",
      token,
      user: {
        id: activePatient.patient_id,
        first_name: activePatient.first_name,
        last_name: activePatient.last_name,
        name: `${activePatient.first_name} ${activePatient.last_name}`,
        phone_number: activePatient.phone_number,
        email: activePatient.email_id,
        is_main_profile: activePatient.is_main_profile,
        relationship: activePatient.relationship,
        photo_url: activePatient.photo_url,
        umr_no: activePatient.umr_no,
        role: "patient",
      },
      profiles,
    });

  } catch (err) {
    console.error("OTP verification error:", err);

    return res.status(500).json({
      success: false,
      message: "Could not verify OTP",
      error:
        process.env.NODE_ENV === "development"
          ? err.message
          : undefined,
    });
  }
};

/**
 * Select / switch active patient profile (Netflix style)
 */
export const selectPatientProfile = async (req, res) => {
  try {
    const { patient_id, patientId, hospital_id } = req.body;
    const targetId = patient_id || patientId;

    if (!targetId || isNaN(parseInt(targetId))) {
      return res.status(400).json({
        success: false,
        message: "Valid Patient ID is required",
      });
    }

    const query = `
      SELECT 
        p.*,
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, p.date_of_birth))::INTEGER AS calculated_age,
        a.address_id, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.country, a.postal_code,
        c.contact_id, c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no
      FROM patients p
      LEFT JOIN address a ON p.address_id = a.address_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE p.patient_id = $1
      ${hospital_id ? "AND p.hospital_id = $2" : ""}
    `;
    const params = hospital_id ? [parseInt(targetId), parseInt(hospital_id)] : [parseInt(targetId)];
    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const patient = result.rows[0];

    const token = jwt.sign(
      {
        id: patient.patient_id,
        hospital_id: patient.hospital_id,
        is_main_profile: patient.is_main_profile,
        relationship: patient.relationship,
        role: "patient",
      },
      process.env.JWT_SECRET,
      { expiresIn: "24h" }
    );

    return res.status(200).json({
      success: true,
      message: `Active profile selected: ${patient.first_name} ${patient.last_name}`,
      token,
      user: {
        id: patient.patient_id,
        hospital_id: patient.hospital_id,
        first_name: patient.first_name,
        last_name: patient.last_name,
        name: `${patient.first_name} ${patient.last_name}`,
        email: patient.email_id,
        phone_number: patient.phone_number,
        is_main_profile: patient.is_main_profile,
        relationship: patient.relationship,
        photo_url: patient.photo_url,
        umr_no: patient.umr_no,
        role: "patient",
      },
      patient,
    });
  } catch (error) {
    console.error("Select profile error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};