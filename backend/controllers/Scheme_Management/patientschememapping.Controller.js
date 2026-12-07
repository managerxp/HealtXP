import { log } from "console";
import pool from "../../config/database.js";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";

//  delete file helper function
const deleteFileIfExists = (fileUrl) => {
  if (!fileUrl) return;
  try {
    const relativePath = fileUrl.replace(BASE_URL + "/", "");
    const fullPath = path.join(process.cwd(), relativePath);
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch (err) {
    console.error("File delete error:", err.message);
  }
};

// get all mappings
export const getAllMappings = async (req, res) => {
  try {
    const result = await pool.query(`
        SELECT 
          psm.patient_scheme_id,
          psm.patient_id,
          psm.scheme_id,
          TO_CHAR(psm.valid_from, 'YYYY-MM-DD') AS valid_from,
          TO_CHAR(psm.valid_to, 'YYYY-MM-DD') AS valid_to,
          psm.remarks,
          psm.is_active,
          psm.document_url,
      
          p.first_name || ' ' || p.last_name AS patient_name,
          s.scheme_name, 
          s.schemme_code
      
        FROM patients_scheme_mapping psm
        JOIN patients p ON p.patient_id = psm.patient_id
        JOIN scheme_master s ON s.scheme_id = psm.scheme_id
        ORDER BY psm.patient_scheme_id DESC
    `);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("FETCH ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to fetch mappings" });
  }
};

// create new mapping
export const createMapping = async (req, res) => {
  const client = await pool.connect();

  try {
    const { patient_id, scheme_id, valid_from, valid_to, remarks, is_active } = req.body;
    const file = req.file;
    console.log(req.body);
    console.log(req.file);

    if (!patient_id || !scheme_id || !valid_from) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: "Patient, Scheme and Valid From are required" });
    }

    const fromDate = new Date(valid_from + "T00:00:00");
    const toDate = valid_to ? new Date(valid_to + "T00:00:00") : null;

    if (toDate && toDate < fromDate) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: "Valid To cannot be before Valid From" });
    }

    await client.query("BEGIN");

    // Validate patient
    const patientCheck = await client.query("SELECT 1 FROM patients WHERE patient_id=$1", [patient_id]);
    if (patientCheck.rowCount === 0) throw new Error("Invalid patient selected");

    // Validate scheme
    const schemeCheck = await client.query("SELECT 1 FROM scheme_master WHERE scheme_id=$1", [scheme_id]);
    if (schemeCheck.rowCount === 0) throw new Error("Invalid scheme selected");

    const document_url = file
      ? `${BASE_URL}/uploads/patient_scheme_docs/${file.filename}`
      : null;

    const insert = await client.query(
      `INSERT INTO patients_scheme_mapping
       (patient_id, scheme_id, valid_from, valid_to, remarks, is_active, document_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING patient_scheme_id`,
      [patient_id, scheme_id, valid_from, valid_to || null, remarks || null, is_active ?? true, document_url]
    );

    await client.query("COMMIT");

    res.json({ success: true, message: "Mapping created successfully", id: insert.rows[0].patient_scheme_id });

  } catch (err) {
    await client.query("ROLLBACK");
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    console.error("CREATE ERROR:", err);

    if (err.code === "23505")
      return res.status(400).json({ success: false, message: "This scheme is already mapped to the patient" });

    res.status(400).json({ success: false, message: err.message || "Failed to create mapping" });
  } finally {
    client.release();
  }
};

// update existing mapping
export const updateMapping = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const { scheme_id, valid_from, valid_to, remarks, is_active } = req.body;
    const file = req.file;
    console.log("Updating mapping ID:", id);
    console.log("Received data:", req.body);

    if (!scheme_id || !valid_from) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: "Scheme and Valid From are required" });
    }

    const fromDate = new Date(valid_from + "T00:00:00");
    const toDate = valid_to ? new Date(valid_to + "T00:00:00") : null;

    if (toDate && toDate < fromDate) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: "Valid To cannot be before Valid From" });
    }

    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT patient_id, document_url FROM patients_scheme_mapping WHERE patient_scheme_id=$1",
      [id]
    );

    if (existing.rowCount === 0) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Mapping not found" });
    }

    const patient_id = existing.rows[0].patient_id;

    // Check duplicate scheme mapping
    const dupCheck = await client.query(
      `SELECT 1 FROM patients_scheme_mapping 
       WHERE patient_id=$1 AND scheme_id=$2 AND patient_scheme_id<>$3`,
      [patient_id, scheme_id, id]
    );
    if (dupCheck.rowCount > 0) throw new Error("This scheme is already mapped to the patient");

    let document_url = existing.rows[0].document_url;

    if (file) {
      deleteFileIfExists(document_url);
      document_url = `${BASE_URL}/uploads/patient_scheme_docs/${file.filename}`;
    }

    await client.query(
      `UPDATE patients_scheme_mapping
       SET scheme_id=$1, valid_from=$2, valid_to=$3, remarks=$4,
           is_active=$5, document_url=$6, updated_at=NOW()
       WHERE patient_scheme_id=$7`,
      [scheme_id, valid_from, valid_to || null, remarks || null, is_active ?? true, document_url, id]
    );

    await client.query("COMMIT");

    res.json({ success: true, message: "Mapping updated successfully" });

  } catch (err) {
    await client.query("ROLLBACK");
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    console.error("UPDATE ERROR:", err);

    if (err.code === "23505")
      return res.status(400).json({ success: false, message: "This scheme is already mapped to the patient" });

    res.status(400).json({ success: false, message: err.message || "Update failed" });
  } finally {
    client.release();
  }
};

// delete mapping
export const deleteMapping = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    const existing = await client.query(
      "SELECT document_url FROM patients_scheme_mapping WHERE patient_scheme_id=$1",
      [id]
    );

    if (existing.rowCount === 0)
      return res.status(404).json({ success: false, message: "Mapping not found" });

    await client.query("BEGIN");
    await client.query("DELETE FROM patients_scheme_mapping WHERE patient_scheme_id=$1", [id]);
    await client.query("COMMIT");

    deleteFileIfExists(existing.rows[0].document_url);

    res.json({ success: true, message: "Mapping deleted" });

  } catch (err) {
    await client.query("ROLLBACK");
    console.error("DELETE ERROR:", err);
    res.status(500).json({ success: false, message: "Delete failed" });
  } finally {
    client.release();
  }
};

// update mapping status
export const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    const result = await pool.query(
      "UPDATE patients_scheme_mapping SET is_active=$1, updated_at=NOW() WHERE patient_scheme_id=$2 RETURNING patient_scheme_id",
      [is_active, id]
    );

    if (result.rowCount === 0)
      return res.status(404).json({ success: false, message: "Mapping not found" });

    res.json({ success: true, message: "Status updated" });
  } catch (err) {
    console.error("STATUS ERROR:", err);
    res.status(500).json({ success: false, message: "Status update failed" });
  }
};
