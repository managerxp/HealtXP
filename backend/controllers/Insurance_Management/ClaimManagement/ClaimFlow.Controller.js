// Insurance claims, the working part: start a claim from an admission's bill, move it through the insurer's answers
// (query, approved, part-approved, rejected, resubmitted, paid) with a history of every step, and take payments until it is settled.
// The older ClaimMaster controller stays for the plain list/edit screens.
import pool from "../../../config/database.js";

const OPEN = ["SUBMITTED", "UNDER_REVIEW", "QUERY"];
const money = (v) => Math.round((Number(v) || 0) * 100) / 100;
const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const who = (req) => req.user?.id || req.user?.employee_id || null;

async function log(client, claimId, hospital, action, from, to, amount, note, by) {
  await client.query("INSERT INTO claim_events (hospital_id, claim_id, action, from_status, to_status, amount, note, by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [hospital, claimId, action, from, to, amount ?? null, note || null, by]);
}

// what a claim for this admission would look like, worked out from the bill, the policy and the pre-authorisation
export const claimFromAdmissionPreview = async (req, res) => {
  try {
    const h = req.user?.hospital_id, a = (await pool.query("SELECT admission_id, patient_id, admission_number, diagnosis FROM admissions WHERE admission_id=$1 AND hospital_id=$2", [req.params.admissionId, h])).rows[0];
    if (!a) return bad(res, "Admission not found", 404);
    const pol = (await pool.query(`SELECT * FROM patient_insurance_policy WHERE hospital_id=$1 AND patient_id=$2 AND is_active=TRUE ORDER BY policy_end_date DESC NULLS LAST LIMIT 1`, [h, a.patient_id])).rows[0] || null;
    const inv = (await pool.query("SELECT id, invoice_number, COALESCE(final_amount,total_amount) AS amount FROM billing_invoice WHERE hospital_id=$1 AND admission_id=$2 ORDER BY id", [h, a.admission_id])).rows;
    const pre = (await pool.query(`SELECT m.preauth_id, m.status, m.estimated_amount, ap.approved_amount, ap.approval_reference_no FROM preauth_master m
      LEFT JOIN preauth_approval ap ON ap.preauth_id=m.preauth_id WHERE m.hospital_id=$1 AND m.admission_id=$2 ORDER BY ap.approval_date DESC NULLS LAST, m.preauth_id DESC LIMIT 1`, [h, a.admission_id])).rows[0] || null;
    const existing = (await pool.query("SELECT claim_id, status FROM claim_tracking WHERE hospital_id=$1 AND admission_id=$2 AND status<>'REJECTED' ORDER BY claim_id DESC LIMIT 1", [h, a.admission_id])).rows[0] || null;
    const total = money(inv.reduce((s, x) => s + Number(x.amount || 0), 0)), cap = pre?.approved_amount != null ? money(pre.approved_amount) : null;
    const warnings = [];
    if (!pol) warnings.push("This patient has no active insurance policy on file.");
    else if (pol.policy_end_date && new Date(pol.policy_end_date) < new Date()) warnings.push("The policy has expired.");
    if (!inv.length) warnings.push("There is no bill for this admission yet.");
    if (cap != null && total > cap) warnings.push(`The bill (${total}) is more than the pre-authorised amount (${cap}). The extra may be refused; consider an enhancement request.`);
    if (!pre) warnings.push("No pre-authorisation was found for this admission.");
    if (existing) warnings.push(`A claim already exists for this admission (status ${existing.status}).`);
    res.json({ success: true, data: { admission: a, policy: pol, invoices: inv, preauth: pre, totalBill: total, suggestedClaim: total, existingClaim: existing, warnings } });
  } catch (e) { console.error("CLAIM PREVIEW:", e.message); bad(res, "Could not prepare the claim", 500); }
};

export const claimFromAdmission = async (req, res) => {
  const client = await pool.connect();
  try {
    const h = req.user?.hospital_id, b = req.body || {};
    const a = (await client.query("SELECT admission_id, patient_id FROM admissions WHERE admission_id=$1 AND hospital_id=$2", [req.params.admissionId, h])).rows[0];
    if (!a) return bad(res, "Admission not found", 404);
    if ((await client.query("SELECT 1 FROM claim_tracking WHERE hospital_id=$1 AND admission_id=$2 AND status<>'REJECTED'", [h, a.admission_id])).rows.length) return bad(res, "A claim already exists for this admission.");
    const pol = (await client.query("SELECT insurance_id, tpa_name FROM patient_insurance_policy WHERE hospital_id=$1 AND patient_id=$2 AND is_active=TRUE ORDER BY policy_end_date DESC NULLS LAST LIMIT 1", [h, a.patient_id])).rows[0];
    if (!pol) return bad(res, "This patient has no active insurance policy on file.");
    const inv = (await client.query("SELECT id, COALESCE(final_amount,total_amount) AS amount FROM billing_invoice WHERE hospital_id=$1 AND admission_id=$2", [h, a.admission_id])).rows;
    if (!inv.length) return bad(res, "There is no bill for this admission yet.");
    const total = money(inv.reduce((s, x) => s + Number(x.amount || 0), 0)), claimed = money(b.claimedAmount ?? total);
    if (claimed <= 0 || claimed > total) return bad(res, "The claimed amount must be more than 0 and not more than the bill.");
    const pre = (await client.query("SELECT preauth_id FROM preauth_master WHERE hospital_id=$1 AND admission_id=$2 ORDER BY preauth_id DESC LIMIT 1", [h, a.admission_id])).rows[0];
    await client.query("BEGIN");
    const c = (await client.query(`INSERT INTO claim_tracking (hospital_id, patient_id, admission_id, preauth_id, insurance_id, tpa_name, claim_reference_no, total_bill_amount, claimed_amount, patient_share, invoice_ids, status, submitted_at, created_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'SUBMITTED',NOW(),$12) RETURNING *`, [h, a.patient_id, a.admission_id, pre?.preauth_id || null, pol.insurance_id, pol.tpa_name || null, b.claimReferenceNo || null, total, claimed, money(total - claimed), JSON.stringify(inv.map((x) => x.id)), who(req)])).rows[0];
    await log(client, c.claim_id, h, "SUBMITTED", null, "SUBMITTED", claimed, "Claim raised from the bill", who(req));
    await client.query("COMMIT");
    res.status(201).json({ success: true, data: c });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); console.error("CLAIM FROM ADMISSION:", e.message); bad(res, "Could not create the claim", 500); } finally { client.release(); }
};

