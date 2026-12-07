// routes/labReports.js
import express from 'express';
import {
    storePDF,
    handleStorePDF,
    displayPDF,
    getAllReports,
    getLabReportByOrderId,
    getLabReportByCaseSheetId
} from '../controllers/labReport.Controller.js';

const labReportRouter = express.Router();


labReportRouter.post('/store-pdf/:orderId', storePDF, handleStorePDF);
labReportRouter.get('/display-pdf/:casesheetId', displayPDF);
labReportRouter.get('/all', getAllReports);
labReportRouter.get('/order/:orderId', getLabReportByOrderId);
labReportRouter.get('/casesheet/:caseSheetId', getLabReportByCaseSheetId);

export default labReportRouter;