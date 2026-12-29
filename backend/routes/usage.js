// Super admin only (see PLATFORM in middleware/authz.js): how many WhatsApp messages each clinic or hospital used.
import express from "express";
import pool from "../config/database.js";
import { creditState, CREDIT_PACKS, FREE_CREDITS } from "../utils/credits.js";

const router = express.Router();

// GET /api/usage/whatsapp?month=2026-12  (month optional, default this month)
router.get("/whatsapp", async (req, res, next) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(req.query.month ?? "") ? req.query.month : new Date().toISOString().slice(0, 7);
    const from = `${month}-01`;
    const inMonth = "u.created_at >= $1::date AND u.created_at < ($1::date + INTERVAL '1 month')";
    const { rows } = await pool.query(
      `SELECT h.hospital_id, h.hospital_name, h.facility_type, h.parent_hospital_id,
              COUNT(u.*) FILTER (WHERE u.ok AND u.kind = 'template' AND ${inMonth})::int AS templates,
              COUNT(u.*) FILTER (WHERE u.ok AND u.kind = 'reply' AND ${inMonth})::int AS replies,
              COUNT(u.*) FILTER (WHERE NOT u.ok AND ${inMonth})::int AS failed,
              COUNT(u.*) FILTER (WHERE u.ok)::int AS all_time,
              MAX(u.created_at) AS last_sent
         FROM hospital_info h LEFT JOIN whatsapp_usage u ON u.hospital_id = h.hospital_id
        GROUP BY h.hospital_id ORDER BY all_time DESC, h.hospital_name`, [from]);
    // a branch covered by its main clinic shares the main clinic's credits, so it shows the same figure
    for (const row of rows) row.credits = await creditState(row.hospital_id);
    // messages with no clinic (login codes) are the platform's own
    const platform = (await pool.query(
      `SELECT COUNT(*) FILTER (WHERE u.ok AND ${inMonth})::int AS sent, COUNT(*) FILTER (WHERE NOT u.ok AND ${inMonth})::int AS failed
         FROM whatsapp_usage u WHERE u.hospital_id IS NULL`, [from])).rows[0];
    const types = (await pool.query(
      `SELECT COALESCE(u.template, 'Reply to a patient') AS name, COUNT(*)::int AS n
         FROM whatsapp_usage u WHERE u.ok AND ${inMonth} GROUP BY 1 ORDER BY n DESC`, [from])).rows;
    // WhatsApp's price per message depends on the country and kind; this is only an estimate, set in .env
    res.json({ success: true, month, rate: Number(process.env.WHATSAPP_PRICE_PER_MESSAGE) || 0.13, packs: CREDIT_PACKS, free: FREE_CREDITS, clinics: rows, platform, types });
  } catch (e) {
    next(e);
  }
});

export default router;
