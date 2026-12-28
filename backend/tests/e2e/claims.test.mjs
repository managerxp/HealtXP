// Insurance claims on a throwaway database, through the real server: claim from the bill, the insurer's answers, resubmit, part payments to settled.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer();
after(() => server.stop());
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Claims Clinic", email: "claims@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const { rows: [emp] } = await sql("SELECT employee_id, hospital_id FROM employees ORDER BY employee_id LIMIT 1");
const login = await api("POST", "/api/auth/login", { body: { email: "claims@example.test", password: "E2e-Passw0rd!", hospital_id: emp.hospital_id } });
assert.equal(login.status, 200, JSON.stringify(login.data));
const token = login.data.token, H = emp.hospital_id;
const get = (p) => api("GET", "/api/claims" + p, { token }), post = (p, body) => api("POST", "/api/claims" + p, { token, body });

const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [H])).rows[0].address_id;
const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9333344444') RETURNING contact_id", [H])).rows[0].contact_id;
const pid = (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, address_id, contact_id) VALUES ($1,'Kiran','Das','male',$2,$3) RETURNING patient_id", [H, ad, co])).rows[0].patient_id;
const adm = (await sql("INSERT INTO admissions (hospital_id, patient_id, status) VALUES ($1,$2,'ADMITTED') RETURNING admission_id", [H, pid])).rows[0].admission_id;
const co2 = (await sql("INSERT INTO insurance_company_master (hospital_id, company_name) VALUES ($1,'Star Health') RETURNING insurance_id", [H])).rows[0].insurance_id;
const plan = (await sql("INSERT INTO insurance_plan_master (insurance_id, plan_name) VALUES ($1,'Family Floater') RETURNING plan_id", [co2])).rows[0].plan_id;

test("a claim needs a policy and a bill, and says what is wrong before it is made", async () => {
  let r = await get(`/from-admission/${adm}`); assert.equal(r.status, 200);
  assert.ok(r.data.data.warnings.some((w) => /no active insurance policy/.test(w))); assert.ok(r.data.data.warnings.some((w) => /no bill/.test(w)));
  assert.equal((await post(`/from-admission/${adm}`, {})).status, 400);
  await sql("INSERT INTO patient_insurance_policy (hospital_id, patient_id, insurance_id, plan_id, policy_number, sum_insured, policy_start_date, policy_end_date, tpa_name, is_active) VALUES ($1,$2,$3,$4,'POL-1',500000,'2026-01-01','2027-12-31','MediAssist',TRUE)", [H, pid, co2, plan]);
  assert.match((await post(`/from-admission/${adm}`, {})).data.message, /no bill/);
  await sql("INSERT INTO billing_invoice (hospital_id, patient_id, admission_id, invoice_number, total_amount, final_amount) VALUES ($1,$2,$3,'INV-C1',90000,85000),($1,$2,$3,'INV-C2',20000,NULL)", [H, pid, adm]);
  await sql("INSERT INTO preauth_master (hospital_id, patient_id, admission_id, insurance_id, plan_id, handled_by_type, diagnosis, proposed_treatment, estimated_amount, status, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,'TPA','Appendicitis','Surgery',90000,'APPROVED',$6,$6)", [H, pid, adm, co2, plan, emp.employee_id]);
  const pre = (await sql("SELECT preauth_id FROM preauth_master WHERE admission_id=$1", [adm])).rows[0].preauth_id;
  await sql("INSERT INTO preauth_approval (hospital_id, preauth_id, approved_amount, approval_reference_no, approval_date) VALUES ($1,$2,90000,'AUTH-9',NOW())", [H, pre]);
  r = await get(`/from-admission/${adm}`);
  assert.equal(r.data.data.totalBill, 105000, "uses the final amount when there is one, else the total"); assert.equal(r.data.data.preauth.approved_amount, "90000.00");
  assert.ok(r.data.data.warnings.some((w) => /more than the pre-authorised amount/.test(w)));
});

