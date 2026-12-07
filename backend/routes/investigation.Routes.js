import express from 'express';
import {
  createInvestigationOrder,
  getAllInvestigationOrders,
  getInvestigationOrderById,
  updateInvestigationOrder,
  getInvestigationOrdersByPatientId,
  deleteInvestigationOrder,
  getInvestigationByCasesheetId,
  updateInvestigationResult,
  uploadInvestigationResult,
  getInvestigationByTypeAndStatus,
  getNonLabInvestigationOrders,
  getCompletedNonLabInvestigationOrders
} from '../controllers/investigation.Controller.js';

const investigationRouter = express.Router();

// File upload route (add this)
investigationRouter.post('/upload', uploadInvestigationResult.single('result_file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const fileUrl = `/uploads/investigations/${req.file.filename}`;
    
    res.status(200).json({
      success: true,
      message: 'File uploaded successfully',
      fileUrl: fileUrl
    });
  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'File upload failed',
      error: error.message
    });
  }
});

// Existing routes
investigationRouter.post('/create', createInvestigationOrder);
investigationRouter.get('/', getAllInvestigationOrders);
investigationRouter.get('/:id', getInvestigationOrderById);
investigationRouter.get('/patient/:patientId', getInvestigationOrdersByPatientId);
investigationRouter.get('/filter/type-status', getInvestigationByTypeAndStatus);
investigationRouter.get('/non-lab/ordered', getNonLabInvestigationOrders);
investigationRouter.get('/non-lab/completed', getCompletedNonLabInvestigationOrders);
investigationRouter.put('/:id', updateInvestigationOrder);
investigationRouter.put('/result/:id', uploadInvestigationResult.single('result_file'), updateInvestigationResult);
investigationRouter.delete('/:id', deleteInvestigationOrder);
investigationRouter.get('/casesheet/:casesheetId', getInvestigationByCasesheetId);

export default investigationRouter;