const NEXT = {
  SUBMITTED: ["UNDER_REVIEW", "QUERY", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"],
  UNDER_REVIEW: ["QUERY", "APPROVED", "PARTIALLY_APPROVED", "REJECTED"],
  QUERY: ["SUBMITTED", "REJECTED"], // answering the insurer's question sends it back
  REJECTED: ["SUBMITTED"], // resubmit
  APPROVED: [], PARTIALLY_APPROVED: [], SETTLED: [],
};

// one move at a time: { to, approvedAmount?, reason?, note? }
export const claimTransition = async (req, res) => {
  const client = await pool.connect();
  try {
    const h = req.user?.hospital_id, b = req.body || {}, to = String(b.to || "").toUpperCase();
    const c = (await client.query("SELECT * FROM claim_tracking WHERE hospital_id=$1 AND claim_id=$2 FOR UPDATE", [h, req.params.id])).rows[0];
    if (!c) return bad(res, "Claim not found", 404);
    if (!(NEXT[c.status] || []).includes(to)) return bad(res, `A claim that is ${c.status} cannot move to ${to}.`);
    const sets = { status: to, updated_by: who(req) }; let amount = null, action = to;
    if (to === "APPROVED" || to === "PARTIALLY_APPROVED") {
      const ap = money(b.approvedAmount);
      if (!(ap > 0) || ap > Number(c.claimed_amount)) return bad(res, "Enter the approved amount (more than 0 and not more than the claimed amount).");
      if (to === "APPROVED" && ap < Number(c.claimed_amount)) return bad(res, "Part-approved: use PARTIALLY_APPROVED when the insurer approves less than claimed.");
      if (to === "PARTIALLY_APPROVED" && ap >= Number(c.claimed_amount)) return bad(res, "That is the full amount: use APPROVED.");
      Object.assign(sets, { approved_amount: ap, deduction_amount: money(Number(c.claimed_amount) - ap) }); amount = ap;
    }
    if (to === "REJECTED") { if (!String(b.reason || "").trim()) return bad(res, "Write the insurer's reason for rejecting."); sets.rejection_reason = String(b.reason).trim(); }
    if (to === "SUBMITTED" && c.status === "REJECTED") { sets.resubmitted_count = (c.resubmitted_count || 0) + 1; sets.rejection_reason = null; action = "RESUBMITTED"; sets.submitted_at = new Date(); }
    if (to === "SUBMITTED" && c.status === "QUERY") action = "QUERY_ANSWERED";
    await client.query("BEGIN");
    const cols = Object.keys(sets);
    await client.query(`UPDATE claim_tracking SET ${cols.map((k, i) => `${k}=$${i + 3}`).join(", ")}, updated_at=NOW() WHERE hospital_id=$1 AND claim_id=$2`, [h, c.claim_id, ...cols.map((k) => sets[k])]);
    await log(client, c.claim_id, h, action, c.status, to, amount, b.note || b.reason, who(req));
    await client.query("COMMIT");
    res.json({ success: true, data: (await pool.query("SELECT * FROM claim_tracking WHERE claim_id=$1", [c.claim_id])).rows[0] });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); console.error("CLAIM TRANSITION:", e.message); bad(res, "Could not update the claim", 500); } finally { client.release(); }
};

