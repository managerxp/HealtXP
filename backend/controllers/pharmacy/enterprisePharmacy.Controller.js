import pool from "../../config/database.js";
import { normalizeTenders } from "../../utils/tenders.js";
import {
  postPatientInvoiceVoucher,
  postPatientPaymentVoucher,
} from "../../services/accounting/accountingEngine.service.js";

/**
 * Enterprise Pharmacy Management Controller
 * Seamlessly integrates with:
 * - Patient Billing (`billing_invoice`, `billing_invoice_items`, `billing_payments`, `service_item_mapping`)
 * - Inventory & Stock (`store_master`, `stock`, `item_master`, `item_varient`, `non_asset_movement_history`)
 * - Clinical Prescriptions & Encounters (`prescriptions`, `patients`, `opd_visits`, `admissions`, `patient_encounters`)
 */

// Helper to format invoice number: INV-DDMMYY-XXXX
const generateInvoiceNumber = async (client, hospital_id) => {
  const today = new Date();
  const day = String(today.getDate()).padStart(2, '0');
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const year = String(today.getFullYear()).slice(-2);
  const dateStr = `${day}${month}${year}`;

  const maxSeqRes = await client.query(
    `SELECT MAX(CAST(SUBSTRING(invoice_number FROM '-(\\d{4})$') AS INTEGER)) as max_seq
     FROM billing_invoice 
     WHERE DATE(invoice_date) = CURRENT_DATE 
     AND hospital_id = $1
     AND invoice_number LIKE $2`,
    [hospital_id, `INV-${dateStr}-%`]
  );

  let sequence = 1;
  if (maxSeqRes.rows[0]?.max_seq) {
    sequence = parseInt(maxSeqRes.rows[0].max_seq, 10) + 1;
  }
  const sequenceStr = String(sequence).padStart(4, '0');
  return `INV-${dateStr}-${sequenceStr}`;
};

// Helper to generate dispense number: DISP-YYYYMMDD-XXXX
const generateDispenseNumber = async (client, hospital_id) => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;

  const countRes = await client.query(
    `SELECT COUNT(*) as count 
     FROM pharmacy_dispenses 
     WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE`,
    [hospital_id]
  );
  const count = parseInt(countRes.rows[0]?.count || 0, 10) + 1;
  return `DISP-${dateStr}-${String(count).padStart(4, '0')}`;
};

// Helper to generate request number: REQ-YYYYMMDD-XXXX
const generateRequestNumber = async (client, hospital_id) => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;

  const countRes = await client.query(
    `SELECT COUNT(*) as count 
     FROM pharmacy_requests 
     WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE`,
    [hospital_id]
  );
  const count = parseInt(countRes.rows[0]?.count || 0, 10) + 1;
  return `PREQ-${dateStr}-${String(count).padStart(4, '0')}`;
};

// Helper to generate return number: RET-YYYYMMDD-XXXX
const generateReturnNumber = async (client, hospital_id) => {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const dateStr = `${year}${month}${day}`;

  const countRes = await client.query(
    `SELECT COUNT(*) as count 
     FROM pharmacy_returns 
     WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE`,
    [hospital_id]
  );
  const count = parseInt(countRes.rows[0]?.count || 0, 10) + 1;
  return `PRET-${dateStr}-${String(count).padStart(4, '0')}`;
};

// Helper to get or auto-create service_item_mapping for medicines
const getOrCreateMedicineServiceMapping = async (client, hospital_id, item_id, itemName, unitPrice) => {
  const existingRes = await client.query(
    `SELECT service_id, price, tax_id 
     FROM service_item_mapping 
     WHERE hospital_id = $1 AND service_ref_id = $2 AND service_type IN ('Pharmacy', 'Medicine')
     LIMIT 1`,
    [hospital_id, item_id]
  );

  if (existingRes.rows.length > 0) {
    return existingRes.rows[0];
  }

  // Create new service_item_mapping record
  const insertRes = await client.query(
    `INSERT INTO service_item_mapping (
      hospital_id,
      service_name,
      service_type,
      service_ref_id,
      price,
      currency,
      valid_from,
      is_active,
      created_at
    ) VALUES ($1, $2, 'Pharmacy', $3, $4, 'INR', CURRENT_DATE, true, CURRENT_TIMESTAMP)
    RETURNING service_id, price, tax_id`,
    [hospital_id, itemName || `Medicine Item #${item_id}`, unitPrice || 0, item_id]
  );

  return insertRes.rows[0];
};

/* =========================================================================
   1. PHARMACY DASHBOARD & METRICS
   ========================================================================= */

export const getPharmacyDashboardMetrics = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const store_id = req.query.store_id ? parseInt(req.query.store_id, 10) : null;

    // Today's Sales
    let salesQuery = `
      SELECT 
        COALESCE(SUM(net_amount), 0) AS today_sales,
        COUNT(*) AS today_dispense_count
      FROM pharmacy_dispenses 
      WHERE hospital_id = $1 
        AND DATE(created_at) = CURRENT_DATE 
        AND status != 'CANCELLED'
    `;
    const salesParams = [hospital_id];
    if (store_id) {
      salesQuery += ` AND store_id = $2`;
      salesParams.push(store_id);
    }
    const salesRes = await pool.query(salesQuery, salesParams);

    // Pending Prescriptions Count
    const pendingPrescriptionsRes = await pool.query(
      `SELECT COUNT(*) AS pending_count
       FROM prescriptions p
       LEFT JOIN pharmacy_dispenses pd ON pd.prescription_id = p.prescription_id AND pd.status != 'CANCELLED'
       WHERE (p.hospital_id = $1 OR p.hospital_id IS NULL)
         AND pd.dispense_id IS NULL
         AND DATE(p.created_at) >= CURRENT_DATE - INTERVAL '7 days'`,
      [hospital_id]
    );

    // Pending Ward Requests Count
    let reqCountQuery = `
      SELECT COUNT(*) AS pending_requests_count
      FROM pharmacy_requests
      WHERE hospital_id = $1 AND status IN ('PENDING', 'APPROVED')
    `;
    const reqCountParams = [hospital_id];
    if (store_id) {
      reqCountQuery += ` AND store_id = $2`;
      reqCountParams.push(store_id);
    }
    const reqCountRes = await pool.query(reqCountQuery, reqCountParams);

    // Stock Expiry & Low Stock Alerts
    let stockAlertQuery = `
      SELECT 
        COUNT(CASE WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 1 END) AS expired_batches,
        COUNT(CASE WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days' THEN 1 END) AS near_expiry_batches,
        COUNT(CASE WHEN s.quantity <= 10 THEN 1 END) AS low_stock_batches,
        COALESCE(SUM(s.quantity), 0) AS total_inventory_units
      FROM stock s
      WHERE s.hospital_id = $1
    `;
    const stockAlertParams = [hospital_id];
    if (store_id) {
      stockAlertQuery += ` AND s.store_id = $2`;
      stockAlertParams.push(store_id);
    }
    const stockAlertRes = await pool.query(stockAlertQuery, stockAlertParams);

    // Recent 10 Dispensing Activities
    let recentDispensesQuery = `
      SELECT 
        pd.dispense_id,
        pd.dispense_number,
        pd.dispense_type,
        pd.status,
        pd.net_amount,
        pd.payment_status,
        pd.created_at,
        p.first_name,
        p.last_name,
        p.umr_no,
        bi.invoice_number,
        sm.store_name,
        CONCAT(e.first_name, ' ', e.last_name) AS pharmacist_name
      FROM pharmacy_dispenses pd
      LEFT JOIN patients p ON p.patient_id = pd.patient_id
      LEFT JOIN billing_invoice bi ON bi.id = pd.invoice_id
      LEFT JOIN store_master sm ON sm.store_id = pd.store_id
      LEFT JOIN employees e ON e.employee_id = pd.dispensed_by
      WHERE pd.hospital_id = $1
    `;
    const recentParams = [hospital_id];
    if (store_id) {
      recentDispensesQuery += ` AND pd.store_id = $2`;
      recentParams.push(store_id);
    }
    recentDispensesQuery += ` ORDER BY pd.created_at DESC LIMIT 10`;
    const recentDispensesRes = await pool.query(recentDispensesQuery, recentParams);

    return res.status(200).json({
      success: true,
      data: {
        today_sales: parseFloat(salesRes.rows[0]?.today_sales || 0),
        today_dispenses: parseInt(salesRes.rows[0]?.today_dispense_count || 0, 10),
        pending_prescriptions: parseInt(pendingPrescriptionsRes.rows[0]?.pending_count || 0, 10),
        pending_ward_requests: parseInt(reqCountRes.rows[0]?.pending_requests_count || 0, 10),
        expired_batches: parseInt(stockAlertRes.rows[0]?.expired_batches || 0, 10),
        near_expiry_batches: parseInt(stockAlertRes.rows[0]?.near_expiry_batches || 0, 10),
        low_stock_batches: parseInt(stockAlertRes.rows[0]?.low_stock_batches || 0, 10),
        total_inventory_units: parseInt(stockAlertRes.rows[0]?.total_inventory_units || 0, 10),
        recent_dispenses: recentDispensesRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching pharmacy dashboard metrics:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch pharmacy dashboard metrics",
      error: error.message,
    });
  }
};

/* =========================================================================
   2. PHARMACY STORES & COUNTERS CONFIGURATION
   ========================================================================= */

export const getPharmacyStores = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const query = `
      SELECT 
        sm.store_id,
        sm.hospital_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        sm.is_active,
        r.room_name,
        COUNT(s.id) AS total_batches,
        COALESCE(SUM(s.quantity), 0) AS total_quantity
      FROM store_master sm
      LEFT JOIN rooms r ON r.room_id = sm.room_id
      LEFT JOIN stock s ON s.store_id = sm.store_id
      WHERE sm.hospital_id = $1 AND sm.is_active = TRUE
      GROUP BY sm.store_id, r.room_name
      ORDER BY sm.store_name ASC
    `;
    const result = await pool.query(query, [hospital_id]);
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching pharmacy stores:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch stores", error: error.message });
  }
};

