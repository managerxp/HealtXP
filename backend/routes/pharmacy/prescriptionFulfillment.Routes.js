import express from 'express';
import {
  getAllPrescriptionFulfillments,
  getRecentPrescriptionFulfillments,
  getPrescriptionFulfillmentDetails,
  getFulfillmentByPrescriptionId,
  createPrescriptionFulfillment,
  updatePrescriptionFulfillment,
  deletePrescriptionFulfillment,
  getFulfillmentById,
  createMarFulfillment
} from '../../controllers/pharmacy/prescriptionFulfillment.Controller.js';

const prescriptionFulfillmentRoutes = express.Router();

prescriptionFulfillmentRoutes.get('/all', getAllPrescriptionFulfillments);
prescriptionFulfillmentRoutes.get('/recent', getRecentPrescriptionFulfillments);
prescriptionFulfillmentRoutes.get('/details', getPrescriptionFulfillmentDetails);
prescriptionFulfillmentRoutes.get('/prescription/:prescription_id', getFulfillmentByPrescriptionId);
prescriptionFulfillmentRoutes.get('/:fulfillment_id', getFulfillmentById);
prescriptionFulfillmentRoutes.post('/create', createPrescriptionFulfillment);
prescriptionFulfillmentRoutes.post('/mar', createMarFulfillment);
prescriptionFulfillmentRoutes.put('/update/:fulfillment_id', updatePrescriptionFulfillment);
prescriptionFulfillmentRoutes.delete('/delete/:fulfillment_id', deletePrescriptionFulfillment);

export default prescriptionFulfillmentRoutes;