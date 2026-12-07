import multer from "multer";
import path from "path";
import fs from "fs";
import pool from "../config/database.js";

// Configure multer for file storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    let folder = "uploads/others";

    if (req.baseUrl.includes("patients")) {
      folder = "uploads/patients/";
    } else if (req.baseUrl.includes("qr-scan")) {
      folder = "uploads/tasks/";
    } else if (req.baseUrl.includes("complaints")) {
      const hospital_id = req.user?.hospital_id;

      if (!hospital_id) {
        return cb(new Error("Hospital authentication required"));
      }

      pool.query(
        `
        SELECT hospital_code
        FROM hospital_info
        WHERE hospital_id = $1
        `,
        [hospital_id],
        (err, result) => {
          if (err) {
            return cb(err);
          }

          if (result.rowCount === 0) {
            return cb(new Error("Hospital not found"));
          }

          const hospital_code = result.rows[0].hospital_code
            .replace(/\s+/g, "_")
            .toUpperCase();

          folder = `uploads/complaints/${hospital_code}`;

          if (!fs.existsSync(folder)) {
            fs.mkdirSync(folder, { recursive: true });
          }

          cb(null, folder);
        }
      );

      return;
    } else {
      folder = "uploads/employees/";
    }

    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }

    cb(null, folder);
  },

  filename: function (req, file, cb) {
    const uniqueSuffix =
      Date.now() + "-" + Math.round(Math.random() * 1e9);

    cb(
      null,
      file.fieldname +
        "-" +
        uniqueSuffix +
        path.extname(file.originalname)
    );
  },
});

// File filter to only allow images
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed!"), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

export default upload;