import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
    getAllDocumentsMaster,
    uploadDocument,
    updateStatus,
    updateDocument,
    deleteDocument,
} from "../../controllers/itemsMaster/documentmaster.Controller.js";

import { authenticateToken } from "../../middleware/authMiddleware.js";

const documentsmasterrouter = express.Router();
documentsmasterrouter.use(authenticateToken);

const uploadDir = "uploads/ratedocuments";
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (_, __, cb) {
        cb(null, uploadDir);
    },
    filename: function (_, file, cb) {
        const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, unique + ext);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype === "application/pdf") {
            cb(null, true);
        } else {
            cb(new Error("Only PDF files are allowed"));
        }
    },
});

// Get all
documentsmasterrouter.get("/", getAllDocumentsMaster);

// Upload new
documentsmasterrouter.post("/upload", upload.single("file"), uploadDocument);

// Toggle status
documentsmasterrouter.put("/status/:id", updateStatus);

// Edit (name + optional file replace)
documentsmasterrouter.put(
    "/update/:id",
    upload.single("file"),
    updateDocument
);

// Delete
documentsmasterrouter.delete("/delete/:id", deleteDocument);

// Multer error handler (must have 4 args to be treated as error middleware)
documentsmasterrouter.use((err, _req, res, _next) => {
    if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ success: false, message: "Max file size is 10MB" });
    }
    res.status(400).json({ success: false, message: err.message || "File upload error" });
});

export default documentsmasterrouter;
