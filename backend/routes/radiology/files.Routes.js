import express from 'express';
import multer from 'multer';
import {
  uploadDicomToPacs,
  getAllRadiologyFiles,
  getRadiologyFileById,
  getDicomPreview,
  getDicomFile,
  getStudyDetails,
  deleteRadiologyFile,
  getFileStatistics,
  getStudyInstances,
  verifyRadiologyFile,
  rejectRadiologyFile,
  getVerifiedRadiologyFiles,
  updateInterpretationNoteByFileId
} from '../../controllers/Radiology/files.Controller.js';

const filesRouter = express.Router();

// Configure multer for memory storage (no disk storage)
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit for DICOM files
  },
  fileFilter: (req, file, cb) => {
    // Allow DICOM files
    if (file.mimetype === 'application/dicom' || 
        file.originalname.toLowerCase().endsWith('.dcm')) {
      cb(null, true);
    } else {
      cb(new Error('Only DICOM files (.dcm) are allowed'), false);
    }
  }
});


filesRouter.post('/upload', upload.single('dicom_file'), uploadDicomToPacs);
filesRouter.get('/', getAllRadiologyFiles);
filesRouter.get('/verified', getVerifiedRadiologyFiles);
filesRouter.get('/statistics', getFileStatistics);
filesRouter.post('/:file_id/verify', verifyRadiologyFile);
filesRouter.post('/:file_id/reject', rejectRadiologyFile);
filesRouter.patch('/:file_id/interpretation-note', updateInterpretationNoteByFileId);
filesRouter.get('/:id', getRadiologyFileById);
filesRouter.get('/:id/preview', getDicomPreview);
filesRouter.get('/:id/file', getDicomFile);
filesRouter.get('/:id/study', getStudyDetails);
filesRouter.delete('/:id', deleteRadiologyFile);
filesRouter.get('/:id/study/instances', getStudyInstances);

export default filesRouter;