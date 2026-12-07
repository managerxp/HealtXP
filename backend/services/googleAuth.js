import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import jwt from "jsonwebtoken";
import pool from "../config/database.js";

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:5000/api/auth/google/callback",
      scope: ["profile", "email"],
    },
    async (accessToken, refreshToken, profile, done) => {
      const client = await pool.connect();
      try {
        const email = profile.emails[0].value;
        const firstName = profile.name.givenName || "";
        const lastName = profile.name.familyName || "";

        // Query patients directly by email — avoids false-positive hits from
        // employee communication records that share the same email
        const patientResult = await client.query(
          `SELECT p.patient_id, p.first_name, p.last_name,
                  p.contact_id, p.address_id,
                  c.phone_number, c.email_id
           FROM patients p
           JOIN communication c ON p.contact_id = c.contact_id
           WHERE c.email_id = $1
           ORDER BY p.patient_id DESC
           LIMIT 1`,
          [email]
        );

        let patient = patientResult.rows[0];

        if (!patient) {
          // New patient — create their own address, communication, and patient rows
          const addrResult = await client.query(
            `INSERT INTO address DEFAULT VALUES RETURNING address_id`
          );
          const addressId = addrResult.rows[0].address_id;

          const commResult = await client.query(
            `INSERT INTO communication (email_id) VALUES ($1) RETURNING contact_id`,
            [email]
          );
          const contactId = commResult.rows[0].contact_id;

          const insertResult = await client.query(
            `INSERT INTO patients (first_name, last_name, address_id, contact_id)
             VALUES ($1, $2, $3, $4)
             RETURNING patient_id, first_name, last_name, address_id, contact_id`,
            [firstName, lastName, addressId, contactId]
          );

          patient = { ...insertResult.rows[0], email_id: email, phone_number: null };
        }

        const resolvedEmail = patient.email_id || email;

        const token = jwt.sign(
          { patientId: patient.patient_id, email: resolvedEmail },
          process.env.JWT_SECRET,
          { expiresIn: "7d" }
        );

        const userData = {
          id: patient.patient_id,
          email: resolvedEmail,
          firstName: patient.first_name,
          lastName: patient.last_name,
          phoneNumber: patient.phone_number || null,
          addressId: patient.address_id || null,
          contactId: patient.contact_id || null,
          isProfileComplete: !!(
            patient.first_name &&
            patient.last_name &&
            patient.phone_number
          ),
        };

        return done(null, { token, user: userData });
      } catch (error) {
        console.error("❌ Google authentication error:", error);
        return done(error, null);
      } finally {
        client.release();
      }
    }
  )
);

export default passport;