export const getUserAssignedStore = async (req, res) => {
  try {
    const user_id = parseInt(req.query.user_id || req.user?.id || 1, 10);
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    let assignedStore = null;

    // 1. Check store_incharge mapping for this employee
    const inchargeQuery = `
      SELECT 
        sm.store_id,
        sm.hospital_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        sm.is_active,
        si.is_main_incharge
      FROM store_incharge si
      JOIN store_master sm ON sm.store_id = si.store_id
      WHERE si.employee_id = $1 AND si.is_active = TRUE AND sm.is_active = TRUE
      ORDER BY si.is_main_incharge DESC, si.created_at DESC
      LIMIT 1
    `;
    const inchargeRes = await pool.query(inchargeQuery, [user_id]);
    if (inchargeRes.rows.length > 0) {
      assignedStore = inchargeRes.rows[0];
    }

    // 2. Check store_department_map via employee department
    if (!assignedStore) {
      const deptQuery = `
        SELECT 
          sm.store_id,
          sm.hospital_id,
          sm.store_name,
          sm.store_code,
          sm.store_type,
          sm.is_active
        FROM employees e
        JOIN departments d ON LOWER(TRIM(d.department)) = LOWER(TRIM(e.department))
        JOIN store_department_map sdm ON sdm.department_id = d.dept_id
        JOIN store_master sm ON sm.store_id = sdm.store_id
        WHERE e.employee_id = $1 AND sm.is_active = TRUE
        LIMIT 1
      `;
      const deptRes = await pool.query(deptQuery, [user_id]);
      if (deptRes.rows.length > 0) {
        assignedStore = deptRes.rows[0];
      }
    }

    // 3. Fallback: primary active pharmacy store or first active store
    if (!assignedStore) {
      const fallbackQuery = `
        SELECT 
          sm.store_id,
          sm.hospital_id,
          sm.store_name,
          sm.store_code,
          sm.store_type,
          sm.is_active
        FROM store_master sm
        WHERE sm.hospital_id = $1 AND sm.is_active = TRUE
        ORDER BY 
          CASE WHEN sm.store_type ILIKE '%PHARMACY%' THEN 0 ELSE 1 END,
          sm.store_id ASC
        LIMIT 1
      `;
      const fallbackRes = await pool.query(fallbackQuery, [hospital_id]);
      if (fallbackRes.rows.length > 0) {
        assignedStore = fallbackRes.rows[0];
      }
    }

    // 4. Fetch all active stores for store switching dropdown
    const allStoresQuery = `
      SELECT 
        sm.store_id,
        sm.hospital_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        sm.is_active,
        COUNT(s.id) AS total_batches,
        COALESCE(SUM(s.quantity), 0) AS total_quantity
      FROM store_master sm
      LEFT JOIN stock s ON s.store_id = sm.store_id
      WHERE sm.hospital_id = $1 AND sm.is_active = TRUE
      GROUP BY sm.store_id
      ORDER BY sm.store_name ASC
    `;
    const allStoresRes = await pool.query(allStoresQuery, [hospital_id]);

    // 5. Fetch store indents for this assigned store
    let storeIndents = [];
    if (assignedStore) {
      const indentsQuery = `
        SELECT 
          pr.request_id,
          pr.request_number,
          pr.priority,
          pr.status,
          pr.created_at,
          d.department as requesting_department,
          CONCAT(p.first_name, ' ', p.last_name) as patient_name,
          p.umr_no,
          COUNT(pri.id) as item_count
        FROM pharmacy_requests pr
        LEFT JOIN departments d ON d.dept_id = pr.requesting_department_id
        LEFT JOIN patients p ON p.patient_id = pr.patient_id
        LEFT JOIN pharmacy_request_items pri ON pri.request_id = pr.request_id
        WHERE pr.store_id = $1 AND pr.status IN ('PENDING', 'APPROVED')
        GROUP BY pr.request_id, pr.request_number, pr.priority, pr.status, pr.created_at, d.department, p.first_name, p.last_name, p.umr_no
        ORDER BY 
          CASE WHEN pr.priority = 'STAT' THEN 1 WHEN pr.priority = 'URGENT' THEN 2 ELSE 3 END,
          pr.created_at DESC
        LIMIT 20
      `;
      const indentsRes = await pool.query(indentsQuery, [assignedStore.store_id]);
      storeIndents = indentsRes.rows;
    }

    return res.status(200).json({
      success: true,
      assigned_store: assignedStore,
      stores: allStoresRes.rows,
      store_indents: storeIndents,
      pending_indents_count: storeIndents.length,
    });
  } catch (error) {
    console.error("Error fetching user assigned store:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch user assigned store", error: error.message });
  }
};

export const getStoreIndents = async (req, res) => {
  try {
    const { store_id } = req.query;
    if (!store_id) {
      return res.status(400).json({ success: false, message: "store_id is required" });
    }
    const query = `
      SELECT 
        pr.request_id,
        pr.request_number,
        pr.priority,
        pr.status,
        pr.created_at,
        d.department as requesting_department,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.umr_no,
        COUNT(pri.id) as item_count
      FROM pharmacy_requests pr
      LEFT JOIN departments d ON d.dept_id = pr.requesting_department_id
      LEFT JOIN patients p ON p.patient_id = pr.patient_id
      LEFT JOIN pharmacy_request_items pri ON pri.request_id = pr.request_id
      WHERE pr.store_id = $1 AND pr.status IN ('PENDING', 'APPROVED')
      GROUP BY pr.request_id, pr.request_number, pr.priority, pr.status, pr.created_at, d.department, p.first_name, p.last_name, p.umr_no
      ORDER BY 
        CASE WHEN pr.priority = 'STAT' THEN 1 WHEN pr.priority = 'URGENT' THEN 2 ELSE 3 END,
        pr.created_at DESC
      LIMIT 50
    `;
    const result = await pool.query(query, [parseInt(store_id, 10)]);
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching store indents:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch store indents", error: error.message });
  }
};

export const getPharmacyCounters = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { store_id } = req.query;

    let query = `
      SELECT 
        pc.*,
        sm.store_name,
        sm.store_code
      FROM pharmacy_counters pc
      JOIN store_master sm ON sm.store_id = pc.store_id
      WHERE pc.hospital_id = $1
    `;
    const params = [hospital_id];
    if (store_id) {
      query += ` AND pc.store_id = $2`;
      params.push(parseInt(store_id, 10));
    }
    query += ` ORDER BY pc.counter_name ASC`;

    const result = await pool.query(query, params);
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching pharmacy counters:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch counters", error: error.message });
  }
};

export const createOrUpdatePharmacyCounter = async (req, res) => {
  try {
    const { counter_id, hospital_id, store_id, counter_name, counter_code, counter_type, is_active } = req.body;
    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);

    if (!store_id || !counter_name || !counter_code) {
      return res.status(400).json({
        success: false,
        message: "store_id, counter_name, and counter_code are required",
      });
    }

    if (counter_id) {
      const updateQuery = `
        UPDATE pharmacy_counters 
        SET 
          store_id = $1,
          counter_name = $2,
          counter_code = $3,
          counter_type = $4,
          is_active = $5,
          updated_at = NOW()
        WHERE counter_id = $6 AND hospital_id = $7
        RETURNING *
      `;
      const result = await pool.query(updateQuery, [
        store_id,
        counter_name,
        counter_code,
        counter_type || 'MAIN',
        is_active !== undefined ? is_active : true,
        counter_id,
        resolvedHospitalId,
      ]);
      return res.status(200).json({ success: true, message: "Counter updated successfully", data: result.rows[0] });
    }

    const insertQuery = `
      INSERT INTO pharmacy_counters (
        hospital_id, store_id, counter_name, counter_code, counter_type, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const result = await pool.query(insertQuery, [
      resolvedHospitalId,
      store_id,
      counter_name,
      counter_code,
      counter_type || 'MAIN',
      is_active !== undefined ? is_active : true,
    ]);

    return res.status(201).json({ success: true, message: "Counter created successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating/updating counter:", error);
    return res.status(500).json({ success: false, message: "Failed to save counter", error: error.message });
  }
};

/* =========================================================================
   3. PRESCRIPTION MANAGEMENT & AVAILABILITY CHECKING
   ========================================================================= */

export const getPharmacyPrescriptions = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { search, status, start_date, end_date, page = 1, limit = 20 } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const conditions = ['(pr.hospital_id = $1 OR pr.hospital_id IS NULL)'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (start_date) {
      conditions.push(`DATE(pr.created_at) >= $${paramIndex}`);
      params.push(start_date);
      paramIndex++;
    }
    if (end_date) {
      conditions.push(`DATE(pr.created_at) <= $${paramIndex}`);
      params.push(end_date);
      paramIndex++;
    }

    if (search) {
      conditions.push(`(
        pr.prescription_id ILIKE $${paramIndex} 
        OR pr.umr_no ILIKE $${paramIndex} 
        OR pt.first_name ILIKE $${paramIndex} 
        OR pt.last_name ILIKE $${paramIndex}
        OR pr.visit_id ILIKE $${paramIndex}
      )`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Filter by fulfillment status
    if (status === 'DISPENSED') {
      conditions.push(`pd.dispense_id IS NOT NULL`);
    } else if (status === 'PENDING') {
      conditions.push(`pd.dispense_id IS NULL`);
    }

    const whereClause = conditions.join(' AND ');

    const countQuery = `
      SELECT COUNT(DISTINCT pr.prescription_id) as total
      FROM prescriptions pr
      LEFT JOIN patients pt ON (pt.umr_no = pr.umr_no OR pt.patient_id::TEXT = pr.umr_no)
      LEFT JOIN pharmacy_dispenses pd ON pd.prescription_id = pr.prescription_id AND pd.status != 'CANCELLED'
      WHERE ${whereClause}
    `;
    const countRes = await pool.query(countQuery, params);
    const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

    const query = `
      SELECT 
        pr.prescription_id,
        pr.hospital_id,
        pr.visit_id,
        pr.umr_no,
        pr.prescription_date,
        pr.medicine,
        pr.instructions,
        pr.created_at,
        pt.patient_id,
        pt.first_name AS patient_first_name,
        pt.last_name AS patient_last_name,
        CONCAT(pt.first_name, ' ', pt.last_name) AS patient_name,
        pt.gender,
        pt.date_of_birth AS dob,
        COALESCE(c.phone_number, pt.attender_ph_no) AS phone,
        pt.blood_group,
        pt.allergies,
        CONCAT(e.first_name, ' ', e.last_name) AS doctor_name,
        e.specialization AS doctor_specialization,
        ov.visit_type,
        ov.cheif_complaint,
        pd.dispense_id,
        pd.dispense_number,
        pd.status AS dispense_status,
        pd.created_at AS dispensed_at
      FROM prescriptions pr
      LEFT JOIN patients pt ON (pt.umr_no = pr.umr_no OR pt.patient_id::TEXT = pr.umr_no)
      LEFT JOIN communication c ON c.contact_id = pt.contact_id
      LEFT JOIN employees e ON e.employee_id = pr.prescribed_by
      LEFT JOIN opd_visits ov ON ov.visit_id = pr.visit_id
      LEFT JOIN pharmacy_dispenses pd ON pd.prescription_id = pr.prescription_id AND pd.status != 'CANCELLED'
      WHERE ${whereClause}
      ORDER BY pr.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(parseInt(limit, 10), offset);

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
      },
    });
  } catch (error) {
    console.error("Error fetching prescriptions for pharmacy:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch prescriptions", error: error.message });
  }
};