let claim;
test("claim made from the bill, the insurer answers, one rejection and a resubmit", async () => {
  assert.equal((await post(`/from-admission/${adm}`, { claimedAmount: 999999 })).status, 400, "cannot claim more than the bill");
  let r = await post(`/from-admission/${adm}`, { claimedAmount: 100000 }); assert.equal(r.status, 201, JSON.stringify(r.data));
  claim = r.data.data; assert.equal(claim.status, "SUBMITTED"); assert.equal(Number(claim.patient_share), 5000); assert.equal(claim.tpa_name, "MediAssist"); assert.equal(claim.invoice_ids.length, 2);
  assert.equal((await post(`/from-admission/${adm}`, {})).status, 400, "one open claim per admission");
  const to = (body) => post(`/${claim.claim_id}/transition`, body);
  assert.equal((await to({ to: "SETTLED" })).status, 400, "no jump to settled");
  assert.equal((await to({ to: "REJECTED" })).status, 400, "a rejection needs the insurer's reason");
  r = await to({ to: "REJECTED", reason: "Discharge summary missing" }); assert.equal(r.data.data.rejection_reason, "Discharge summary missing");
  assert.equal((await to({ to: "APPROVED", approvedAmount: 1 })).status, 400, "rejected claims only go back to submitted");
  r = await to({ to: "SUBMITTED", note: "Summary attached" }); assert.equal(r.data.data.resubmitted_count, 1); assert.equal(r.data.data.rejection_reason, null);
  assert.equal((await to({ to: "APPROVED", approvedAmount: 100000 })).status, 200, "full approval");
  const h = (await get(`/${claim.claim_id}/history`)).data.data;
  assert.deepEqual(h.map((e) => e.action), ["SUBMITTED", "REJECTED", "RESUBMITTED", "APPROVED"]);
});

test("part approval, payments in parts, and settled only when everything due has arrived", async () => {
  // a second admission, part-approved
  const adm2 = (await sql("INSERT INTO admissions (hospital_id, patient_id, status) VALUES ($1,$2,'ADMITTED') RETURNING admission_id", [H, pid])).rows[0].admission_id;
  await sql("INSERT INTO billing_invoice (hospital_id, patient_id, admission_id, invoice_number, total_amount) VALUES ($1,$2,$3,'INV-C3',50000)", [H, pid, adm2]);
  const c2 = (await post(`/from-admission/${adm2}`, {})).data.data;
  const to = (body) => post(`/${c2.claim_id}/transition`, body), pay = (body) => post(`/${c2.claim_id}/payment`, body);
  assert.equal((await pay({ amount: 100, reference: "X" })).status, 400, "no money before approval");
  assert.equal((await to({ to: "APPROVED", approvedAmount: 40000 })).status, 400, "less than claimed is a part approval");
  let r = await to({ to: "PARTIALLY_APPROVED", approvedAmount: 40000 }); assert.equal(Number(r.data.data.deduction_amount), 10000);
  assert.equal((await pay({ amount: 20000 })).status, 400, "a reference is needed");
  assert.equal((await pay({ amount: 50000, reference: "UTR1" })).status, 400, "not more than is due");
  r = await pay({ amount: 19000, tds: 1000, reference: "UTR1" }); assert.equal(r.data.data.status, "PARTIALLY_APPROVED", "half paid is not settled"); assert.equal(Number(r.data.data.payment_received_amount), 19000);
  r = await pay({ amount: 19000, tds: 1000, reference: "UTR2" }); assert.equal(r.data.data.status, "SETTLED"); assert.ok(r.data.data.settled_at);
  assert.equal((await pay({ amount: 1, reference: "UTR3" })).status, 400, "settled claims take no more money");
  assert.deepEqual((await get(`/${c2.claim_id}/history`)).data.data.map((e) => e.action), ["SUBMITTED", "PARTIALLY_APPROVED", "PART_PAYMENT", "SETTLED"]);
  // the older list screen still sees the claims
  assert.equal((await get("")).data.data.length, 2);
});
