import express from "express";
import {
  getAllPatients,
  getPatientById,
  createPatient,
  updatePatient,
  deletePatient,
  getAllPatientsWithoutCasheet,
  updatePatientProfile,
  getOPDReceipt,
  getPatientDashboardAnalytics,
  addFamilyProfile,
  getFamilyProfiles,
  switchPatientProfile,
} from "../controllers/patientController.js";

import {
  createPublicPatient
} from '../controllers/publicPatientController.js';

import { authenticateToken, requireAdmin } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";
import { handleValidation } from "../middleware/validate.js";
import { patientValidations } from "../validations/validator.js";

const patientsRouter = express.Router();

// Public route for patient registration (no auth required)
patientsRouter.post('/public-register', createPublicPatient);

// GET /api/patients - Get all patients
patientsRouter.get('/', getAllPatients);

patientsRouter.get('/without-casesheet', getAllPatientsWithoutCasheet);

patientsRouter.get('/analytics', getPatientDashboardAnalytics);

// Multi-profile routes (Netflix-style family profiles)
patientsRouter.post('/add-profile', upload.single('photo'), addFamilyProfile);
patientsRouter.post('/:id/add-profile', upload.single('photo'), addFamilyProfile);
patientsRouter.get('/profiles', getFamilyProfiles);
patientsRouter.get('/:id/profiles', getFamilyProfiles);
patientsRouter.post('/switch-profile', switchPatientProfile);
patientsRouter.post('/select-profile', switchPatientProfile);

// GET /api/patients/:id - Get patient by ID
patientsRouter.get('/:id', getPatientById);

// POST /api/patients - Create new patient
patientsRouter.post('/', upload.single('photo'), createPatient);

// PUT /api/patients/:id - Update patient
patientsRouter.put('/:id', upload.single('photo'), patientValidations, handleValidation, updatePatient);

// PUT /api/patients/:id/profile - Update patient profile
patientsRouter.put('/profile/:id', updatePatientProfile);

// DELETE /api/patients/:id - Delete patient (admin only)
patientsRouter.delete('/:id', deletePatient);

//get OPD receipt
patientsRouter.get("/receipts/:billId", getOPDReceipt);

export default patientsRouter;