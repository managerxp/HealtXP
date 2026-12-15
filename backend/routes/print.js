// Thermal receipt bytes for the print agent (see print-agent/README.md). Each answer is { data: base64 }.
import express from "express";
import pool from "../config/database.js";
import { COLS, drawerBytes, receiptBytes, testPage } from "../services/escpos.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const cols = (req) => COLS[Number(req.query.paper)] ?? 48;
const send = (res, bytes) => res.json({ success: true, data: { data: bytes.toString("base64"), bytes: bytes.length } });

// GET /api/print/invoice/:id?paper=58|80&drawer=1
router.get("/invoice/:id", safe(async (req, res) => {
  const hospitalId = req.user?.hospital_id;
  const invoice = (await pool.query(
    `SELECT * FROM billing_invoice WHERE id = $1 AND hospital_id = $2`, [req.params.id, hospitalId])).rows[0];
  if (!invoice) return res.status(404).json({ success: false, message: "Bill not found" });
  const [hospital, patient, items, payments] = await Promise.all([
    pool.query(`SELECT hospital_name, address, contact_number FROM hospital_info WHERE hospital_id = $1`, [hospitalId]),
    pool.query(`SELECT first_name, last_name, umr_no FROM patients WHERE patient_id = $1 AND hospital_id = $2`, [invoice.patient_id, hospitalId]),
    pool.query(`SELECT service_name, quantity, unit_price, total_price FROM billing_invoice_items WHERE invoice_id = $1 ORDER BY id`, [invoice.id]),
    pool.query(`SELECT payment_mode, amount, payment_reference FROM billing_payments WHERE invoice_id = $1 AND hospital_id = $2 ORDER BY id`, [invoice.id, hospitalId]),
  ]);
  send(res, receiptBytes(
    { hospital: hospital.rows[0] || {}, invoice, patient: patient.rows[0], items: items.rows, payments: payments.rows },
    { cols: cols(req), drawer: req.query.drawer === "1" }));
}));

// GET /api/print/advance/:admissionId?paper=&drawer=1: the IPD admission deposit receipt
router.get("/advance/:admissionId", safe(async (req, res) => {
  const hospitalId = req.user?.hospital_id;
  const adm = (await pool.query(
    `SELECT admission_id, admission_number, patient_id FROM admissions WHERE admission_id = $1 AND hospital_id = $2`, [req.params.admissionId, hospitalId])).rows[0];
  if (!adm) return res.status(404).json({ success: false, message: "Admission not found" });
  const [hospital, patient, deposits] = await Promise.all([
    pool.query(`SELECT hospital_name, address, contact_number FROM hospital_info WHERE hospital_id = $1`, [hospitalId]),
    pool.query(`SELECT first_name, last_name, umr_no FROM patients WHERE patient_id = $1 AND hospital_id = $2`, [adm.patient_id, hospitalId]),
    pool.query(`SELECT payment_mode, amount, payment_reference, received_at FROM advance_payments WHERE admission_id = $1 AND hospital_id = $2 ORDER BY 1`, [adm.admission_id, hospitalId]),
  ]);
  if (!deposits.rows.length) return res.status(404).json({ success: false, message: "No deposit on this admission" });
  const total = deposits.rows.reduce((s, d) => s + Number(d.amount || 0), 0);
  send(res, receiptBytes(
    { hospital: hospital.rows[0] || {}, invoice: { invoice_number: adm.admission_number, invoice_date: deposits.rows[0].received_at, total_amount: total, final_amount: total },
      patient: patient.rows[0], items: [{ service_name: "Advance deposit", quantity: 1, unit_price: total, total_price: total }], payments: deposits.rows },
    { cols: cols(req), drawer: req.query.drawer === "1", title: "Deposit" }));
}));

// GET /api/print/test?paper=&drawer=1
router.get("/test", safe(async (req, res) => {
  const name = (await pool.query(`SELECT hospital_name FROM hospital_info WHERE hospital_id = $1`, [req.user?.hospital_id])).rows[0]?.hospital_name;
  send(res, testPage({ hospitalName: name || "HealthXP", cols: cols(req), drawer: req.query.drawer === "1" }));
}));

// GET /api/print/drawer: just open the cash drawer
router.get("/drawer", (req, res) => send(res, drawerBytes()));

export default router;
