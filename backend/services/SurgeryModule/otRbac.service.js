/**
 * Stage 10: OT Role-Based Access Control (RBAC) Service
 * Defines the 14 granular OT & Surgery Management permissions mapped across
 * existing hospital roles (`roles`) and custom roles per hospital.
 */

export const OT_PERMISSIONS = [
  { code: "VIEW_OT_DASHBOARD", label: "View OT Dashboard" },
  { code: "MANAGE_SURGERY_MASTER", label: "Manage Surgery Master" },
  { code: "MANAGE_OT_CONFIG", label: "Manage OT Configuration" },
  { code: "CREATE_SURGERY_BOOKING", label: "Create Surgery Booking" },
  { code: "RESCHEDULE_SURGERY", label: "Reschedule Surgery" },
  { code: "CANCEL_SURGERY", label: "Cancel Surgery" },
  { code: "COMPLETE_PREOP_ASSESSMENT", label: "Complete Pre-operative Assessment" },
  { code: "COMPLETE_SURGICAL_CHECKLIST", label: "Complete Surgical Checklist" },
  { code: "RECORD_ANAESTHESIA", label: "Record Anaesthesia" },
  { code: "RECORD_OPERATION_NOTES", label: "Record Operation Notes" },
  { code: "COMPLETE_SURGERY", label: "Complete Surgery" },
  { code: "MANAGE_RECOVERY", label: "Manage Recovery" },
  { code: "TRANSFER_PATIENT", label: "Transfer Patient" },
  { code: "VIEW_REPORTS", label: "View Reports" },
];

export const ALL_PERMISSION_CODES = OT_PERMISSIONS.map((p) => p.code);

/**
 * Default permission baseline per role keyword.
 * Custom hospital roles can be toggled dynamically in `ot_role_permissions`.
 */
export function resolveDefaultPermissionsForRole(roleName) {
  const r = String(roleName || "").trim().toLowerCase();
  if (!r) return new Set();

  if (r === "admin" || r.includes("super admin") || r.includes("hospital admin")) {
    return new Set(ALL_PERMISSION_CODES);
  }
  if (r.includes("surgeon") || r === "doctor" || r.includes("consultant")) {
    return new Set([
      "VIEW_OT_DASHBOARD",
      "CREATE_SURGERY_BOOKING",
      "RESCHEDULE_SURGERY",
      "CANCEL_SURGERY",
      "COMPLETE_PREOP_ASSESSMENT",
      "COMPLETE_SURGICAL_CHECKLIST",
      "RECORD_OPERATION_NOTES",
      "COMPLETE_SURGERY",
      "MANAGE_RECOVERY",
      "TRANSFER_PATIENT",
      "VIEW_REPORTS",
    ]);
  }
  if (r.includes("anaesthetist") || r.includes("anesthetist")) {
    return new Set([
      "VIEW_OT_DASHBOARD",
      "COMPLETE_PREOP_ASSESSMENT",
      "COMPLETE_SURGICAL_CHECKLIST",
      "RECORD_ANAESTHESIA",
      "COMPLETE_SURGERY",
      "MANAGE_RECOVERY",
      "TRANSFER_PATIENT",
      "VIEW_REPORTS",
    ]);
  }
  if (r.includes("nurse") || r.includes("pacu")) {
    return new Set([
      "VIEW_OT_DASHBOARD",
      "COMPLETE_SURGICAL_CHECKLIST",
      "MANAGE_RECOVERY",
      "TRANSFER_PATIENT",
      "VIEW_REPORTS",
    ]);
  }
  if (r.includes("reception") || r.includes("coordinator")) {
    return new Set([
      "VIEW_OT_DASHBOARD",
      "CREATE_SURGERY_BOOKING",
      "RESCHEDULE_SURGERY",
      "CANCEL_SURGERY",
    ]);
  }
  if (r.includes("billing") || r.includes("account")) {
    return new Set(["VIEW_OT_DASHBOARD", "VIEW_REPORTS"]);
  }
  if (r.includes("store") || r.includes("biomedical")) {
    return new Set(["VIEW_OT_DASHBOARD", "MANAGE_OT_CONFIG", "VIEW_REPORTS"]);
  }
  return new Set();
}

