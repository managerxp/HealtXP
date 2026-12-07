import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  createHospital,
  getAllHospitals,
  getHospitalById,
  updateHospital,
  toggleHospitalStatus,
  deleteHospital
} from "../../controllers/common/Hospitalinfo.Controller.js";

const router = express.Router();

// Configure multer for hospital logo uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(process.cwd(), "uploads", "hospital");
    // Ensure upload directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, "hospital-logo-" + uniqueSuffix + path.extname(file.originalname));
  }
});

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
  }
});

// Routes
router.post("/", upload.single("logo"), createHospital);
router.get("/", getAllHospitals);
router.get("/:hospital_id", getHospitalById);
router.put("/:hospital_id", upload.single("logo"), updateHospital);
router.patch("/:hospital_id/status", toggleHospitalStatus);
router.delete("/:hospital_id", deleteHospital);

export default router;
