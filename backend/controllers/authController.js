import bcryptjs from "bcryptjs";
import { checkSecondStep } from "../routes/twoStep.js";
import jwt from "jsonwebtoken";
import pool from "../config/database.js";
import { getHospitalSubscriptionState } from "./common/plan.Controller.js";
import {
  generateOtp,
  sendAllowed,
  storeOtp,
  verifyStoredOtp,
} from "../services/otpService.js";
import { sendTemplateText, whatsappReady } from "../services/whatsappService.js";
import { sendPasswordResetOtpEmail } from "../services/mailerService.js";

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
      req.body.check_only !== true &&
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
    const emailQuery = "SELECT * FROM communication WHERE LOWER(email_id) = LOWER($1)";
    const emailResult = await pool.query(emailQuery, [email.trim()]);

    // check_only: the sign-in page asks which branches to offer, before Sign in is pressed. Never signs in.
    const checkOnly = req.body.check_only === true;

    if (emailResult.rows.length === 0) {
      if (checkOnly) { res.locals.failed = true; return res.json({ hospitals: [] }); }
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // The same email can belong to staff of more than one hospital. Only accounts whose password
    // matches are candidates, so hospital names are shown only after a correct password.
    let passwordOk = false;
    const staff = [];
    for (const row of emailResult.rows) {
      if (!(await bcryptjs.compare(password, row.password))) continue;
      passwordOk = true;
      const { rows } = await pool.query("SELECT * FROM employees WHERE contact_id = $1", [row.contact_id]);
      if (rows[0]) staff.push(rows[0]);
    }

    if (checkOnly) {
      res.locals.failed = !passwordOk;
      const { rows: hospitals } = staff.length > 1
        ? await pool.query(
          "SELECT hospital_id, hospital_name FROM hospital_info WHERE hospital_id = ANY($1::int[]) ORDER BY hospital_name",
          [staff.map((e) => e.hospital_id)],
        )
        : { rows: [] };
      return res.json({ hospitals });
    }

    if (!passwordOk) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    let user = staff[0];
    if (staff.length > 1) {
      user = staff.find((e) => String(e.hospital_id) === String(req.body.hospital_id));
      if (!user) {
        const { rows: hospitals } = await pool.query(
          "SELECT hospital_id, hospital_name FROM hospital_info WHERE hospital_id = ANY($1::int[]) ORDER BY hospital_name",
          [staff.map((e) => e.hospital_id)],
        );
        return res.status(409).json({ message: "Choose your hospital", needs_hospital: true, hospitals });
      }
    }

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

    // Two-step login: only accounts that turned it on are asked for the code
    const second = await checkSecondStep(user, req.body.code);
    if (second) return res.status(401).json({ message: second, needs_code: true });

    // Fetch hospital details with country and currency
    const hospitalQuery = `
      SELECT 
        h.hospital_id,
        h.hospital_name,
        h.hospital_code,
        h.logo_url,
        h.facility_type,
        h.speciality,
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
        facility_type: hospital.facility_type,
        speciality: hospital.speciality,
        hospital_address: hospital.address,

        // Country and Currency details
        country_name: hospital.country_name,
        country_code: hospital.country_code,
        currency_name: hospital.currency_name,
        currency: hospital.currency_code,
        address: [hospital.address, hospital.country_name].filter(Boolean).join(", "),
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
        facility_type: hospital.facility_type,
        speciality: hospital.speciality,
        hospital_address: hospital.address,


        // Country and Currency details
        country_name: hospital.country_name,
        country_code: hospital.country_code,
        currency_name: hospital.currency_name,
        currency: `${hospital.currency_code} (${hospital.currency_name})`,
        address: [hospital.address, hospital.country_name].filter(Boolean).join(", "),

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
      // read now, not from the sign-in: the menu grows with the plan, and the address is added later in Settings
      const now = (await pool.query("SELECT facility_type, speciality, address AS hospital_address FROM hospital_info WHERE hospital_id = $1", [decoded.hospital_id])).rows[0];
      if (now) Object.assign(decoded, now, { address: [now.hospital_address, decoded.country_name].filter(Boolean).join(", ") });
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
        facility_type: decoded.facility_type,
        speciality: decoded.speciality,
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

// Stored numbers may be written "+91 98765 43210" or "9876543210": match on the last 10 digits.
const findPatientPhone = async (hospital_id, phone) => {
  const { rows } = await pool.query(
    `SELECT p.patient_id, c.phone_number, CONCAT(p.first_name, ' ', p.last_name) AS patient_name
       FROM communication c JOIN patients p ON p.contact_id = c.contact_id
      WHERE c.hospital_id = $1
        AND RIGHT(regexp_replace(c.phone_number, '\\D', '', 'g'), 10) = RIGHT(regexp_replace($2, '\\D', '', 'g'), 10)
      ORDER BY p.is_main_profile DESC LIMIT 1`,
    [hospital_id, phone],
  );
  return rows[0];
};

export const hospitalName = async (req, res) => {
  const { rows } = await pool.query("SELECT hospital_name, logo_url FROM hospital_info WHERE hospital_id = $1", [parseInt(req.params.id) || 0]);
  return rows[0] ? res.json({ success: true, name: rows[0].hospital_name, logo: rows[0].logo_url }) : res.status(404).json({ success: false });
};

// Testing only: one pretend number gets a fixed code and nothing is sent. Both settings must be there,
// and it is off on a live server (NODE_ENV=production).
const testCodeFor = (digits) => {
  const { NODE_ENV, PATIENT_TEST_PHONE: phone, PATIENT_TEST_CODE: code } = process.env;
  return NODE_ENV !== "production" && /^\d{6}$/.test(code || "") && phone && digits.slice(-10) === phone.slice(-10) ? code : null;
};

export const sendOtp = async (req, res) => {
  const { PhoneNumber, mode, hospital_id } = req.body;
  try {
    const digits = String(PhoneNumber ?? "").replace(/\D/g, "");
    if (digits.length < 10) return res.status(400).json({ success: false, message: "Enter a valid mobile number" });
    if (!hospital_id) return res.status(400).json({ success: false, message: "Hospital ID is required" });
    if (!["login", "register"].includes(mode)) {
      return res.status(400).json({ success: false, message: "Invalid mode. Use 'login' or 'register'." });
    }

    const test = testCodeFor(digits); // sends nothing, so it needs no WhatsApp and no wait between codes
    // checked before looking the number up, so the answer is the same for patients and strangers
    if (!test && !whatsappReady()) {
      return res.status(503).json({ success: false, message: "Sign-in codes are not available yet. Please ask the front desk." });
    }

    const found = await findPatientPhone(hospital_id, PhoneNumber);
    if (mode === "register" && found) {
      return res.status(409).json({ success: false, message: "Phone number is already registered. Please login." });
    }
    const reply = { success: true, message: "If this number is registered, a code has been sent." };
    // same answer for unknown numbers, so the form cannot be used to find out who is a patient
    if (mode === "login" && !found) return res.status(200).json(reply);

    if (!test && !sendAllowed(`${hospital_id}|${digits.slice(-10)}`)) {
      return res.status(429).json({ success: false, message: "Please wait a minute before asking for another code." });
    }

    const phone = found?.phone_number ?? PhoneNumber;
    const otp = test ?? generateOtp();
    await storeOtp(hospital_id, phone, otp);
    if (test) return res.status(200).json({ ...reply, channel: "whatsapp" });

    // Meta "Authentication" template verify_otp_usecase: "OTP Code: {{1}}. This is your OTP code for {{2}}." plus a Copy code button.
    const name = (await pool.query("SELECT hospital_name FROM hospital_info WHERE hospital_id = $1", [hospital_id])).rows[0]?.hospital_name || "HealthXP";
    await sendTemplateText({ to: phone, template: process.env.WHATSAPP_OTP_TEMPLATE || "healthxp_login_otp", language: process.env.WHATSAPP_OTP_LANG || "en_US", params: [otp, name], buttons: [otp] });
    return res.status(200).json({ ...reply, channel: "whatsapp" });
  } catch (err) {
    console.error("Error in sendOtp:", err.message);
    return res.status(500).json({ success: false, message: "We could not send the code. Please try again, or ask the front desk." });
  }
};

export const verifyOtp = async (req, res) => {
  let { PhoneNumber, otp, mode, hospital_id } = req.body;

  try {
    if (!PhoneNumber || !otp || !hospital_id || !mode) {
      return res.status(400).json({
        success: false,
        message: "Phone number, OTP, hospital_id and mode are required",
      });
    }

    // the code was stored under the number as saved for the patient
    const known = mode === "login" ? await findPatientPhone(hospital_id, PhoneNumber) : null;
    PhoneNumber = known?.phone_number ?? PhoneNumber;
    const otpResult = await verifyStoredOtp(
      hospital_id,
      PhoneNumber,
      String(otp)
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

// Send Password Reset OTP to user's email + log OTP on backend console
export const forgotPassword = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const normalizedEmail = String(rawEmail || "").trim().toLowerCase();

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    if (
      process.env.ADMIN_EMAIL &&
      normalizedEmail === process.env.ADMIN_EMAIL.trim().toLowerCase()
    ) {
      return res.status(400).json({
        success: false,
        message: "Super Admin password is managed via environment configuration.",
      });
    }

    const userRes = await pool.query(
      `SELECT c.contact_id, c.email_id, e.employee_id, e.first_name, e.last_name, e.is_active
       FROM communication c
       LEFT JOIN employees e ON e.contact_id = c.contact_id
       WHERE LOWER(c.email_id) = LOWER($1)
       ORDER BY c.contact_id ASC`,
      [normalizedEmail]
    );

    if (userRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No user account found with that email address.",
      });
    }

    const activeRow =
      userRes.rows.find((r) => r.employee_id && r.is_active !== false) ||
      userRes.rows[0];

    if (
      userRes.rows.every((r) => r.employee_id && r.is_active === false)
    ) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact administrator.",
      });
    }

    const otp = generateOtp();
    const otpHash = await bcryptjs.hash(otp, 10);

    await pool.query(
      `INSERT INTO password_reset_otps (email, otp_hash, attempts, expires_at, created_at)
       VALUES ($1, $2, 0, NOW() + INTERVAL '10 minutes', CURRENT_TIMESTAMP)
       ON CONFLICT (email) DO UPDATE SET
         otp_hash = EXCLUDED.otp_hash,
         attempts = 0,
         expires_at = EXCLUDED.expires_at,
         created_at = CURRENT_TIMESTAMP`,
      [normalizedEmail, otpHash]
    );

    // Log OTP on the backend server console as requested
    console.log(
      `🔐 [PASSWORD RESET OTP] Email: ${normalizedEmail} | OTP: ${otp} (expires in 10 minutes)`
    );

    const recipientName = `${activeRow.first_name || ""} ${activeRow.last_name || ""}`.trim();
    const mailResult = await sendPasswordResetOtpEmail({
      to: activeRow.email_id || normalizedEmail,
      name: recipientName,
      otp,
    });

    if (mailResult?.error) {
      return res.status(200).json({
        success: true,
        message:
          "OTP generated (logged on server). SMTP delivery reported an error—please check server logs or SMTP configuration.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Password reset OTP sent to your email address.",
    });
  } catch (error) {
    console.error("Error in forgotPassword:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate password reset OTP",
      error: error.message,
    });
  }
};

// Verify Password Reset OTP and update user's password in communication
export const resetPassword = async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();
    const newPassword = String(req.body?.new_password || "");

    if (!normalizedEmail || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Email, OTP, and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    const otpRes = await pool.query(
      `SELECT id, otp_hash, attempts, expires_at
       FROM password_reset_otps
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (otpRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active OTP found for this email. Please request a new OTP.",
      });
    }

    const otpRow = otpRes.rows[0];
    if (new Date() > new Date(otpRow.expires_at)) {
      await pool.query(`DELETE FROM password_reset_otps WHERE id = $1`, [otpRow.id]);
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (otpRow.attempts >= 5) {
      await pool.query(`DELETE FROM password_reset_otps WHERE id = $1`, [otpRow.id]);
      return res.status(429).json({
        success: false,
        message: "Too many invalid OTP attempts. Please request a new OTP.",
      });
    }

    const isOtpValid = await bcryptjs.compare(otp, otpRow.otp_hash);
    if (!isOtpValid) {
      await pool.query(
        `UPDATE password_reset_otps SET attempts = attempts + 1 WHERE id = $1`,
        [otpRow.id]
      );
      return res.status(400).json({
        success: false,
        message: "Invalid OTP. Please check the code and try again.",
      });
    }

    const hashedPassword = await bcryptjs.hash(newPassword, 10);
    const updateRes = await pool.query(
      `UPDATE communication
       SET password = $1, updated_at = CURRENT_TIMESTAMP
       WHERE LOWER(email_id) = LOWER($2)
       RETURNING contact_id`,
      [hashedPassword, normalizedEmail]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    await pool.query(`DELETE FROM password_reset_otps WHERE id = $1`, [otpRow.id]);

    console.log(`✅ [PASSWORD RESET COMPLETED] Email: ${normalizedEmail}`);
    return res.status(200).json({
      success: true,
      message: "Password reset successful. You can now sign in with your new password.",
    });
  } catch (error) {
    console.error("Error in resetPassword:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to reset password",
      error: error.message,
    });
  }
};