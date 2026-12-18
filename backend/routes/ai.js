import express from "express";
import pool from "../config/database.js";
import { aiReady } from "../services/ai.js";
import { explainLabResult } from "../services/aiLab.js";

const router = express.Router();

// A draft only: nothing is saved. The user's hospital comes from the login, never from the request.
router.post("/lab-explain/:resultId", async (req, res) => {
  if (!aiReady()) return res.status(503).json({ message: "AI drafts are not set up for this server" });
  try {
  const { rows } = await pool.query(
    `SELECT ml.test_name, p.gender, DATE_PART('year', AGE(p.date_of_birth))::int AS age, ltr.result_data, ltr.ranges_data
       FROM lab_test_result_entry ltr
       JOIN patients p ON p.patient_id = ltr.patient_id
       JOIN master_lab_tests ml ON ml.test_id = ltr.test_id
      WHERE ltr.result_id = $1 AND ltr.hospital_id = $2`,
    [req.params.resultId, req.user.hospital_id],
  );
  if (!rows[0]) return res.status(404).json({ message: "Result not found" });
    res.json(await explainLabResult(rows[0]));
  } catch (e) {
    console.error("AI draft failed:", e.message);
    res.status(502).json({ message: "The AI server did not answer. Try again." });
  }
});

export default router;