// Units for the whole course, e.g. 1-0-1 for 5 days = 10. SOS and unknown patterns fall back to 1.
const quantityFromDose = (med) => {
  const f = String(med.frequency || '');
  const perDay = /^\d+(-\d+)+$/.test(f) ? f.split('-').reduce((a, b) => a + Number(b), 0) : 0;
  return perDay * (parseInt(med.duration, 10) || 0) || 1;
};

export const getPrescriptionStockAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const store_id = req.query.store_id ? parseInt(req.query.store_id, 10) : null;

    const prescriptionRes = await pool.query(
      `SELECT pr.*, 
              pt.patient_id, pt.first_name, pt.last_name, pt.allergies, pt.date_of_birth AS dob, pt.gender,
              CONCAT(e.first_name, ' ', e.last_name) as doctor_name
       FROM prescriptions pr
       LEFT JOIN patients pt ON (pt.umr_no = pr.umr_no OR pt.patient_id::TEXT = pr.umr_no)
       LEFT JOIN employees e ON e.employee_id = pr.prescribed_by
       WHERE pr.prescription_id = $1`,
      [id]
    );

    if (prescriptionRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Prescription not found" });
    }

    const prescription = prescriptionRes.rows[0];
    let medicines = [];
    if (Array.isArray(prescription.medicine)) {
      medicines = prescription.medicine;
    } else if (typeof prescription.medicine === 'string') {
      try {
        medicines = JSON.parse(prescription.medicine);
      } catch (err) {
        medicines = [];
      }
    }

    // For each prescribed medicine, check available stock batches in the store (FEFO) and partial dispensing history
    const availabilityResults = await Promise.all(
      medicines.map(async (med) => {
        const drugName = med.drug_name || med.medicine_name || '';
        const requiredQty = parseInt(med.quantity || med.quantity_prescribed, 10) || quantityFromDose(med);

        // Find item details from item_master including is_issueable
        const itemRes = await pool.query(
          `SELECT item_id, item_name, item_code, is_issueable 
           FROM item_master 
           WHERE hospital_id = $1 AND (item_name ILIKE $2 OR item_code ILIKE $2) 
           LIMIT 1`,
          [hospital_id, `%${drugName}%`]
        );
        const resolvedItem = itemRes.rows[0] || null;

        // Query historical dispensed quantities for this prescription and medicine (Partial Dispensing Tracker)
        let previouslyDispensed = 0;
        if (resolvedItem) {
          const prevDispRes = await pool.query(
            `SELECT COALESCE(SUM(pdi.dispensed_quantity), 0) as total_prev
             FROM pharmacy_dispense_items pdi
             JOIN pharmacy_dispenses pd ON pd.dispense_id = pdi.dispense_id
             WHERE pd.prescription_id = $1 AND pd.status != 'CANCELLED' AND pdi.item_id = $2`,
            [id, resolvedItem.item_id]
          );
          previouslyDispensed = parseInt(prevDispRes.rows[0]?.total_prev || 0, 10);
        }

        const pendingQty = Math.max(0, requiredQty - previouslyDispensed);

        let stockQuery = `
          SELECT 
            s.id AS stock_id,
            s.item_id,
            s.item_varient_id,
            im.item_name,
            im.item_code,
            im.is_issueable,
            iv.varient_name,
            iv.pack_size,
            s.store_id,
            sm.store_name,
            s.batch_no,
            s.expiry_date,
            s.quantity,
            s.selling_price,
            CASE 
              WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN TRUE 
              ELSE FALSE 
            END AS is_expired
          FROM stock s
          JOIN item_master im ON im.item_id = s.item_id
          LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
          LEFT JOIN store_master sm ON sm.store_id = s.store_id
          WHERE s.hospital_id = $1
            AND (im.item_name ILIKE $2 OR iv.varient_name ILIKE $2 OR im.item_code ILIKE $2)
            AND s.quantity > 0
        `;
        const stockParams = [hospital_id, `%${drugName}%`];
        if (store_id) {
          stockQuery += ` AND s.store_id = $3`;
          stockParams.push(store_id);
        }
        stockQuery += `
          ORDER BY 
            is_expired ASC,
            CASE 
              WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' THEN s.expiry_date::DATE 
              ELSE '9999-12-31'::DATE 
            END ASC,
            s.id ASC
        `;

        const stockRes = await pool.query(stockQuery, stockParams);
        const validBatches = stockRes.rows.filter(b => !b.is_expired && b.is_issueable !== false);
        const totalAvailableQty = validBatches.reduce((acc, b) => acc + parseInt(b.quantity, 10), 0);

        return {
          drug_name: drugName,
          item_id: resolvedItem?.item_id || null,
          item_code: resolvedItem?.item_code || null,
          is_issueable: resolvedItem ? resolvedItem.is_issueable !== false : true,
          dosage: med.dosage || '',
          frequency: med.frequency || '',
          duration: med.duration || '',
          instructions: med.instructions || '',
          prescribed_quantity: requiredQty,
          required_quantity: requiredQty,
          previously_dispensed_quantity: previouslyDispensed,
          pending_quantity: pendingQty,
          available_quantity: totalAvailableQty,
          is_available: totalAvailableQty >= pendingQty && pendingQty > 0,
          is_fully_dispensed: pendingQty === 0 && requiredQty > 0,
          is_partially_dispensed: previouslyDispensed > 0 && pendingQty > 0,
          batches: stockRes.rows,
        };
      })
    );

    return res.status(200).json({
      success: true,
      data: {
        prescription_id: prescription.prescription_id,
        patient: {
          patient_id: prescription.patient_id,
          name: `${prescription.first_name || ''} ${prescription.last_name || ''}`.trim(),
          umr_no: prescription.umr_no,
          allergies: prescription.allergies,
          gender: prescription.gender,
          dob: prescription.dob,
        },
        doctor_name: prescription.doctor_name,
        prescription_date: prescription.prescription_date,
        medicines: availabilityResults,
      },
    });
  } catch (error) {
    console.error("Error checking prescription stock availability:", error);
    return res.status(500).json({ success: false, message: "Error checking stock availability", error: error.message });
  }
};

/* =========================================================================
   4. FEFO BATCH ALLOCATION HELPER
   ========================================================================= */

export const getFEFOBatchRecommendations = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { item_id, store_id, required_qty = 1 } = req.query;

    if (!item_id || !store_id) {
      return res.status(400).json({ success: false, message: "item_id and store_id are required" });
    }

    const query = `
      SELECT 
        s.id as stock_id,
        s.item_id,
        s.item_varient_id,
        im.item_name,
        im.item_code,
        iv.varient_name,
        s.store_id,
        s.batch_no,
        s.expiry_date,
        s.quantity,
        s.selling_price,
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN TRUE 
          ELSE FALSE 
        END AS is_expired
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
      WHERE s.hospital_id = $1 
        AND s.store_id = $2 
        AND s.item_id = $3
        AND s.quantity > 0
      ORDER BY 
        is_expired ASC,
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' THEN s.expiry_date::DATE 
          ELSE '9999-12-31'::DATE 
        END ASC,
        s.id ASC
    `;
    const result = await pool.query(query, [hospital_id, store_id, item_id]);

    const activeBatches = result.rows.filter(b => !b.is_expired);
    let remainingNeeded = parseInt(required_qty, 10);
    const recommendedAllocation = [];

    for (const batch of activeBatches) {
      if (remainingNeeded <= 0) break;
      const takeQty = Math.min(batch.quantity, remainingNeeded);
      recommendedAllocation.push({
        stock_id: batch.stock_id,
        batch_no: batch.batch_no,
        expiry_date: batch.expiry_date,
        available_quantity: batch.quantity,
        allocated_quantity: takeQty,
        unit_price: parseFloat(batch.selling_price || 0),
      });
      remainingNeeded -= takeQty;
    }

    return res.status(200).json({
      success: true,
      data: {
        all_batches: result.rows,
        recommended_allocation: recommendedAllocation,
        is_fully_allocatable: remainingNeeded <= 0,
        shortage: Math.max(0, remainingNeeded),
      },
    });
  } catch (error) {
    console.error("Error fetching FEFO recommendation:", error);
    return res.status(500).json({ success: false, message: "Error calculating FEFO recommendation", error: error.message });
  }
};

/* =========================================================================
   5. MEDICINE DISPENSING ENGINE (UNIFIED INVENTORY + BILLING)
   ========================================================================= */