// money arrives (maybe in parts): { amount, tds?, reference, date }. Settled once what came plus tax deducted at source covers the approved amount.
export const claimPayment = async (req, res) => {
  const client = await pool.connect();
  try {
    const h = req.user?.hospital_id, b = req.body || {}, amt = money(b.amount), tds = money(b.tds);
    const c = (await client.query("SELECT * FROM claim_tracking WHERE hospital_id=$1 AND claim_id=$2 FOR UPDATE", [h, req.params.id])).rows[0];
    if (!c) return bad(res, "Claim not found", 404);
    if (!["APPROVED", "PARTIALLY_APPROVED"].includes(c.status)) return bad(res, "Money can only be recorded against an approved claim.");
    if (!(amt > 0) || tds < 0) return bad(res, "Enter the amount received.");
    if (!String(b.reference || "").trim()) return bad(res, "Enter the payment reference (UTR or cheque number).");
    const got = money(Number(c.payment_received_amount) + amt), taxed = money(Number(c.tds_amount) + tds);
    if (got + taxed > Number(c.approved_amount) + 0.005) return bad(res, `That is more than is still due (${money(Number(c.approved_amount) - Number(c.payment_received_amount) - Number(c.tds_amount))}).`);
    const done = got + taxed >= Number(c.approved_amount) - 0.005, to = done ? "SETTLED" : c.status;
    await client.query("BEGIN");
    await client.query("UPDATE claim_tracking SET payment_received_amount=$3, tds_amount=$4, payment_reference_no=$5, payment_date=$6, status=$7, settled_at=CASE WHEN $8 THEN NOW() ELSE settled_at END, updated_by=$9, updated_at=NOW() WHERE hospital_id=$1 AND claim_id=$2",
      [h, c.claim_id, got, taxed, String(b.reference).trim(), b.date || new Date(), to, done, who(req)]);
    await log(client, c.claim_id, h, done ? "SETTLED" : "PART_PAYMENT", c.status, to, amt, `Reference ${String(b.reference).trim()}${tds ? `, TDS ${tds}` : ""}`, who(req));
    await client.query("COMMIT");
    res.json({ success: true, data: (await pool.query("SELECT * FROM claim_tracking WHERE claim_id=$1", [c.claim_id])).rows[0] });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); console.error("CLAIM PAYMENT:", e.message); bad(res, "Could not record the payment", 500); } finally { client.release(); }
};

export const claimHistory = async (req, res) => {
  try { res.json({ success: true, data: (await pool.query("SELECT event_id, action, from_status, to_status, amount, note, by_user, created_at FROM claim_events WHERE hospital_id=$1 AND claim_id=$2 ORDER BY event_id", [req.user?.hospital_id, req.params.id])).rows }); }
  catch (e) { bad(res, "Could not load the history", 500); }
};

// admissions that could be claimed: insured patient, a bill, no open claim yet
export const claimableAdmissions = async (req, res) => {
  try {
    res.json({ success: true, data: (await pool.query(`
      SELECT a.admission_id, a.admission_number, a.status, a.admission_date, a.discharge_time, trim(p.first_name||' '||COALESCE(NULLIF(p.last_name,'-'),'')) AS patient_name,
             (SELECT COALESCE(SUM(COALESCE(i.final_amount,i.total_amount)),0) FROM billing_invoice i WHERE i.admission_id=a.admission_id) AS bill
      FROM admissions a JOIN patients p ON p.patient_id=a.patient_id
      WHERE a.hospital_id=$1
        AND EXISTS (SELECT 1 FROM patient_insurance_policy pi WHERE pi.patient_id=a.patient_id AND pi.is_active=TRUE)
        AND EXISTS (SELECT 1 FROM billing_invoice i WHERE i.admission_id=a.admission_id)
        AND NOT EXISTS (SELECT 1 FROM claim_tracking c WHERE c.admission_id=a.admission_id AND c.status<>'REJECTED')
      ORDER BY a.admission_id DESC LIMIT 100`, [req.user?.hospital_id])).rows });
  } catch (e) { console.error("CLAIMABLE:", e.message); bad(res, "Could not load admissions", 500); }
};
