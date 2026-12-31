// Settings, Address: where the practice is. Sign-up no longer asks, so this also fills the printouts.
import express from "express";
import pool from "../config/database.js";
import { getTableName } from "../controllers/customization/printTemplate.Controller.js";

const router = express.Router();
const KEYS = { address_line1: 255, city: 100, state: 100, postal_code: 20 };
const oneLine = (a) => [a.address_line1, a.city, [a.state, a.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");

const load = async (id, db = pool) => {
  const printed = (await db.query("SELECT address FROM hospital_info WHERE hospital_id = $1", [id])).rows[0]?.address || "";
  const row = (await db.query("SELECT address_id, address_line1, city, state, postal_code FROM address WHERE hospital_id = $1 AND address_type = 'hospital' ORDER BY address_id LIMIT 1", [id])).rows[0];
  // the super admin can change the printed line on its own; then that is the newer one
  const same = row && (!printed || printed === row.address_line1 || printed === oneLine(row));
  const from = same ? row : { address_line1: printed };
  return { printed, address_id: row?.address_id, parts: Object.fromEntries(Object.keys(KEYS).map((k) => [k, from[k] || ""])) };
};

router.get("/", (req, res, next) => (async () => {
  if (!req.user?.hospital_id) return res.status(400).json({ message: "Sign in as a hospital user" });
  res.json({ data: (await load(req.user.hospital_id)).parts });
})().catch(next));

// admin only (middleware/authz.js)
router.put("/", (req, res, next) => (async () => {
  const id = req.user?.hospital_id;
  if (!id) return res.status(400).json({ message: "Sign in as a hospital user" });
  const a = {};
  for (const [k, max] of Object.entries(KEYS)) {
    a[k] = String(req.body?.[k] ?? "").trim();
    if (a[k].length > max) return res.status(400).json({ message: "That address is too long." });
  }
  if (!a.address_line1 || !a.city || !a.state) return res.status(400).json({ message: "Enter the street address, city and state." });
  const line = oneLine(a), c = await pool.connect();
  try {
    await c.query("BEGIN");
    const old = await load(id, c), v = [a.address_line1, a.city, a.state, a.postal_code || null];
    if (old.address_id) await c.query("UPDATE address SET address_line1 = $2, city = $3, state = $4, postal_code = $5, updated_at = CURRENT_TIMESTAMP WHERE address_id = $1", [old.address_id, ...v]);
    else await c.query("INSERT INTO address (hospital_id, address_line1, city, state, postal_code, address_type) VALUES ($1, $2, $3, $4, $5, 'hospital')", [id, ...v]);
    await c.query("UPDATE hospital_info SET address = $2, date_updated = CURRENT_TIMESTAMP WHERE hospital_id = $1", [id, line]);
    // each print design keeps its own copy: refresh the empty and unchanged ones, never one the hospital typed itself
    for (const t of ["lab_report", "prescription", "bill_receipt", "discharge_summary"].map(getTableName))
      await c.query(`UPDATE ${t} SET hospital_address = $2 WHERE hospital_id = $1 AND COALESCE(hospital_address, '') IN ('', $3)`, [id, line, old.printed]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  res.json({ data: a, printed: line });
})().catch(next));

export default router;
