// WhatsApp credits: one credit per template message sent from ManagerXP's number. A paid plan gets free credits each year,
// counted from the first paid plan; unused free ones lapse. Bought packs are used only after the free ones and do not lapse.
// Nothing is ever blocked: messages beyond both show as "over" and come off the next pack.
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";
import { billingId, coveredBranches } from "./branches.js";

export const FREE_CREDITS = { clinic: 1000, hospital: 2500 };
// price INCLUDING GST. The one place to change a pack: the website and My Plan read it from here.
export const CREDIT_PACKS = [
  { code: "W5K", credits: 5000, price: 1750 },
  { code: "W10K", credits: 10000, price: 3000 },
  { code: "W25K", credits: 25000, price: 6250 },
];

export async function creditState(hospitalId) {
  const main = await billingId(hospitalId), ids = [main, ...(await coveredBranches(main))];
  return tenant.exit(async () => {
    const plan = (await pool.query(
      `SELECT h.facility_type, MIN(s.starts_at)::timestamptz AS first, BOOL_OR(s.status = 'active' AND s.ends_at > CURRENT_TIMESTAMP) AS running
         FROM hospital_subscriptions s JOIN hospital_info h ON h.hospital_id = s.hospital_id
        WHERE s.hospital_id = $1 AND s.status <> 'requested' AND COALESCE(s.is_free_trial, FALSE) = FALSE GROUP BY h.facility_type`, [main])).rows[0];
    if (!plan?.running) return null;
    const free = FREE_CREDITS[plan.facility_type === "clinic" ? "clinic" : "hospital"];
    const now = (await pool.query(`SELECT date_part('year', age(CURRENT_TIMESTAMP, $1::timestamptz))::int AS year, $1::timestamptz + (date_part('year', age(CURRENT_TIMESTAMP, $1::timestamptz)) + 1) * INTERVAL '1 year' AS renews`, [plan.first])).rows[0];
    const years = (await pool.query(
      `SELECT date_part('year', age(created_at, $2::timestamptz))::int AS year, COUNT(*)::int AS n FROM whatsapp_usage
        WHERE hospital_id = ANY($1::int[]) AND ok AND kind = 'template' AND NOT own_number AND created_at >= $2::timestamptz GROUP BY 1`, [ids, plan.first])).rows;
    const bought = (await pool.query("SELECT COALESCE(SUM(quantity), 0)::int AS n FROM platform_payments WHERE hospital_id = $1 AND kind = 'credits' AND status = 'paid'", [main])).rows[0].n;
    const used = years.find((y) => y.year === now.year)?.n || 0;
    const beyondFree = years.reduce((sum, y) => sum + Math.max(0, y.n - free), 0);
    return { free, used, left: Math.max(0, free - used), extra: Math.max(0, bought - beyondFree), over: Math.max(0, beyondFree - bought), renews: now.renews, packs: CREDIT_PACKS };
  });
}
