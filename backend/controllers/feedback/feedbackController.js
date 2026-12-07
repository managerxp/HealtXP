import { validationResult } from "express-validator";
import {
  generateFeedbackToken,
  getFeedbackFormData,
  getFeedbackReport,
  sendFeedbackLink,
  submitPatientFeedback,
} from "../../services/feedback/feedbackService.js";
import { logger } from "../../utils/feedback/logger.js";

export const handleError = (res, err) => {
  if (err.status) {
    return res
      .status(err.status)
      .json({ success: false, message: err.message });
  }
  logger.error("Unhandled controller error", {
    error: err.message,
    stack: err.stack,
  });
  return res
    .status(500)
    .json({ success: false, message: "Internal server error" });
};

// POST /api/feedback/generate
export const generateToken = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ success: false, errors: errors.array() });
  }

  try {
    const { patientId, visitId } = req.body;
    const result = await generateFeedbackToken({
      patientId,
      visitId,
    });
    return res.status(201).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err);
  }
};

// POST /api/feedback/send
export const sendFeedback = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ success: false, errors: errors.array() });
  }

  try {
    const { patientId, visitId, channel } = req.body;
    const result = await sendFeedbackLink({
      patientId,
      visitId,
      channel,
    });
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/feedback/:token
export const getForm = async (req, res) => {
  try {
    const { token } = req.params;
    const data = await getFeedbackFormData(token);
    return res.status(200).json({ success: true, data });
  } catch (err) {
    return handleError(res, err);
  }
};

// POST /api/feedback/submit
export const submitFeedback = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ success: false, errors: errors.array() });
  }

  try {
    const {
      token,
      doctorRating,
      staffRating,
      cleanlinessRating,
      waitingTimeRating,
      overallRating,
      comments,
      recommend,
    } = req.body;

    const feedback = await submitPatientFeedback({
      token,
      doctorRating,
      staffRating,
      cleanlinessRating,
      waitingTimeRating,
      overallRating,
      comments,
      recommend,
    });

    return res.status(201).json({
      success: true,
      message: "Thank you for your feedback!",
      data: { feedbackId: feedback.id },
    });
  } catch (err) {
    return handleError(res, err);
  }
};

// GET /api/feedback/report
export const getReport = async (req, res) => {
  try {
    const { startDate, endDate, doctor_id, department, visitType } = req.query;
    const report = await getFeedbackReport({
      startDate,
      endDate,
      doctor_id,
      department,
      visitType,
    });
    return res.status(200).json({ success: true, data: report });
  } catch (err) {
    return handleError(res, err);
  }
};
