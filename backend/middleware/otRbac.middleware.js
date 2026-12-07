import pool from "../config/database.js";
import { checkUserHasOtPermission } from "../services/SurgeryModule/otRbac.service.js";

/**
 * Hospital & Branch Isolation Guard:
 * Ensures authenticated employee tokens cannot query or mutate records belonging
 * to a different hospital_id via query, body, or route parameters.
 */
export const enforceHospitalIsolation = (req, res, next) => {
  if (!req.user) return next();

  const tokenHospId = req.user.hospital_id ? parseInt(req.user.hospital_id, 10) : null;
  const reqHospRaw = req.query?.hospital_id ?? req.body?.hospital_id ?? req.params?.hospital_id;
  const reqHospId = reqHospRaw ? parseInt(reqHospRaw, 10) : null;

  if (tokenHospId && reqHospId && tokenHospId !== reqHospId) {
    return res.status(403).json({
      success: false,
      message: `Cross-hospital access denied: Token hospital (${tokenHospId}) cannot access Hospital (${reqHospId}).`,
    });
  }

  if (tokenHospId) {
    req.resolvedHospitalId = tokenHospId;
    if (req.query && !req.query.hospital_id) req.query.hospital_id = String(tokenHospId);
    if (req.body && typeof req.body === "object" && !Array.isArray(req.body) && !req.body.hospital_id) {
      req.body.hospital_id = tokenHospId;
    }
  } else if (reqHospId) {
    req.resolvedHospitalId = reqHospId;
  }

  next();
};

/**
 * Role-Based Access Control (RBAC) Middleware for OT & Surgery Management.
 */
export const requireOtPermission = (permissionCode) => async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const hospitalId = parseInt(
      req.user.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id ?? 1,
      10
    );

    const allowed = await checkUserHasOtPermission(pool, hospitalId, req.user, permissionCode);
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: `Access denied: Role "${req.user.role}" lacks OT permission "${permissionCode}".`,
        required_permission: permissionCode,
      });
    }

    next();
  } catch (err) {
    console.error("Error checking OT permission:", err);
    return res.status(500).json({ success: false, message: "Permission validation error" });
  }
};
