import {v4 as uuidv4} from 'uuid';

/**
 * Generate a cryptographically random UUID token
 */
export const generateToken = () => uuidv4();

/**
 * Calculate expiry date based on configured days
 */
export const getExpiryDate = () => {
  const days = parseInt(process.env.FEEDBACK_TOKEN_EXPIRY_DAYS) || 7;
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + days);
  return expiry;
};

/**
 * Check if a token is expired
 */
export const isTokenExpired = (expiryDate) => {
  return new Date() > new Date(expiryDate);
};

/**
 * Build the full feedback URL for a token
 */
export const buildFeedbackUrl = (token) => {
  const base = process.env.FRONTEND_URLS.split(",")[0] || 'http://localhost:5173';
  return `${base}/feedback/${token}`;
};
