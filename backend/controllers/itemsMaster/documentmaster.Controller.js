import pool from "../../config/database.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// For resolving absolute paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper: get disk path from DB URL
const getDiskPathFromUrl = (fileUrl) => {
  try {
    const urlObj = new URL(fileUrl);
    const relativePath = urlObj.pathname.replace(/^\//, "");
    return path.join(process.cwd(), relativePath);
  } catch (err) {
    console.error("Invalid file URL:", fileUrl, err);
    return null;
  }
};

// ---------- Get All ----------
export const getAllDocumentsMaster = async (req, res) => {
  const hospital_id = req.user?.hospital_id;

  try {
    const result = await pool.query(
      "SELECT * FROM documents_master WHERE hospital_id = $1 ORDER BY document_id DESC",
      [hospital_id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("Get all error:", err);
    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

// ---------- Upload New ----------
export const uploadDocument = async (req, res) => {
  const client = await pool.connect();

  try {
    const hospital_id = req.user?.hospital_id;
    const { document_name, uploaded_by } = req.body;
    const file = req.file;

    if (!file) {
      return res
        .status(400)
        .json({ success: false, message: "File required" });
    }

    if (!document_name?.trim()) {
      fs.unlinkSync(file.path);
      return res
        .status(400)
        .json({ success: false, message: "Document name required" });
    }

    const baseUrl = process.env.BASE_URL || "http://localhost:5000";
    const fileUrl = `${baseUrl}/uploads/ratedocuments/${file.filename}`;

    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO documents_master
        (hospital_id, document_name, file_name, file_path, document_type, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        hospital_id,
        document_name.trim(),
        file.originalname,
        fileUrl,
        file.mimetype,
        uploaded_by || null,
      ]
    );

    await client.query("COMMIT");

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Upload DB error:", err);

    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    res.status(500).json({
      success: false,
      message: "Upload failed. Please try again.",
    });
  } finally {
    client.release();
  }
};

// ---------- Update Status ----------
export const updateStatus = async (req, res) => {
  const client = await pool.connect();

  try {
    const hospital_id = req.user?.hospital_id;
    const { id } = req.params;
    const { is_active } = req.body;

    await client.query("BEGIN");

    const updated = await client.query(
      `UPDATE documents_master
       SET is_active=$1, updated_at=NOW()
       WHERE document_id=$2 AND hospital_id=$3`,
      [is_active === true || is_active === "true", id, hospital_id]
    );
    if (!updated.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    await client.query("COMMIT");

    res.json({ success: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Status update error:", err);

    res
      .status(500)
      .json({ success: false, message: "Failed to update status" });
  } finally {
    client.release();
  }
};

// ---------- Edit ----------
export const updateDocument = async (req, res) => {
  const client = await pool.connect();

  try {
    const hospital_id = req.user?.hospital_id;
    const { id } = req.params;
    const { document_name, updated_by } = req.body;
    const file = req.file;

    if (!document_name?.trim()) {
      if (file) fs.unlink(file.path, () => {});
      return res
        .status(400)
        .json({ success: false, message: "Document name required" });
    }

    const existing = await client.query(
      "SELECT * FROM documents_master WHERE document_id=$1 AND hospital_id=$2",
      [id, hospital_id]
    );

    if (existing.rows.length === 0) {
      if (file) fs.unlink(file.path, () => {});
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });
    }

    const oldDoc = existing.rows[0];

    let newFileName = oldDoc.file_name;
    let newFilePath = oldDoc.file_path;
    let newDocType = oldDoc.document_type;

    await client.query("BEGIN");

    if (file) {
      const baseUrl = process.env.BASE_URL || "http://localhost:5000";
      newFileName = file.originalname;
      newDocType = file.mimetype;
      newFilePath = `${baseUrl}/uploads/ratedocuments/${file.filename}`;
    }

    await client.query(
      `UPDATE documents_master
         SET document_name=$1,
             file_name=$2,
             file_path=$3,
             document_type=$4,
             updated_by=$5,
             updated_at=NOW()
       WHERE document_id=$6 AND hospital_id=$7`,
      [
        document_name.trim(),
        newFileName,
        newFilePath,
        newDocType,
        updated_by || null,
        id,
        hospital_id,
      ]
    );

    await client.query("COMMIT");

    if (file) {
      const oldDiskPath = getDiskPathFromUrl(oldDoc.file_path);
      if (oldDiskPath && fs.existsSync(oldDiskPath)) {
        fs.unlink(oldDiskPath, () => {});
      }
    }

    res.json({ success: true, message: "Updated successfully" });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Update error:", err);

    if (req.file) {
      fs.unlink(req.file.path, () => {});
    }

    res.status(500).json({
      success: false,
      message: "Update failed. Please try again.",
    });
  } finally {
    client.release();
  }
};

// ---------- Delete ----------
export const deleteDocument = async (req, res) => {
  const client = await pool.connect();

  try {
    const hospital_id = req.user?.hospital_id;
    const { id } = req.params;

    const existing = await client.query(
      "SELECT * FROM documents_master WHERE document_id=$1 AND hospital_id=$2",
      [id, hospital_id]
    );

    if (existing.rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Document not found" });
    }

    const doc = existing.rows[0];
    const diskPath = getDiskPathFromUrl(doc.file_path);

    await client.query("BEGIN");

    await client.query(
      "DELETE FROM documents_master WHERE document_id=$1 AND hospital_id=$2",
      [id, hospital_id]
    );

    await client.query("COMMIT");

    if (diskPath && fs.existsSync(diskPath)) {
      fs.unlink(diskPath, () => {});
    }

    res.json({ success: true });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Delete error:", err);

    res.status(500).json({
      success: false,
      message: "Delete failed. Please try again.",
    });
  } finally {
    client.release();
  }
};