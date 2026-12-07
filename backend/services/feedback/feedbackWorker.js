import cron from "node-cron";
import { sendFeedbackLink } from "./feedbackService.js";
import pool from "../../config/database.js";

cron.schedule("*/5 * * * *", async () => {
  console.log("⏰ CRON RUNNING", new Date().toISOString());
  const jobs = await pool.query(`
    SELECT * FROM feedback_jobs
    WHERE (
      status = 'PENDING'
      OR (status = 'FAILED' AND attempts < 3)
  )
      AND scheduled_at <= NOW()
    FOR UPDATE SKIP LOCKED
    LIMIT 10
  `);

  console.log("Jobs found:", jobs.rowCount);

  for (const job of jobs.rows) {
    console.log("Processing job:", job.id);
    try {
      // mark processing
      await pool.query(
        `UPDATE feedback_jobs 
         SET status = 'PROCESSING', attempts = attempts + 1
         WHERE id = $1`,
        [job.id],
      );

      await sendFeedbackLink({
        patientId: job.patient_id,
        casesheetId: job.casesheet_id,
        channel: "WHATSAPP",
      });

      console.log("✅ Message sent");

      await pool.query(
        `UPDATE feedback_jobs 
         SET status = 'SENT', updated_at = NOW()
         WHERE id = $1`,
        [job.id],
      );
    } catch (err) {
      console.error("❌ Error:", err.message);
      await pool.query(
        `UPDATE feedback_jobs 
         SET status = 'FAILED', last_error = $1
         WHERE id = $2`,
        [err.message, job.id],
      );
    }
  }
});
