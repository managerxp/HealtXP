
import pool from "../../../config/database.js";
import fs from "fs";
import path from "path";

/* ---------- Helper ---------- */
const getDiskPathFromUrl = (filePath) => {
  try {
    if (!filePath.startsWith("http")) {
      return path.join(process.cwd(), filePath.replace(/\\/g, "/"));
    }

    const urlObj = new URL(filePath);
    const relativePath = urlObj.pathname.replace(/^\//, "");
    return path.join(process.cwd(), relativePath);
  } catch (err) {
    console.error("Invalid file path:", filePath, err);
    return null;
  }
};

/* ---------- Upload ---------- */
export const uploadInsuranceDocuments = async (req, res) => {
  const client = await pool.connect();

  try {
    const { policy_id, document_type } = req.body;

    if (!policy_id) {
      return res.status(400).json({
        success: false,
        message: "policy_id is required",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No documents uploaded",
      });
    }

    const baseUrl = process.env.BASE_URL || "http://localhost:5000";

    await client.query("BEGIN");

    const insertedDocs = [];

    for (const file of req.files) {
      const fileUrl = `${baseUrl}/${file.path.replace(/\\/g, "/")}`;

      const result = await client.query(
        `INSERT INTO patient_insurance_document
         (patient_insurance_id, document_type, document_path)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [
          policy_id,
          document_type || file.mimetype,
          fileUrl,
        ]
      );

      insertedDocs.push({
        ...result.rows[0],
        file_name: file.originalname,
        file_size: file.size,
        url: fileUrl,
      });
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Documents uploaded successfully",
      data: insertedDocs,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (req.files) {
      req.files.forEach((file) => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }

    console.error("UPLOAD DOCUMENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to upload documents",
    });
  } finally {
    client.release();
  }
};

/* ---------- Get By Policy ---------- */
export const getDocumentsByPolicyId = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT document_id,
              document_type,
              document_path,
              uploaded_at,
              SPLIT_PART(document_path,'/',-1) AS file_name
       FROM patient_insurance_document
       WHERE patient_insurance_id = $1
       ORDER BY uploaded_at DESC`,
      [req.params.policyId]
    );

    res.json({
      success: true,
      data: result.rows, // ✅ document_path is already a URL
    });
  } catch (error) {
    console.error("FETCH DOCUMENTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch documents",
    });
  }
};

/* ---------- Delete ---------- */
export const deleteInsuranceDocument = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT document_path
       FROM patient_insurance_document
       WHERE document_id = $1`,
      [req.params.documentId]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    const fileUrl = result.rows[0].document_path;
    const diskPath = getDiskPathFromUrl(fileUrl);

    await client.query(
      `DELETE FROM patient_insurance_document WHERE document_id = $1`,
      [req.params.documentId]
    );

    if (diskPath && fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Document deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE DOCUMENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete document",
    });
  } finally {
    client.release();
  }
};