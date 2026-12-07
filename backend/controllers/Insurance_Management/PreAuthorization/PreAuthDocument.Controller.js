import pool from "../../../config/database.js";
import fs from "fs";
import path from "path";

// helper to convert URL to disk path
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

// upload pre-auth documents (only if status is DRAFT)
export const uploadPreAuthDocuments = async (req, res) => {
  const client = await pool.connect();

  try {
    const { preauth_id, document_type, uploaded_by } = req.body;

    if (!preauth_id) {
      return res.status(400).json({
        success: false,
        message: "preauth_id is required",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No documents uploaded",
      });
    }
    // Check if pre-auth exists and is in DRAFT status
    const statusCheck = await client.query(
      `SELECT status FROM preauth_master WHERE preauth_id = $1`,
      [preauth_id]
    );

    if (!statusCheck.rows.length || statusCheck.rows[0].status !== "DRAFT") {
      return res.status(400).json({
        success: false,
        message: "Documents can be uploaded only in DRAFT status",
      });
    }

    const baseUrl = process.env.BASE_URL || "http://localhost:5000";

    await client.query("BEGIN");

    const insertedDocs = [];

    for (const file of req.files) {
      const fileUrl = `${baseUrl}/${file.path.replace(/\\/g, "/")}`;

      const result = await client.query(
        `INSERT INTO preauth_documents
         (preauth_id, document_type, document_path, uploaded_by)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          preauth_id,
          document_type || file.mimetype,
          fileUrl,
          uploaded_by,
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
      message: "Pre-auth documents uploaded successfully",
      data: insertedDocs,
    });
  } catch (error) {
    await client.query("ROLLBACK");

    // cleanup files if error
    if (req.files) {
      req.files.forEach((file) => {
        if (fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
      });
    }

    console.error("UPLOAD PREAUTH DOCUMENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to upload pre-auth documents",
    });
  } finally {
    client.release();
  }
};

// get pre-auth documents
export const getDocumentsByPreAuthId = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT document_id,
              document_type,
              document_path,
              uploaded_at,
              SPLIT_PART(document_path,'/',-1) AS file_name
       FROM preauth_documents
       WHERE preauth_id = $1
       ORDER BY uploaded_at DESC`,
      [req.params.preauthId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("FETCH PREAUTH DOCUMENTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pre-auth documents",
    });
  }
};

// delete pre-auth document (only if status is DRAFT)
export const deletePreAuthDocument = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT d.document_path, p.status
       FROM preauth_documents d
       JOIN preauth_master p ON p.preauth_id = d.preauth_id
       WHERE d.document_id = $1`,
      [req.params.documentId]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Document not found",
      });
    }

    if (result.rows[0].status !== "DRAFT") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Cannot delete documents after submission",
      });
    }

    const fileUrl = result.rows[0].document_path;
    const diskPath = getDiskPathFromUrl(fileUrl);

    await client.query(
      `DELETE FROM preauth_documents WHERE document_id = $1`,
      [req.params.documentId]
    );

    if (diskPath && fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Pre-auth document deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE PREAUTH DOCUMENT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete pre-auth document",
    });
  } finally {
    client.release();
  }
};