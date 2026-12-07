import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  getAllTemplates,
  getTemplateByType,
  saveTemplate,
  resetTemplate,
  uploadAsset,
  getSamplePreviewData,
} from "../../controllers/customization/printTemplate.Controller.js";
import { authenticateToken } from "../../middleware/authMiddleware.js";

const router = express.Router();

// Multer storage for customization assets
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const folder = path.join(process.cwd(), "uploads", "customization");
    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }
    cb(null, folder);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `asset-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files (PNG, JPG, SVG, WebP) are allowed!"), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB limit
});

// Routes
// 1. Static and specific endpoints FIRST
// Upload branding asset (logos, badges, signatures, watermarks, upi qr)
router.post("/upload-asset", authenticateToken, upload.single("file"), uploadAsset);

// Fetch preview mock dataset
router.get("/preview-data/:docType", authenticateToken, getSamplePreviewData);

// Fetch all templates (lab_report, prescription, bill_receipt) for hospital
router.get("/", authenticateToken, getAllTemplates);

// 2. Parameterized :docType routes AFTER
// Reset template to default
router.post("/:docType/reset", authenticateToken, resetTemplate);

// Fetch single template by document type
router.get("/:docType", authenticateToken, getTemplateByType);

// Save / update template
router.post("/:docType", authenticateToken, saveTemplate);
router.put("/:docType", authenticateToken, saveTemplate);

export default router;
