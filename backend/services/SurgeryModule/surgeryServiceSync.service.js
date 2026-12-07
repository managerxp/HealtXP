/**
 * Transactional Surgery Master <-> Service Item Mapping Synchronization Service
 * Maintains a strict 1:1 link between surgery_master and service_item_mapping
 * with service_type = 'Operation Surgery'.
 */

export const OPERATION_SURGERY_SERVICE_TYPE = "Operation Surgery";

/**
 * Resolve the currency code configured for a hospital, defaulting to INR.
 * @param {import('pg').PoolClient} client
 * @param {number} hospitalId
 * @returns {Promise<string>}
 */
export async function resolveHospitalCurrency(client, hospitalId) {
  const res = await client.query(
    `SELECT COALESCE(cc.currency_code, 'INR') AS currency_code
     FROM hospital_info h
     LEFT JOIN country_currency cc ON h.country_id = cc.country_id
     WHERE h.hospital_id = $1`,
    [hospitalId]
  );
  return res.rows[0]?.currency_code || "INR";
}

/**
 * Synchronize a surgery_master row into service_item_mapping inside an active transaction.
 * Guarantees at most one 'Operation Surgery' row per (hospital_id, surgery_id).
 * Updates existing linked service for future billing without altering historical invoices.
 *
 * @param {import('pg').PoolClient} client
 * @param {object} surgeryRow
 * @returns {Promise<object>} Synced service_item_mapping row
 */
export async function syncSurgeryToServiceItemMapping(client, surgeryRow) {
  const {
    surgery_id,
    hospital_id,
    surgery_name,
    surgery_price,
    tax_id = null,
    is_active = true,
    service_id = null,
  } = surgeryRow;

  if (!surgery_id || !hospital_id || !surgery_name) {
    throw new Error("surgery_id, hospital_id, and surgery_name are required for service synchronization");
  }

  const parsedPrice = parseFloat(surgery_price);
  if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
    throw new Error("surgery_price must be a valid non-negative number");
  }

  const trimmedName = String(surgery_name).trim();
  const resolvedTaxId = tax_id ? parseInt(tax_id, 10) : null;
  const resolvedActive = is_active !== undefined ? Boolean(is_active) : true;
  const currency = await resolveHospitalCurrency(client, hospital_id);

  // Locate and lock any existing linked service row for this surgery (prevents duplicates)
  const existingRes = await client.query(
    `SELECT *
     FROM service_item_mapping
     WHERE hospital_id = $1
       AND service_type = $2
       AND service_ref_id = $3
     FOR UPDATE`,
    [hospital_id, OPERATION_SURGERY_SERVICE_TYPE, surgery_id]
  );

  let syncedService;

  if (existingRes.rows.length > 0) {
    const targetServiceId = existingRes.rows[0].service_id;
    const updateRes = await client.query(
      `UPDATE service_item_mapping
       SET service_name = $1,
           price = $2,
           tax_id = $3,
           is_active = $4,
           currency = COALESCE(NULLIF(currency, ''), $5)
       WHERE service_id = $6
       RETURNING *`,
      [trimmedName, parsedPrice, resolvedTaxId, resolvedActive, currency, targetServiceId]
    );
    syncedService = updateRes.rows[0];
  } else {
    // Fallback check by surgeryRow.service_id only if valid Operation Surgery record
    let legacyMatch = null;
    if (service_id) {
      const byIdRes = await client.query(
        `SELECT * FROM service_item_mapping
         WHERE service_id = $1 AND hospital_id = $2 AND service_type = $3
         FOR UPDATE`,
        [service_id, hospital_id, OPERATION_SURGERY_SERVICE_TYPE]
      );
      legacyMatch = byIdRes.rows[0] || null;
    }

    if (legacyMatch) {
      const updateRes = await client.query(
        `UPDATE service_item_mapping
         SET service_name = $1,
             service_ref_id = $2,
             price = $3,
             tax_id = $4,
             is_active = $5,
             currency = COALESCE(NULLIF(currency, ''), $6)
         WHERE service_id = $7
         RETURNING *`,
        [trimmedName, surgery_id, parsedPrice, resolvedTaxId, resolvedActive, currency, legacyMatch.service_id]
      );
      syncedService = updateRes.rows[0];
    } else {
      const insertRes = await client.query(
        `INSERT INTO service_item_mapping (
           hospital_id,
           tax_id,
           service_name,
           service_type,
           service_ref_id,
           price,
           currency,
           valid_from,
           is_active,
           created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, $8, CURRENT_TIMESTAMP)
         RETURNING *`,
        [
          hospital_id,
          resolvedTaxId,
          trimmedName,
          OPERATION_SURGERY_SERVICE_TYPE,
          surgery_id,
          parsedPrice,
          currency,
          resolvedActive,
        ]
      );
      syncedService = insertRes.rows[0];
    }
  }

  // Persist authoritative service_id back on surgery_master
  await client.query(
    `UPDATE surgery_master
     SET service_id = $1
     WHERE surgery_id = $2 AND service_id IS DISTINCT FROM $1`,
    [syncedService.service_id, surgery_id]
  );

  return syncedService;
}
