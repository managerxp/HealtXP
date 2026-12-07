import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import multer from "multer";
import path from "path";
import fs from "fs";

import {
    createCalibrationEntry,
    getCompletedCalibrations,
    uploadCalibrationCertificate,
    getCalibrationCertificate,
    downloadCalibrationCertificate,
    deleteCalibrationCertificate,
    getCalibrationDueReport,
    getCalibrationViewDetails
} from "../../../controllers/BiomedicalEquipment_AssetManagement/Calibration/calibration.Controller.js";

const CalibrationRouter = express.Router();
CalibrationRouter.use(authenticateToken);

const uploadDir = "uploads/calibration-certificates";

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (_, __, cb) {
        cb(null, uploadDir);
    },
    filename: function (_, file, cb) {
        const unique =
            Date.now() + "-" + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, unique + ext);
    },
});
const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = [
            "application/pdf",
            "image/jpeg",
            "image/jpg",
            "image/png",
        ];

        if (!allowedMimeTypes.includes(file.mimetype)) {
            return cb(
                new Error("Only PDF, JPG, JPEG, PNG files are allowed"),
                false
            );
        }

        cb(null, true);
    },
});

CalibrationRouter.post("/entry", createCalibrationEntry);
CalibrationRouter.get("/completed", getCompletedCalibrations);
CalibrationRouter.post(
    "/upload-certificate/:calibration_id",
    upload.single("file"),
    uploadCalibrationCertificate
);
CalibrationRouter.get(
    "/certificate/:calibration_id",
    getCalibrationCertificate
);
CalibrationRouter.get(
    "/download-certificate/:calibration_id",
    downloadCalibrationCertificate
);
CalibrationRouter.delete(
    "/delete-certificate/:calibration_id",
    deleteCalibrationCertificate
);

CalibrationRouter.get("/due-report", getCalibrationDueReport);

CalibrationRouter.get("/view-details/:calibration_id", getCalibrationViewDetails);



export default CalibrationRouter;
