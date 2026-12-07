import pool from "../../config/database.js";
import {
  getOtDashboardSummary,
  getOtUtilizationReport,
  getSurgeryAnalyticsReports,
  getOperationalReports,
  getSurgeryBillingReferencesReport,
} from "../../services/SurgeryModule/otReports.service.js";
import {
  OT_PERMISSIONS,
  checkUserHasOtPermission,
  getOtRbacMatrix,
} from "../../services/SurgeryModule/otRbac.service.js";

const resolveHospitalId = (req) => {
  const raw = req.user?.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const resolveUserId = (req) => {
  const raw = req.user?.employee_id ?? req.user?.id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

// GET /api/ot-reports/dashboard
export const getDashboardSummaryHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getOtDashboardSummary(pool, hospitalId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getDashboardSummaryHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/utilization
export const getUtilizationReportHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getOtUtilizationReport(pool, hospitalId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getUtilizationReportHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/surgeries
export const getSurgeryReportsHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getSurgeryAnalyticsReports(pool, hospitalId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getSurgeryReportsHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/operational
export const getOperationalReportsHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getOperationalReports(pool, hospitalId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getOperationalReportsHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/billing-references
export const getBillingReferencesReportHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getSurgeryBillingReferencesReport(pool, hospitalId, req.query);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getBillingReferencesReportHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/rbac/matrix
export const getRbacMatrixHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const matrix = await getOtRbacMatrix(pool, hospitalId);
    res.status(200).json({ success: true, data: matrix });
  } catch (error) {
    console.error("Error in getRbacMatrixHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-reports/rbac/my-permissions
export const getMyOtPermissionsHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req) || 1;
    const result = {};
    for (const p of OT_PERMISSIONS) {
      result[p.code] = await checkUserHasOtPermission(pool, hospitalId, req.user, p.code);
    }
    res.status(200).json({ success: true, role: req.user?.role || null, permissions: result });
  } catch (error) {
    console.error("Error in getMyOtPermissionsHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// PUT /api/ot-reports/rbac/matrix - Update permissions for a role (Hospital Admin only)
export const updateRbacMatrixHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const userId = resolveUserId(req);
  const { role_name, permissions } = req.body;

  if (!hospitalId || !role_name || !permissions || typeof permissions !== "object") {
    return res.status(400).json({ success: false, message: "hospital_id, role_name, and permissions map required" });
  }
  if (!req.user?.is_admin && String(req.user?.role || "").toLowerCase() !== "admin") {
    return res.status(403).json({ success: false, message: "Only Hospital Administrators may edit RBAC permissions" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const validCodes = new Set(OT_PERMISSIONS.map((p) => p.code));
    for (const [code, isAllowed] of Object.entries(permissions)) {
      if (!validCodes.has(code)) continue;
      await client.query(
        `INSERT INTO ot_role_permissions (hospital_id, role_name, permission_code, is_allowed, updated_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (hospital_id, role_name, permission_code) DO UPDATE SET
           is_allowed = EXCLUDED.is_allowed,
           updated_by = EXCLUDED.updated_by,
           updated_at = CURRENT_TIMESTAMP`,
        [hospitalId, String(role_name).trim(), code, Boolean(isAllowed), userId]
      );
    }
    await client.query("COMMIT");
    const matrix = await getOtRbacMatrix(pool, hospitalId);
    res.status(200).json({ success: true, message: `Updated OT permissions for role "${role_name}"`, data: matrix });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in updateRbacMatrixHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  } finally {
    client.release();
  }
};