/**
 * Seed default OT RBAC permissions for all active hospital roles if not yet configured.
 */
export async function ensureHospitalOtRbacDefaults(db, hospitalId) {
  const rolesRes = await db.query(
    `SELECT DISTINCT TRIM(role) AS role_name
     FROM roles
     WHERE hospital_id = $1 AND COALESCE(is_active, TRUE) = TRUE AND TRIM(role) <> ''`,
    [hospitalId]
  );

  const roleNames = new Set(rolesRes.rows.map((r) => r.role_name));
  // Ensure core clinical role templates are represented even if not duplicated in roles table
  for (const base of ["admin", "Doctor", "Nurse", "Surgeon", "Anaesthetist", "Receptionist", "Billing", "Store Incharge"]) {
    if (!Array.from(roleNames).some((x) => x.toLowerCase() === base.toLowerCase())) {
      roleNames.add(base);
    }
  }

  const existingRes = await db.query(
    `SELECT role_name, permission_code FROM ot_role_permissions WHERE hospital_id = $1`,
    [hospitalId]
  );
  const existingSet = new Set(existingRes.rows.map((r) => `${r.role_name.toLowerCase()}::${r.permission_code}`));

  for (const roleName of roleNames) {
    const allowedSet = resolveDefaultPermissionsForRole(roleName);
    for (const perm of ALL_PERMISSION_CODES) {
      const key = `${roleName.toLowerCase()}::${perm}`;
      if (!existingSet.has(key)) {
        await db.query(
          `INSERT INTO ot_role_permissions (hospital_id, role_name, permission_code, is_allowed)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (hospital_id, role_name, permission_code) DO NOTHING`,
          [hospitalId, roleName, perm, allowedSet.has(perm)]
        );
      }
    }
  }
}

/**
 * Evaluate whether an authenticated user has a given OT permission inside a hospital.
 */
export async function checkUserHasOtPermission(db, hospitalId, user, permissionCode) {
  if (!user) return false;
  if (user.is_admin || String(user.role || "").toLowerCase() === "admin") return true;

  const roleName = String(user.role || "").trim();
  if (!roleName) return false;

  // Query configured RBAC table first (respects custom role overrides made by Hospital Admin)
  const res = await db.query(
    `SELECT is_allowed
     FROM ot_role_permissions
     WHERE hospital_id = $1 AND LOWER(role_name) = LOWER($2) AND permission_code = $3
     LIMIT 1`,
    [hospitalId, roleName, permissionCode]
  );

  if (res.rows.length > 0) {
    return Boolean(res.rows[0].is_allowed);
  }

  // Fallback to role baseline if hospital hasn't customized this custom role yet
  return resolveDefaultPermissionsForRole(roleName).has(permissionCode);
}

/**
 * Fetch complete Role x Permission matrix for Admin RBAC management UI.
 */
export async function getOtRbacMatrix(db, hospitalId) {
  await ensureHospitalOtRbacDefaults(db, hospitalId);
  const rowsRes = await db.query(
    `SELECT role_name, permission_code, is_allowed, updated_at
     FROM ot_role_permissions
     WHERE hospital_id = $1
     ORDER BY LOWER(role_name) ASC, permission_code ASC`,
    [hospitalId]
  );

  const byRole = {};
  for (const row of rowsRes.rows) {
    if (!byRole[row.role_name]) byRole[row.role_name] = {};
    byRole[row.role_name][row.permission_code] = row.is_allowed;
  }

  return {
    permissions: OT_PERMISSIONS,
    roles: Object.keys(byRole).map((roleName) => ({
      role_name: roleName,
      permissions: byRole[roleName],
    })),
  };
}