export const executeMedicineDispensing = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const {
      hospital_id = 1,
      store_id,
      counter_id,
      dispense_type = 'OPD',
      prescription_id,
      request_id,
      patient_id,
      visit_id,
      admission_id,
      casesheet_id,
      items, // Array of { stock_id, item_id, item_varient_id, batch_no, quantity, unit_price, tax_rate, discount_amount, dosage_instructions }
      payment_method, // 'Cash', 'Card', 'UPI', 'Insurance', 'Credit'
      payment_reference,
      is_paid = false,
      notes,
      dispensed_by,
    } = req.body;

    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedPharmacistId = parseInt(dispensed_by || req.user?.employee_id || req.user?.id || 1, 10);

    // Validation
    if (!store_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "store_id is required" });
    }
    if (!items || !Array.isArray(items) || items.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "At least one medicine item must be dispensed" });
    }

    // Patient resolution: if patient_id is missing, look up from prescription or visit
    let resolvedPatientId = patient_id ? parseInt(patient_id, 10) : null;
    let resolvedUmr = null;

    if (prescription_id && !resolvedPatientId) {
      const rxLookup = await client.query(
        `SELECT pt.patient_id, pt.umr_no 
         FROM prescriptions pr
         LEFT JOIN patients pt ON (pt.umr_no = pr.umr_no OR pt.patient_id::TEXT = pr.umr_no)
         WHERE pr.prescription_id = $1`,
        [prescription_id]
      );
      if (rxLookup.rows.length > 0) {
        resolvedPatientId = rxLookup.rows[0].patient_id;
        resolvedUmr = rxLookup.rows[0].umr_no;
      }
    }

    if (resolvedPatientId) {
      const ptRes = await client.query('SELECT umr_no, first_name, last_name FROM patients WHERE patient_id = $1', [resolvedPatientId]);
      if (ptRes.rows.length > 0) {
        resolvedUmr = resolvedUmr || ptRes.rows[0].umr_no;
      }
    }

    // Step A: Stock Deduction with Row-Level Locking (Pessimistic Locking)
    let subtotalAmount = 0;
    let totalTaxAmount = 0;
    let totalDiscountAmount = 0;
    const validatedDispenseItems = [];

    for (const item of items) {
      const qty = parseInt(item.quantity, 10);
      if (isNaN(qty) || qty <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ success: false, message: `Invalid quantity for item: ${item.batch_no || item.item_id}` });
      }

      const stockRes = await client.query(
        `SELECT s.*, sm.store_name, im.item_name, im.is_issueable 
         FROM stock s 
         JOIN item_master im ON im.item_id = s.item_id
         LEFT JOIN store_master sm ON sm.store_id = s.store_id 
         WHERE s.id = $1 FOR UPDATE OF s`,
        [item.stock_id]
      );

      if (stockRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: `Stock batch ID ${item.stock_id} not found` });
      }

      const stockRow = stockRes.rows[0];

      // Issuable Item Configuration Check
      if (stockRow.is_issueable === false) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Item "${stockRow.item_name}" is marked as Non-Issuable in Item Master and cannot be dispensed.`,
        });
      }

      // STRICT STORE CHECK: Can ONLY dispense goods belonging to the selected store!
      if (parseInt(stockRow.store_id, 10) !== parseInt(store_id, 10)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Cross-store dispensing blocked: Batch "${stockRow.batch_no}" belongs to store "${stockRow.store_name || stockRow.store_id}". You can only dispense goods belonging to the selected store (Store ID ${store_id})!`,
        });
      }

      // Validate expiry
      if (stockRow.expiry_date && stockRow.expiry_date.match(/^\d{4}-\d{2}-\d{2}$/)) {
        const expDate = new Date(stockRow.expiry_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (expDate < today) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: `Batch ${stockRow.batch_no} is expired (Expiry: ${stockRow.expiry_date}). Expired stock cannot be dispensed!`,
          });
        }
      }

      // Check sufficient quantity
      const availableQty = parseInt(stockRow.quantity, 10);
      if (availableQty < qty) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for Batch ${stockRow.batch_no}. Available: ${availableQty}, Requested: ${qty}`,
        });
      }

      // Deduct from stock
      await client.query(
        `UPDATE stock SET quantity = quantity - $1, updated_at = NOW() WHERE id = $2`,
        [qty, stockRow.id]
      );

      // Log movement to existing non_asset_movement_history
      await client.query(
        `INSERT INTO non_asset_movement_history (
          hospital_id, item_id, item_varient_id, from_store_id, to_store_id,
          batch_no, expiry_date, quantity, movement_type, action,
          performed_by_id, remarks, created_at
        ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'PHARMACY_DISPENSE', 'DISPENSE', $8, $9, NOW())`,
        [
          resolvedHospitalId,
          stockRow.item_id,
          stockRow.item_varient_id,
          store_id,
          stockRow.batch_no,
          stockRow.expiry_date,
          qty,
          resolvedPharmacistId,
          `Dispensed via ${dispense_type} to patient ${resolvedPatientId || 'OTC'}`
        ]
      );

      // Financials
      const unitPrice = parseFloat(item.unit_price ?? stockRow.selling_price ?? 0);
      const taxRate = parseFloat(item.tax_rate || 0);
      const discount = parseFloat(item.discount_amount || 0);
      const lineSubtotal = unitPrice * qty;
      const lineTax = (lineSubtotal * taxRate) / 100;
      const lineTotal = lineSubtotal + lineTax - discount;

      subtotalAmount += lineSubtotal;
      totalTaxAmount += lineTax;
      totalDiscountAmount += discount;

      validatedDispenseItems.push({
        stock_id: stockRow.id,
        item_id: stockRow.item_id,
        item_varient_id: stockRow.item_varient_id,
        batch_no: stockRow.batch_no,
        expiry_date: stockRow.expiry_date,
        prescribed_quantity: parseInt(item.prescribed_quantity || qty, 10),
        dispensed_quantity: qty,
        unit_price: unitPrice,
        tax_rate: taxRate,
        tax_amount: lineTax,
        discount_amount: discount,
        total_amount: lineTotal,
        dosage_instructions: item.dosage_instructions || '',
      });
    }

    const netAmount = subtotalAmount + totalTaxAmount - totalDiscountAmount;

    // Step B: Existing Patient Billing Integration
    let generatedInvoiceId = null;
    let generatedInvoiceNumber = null;

    if (resolvedPatientId) {
      generatedInvoiceNumber = await generateInvoiceNumber(client, resolvedHospitalId);

      const invoiceInsertQuery = `
        INSERT INTO billing_invoice (
          patient_id,
          hospital_id,
          visits_id,
          umr_number,
          invoice_number,
          invoice_date,
          total_amount,
          final_amount,
          is_paid,
          created_by,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, NOW(), $6, $7, $8, $9, NOW(), NOW())
        RETURNING id, invoice_number
      `;
      const invoiceRes = await client.query(invoiceInsertQuery, [
        resolvedPatientId,
        resolvedHospitalId,
        visit_id || null,
        resolvedUmr,
        generatedInvoiceNumber,
        subtotalAmount,
        netAmount,
        Boolean(is_paid),
        resolvedPharmacistId,
      ]);

      generatedInvoiceId = invoiceRes.rows[0].id;

      // Insert line items into billing_invoice_items
      for (const vItem of validatedDispenseItems) {
        // Find item name
        const itemInfo = await client.query('SELECT item_name FROM item_master WHERE item_id = $1', [vItem.item_id]);
        const itemName = itemInfo.rows[0]?.item_name || `Medicine #${vItem.item_id}`;

        // Get or map service
        const serviceMapping = await getOrCreateMedicineServiceMapping(
          client,
          resolvedHospitalId,
          vItem.item_id,
          itemName,
          vItem.unit_price
        );
        vItem.service_id = serviceMapping.service_id;

        await client.query(
          `INSERT INTO billing_invoice_items (
            invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
          [
            generatedInvoiceId,
            serviceMapping.service_id,
            `${itemName} (Batch: ${vItem.batch_no})`,
            vItem.dispensed_quantity,
            vItem.unit_price,
            vItem.total_amount,
          ]
        );
      }

      // If immediate payment collected at pharmacy counter
      let pharmacyPaymentRecord = null;
      const pharmacyPaymentRecords = [];
      const tenders = is_paid ? normalizeTenders(req.body, netAmount, { modeKey: "payment_method" }) : [];
      for (const tender of tenders) {
        const pmtRes = await client.query(
          `INSERT INTO billing_payments (
            invoice_id, patient_id, visits_id, umr_no, hospital_id,
            amount, currency, payment_mode, bank_account_id, payment_reference, is_clear, received_by, received_at
          ) VALUES ($1, $2, $3, $4, $5, $6, 'INR', $7, $8, $9, true, $10, NOW()) RETURNING *`,
          [
            generatedInvoiceId,
            resolvedPatientId,
            visit_id || null,
            resolvedUmr,
            resolvedHospitalId,
            tender.amount,
            tender.mode,
            req.body.bank_account_id || null,
            tender.reference || payment_reference || `DISP-${Date.now()}`,
            resolvedPharmacistId,
          ]
        );
        pharmacyPaymentRecords.push(pmtRes.rows[0]);
        pharmacyPaymentRecord = pharmacyPaymentRecord || pmtRes.rows[0];
      }

      // Accounting Integration: Auto-post Pharmacy Sales & Receipt Vouchers
      await postPatientInvoiceVoucher(client, {
        hospitalId: resolvedHospitalId,
        invoiceId: generatedInvoiceId,
        invoiceNumber: generatedInvoiceNumber,
        invoiceDate: new Date(),
        patientId: resolvedPatientId,
        totalAmount: subtotalAmount,
        finalAmount: netAmount,
        items: validatedDispenseItems.map((vItem) => ({
          service_type: "pharmacy",
          total_amount: vItem.total_amount,
        })),
        sourceModule: "PHARMACY",
        createdBy: resolvedPharmacistId,
      });

      for (const rec of pharmacyPaymentRecords) {
        await postPatientPaymentVoucher(client, {
          hospitalId: resolvedHospitalId,
          paymentId: rec.id,
          invoiceNumber: generatedInvoiceNumber,
          patientId: resolvedPatientId,
          amount: Number(rec.amount),
          paymentMode: rec.payment_mode,
          bankAccountId: req.body.bank_account_id || null,
          paymentReference: rec.payment_reference,
          paymentDate: rec.received_at,
          sourceModule: "PHARMACY",
          createdBy: resolvedPharmacistId,
        });
      }
    }

    // Step C: Insert into pharmacy_dispenses
    const dispenseNumber = await generateDispenseNumber(client, resolvedHospitalId);
    const dispenseInsertQuery = `
      INSERT INTO pharmacy_dispenses (
        dispense_number, hospital_id, store_id, counter_id, dispense_type,
        prescription_id, request_id, patient_id, visit_id, admission_id, casesheet_id,
        invoice_id, status, subtotal_amount, discount_amount, tax_amount, net_amount,
        payment_status, notes, dispensed_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'COMPLETED', $13, $14, $15, $16, $17, $18, $19, NOW(), NOW())
      RETURNING *
    `;
    const dispenseRes = await client.query(dispenseInsertQuery, [
      dispenseNumber,
      resolvedHospitalId,
      store_id,
      counter_id || null,
      dispense_type,
      prescription_id || null,
      request_id || null,
      resolvedPatientId || null,
      visit_id || null,
      admission_id || null,
      casesheet_id || null,
      generatedInvoiceId,
      subtotalAmount,
      totalDiscountAmount,
      totalTaxAmount,
      netAmount,
      is_paid ? 'PAID' : 'UNPAID',
      notes || '',
      resolvedPharmacistId,
    ]);

    const createdDispense = dispenseRes.rows[0];

    // Step D: Insert pharmacy_dispense_items
    for (const vItem of validatedDispenseItems) {
      await client.query(
        `INSERT INTO pharmacy_dispense_items (
          dispense_id, stock_id, item_id, item_varient_id, service_id,
          batch_no, expiry_date, prescribed_quantity, dispensed_quantity,
          unit_price, tax_rate, tax_amount, discount_amount, total_amount, dosage_instructions, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())`,
        [
          createdDispense.dispense_id,
          vItem.stock_id,
          vItem.item_id,
          vItem.item_varient_id,
          vItem.service_id || null,
          vItem.batch_no,
          vItem.expiry_date,
          vItem.prescribed_quantity,
          vItem.dispensed_quantity,
          vItem.unit_price,
          vItem.tax_rate,
          vItem.tax_amount,
          vItem.discount_amount,
          vItem.total_amount,
          vItem.dosage_instructions,
        ]
      );
    }

    // Step E: If request_id is provided, update ward request items & status
    if (request_id) {
      for (const vItem of validatedDispenseItems) {
        await client.query(
          `UPDATE pharmacy_request_items 
           SET dispensed_quantity = dispensed_quantity + $1,
               status = CASE WHEN dispensed_quantity + $1 >= requested_quantity THEN 'COMPLETED' ELSE 'PARTIAL' END,
               updated_at = NOW()
           WHERE request_id = $2 AND item_id = $3`,
          [vItem.dispensed_quantity, request_id, vItem.item_id]
        );
      }

      // Check overall request status
      const reqItemsCheck = await client.query(
        `SELECT COUNT(*) as total_items, 
                COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed_items
         FROM pharmacy_request_items 
         WHERE request_id = $1`,
        [request_id]
      );
      const { total_items, completed_items } = reqItemsCheck.rows[0];
      const newReqStatus = parseInt(completed_items, 10) >= parseInt(total_items, 10) ? 'COMPLETED' : 'PARTIALLY_DISPENSED';

      await client.query(
        `UPDATE pharmacy_requests SET status = $1, actioned_at = NOW(), updated_at = NOW() WHERE request_id = $2`,
        [newReqStatus, request_id]
      );
    }

    // Step F: Record in patient_encounters for clinical audit
    if (resolvedPatientId) {
      await client.query(
        `INSERT INTO patient_encounters (
          hospital_id, patient_id, casesheet_id, encounter_type, encounter_details, created_by, created_at
        ) VALUES ($1, $2, $3, 'PHARMACY_DISPENSE', $4, $5, NOW())`,
        [
          resolvedHospitalId,
          resolvedPatientId,
          casesheet_id || null,
          JSON.stringify({
            dispense_id: createdDispense.dispense_id,
            dispense_number: createdDispense.dispense_number,
            invoice_number: generatedInvoiceNumber,
            total_items: validatedDispenseItems.length,
            net_amount: netAmount,
            prescription_id: prescription_id || null,
          }),
          resolvedPharmacistId,
        ]
      );
    }

    // Step G: Pharmacy Audit Log
    await client.query(
      `INSERT INTO pharmacy_audit_logs (
        hospital_id, entity_type, entity_id, action, performed_by, details, created_at
      ) VALUES ($1, 'DISPENSE', $2, 'CREATE', $3, $4, NOW())`,
      [
        resolvedHospitalId,
        createdDispense.dispense_id,
        resolvedPharmacistId,
        JSON.stringify({
          dispense_number: createdDispense.dispense_number,
          item_count: validatedDispenseItems.length,
          net_amount: netAmount,
          invoice_id: generatedInvoiceId,
        }),
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Medicines dispensed and billed successfully",
      data: {
        dispense_id: createdDispense.dispense_id,
        dispense_number: createdDispense.dispense_number,
        invoice_id: generatedInvoiceId,
        invoice_number: generatedInvoiceNumber,
        net_amount: netAmount,
        subtotal_amount: subtotalAmount,
        tax_amount: totalTaxAmount,
        discount_amount: totalDiscountAmount,
        payment_status: createdDispense.payment_status,
        dispensed_items: validatedDispenseItems,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error executing medicine dispensing:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: "Dispensing failed: " + error.message,
      error: error.message,
    });
  } finally {
    client.release();
  }
};

/* =========================================================================
   6. GET DISPENSES & DISPENSE DETAILS (RECEIPT)
   ========================================================================= */

export const getDispenses = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { search, store_id, status, start_date, end_date, page = 1, limit = 20 } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const conditions = ['pd.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (store_id) {
      conditions.push(`pd.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }
    if (status) {
      conditions.push(`pd.status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }
    if (start_date) {
      conditions.push(`DATE(pd.created_at) >= $${paramIndex}`);
      params.push(start_date);
      paramIndex++;
    }
    if (end_date) {
      conditions.push(`DATE(pd.created_at) <= $${paramIndex}`);
      params.push(end_date);
      paramIndex++;
    }
    if (search) {
      conditions.push(`(
        pd.dispense_number ILIKE $${paramIndex} 
        OR bi.invoice_number ILIKE $${paramIndex}
        OR p.umr_no ILIKE $${paramIndex}
        OR p.first_name ILIKE $${paramIndex}
        OR p.last_name ILIKE $${paramIndex}
      )`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await pool.query(
      `SELECT COUNT(*) as total 
       FROM pharmacy_dispenses pd
       LEFT JOIN patients p ON p.patient_id = pd.patient_id
       LEFT JOIN billing_invoice bi ON bi.id = pd.invoice_id
       WHERE ${whereClause}`,
      params
    );
    const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

    const query = `
      SELECT 
        pd.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.umr_no,
        COALESCE(c.phone_number, p.attender_ph_no) as patient_phone,
        bi.invoice_number,
        bi.is_paid as invoice_paid,
        sm.store_name,
        CONCAT(e.first_name, ' ', e.last_name) as pharmacist_name
      FROM pharmacy_dispenses pd
      LEFT JOIN patients p ON p.patient_id = pd.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN billing_invoice bi ON bi.id = pd.invoice_id
      LEFT JOIN store_master sm ON sm.store_id = pd.store_id
      LEFT JOIN employees e ON e.employee_id = pd.dispensed_by
      WHERE ${whereClause}
      ORDER BY pd.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(parseInt(limit, 10), offset);

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
      },
    });
  } catch (error) {
    console.error("Error fetching dispenses:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch dispenses", error: error.message });
  }
};

