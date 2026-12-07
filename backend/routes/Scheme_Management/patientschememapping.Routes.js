import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
    getAllMappings,
    createMapping,
    updateMapping,
    deleteMapping,
    updateStatus
} from "../../controllers/Scheme_Management/patientschememapping.Controller.js";

const patientSchemeMappingRouter = express.Router();

const uploadDir = "uploads/patient_scheme_docs";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() + "-" + Math.round(Math.random() * 1e9) +
            path.extname(file.originalname);
        cb(null, uniqueName);
    },
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowedTypes.includes(file.mimetype)) {
        cb(new Error("Only PDF, JPG, PNG files allowed"), false);
    } else {
        cb(null, true);
    }
};

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter,
});

patientSchemeMappingRouter.get("/", getAllMappings);

patientSchemeMappingRouter.post(
    "/",
    upload.single("document"),
    createMapping
);

patientSchemeMappingRouter.put(
    "/:id",
    upload.single("document"),
    updateMapping
);

patientSchemeMappingRouter.delete("/:id", deleteMapping);

patientSchemeMappingRouter.patch("/status/:id", updateStatus);

// Multer error handler
patientSchemeMappingRouter.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: err.message || "File upload error",
        });
    } else if (err) {
        return res.status(400).json({
            success: false,
            message: err.message || "Invalid file type",
        });
    }
    next();
});

export default patientSchemeMappingRouter;
