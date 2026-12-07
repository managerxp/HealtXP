import express from 'express';
import {body, param} from 'express-validator';
import { generateToken, getForm, getReport, sendFeedback, submitFeedback } from '../../controllers/feedback/feedbackController.js';

export const feedbackRouter = express.Router();

// ── Validators ────────────────────────────────────────────────────────────────

const generateRules = [
  body('patientId').isInt({ min: 1 }).withMessage('Valid patientId required'),
  body('visitId').isInt({ min: 1 }).withMessage('Valid visitId required'),
];

const sendRules = [
  body('patientId').isInt({ min: 1 }).withMessage('Valid patientId required'),
  body('visitId').isInt({ min: 1 }).withMessage('Valid visitId required'),
  body('channel')
    .optional()
    .isIn(['SMS', 'WHATSAPP'])
    .withMessage("Channel must be 'SMS' or 'WHATSAPP'"),
];

const submitRules = [
  body('token').notEmpty().withMessage('Token is required'),
  body('doctorRating').isInt({ min: 1, max: 5 }).withMessage('Doctor rating must be 1-5'),
  body('staffRating').isInt({ min: 1, max: 5 }).withMessage('Staff rating must be 1-5'),
  body('cleanlinessRating').isInt({ min: 1, max: 5 }).withMessage('Cleanliness rating must be 1-5'),
  body('waitingTimeRating').isInt({ min: 1, max: 5 }).withMessage('Waiting time rating must be 1-5'),
  body('overallRating').isInt({ min: 1, max: 5 }).withMessage('Overall rating must be 1-5'),
  body('comments').optional().isString().isLength({ max: 1000 }),
  body('recommend').isBoolean().withMessage('Recommend must be true or false'),
];

// ── Routes ────────────────────────────────────────────────────────────────────

// NOTE: /report must be registered BEFORE /:token to avoid route conflict
feedbackRouter.get('/report', getReport);

feedbackRouter.post('/generate', generateRules, generateToken);
feedbackRouter.post('/send', sendRules, sendFeedback);
feedbackRouter.get('/:token', getForm);
feedbackRouter.post('/submit',submitRules, submitFeedback);
