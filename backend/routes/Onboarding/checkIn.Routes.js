import express from 'express';
import pool from '../../config/database.js';
import { 
    createOpdCheckIn, 
    getOpdCheckIns,
    createOpdCheckInWithoutPayment
 } from '../../controllers/Onboarding/checkIn.controller.js';

const CheckINRouter = express.Router();


CheckINRouter.post('/opd', createOpdCheckIn);
CheckINRouter.get('/opd', getOpdCheckIns);
// The clinic's own first-visit fee setting (changed with PUT /hospital-info/:id, admin only)
CheckINRouter.get('/registration-fee', async (req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT registration_fee FROM hospital_info WHERE hospital_id = $1", [req.query.hospital_id]);
    res.json({ success: true, registration_fee: Number(rows[0]?.registration_fee ?? 0) });
  } catch (e) { next(e); }
});
// First-visit (registration) fee: the clinic's amount for a patient with no earlier visit here, otherwise 0
CheckINRouter.get('/fees/:patient_id', async (req, res, next) => {
  try {
    const hospital = req.query.hospital_id;
    const seen = (await pool.query("SELECT 1 FROM opd_visits WHERE patient_id = $1 AND hospital_id = $2 LIMIT 1", [req.params.patient_id, hospital])).rowCount;
    const fee = seen ? 0 : (await pool.query("SELECT registration_fee FROM hospital_info WHERE hospital_id = $1", [hospital])).rows[0]?.registration_fee;
    res.json({ success: true, registration_fee: Number(fee ?? 0) });
  } catch (e) { next(e); }
});
CheckINRouter.post('/opd/without-payment', createOpdCheckInWithoutPayment);

export default CheckINRouter;