export const getDispenseDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const dispenseRes = await pool.query(
      `SELECT 
        pd.*,
        p.first_name, p.last_name, p.umr_no, COALESCE(c.phone_number, p.attender_ph_no) as phone, p.gender, p.date_of_birth as dob, p.address_id,
        bi.invoice_number, bi.is_paid as invoice_paid,
        sm.store_name, sm.store_code,
        CONCAT(e.first_name, ' ', e.last_name) as pharmacist_name,
        hi.hospital_name, hi.address as hospital_address, hi.contact_number as hospital_contact, hi.drug_license_no
      FROM pharmacy_dispenses pd
      LEFT JOIN patients p ON p.patient_id = pd.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN billing_invoice bi ON bi.id = pd.invoice_id
      LEFT JOIN store_master sm ON sm.store_id = pd.store_id
      LEFT JOIN employees e ON e.employee_id = pd.dispensed_by
      LEFT JOIN hospital_info hi ON hi.hospital_id = pd.hospital_id
      WHERE pd.dispense_id = $1`,
      [id]
    );

    if (dispenseRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Dispense record not found" });
    }

    const itemsRes = await pool.query(
      `SELECT 
        pdi.*,
        im.item_name,
        im.item_code,
        iv.varient_name,
        uom.uom_name
      FROM pharmacy_dispense_items pdi
      JOIN item_master im ON im.item_id = pdi.item_id
      LEFT JOIN item_varient iv ON iv.id = pdi.item_varient_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      WHERE pdi.dispense_id = $1
      ORDER BY pdi.id ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...dispenseRes.rows[0],
        items: itemsRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching dispense details:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch dispense details", error: error.message });
  }
};

/* =========================================================================
   7. PATIENT MEDICINE RETURNS (STOCK RESTOCK + BILLING CREDIT)
   ========================================================================= */

export const processMedicineReturn = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const {
      dispense_id,
      return_reason,
      product_condition = 'GOOD', // 'GOOD', 'DAMAGED', 'EXPIRED'
      notes,
      items, // Array of { dispense_item_id, return_quantity }
      restock_approved = true,
      processed_by,
      hospital_id = 1,
    } = req.body;

    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedPharmacistId = parseInt(processed_by || req.user?.employee_id || req.user?.id || 1, 10);

    if (!dispense_id || !return_reason) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "dispense_id and return_reason are required" });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "At least one item must be returned" });
    }

    // Lookup original dispense
    const dispenseRes = await client.query(
      `SELECT * FROM pharmacy_dispenses WHERE dispense_id = $1 FOR UPDATE`,
      [dispense_id]
    );

    if (dispenseRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Original dispense record not found" });
    }

    const dispense = dispenseRes.rows[0];
    if (dispense.status === 'CANCELLED') {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Cannot return items from a cancelled dispensing transaction" });
    }

    let totalRefundAmount = 0;
    const validatedReturnItems = [];

    for (const item of items) {
      const returnQty = parseInt(item.return_quantity, 10);
      if (isNaN(returnQty) || returnQty <= 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ success: false, message: "Invalid return quantity" });
      }

      // Check original item
      const itemRes = await client.query(
        `SELECT * FROM pharmacy_dispense_items WHERE id = $1 AND dispense_id = $2`,
        [item.dispense_item_id, dispense_id]
      );

      if (itemRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: `Dispense item ID ${item.dispense_item_id} not found` });
      }

      const dispItem = itemRes.rows[0];

      // Check previously returned quantity for this item
      const prevReturnRes = await client.query(
        `SELECT COALESCE(SUM(return_quantity), 0) as already_returned
         FROM pharmacy_return_items
         WHERE dispense_item_id = $1`,
        [dispItem.id]
      );
      const alreadyReturned = parseInt(prevReturnRes.rows[0]?.already_returned || 0, 10);
      const remainingReturnable = dispItem.dispensed_quantity - alreadyReturned;

      if (returnQty > remainingReturnable) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Return quantity (${returnQty}) exceeds returnable quantity (${remainingReturnable}) for item: ${dispItem.batch_no}`,
        });
      }

      const unitRefundPrice = parseFloat(dispItem.unit_price);
      const itemRefund = unitRefundPrice * returnQty;
      totalRefundAmount += itemRefund;

      // Restock into stock table if condition is GOOD and approved
      let shouldRestock = Boolean(restock_approved && product_condition === 'GOOD');

      if (shouldRestock) {
        // Try to update existing stock batch
        const existingStockRes = await client.query(
          `SELECT id FROM stock 
           WHERE store_id = $1 AND item_id = $2 AND batch_no = $3 
           FOR UPDATE`,
          [dispense.store_id, dispItem.item_id, dispItem.batch_no]
        );

        if (existingStockRes.rows.length > 0) {
          await client.query(
            `UPDATE stock SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2`,
            [returnQty, existingStockRes.rows[0].id]
          );
        } else {
          // Recreate batch row
          await client.query(
            `INSERT INTO stock (
              hospital_id, item_id, item_varient_id, store_id, batch_no, expiry_date,
              selling_price, quantity, is_selling_item, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, NOW(), NOW())`,
            [
              dispense.hospital_id,
              dispItem.item_id,
              dispItem.item_varient_id,
              dispense.store_id,
              dispItem.batch_no,
              dispItem.expiry_date,
              dispItem.unit_price,
              returnQty,
            ]
          );
        }

        // Log to non_asset_movement_history
        await client.query(
          `INSERT INTO non_asset_movement_history (
            hospital_id, item_id, item_varient_id, from_store_id, to_store_id,
            batch_no, expiry_date, quantity, movement_type, action,
            performed_by_id, remarks, created_at
          ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'PATIENT_RETURN', 'RETURN', $8, $9, NOW())`,
          [
            dispense.hospital_id,
            dispItem.item_id,
            dispItem.item_varient_id,
            dispense.store_id,
            dispItem.batch_no,
            dispItem.expiry_date,
            returnQty,
            resolvedPharmacistId,
            `Returned by patient from dispense #${dispense.dispense_number}`
          ]
        );
      }

      validatedReturnItems.push({
        dispense_item_id: dispItem.id,
        stock_id: dispItem.stock_id,
        item_id: dispItem.item_id,
        item_varient_id: dispItem.item_varient_id,
        batch_no: dispItem.batch_no,
        expiry_date: dispItem.expiry_date,
        return_quantity: returnQty,
        unit_price: unitRefundPrice,
        refund_amount: itemRefund,
        restocked: shouldRestock,
      });
    }

    // Record Pharmacy Return
    const returnNumber = await generateReturnNumber(client, resolvedHospitalId);
    const returnInsertRes = await client.query(
      `INSERT INTO pharmacy_returns (
        return_number, hospital_id, dispense_id, patient_id, store_id,
        return_reason, product_condition, status, total_refund_amount,
        notes, processed_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'APPROVED', $8, $9, $10, NOW(), NOW())
      RETURNING *`,
      [
        returnNumber,
        resolvedHospitalId,
        dispense_id,
        dispense.patient_id,
        dispense.store_id,
        return_reason,
        product_condition,
        totalRefundAmount,
        notes || '',
        resolvedPharmacistId,
      ]
    );

    const createdReturn = returnInsertRes.rows[0];

    // Insert return items
    for (const rItem of validatedReturnItems) {
      await client.query(
        `INSERT INTO pharmacy_return_items (
          return_id, dispense_item_id, stock_id, item_id, item_varient_id,
          batch_no, expiry_date, return_quantity, unit_price, refund_amount, restocked, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
        [
          createdReturn.return_id,
          rItem.dispense_item_id,
          rItem.stock_id,
          rItem.item_id,
          rItem.item_varient_id,
          rItem.batch_no,
          rItem.expiry_date,
          rItem.return_quantity,
          rItem.unit_price,
          rItem.refund_amount,
          rItem.restocked,
        ]
      );
    }

    // Billing Adjustment / Credit Note: Adjust original invoice or create credit record
    if (dispense.invoice_id) {
      await client.query(
        `UPDATE billing_invoice 
         SET final_amount = GREATEST(0, final_amount - $1), updated_at = NOW() 
         WHERE id = $2`,
        [totalRefundAmount, dispense.invoice_id]
      );
    }

    // Audit Log
    await client.query(
      `INSERT INTO pharmacy_audit_logs (
        hospital_id, entity_type, entity_id, action, performed_by, details, created_at
      ) VALUES ($1, 'RETURN', $2, 'CREATE', $3, $4, NOW())`,
      [
        resolvedHospitalId,
        createdReturn.return_id,
        resolvedPharmacistId,
        JSON.stringify({
          return_number: createdReturn.return_number,
          dispense_id: dispense_id,
          total_refund_amount: totalRefundAmount,
          item_count: validatedReturnItems.length,
        }),
      ]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Medicine return processed successfully",
      data: {
        return_id: createdReturn.return_id,
        return_number: createdReturn.return_number,
        total_refund_amount: totalRefundAmount,
        returned_items: validatedReturnItems,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error processing medicine return:", error);
    return res.status(500).json({ success: false, message: "Failed to process return: " + error.message, error: error.message });
  } finally {
    client.release();
  }
};

/* =========================================================================
   8. DISPENSING CANCELLATION (COMPLETE REVERSAL)
   ========================================================================= */

export const cancelDispensing = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const { cancellation_reason, cancelled_by, hospital_id = 1 } = req.body;
    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedPharmacistId = parseInt(cancelled_by || req.user?.employee_id || req.user?.id || 1, 10);

    if (!cancellation_reason) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "cancellation_reason is required" });
    }

    const dispenseRes = await client.query(
      `SELECT * FROM pharmacy_dispenses WHERE dispense_id = $1 FOR UPDATE`,
      [id]
    );

    if (dispenseRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Dispense record not found" });
    }

    const dispense = dispenseRes.rows[0];
    if (dispense.status === 'CANCELLED') {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Dispense transaction is already cancelled" });
    }

    // Get all items in this dispense
    const itemsRes = await client.query(
      `SELECT * FROM pharmacy_dispense_items WHERE dispense_id = $1`,
      [id]
    );

    // Revert stock for each item
    for (const item of itemsRes.rows) {
      const existingStockRes = await client.query(
        `SELECT id FROM stock WHERE store_id = $1 AND item_id = $2 AND batch_no = $3 FOR UPDATE`,
        [dispense.store_id, item.item_id, item.batch_no]
      );

      if (existingStockRes.rows.length > 0) {
        await client.query(
          `UPDATE stock SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2`,
          [item.dispensed_quantity, existingStockRes.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO stock (
            hospital_id, item_id, item_varient_id, store_id, batch_no, expiry_date,
            selling_price, quantity, is_selling_item, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, NOW(), NOW())`,
          [
            dispense.hospital_id,
            item.item_id,
            item.item_varient_id,
            dispense.store_id,
            item.batch_no,
            item.expiry_date,
            item.unit_price,
            item.dispensed_quantity,
          ]
        );
      }

      // Log movement to non_asset_movement_history
      await client.query(
        `INSERT INTO non_asset_movement_history (
          hospital_id, item_id, item_varient_id, from_store_id, to_store_id,
          batch_no, expiry_date, quantity, movement_type, action,
          performed_by_id, remarks, created_at
        ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'DISPENSE_CANCELLATION', 'REVERSAL', $8, $9, NOW())`,
        [
          dispense.hospital_id,
          item.item_id,
          item.item_varient_id,
          dispense.store_id,
          item.batch_no,
          item.expiry_date,
          item.dispensed_quantity,
          resolvedPharmacistId,
          `Cancelled dispense #${dispense.dispense_number}: ${cancellation_reason}`
        ]
      );
    }

    // Cancel invoice in billing_invoice if attached
    if (dispense.invoice_id) {
      await client.query(
        `UPDATE billing_invoice 
         SET final_amount = 0, is_paid = false, updated_at = NOW() 
         WHERE id = $1`,
        [dispense.invoice_id]
      );
    }

    // Mark dispense as CANCELLED
    await client.query(
      `UPDATE pharmacy_dispenses SET status = 'CANCELLED', updated_at = NOW() WHERE dispense_id = $1`,
      [id]
    );

    // Record cancellation record
    await client.query(
      `INSERT INTO pharmacy_dispense_cancellations (
        hospital_id, dispense_id, cancellation_reason, stock_reversed, billing_adjusted, cancelled_by, created_at
      ) VALUES ($1, $2, $3, true, true, $4, NOW())`,
      [resolvedHospitalId, id, cancellation_reason, resolvedPharmacistId]
    );

    // Audit log
    await client.query(
      `INSERT INTO pharmacy_audit_logs (
        hospital_id, entity_type, entity_id, action, performed_by, details, created_at
      ) VALUES ($1, 'CANCELLATION', $2, 'CANCEL', $3, $4, NOW())`,
      [
        resolvedHospitalId,
        id,
        resolvedPharmacistId,
        JSON.stringify({
          dispense_number: dispense.dispense_number,
          reason: cancellation_reason,
        }),
      ]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Dispensing transaction cancelled, stock reversed, and billing adjusted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error cancelling dispensing:", error);
    return res.status(500).json({ success: false, message: "Cancellation failed: " + error.message, error: error.message });
  } finally {
    client.release();
  }
};

