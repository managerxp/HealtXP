import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

import {
  uploadInsuranceDocuments,
  getDocumentsByPolicyId,
  deleteInsuranceDocument,
} from "../../../controllers/Insurance_Management/PatientInsuranceMapping/PatientInsuranceDocument.Controller.js";

const PatientInsuranceDocumentRouter = express.Router();

const uploadDir = "uploads/insurance/policies";
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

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


PatientInsuranceDocumentRouter.post(
  "/",
  upload.array("documents", 10), 
  uploadInsuranceDocuments
);

PatientInsuranceDocumentRouter.get("/:policyId", getDocumentsByPolicyId);

PatientInsuranceDocumentRouter.delete("/:documentId", deleteInsuranceDocument);

export default PatientInsuranceDocumentRouter;