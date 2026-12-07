import pool from "../config/database.js";
import bcrypt from "bcryptjs";

// Generate 6-digit OTP
export const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const storeOtp = async (hospitalId, phoneNumber, otp) => {
  const hashedOtp = await bcrypt.hash(otp, 10);

  await pool.query(
    `
    INSERT INTO otps (
      hospital_id,
      phone_number,
      otp,
      attempts,
      expires_at,
      created_at
    )
    VALUES (
      $1,
      $2,
      $3,
      0,
      NOW() + INTERVAL '5 minutes',
      NOW()
    )
    ON CONFLICT (hospital_id, phone_number)
    DO UPDATE SET
      otp = EXCLUDED.otp,
      attempts = 0,
      expires_at = EXCLUDED.expires_at,
      created_at = NOW();
    `,
    [hospitalId, phoneNumber, hashedOtp]
  );
};

export const verifyStoredOtp = async (
  hospitalId,
  phoneNumber,
  enteredOtp
) => {
  const client = await pool.connect();
console.log(hospitalId,phoneNumber,enteredOtp);
  try {
    await client.query("BEGIN");

    const result = await client.query(
      `
      SELECT
        id,
        otp,
        attempts,
        expires_at
      FROM otps
      WHERE hospital_id = $1
        AND phone_number = $2
      FOR UPDATE
      `,
      [hospitalId, phoneNumber]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");

      return {
        success: false,
        message: "OTP not found.",
      };
    }

    const otpRow = result.rows[0];

    // OTP Expired
    if (new Date() > otpRow.expires_at) {
      await client.query(
        `
        DELETE FROM otps
        WHERE hospital_id = $1
          AND phone_number = $2
        `,
        [hospitalId, phoneNumber]
      );

      await client.query("COMMIT");

      return {
        success: false,
        message: "OTP has expired.",
      };
    }

    // Maximum attempts exceeded
    if (otpRow.attempts >= 5) {
      await client.query(
        `
        DELETE FROM otps
        WHERE hospital_id = $1
          AND phone_number = $2
        `,
        [hospitalId, phoneNumber]
      );

      await client.query("COMMIT");

      return {
        success: false,
        message: "Maximum OTP attempts exceeded.",
      };
    }

    // Verify OTP
    const isMatch = await bcrypt.compare(enteredOtp, otpRow.otp);

    if (!isMatch) {
      await client.query(
        `
        UPDATE otps
        SET attempts = attempts + 1
        WHERE hospital_id = $1
          AND phone_number = $2
        `,
        [hospitalId, phoneNumber]
      );

      await client.query("COMMIT");

      return {
        success: false,
        message: "Invalid OTP.",
      };
    }

    // OTP Verified - Delete OTP
    await client.query(
      `
      DELETE FROM otps
      WHERE hospital_id = $1
        AND phone_number = $2
      `,
      [hospitalId, phoneNumber]
    );

    await client.query("COMMIT");

    return {
      success: true,
      message: "OTP verified successfully.",
    };

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};