/* =========================================================================
   9. PHARMACY REQUEST MANAGEMENT (WARD / DEPARTMENT INDENTS)
   ========================================================================= */

export const createPharmacyRequest = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const {
      hospital_id = 1,
      requesting_department_id,
      store_id,
      patient_id,
      admission_id,
      casesheet_id,
      priority = 'NORMAL',
      request_notes,
      items, // Array of { item_id, item_varient_id, requested_quantity, notes }
      requested_by,
    } = req.body;

    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedRequesterId = parseInt(requested_by || req.user?.employee_id || req.user?.id || 1, 10);

    if (!store_id || !items || !Array.isArray(items) || items.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "store_id and items are required" });
    }

    const requestNumber = await generateRequestNumber(client, resolvedHospitalId);

    const reqInsertQuery = `
      INSERT INTO pharmacy_requests (
        request_number, hospital_id, requesting_department_id, store_id,
        patient_id, admission_id, casesheet_id, priority, status,
        request_notes, requested_by, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', $9, $10, NOW(), NOW())
      RETURNING *
    `;
    const reqRes = await client.query(reqInsertQuery, [
      requestNumber,
      resolvedHospitalId,
      requesting_department_id || null,
      store_id,
      patient_id || null,
      admission_id || null,
      casesheet_id || null,
      priority,
      request_notes || '',
      resolvedRequesterId,
    ]);

    const createdReq = reqRes.rows[0];

    for (const item of items) {
      await client.query(
        `INSERT INTO pharmacy_request_items (
          request_id, item_id, item_varient_id, requested_quantity, approved_quantity,
          dispensed_quantity, status, notes, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $4, 0, 'PENDING', $5, NOW(), NOW())`,
        [
          createdReq.request_id,
          item.item_id,
          item.item_varient_id || null,
          parseInt(item.requested_quantity, 10),
          item.notes || '',
        ]
      );
    }

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Ward pharmacy request submitted successfully",
      data: createdReq,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating pharmacy request:", error);
    return res.status(500).json({ success: false, message: "Failed to submit request", error: error.message });
  } finally {
    client.release();
  }
};

