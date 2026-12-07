// routes/emrDocumentRoutes.js
import express from 'express';
import multer from 'multer';
import {
  createDocument,
  getAllDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
  deleteDocumentFile,
  getDocumentsByPatientId
} from '../../controllers/Emr/EmrDocumentUpload.Controller.js';

const router = express.Router();

// Configure multer for memory storage (files will be in memory before saving)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit per file
  }
});

// Routes
router.post('/', upload.array('files', 10), createDocument); // Allow up to 10 files
router.get('/', getAllDocuments);
router.get('/:id', getDocumentById);
router.put('/:id', upload.array('files', 10), updateDocument);
router.delete('/:id', deleteDocument);
router.delete('/:id/file', deleteDocumentFile);
router.get('/patient/:patient_id', getDocumentsByPatientId);

export default router;