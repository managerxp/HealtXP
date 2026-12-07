import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import {
  uploadPreAuthDocuments,
  getDocumentsByPreAuthId,
  deletePreAuthDocument,
} from "../../../controllers/Insurance_Management/PreAuthorization/PreAuthDocument.Controller.js";

const PreAuthDocumentRouter = express.Router();

// Create uploads directory if it doesn't exist
const uploadDir = "uploads/preauth/documents";

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (_, __, cb) => {
    cb(null, uploadDir);
  },
  filename: (_, file, cb) => {
    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueName + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, 
});

PreAuthDocumentRouter.post(
  "/",
  upload.array("documents", 10),
  uploadPreAuthDocuments
);

PreAuthDocumentRouter.get(
  "/:preauthId",
  getDocumentsByPreAuthId
);

PreAuthDocumentRouter.delete(
  "/:documentId",
  deletePreAuthDocument
);

export default PreAuthDocumentRouter;