export const getPharmacyRequests = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { status, priority, store_id, department_id, search, page = 1, limit = 20 } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const conditions = ['pr.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (status) {
      conditions.push(`pr.status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }
    if (priority) {
      conditions.push(`pr.priority = $${paramIndex}`);
      params.push(priority);
      paramIndex++;
    }
    if (store_id) {
      conditions.push(`pr.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }
    if (department_id) {
      conditions.push(`pr.requesting_department_id = $${paramIndex}`);
      params.push(parseInt(department_id, 10));
      paramIndex++;
    }
    if (search) {
      conditions.push(`(
        pr.request_number ILIKE $${paramIndex}
        OR p.umr_no ILIKE $${paramIndex}
        OR p.first_name ILIKE $${paramIndex}
        OR d.department ILIKE $${paramIndex}
      )`);
      params.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await pool.query(
      `SELECT COUNT(*) as total 
       FROM pharmacy_requests pr
       LEFT JOIN departments d ON d.dept_id = pr.requesting_department_id
       LEFT JOIN patients p ON p.patient_id = pr.patient_id
       WHERE ${whereClause}`,
      params
    );
    const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

    const query = `
      SELECT 
        pr.*,
        d.department as department_name,
        sm.store_name,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        CONCAT(e1.first_name, ' ', e1.last_name) as requested_by_name,
        CONCAT(e2.first_name, ' ', e2.last_name) as approved_by_name,
        COUNT(pri.id) as item_count,
        COALESCE(SUM(pri.requested_quantity), 0) as total_requested_qty,
        COALESCE(SUM(pri.dispensed_quantity), 0) as total_dispensed_qty
      FROM pharmacy_requests pr
      LEFT JOIN departments d ON d.dept_id = pr.requesting_department_id
      LEFT JOIN store_master sm ON sm.store_id = pr.store_id
      LEFT JOIN patients p ON p.patient_id = pr.patient_id
      LEFT JOIN employees e1 ON e1.employee_id = pr.requested_by
      LEFT JOIN employees e2 ON e2.employee_id = pr.approved_by
      LEFT JOIN pharmacy_request_items pri ON pri.request_id = pr.request_id
      WHERE ${whereClause}
      GROUP BY pr.request_id, d.department, sm.store_name, p.first_name, p.last_name, p.umr_no, e1.first_name, e1.last_name, e2.first_name, e2.last_name
      ORDER BY 
        CASE pr.priority 
          WHEN 'STAT' THEN 1 
          WHEN 'URGENT' THEN 2 
          ELSE 3 
        END ASC,
        pr.created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(parseInt(limit, 10), offset);

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
      },
    });
  } catch (error) {
    console.error("Error fetching pharmacy requests:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch requests", error: error.message });
  }
};

export const getPharmacyRequestById = async (req, res) => {
  try {
    const { id } = req.params;

    const reqRes = await pool.query(
      `SELECT 
        pr.*,
        d.department as department_name,
        sm.store_name,
        p.first_name, p.last_name, p.umr_no, p.gender, p.date_of_birth as dob,
        CONCAT(e1.first_name, ' ', e1.last_name) as requested_by_name,
        CONCAT(e2.first_name, ' ', e2.last_name) as approved_by_name
      FROM pharmacy_requests pr
      LEFT JOIN departments d ON d.dept_id = pr.requesting_department_id
      LEFT JOIN store_master sm ON sm.store_id = pr.store_id
      LEFT JOIN patients p ON p.patient_id = pr.patient_id
      LEFT JOIN employees e1 ON e1.employee_id = pr.requested_by
      LEFT JOIN employees e2 ON e2.employee_id = pr.approved_by
      WHERE pr.request_id = $1`,
      [id]
    );

    if (reqRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }

    const itemsRes = await pool.query(
      `SELECT 
        pri.*,
        im.item_name,
        im.item_code,
        iv.varient_name,
        uom.uom_name,
        (
          SELECT COALESCE(SUM(s.quantity), 0)
          FROM stock s
          WHERE s.store_id = pr.store_id 
            AND s.item_id = pri.item_id 
            AND s.quantity > 0
            AND (s.expiry_date IS NULL OR s.expiry_date = '' OR s.expiry_date::DATE >= CURRENT_DATE)
        ) AS current_store_stock
      FROM pharmacy_request_items pri
      JOIN pharmacy_requests pr ON pr.request_id = pri.request_id
      JOIN item_master im ON im.item_id = pri.item_id
      LEFT JOIN item_varient iv ON iv.id = pri.item_varient_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      WHERE pri.request_id = $1
      ORDER BY pri.id ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...reqRes.rows[0],
        items: itemsRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching request by id:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch request", error: error.message });
  }
};

export const approveOrRejectPharmacyRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejection_reason, approved_by, item_approvals } = req.body; // status: 'APPROVED' or 'REJECTED'

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: "Status must be 'APPROVED' or 'REJECTED'" });
    }

    if (status === 'REJECTED' && !rejection_reason) {
      return res.status(400).json({ success: false, message: "rejection_reason is required when rejecting a request" });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      await client.query(
        `UPDATE pharmacy_requests 
         SET status = $1, rejection_reason = $2, approved_by = $3, actioned_at = NOW(), updated_at = NOW()
         WHERE request_id = $4`,
        [status, rejection_reason || null, approved_by || req.user?.id || null, id]
      );

      // If item approvals provided (e.g. customized approved quantities)
      if (Array.isArray(item_approvals)) {
        for (const ia of item_approvals) {
          await client.query(
            `UPDATE pharmacy_request_items 
             SET approved_quantity = $1, status = $2, updated_at = NOW()
             WHERE id = $3 AND request_id = $4`,
            [parseInt(ia.approved_quantity, 10), status, ia.item_id, id]
          );
        }
      }

      await client.query("COMMIT");
      return res.status(200).json({ success: true, message: `Request ${status.toLowerCase()} successfully` });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Error updating pharmacy request status:", error);
    return res.status(500).json({ success: false, message: "Failed to update request status", error: error.message });
  }
};

/* =========================================================================
   10. PHARMACY STOCK VISIBILITY & STORE-WISE STOCK SUMMARY
   ========================================================================= */

/**
 * Get store-wise stock summary for all pharmacy stores
 * Provides item count, batch count, total units, valuation, and expiry alerts per store.
 */
export const getPharmacyStoresStockSummary = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    const query = `
      SELECT 
        sm.store_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        COUNT(DISTINCT s.item_id) as total_items,
        COUNT(DISTINCT s.item_varient_id) as total_variants,
        COUNT(DISTINCT s.batch_no) as total_batches,
        COALESCE(SUM(s.quantity), 0) as total_units,
        COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) as total_valuation,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE 
          THEN s.id ELSE NULL 
        END) as expired_count,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '60 days'
          THEN s.id ELSE NULL 
        END) as expiring_soon_count
      FROM store_master sm
      LEFT JOIN stock s ON s.store_id = sm.store_id AND s.hospital_id = $1
      WHERE (sm.hospital_id = $1 OR sm.hospital_id IS NULL)
        AND (sm.store_type ILIKE '%pharmacy%' OR sm.store_type ILIKE '%main%' OR sm.store_type ILIKE '%sub%' OR sm.store_type IS NULL)
      GROUP BY sm.store_id, sm.store_name, sm.store_code, sm.store_type
      ORDER BY sm.store_name ASC
    `;

    const result = await pool.query(query, [hospital_id]);

    const overallTotals = result.rows.reduce(
      (acc, s) => {
        acc.total_stores += 1;
        acc.total_units += parseFloat(s.total_units || 0);
        acc.total_valuation += parseFloat(s.total_valuation || 0);
        acc.total_expired += parseInt(s.expired_count || 0, 10);
        acc.total_expiring_soon += parseInt(s.expiring_soon_count || 0, 10);
        return acc;
      },
      { total_stores: 0, total_units: 0, total_valuation: 0, total_expired: 0, total_expiring_soon: 0 }
    );

    const distinctQuery = `
      SELECT 
        COUNT(DISTINCT s.item_id) as all_stores_items,
        COUNT(DISTINCT s.batch_no) as all_stores_batches
      FROM stock s
      WHERE s.hospital_id = $1
    `;
    const distinctRes = await pool.query(distinctQuery, [hospital_id]);
    overallTotals.all_stores_items = parseInt(distinctRes.rows[0]?.all_stores_items || 0, 10);
    overallTotals.all_stores_batches = parseInt(distinctRes.rows[0]?.all_stores_batches || 0, 10);

    return res.status(200).json({
      success: true,
      data: result.rows,
      overall_totals: overallTotals,
    });
  } catch (error) {
    console.error("Error fetching pharmacy stores stock summary:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch store summaries", error: error.message });
  }
};

export const getPharmacyStockVisibility = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      store_id,
      search,
      expiry_filter,
      status_filter,
      is_issueable_filter,
      view_mode = 'grouped',
      page = 1,
      limit = 25,
    } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const conditions = ['s.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (store_id && store_id !== 'all') {
      conditions.push(`s.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }

    if (search && search.trim()) {
      conditions.push(`(
        im.item_name ILIKE $${paramIndex} 
        OR im.item_code ILIKE $${paramIndex}
        OR im.description ILIKE $${paramIndex}
        OR s.batch_no ILIKE $${paramIndex}
        OR iv.varient_name ILIKE $${paramIndex}
        OR iv.sku_code ILIKE $${paramIndex}
      )`);
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    if (status_filter === 'available' || status_filter === 'in_stock') {
      conditions.push(`s.quantity > 0 AND NOT (s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE)`);
    } else if (status_filter === 'low_stock') {
      conditions.push(`s.quantity > 0 AND s.quantity <= 20`);
    } else if (status_filter === 'out_of_stock') {
      conditions.push(`s.quantity = 0`);
    }

    if (is_issueable_filter === 'true' || is_issueable_filter === true) {
      conditions.push(`im.is_issueable = true`);
    } else if (is_issueable_filter === 'false' || is_issueable_filter === false) {
      conditions.push(`im.is_issueable = false`);
    }

    if (expiry_filter === 'expired') {
      conditions.push(`s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE`);
    } else if (expiry_filter === 'near_expiry_30') {
      conditions.push(`s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days'`);
    } else if (expiry_filter === 'near_expiry_90') {
      conditions.push(`s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '90 days'`);
    }

    const whereClause = conditions.join(' AND ');

    // Metrics for current filter & selected store
    const metricsQuery = `
      SELECT 
        COUNT(DISTINCT s.item_id) AS total_items,
        COUNT(DISTINCT s.item_varient_id) AS total_variants,
        COUNT(DISTINCT s.batch_no) AS total_batches,
        COUNT(DISTINCT s.store_id) AS active_stores_count,
        COALESCE(SUM(s.quantity), 0) AS total_stock_units,
        COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) AS estimated_stock_valuation,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE 
          THEN s.id ELSE NULL 
        END) AS expired_batches_count,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days'
          THEN s.id ELSE NULL 
        END) AS critical_batches_count,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE >= CURRENT_DATE AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '90 days'
          THEN s.id ELSE NULL 
        END) AS near_expiry_batches_count
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
      WHERE ${whereClause}
    `;
    const metricsRes = await pool.query(metricsQuery, params);
    const metrics = metricsRes.rows[0] || {};

    if (view_mode === 'grouped') {
      // Grouped by Item & Store (identical to Inventory Stock Management)
      const countGroupedQuery = `
        SELECT COUNT(*) as total FROM (
          SELECT s.item_id, s.store_id
          FROM stock s
          JOIN item_master im ON im.item_id = s.item_id
          LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
          WHERE ${whereClause}
          GROUP BY s.item_id, s.store_id
        ) sub
      `;
      const countRes = await pool.query(countGroupedQuery, params);
      const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

      const groupedQuery = `
        SELECT 
          s.item_id,
          im.item_name,
          im.item_code,
          im.description AS generic_name,
          im.is_issueable,
          im.category_id,
          cat.category_name,
          s.item_varient_id,
          iv.varient_name,
          iv.pack_size,
          uom.uom_name,
          s.store_id,
          sm.store_name,
          sm.store_code,
          COALESCE(SUM(s.quantity), 0) AS total_quantity,
          COUNT(DISTINCT s.batch_no) AS total_batches_count,
          MIN(CASE WHEN s.selling_price > 0 THEN s.selling_price ELSE NULL END) AS min_selling_price,
          MAX(CASE WHEN s.selling_price > 0 THEN s.selling_price ELSE NULL END) AS max_selling_price,
          COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) AS total_inventory_value,
          CASE 
            WHEN BOOL_OR(s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE) AND SUM(s.quantity) = 0 THEN 'EXPIRED'
            WHEN SUM(s.quantity) = 0 THEN 'OUT_OF_STOCK'
            WHEN SUM(s.quantity) <= 20 THEN 'LOW_STOCK'
            ELSE 'IN_STOCK'
          END AS stock_status,
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'stock_id', s.id,
              'batch_no', s.batch_no,
              'expiry_date', s.expiry_date,
              'quantity', s.quantity,
              'selling_price', s.selling_price,
              'is_selling_item', s.is_selling_item,
              'is_issueable', im.is_issueable,
              'store_id', s.store_id,
              'store_name', sm.store_name,
              'is_dispensable',
                CASE 
                  WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN false
                  WHEN s.quantity <= 0 THEN false
                  WHEN im.is_issueable = false THEN false
                  ELSE true
                END,
              'expiry_status',
                CASE 
                  WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 'EXPIRED'
                  WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days' THEN 'CRITICAL_30'
                  WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '90 days' THEN 'NEAR_EXPIRY_90'
                  ELSE 'GOOD'
                END
            ) ORDER BY 
              CASE 
                WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 1
                WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days' THEN 2
                ELSE 3
              END ASC,
              s.expiry_date ASC
          ) AS batches
        FROM stock s
        JOIN item_master im ON im.item_id = s.item_id
        LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
        LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
        LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
        LEFT JOIN store_master sm ON sm.store_id = s.store_id
        WHERE ${whereClause}
        GROUP BY 
          s.item_id, im.item_name, im.item_code, im.description, im.is_issueable, im.category_id, cat.category_name,
          s.item_varient_id, iv.varient_name, iv.pack_size, uom.uom_name,
          s.store_id, sm.store_name, sm.store_code
        ORDER BY im.item_name ASC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      const queryParams = [...params, parseInt(limit, 10), offset];
      const result = await pool.query(groupedQuery, queryParams);

      return res.status(200).json({
        success: true,
        view_mode: 'grouped',
        metrics: {
          total_items: parseInt(metrics.total_items || 0, 10),
          total_variants: parseInt(metrics.total_variants || 0, 10),
          total_batches: parseInt(metrics.total_batches || 0, 10),
          active_stores_count: parseInt(metrics.active_stores_count || 0, 10),
          total_stock_units: parseFloat(metrics.total_stock_units || 0),
          estimated_stock_valuation: parseFloat(metrics.estimated_stock_valuation || 0),
          expired_batches_count: parseInt(metrics.expired_batches_count || 0, 10),
          critical_batches_count: parseInt(metrics.critical_batches_count || 0, 10),
          near_expiry_batches_count: parseInt(metrics.near_expiry_batches_count || 0, 10),
        },
        data: result.rows,
        pagination: {
          total: totalRecords,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
        },
      });
    }

    // Flat Batches View
    const countRes = await pool.query(
      `SELECT COUNT(*) as total 
       FROM stock s
       JOIN item_master im ON im.item_id = s.item_id
       LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
       WHERE ${whereClause}`,
      params
    );
    const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

    const query = `
      SELECT 
        s.id as stock_id,
        s.store_id,
        sm.store_name,
        sm.store_code,
        s.item_id,
        im.item_name,
        im.item_code,
        im.description AS generic_name,
        im.is_issueable,
        s.item_varient_id,
        iv.varient_name,
        iv.pack_size,
        uom.uom_name,
        s.batch_no,
        s.expiry_date,
        s.quantity,
        s.selling_price,
        s.is_selling_item,
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 'EXPIRED'
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days' THEN 'CRITICAL_30'
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '90 days' THEN 'NEAR_EXPIRY_90'
          ELSE 'GOOD'
        END AS expiry_status,
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 'EXPIRED'
          WHEN s.quantity = 0 THEN 'OUT_OF_STOCK'
          WHEN s.quantity <= 20 THEN 'LOW_STOCK'
          ELSE 'IN_STOCK'
        END AS stock_status,
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN false
          WHEN s.quantity <= 0 THEN false
          WHEN im.is_issueable = false THEN false
          ELSE true
        END AS is_dispensable,
        (s.quantity * COALESCE(s.selling_price, 0)) AS total_inventory_value
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${whereClause}
      ORDER BY 
        CASE 
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE < CURRENT_DATE THEN 1
          WHEN s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND s.expiry_date::DATE <= CURRENT_DATE + INTERVAL '30 days' THEN 2
          ELSE 3
        END ASC,
        im.item_name ASC,
        s.expiry_date ASC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(parseInt(limit, 10), offset);

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      view_mode: 'batches',
      metrics: {
        total_items: parseInt(metrics.total_items || 0, 10),
        total_variants: parseInt(metrics.total_variants || 0, 10),
        total_batches: parseInt(metrics.total_batches || 0, 10),
        active_stores_count: parseInt(metrics.active_stores_count || 0, 10),
        total_stock_units: parseFloat(metrics.total_stock_units || 0),
        estimated_stock_valuation: parseFloat(metrics.estimated_stock_valuation || 0),
        expired_batches_count: parseInt(metrics.expired_batches_count || 0, 10),
        critical_batches_count: parseInt(metrics.critical_batches_count || 0, 10),
        near_expiry_batches_count: parseInt(metrics.near_expiry_batches_count || 0, 10),
      },
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
      },
    });
  } catch (error) {
    console.error("Error fetching pharmacy stock visibility:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch stock", error: error.message });
  }
};

/* =========================================================================
   11. PHARMACY COMPREHENSIVE REPORTS
   ========================================================================= */

export const getPharmacyDailySalesReport = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { start_date = new Date().toISOString().split('T')[0], end_date = new Date().toISOString().split('T')[0], store_id } = req.query;

    const params = [hospital_id, start_date, end_date];
    let storeCondition = '';
    if (store_id) {
      params.push(parseInt(store_id, 10));
      storeCondition = `AND pd.store_id = $4`;
    }

    const query = `
      SELECT 
        DATE(pd.created_at) as sale_date,
        sm.store_name,
        COUNT(pd.dispense_id) as total_bills,
        COALESCE(SUM(pd.subtotal_amount), 0) as gross_sales,
        COALESCE(SUM(pd.discount_amount), 0) as total_discounts,
        COALESCE(SUM(pd.tax_amount), 0) as total_taxes,
        COALESCE(SUM(pd.net_amount), 0) as net_sales,
        COUNT(CASE WHEN pd.payment_status = 'PAID' THEN 1 END) as paid_bills_count,
        COALESCE(SUM(CASE WHEN pd.payment_status = 'PAID' THEN pd.net_amount ELSE 0 END), 0) as cash_collected
      FROM pharmacy_dispenses pd
      JOIN store_master sm ON sm.store_id = pd.store_id
      WHERE pd.hospital_id = $1 
        AND DATE(pd.created_at) >= $2 
        AND DATE(pd.created_at) <= $3
        AND pd.status != 'CANCELLED'
        ${storeCondition}
      GROUP BY DATE(pd.created_at), sm.store_name
      ORDER BY sale_date DESC, sm.store_name ASC
    `;
    const result = await pool.query(query, params);

    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching daily sales report:", error);
    return res.status(500).json({ success: false, message: "Failed to generate sales report", error: error.message });
  }
};

export const getMedicineConsumptionReport = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { start_date, end_date, store_id } = req.query;

    const conditions = ['pd.hospital_id = $1', "pd.status != 'CANCELLED'"];
    const params = [hospital_id];
    let paramIndex = 2;

    if (start_date) {
      conditions.push(`DATE(pd.created_at) >= $${paramIndex}`);
      params.push(start_date);
      paramIndex++;
    }
    if (end_date) {
      conditions.push(`DATE(pd.created_at) <= $${paramIndex}`);
      params.push(end_date);
      paramIndex++;
    }
    if (store_id) {
      conditions.push(`pd.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }

    const query = `
      SELECT 
        im.item_id,
        im.item_name,
        im.item_code,
        uom.uom_name,
        SUM(pdi.dispensed_quantity) as total_units_dispensed,
        SUM(pdi.total_amount) as total_revenue,
        COUNT(DISTINCT pd.dispense_id) as total_prescriptions_served,
        COUNT(DISTINCT pd.patient_id) as unique_patients
      FROM pharmacy_dispense_items pdi
      JOIN pharmacy_dispenses pd ON pd.dispense_id = pdi.dispense_id
      JOIN item_master im ON im.item_id = pdi.item_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      WHERE ${conditions.join(' AND ')}
      GROUP BY im.item_id, im.item_name, im.item_code, uom.uom_name
      ORDER BY total_units_dispensed DESC
      LIMIT 100
    `;
    const result = await pool.query(query, params);

    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching medicine consumption report:", error);
    return res.status(500).json({ success: false, message: "Failed to generate consumption report", error: error.message });
  }
};

export const getPharmacyReturnsReport = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { start_date, end_date } = req.query;

    const conditions = ['pr.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (start_date) {
      conditions.push(`DATE(pr.created_at) >= $${paramIndex}`);
      params.push(start_date);
      paramIndex++;
    }
    if (end_date) {
      conditions.push(`DATE(pr.created_at) <= $${paramIndex}`);
      params.push(end_date);
      paramIndex++;
    }

    const query = `
      SELECT 
        pr.return_id,
        pr.return_number,
        pr.return_reason,
        pr.product_condition,
        pr.total_refund_amount,
        pr.created_at,
        pd.dispense_number,
        p.first_name, p.last_name, p.umr_no,
        CONCAT(e.first_name, ' ', e.last_name) as processed_by_name,
        COUNT(pri.id) as returned_items_count
      FROM pharmacy_returns pr
      JOIN pharmacy_dispenses pd ON pd.dispense_id = pr.dispense_id
      LEFT JOIN patients p ON p.patient_id = pr.patient_id
      LEFT JOIN employees e ON e.employee_id = pr.processed_by
      LEFT JOIN pharmacy_return_items pri ON pri.return_id = pr.return_id
      WHERE ${conditions.join(' AND ')}
      GROUP BY pr.return_id, pd.dispense_number, p.first_name, p.last_name, p.umr_no, e.first_name, e.last_name
      ORDER BY pr.created_at DESC
    `;
    const result = await pool.query(query, params);

    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error fetching returns report:", error);
    return res.status(500).json({ success: false, message: "Failed to generate returns report", error: error.message });
  }
};

