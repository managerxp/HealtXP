import pool from "../../config/database.js";

//creating a charge for a service
export const createServiceCharge = async (req, res) => {
  const {
    service_id,
    patient_type,
    rate,
    effective_from,
    effective_to,
    created_by,
    tax_id,
  } = req.body;

  try {
    if (effective_to && new Date(effective_to) < new Date(effective_from)) {
      return res.status(400).json({
        message: "Effective To date cannot be earlier than Effective From date",
      });
    }

    const query = `
      INSERT INTO service_charge_master (
        service_id,
        patient_type,
        rate,
        effective_from,
        effective_to,
        created_by,
        tax_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;

    const values = [
      service_id,
      patient_type,
      rate,
      effective_from,
      effective_to,
      created_by,
      tax_id,
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      message: "Service charge created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    //Handle UNIQUE index violation
    if (error.code === "23505") {
      return res.status(409).json({
        message:
          "An active charge already exists for this service and patient type",
      });
    }

    //Handle CHECK constraint violation
    if (error.code === "23514") {
      return res.status(400).json({
        message: "Invalid effective date range",
      });
    }
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

//getting all service charges
export const getServiceCharges = async (req, res) => {
  try {
    const query = `
      SELECT
        scm.charge_id,
        scm.service_id,
        sm.service_code,
        sm.service_name,
        tm.tax_id,
        tm.tax_name,
        tm.tax_percent,
        scm.patient_type,
        scm.rate,
        scm.currency,
        scm.effective_from,
        scm.effective_to,
        scm.is_active,
        scm.created_by,
        scm.created_at
      FROM service_charge_master scm
      INNER JOIN service_master sm
        ON scm.service_id = sm.service_id
      Left JOIN tax_master tm
        ON scm.tax_id = tm.tax_id
      ORDER BY scm.created_at DESC;
    `;

    const result = await pool.query(query);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching service charges:", error);
    res.status(500).json({ message: "Failed to fetch service charges" });
  }
};

//update service charge and store revision in service_charge_revision_log
export const updateServiceCharge = async (req, res) => {
  const { charge_id } = req.params;
  const { rate, effective_from, effective_to, remarks, updated_by, tax_id } =
    req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Get existing charge
    const existingResult = await client.query(
      `SELECT * FROM service_charge_master WHERE charge_id = $1`,
      [charge_id]
    );

    if (existingResult.rowCount === 0) {
      return res.status(404).json({ message: "Service charge not found" });
    }

    const existing = existingResult.rows[0];

    // If rate changed → insert revision log
    if (rate && Number(rate) !== Number(existing.rate)) {
      await client.query(
        `
        INSERT INTO service_charge_revision_log (
          charge_id,
          service_id,
          patient_type,
          old_rate,
          new_rate,
          changed_by,
          remarks
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
          charge_id,
          existing.service_id,
          existing.patient_type,
          existing.rate,
          rate,
          updated_by,
          remarks || "Rate updated",
        ]
      );
    }

    // Update service charge
    const updateResult = await client.query(
      `
      UPDATE service_charge_master
      SET
        rate = COALESCE($1, rate),
        effective_from = COALESCE($2, effective_from),
        effective_to = $3,
        created_by = $4,
        tax_id = $5,
        created_at = CURRENT_TIMESTAMP
      WHERE charge_id = $6
      RETURNING *;
      `,
      [rate, effective_from, effective_to, updated_by, tax_id, charge_id]
    );

    await client.query("COMMIT");

    res.status(200).json({
      message: "Service charge updated successfully",
      data: updateResult.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23514") {
      return res.status(400).json({
        message: "Invalid effective date range",
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        message:
          "An active charge already exists for this service and patient type",
      });
    }

    console.error(error);
    res.status(500).json({ message: "Failed to update service charge" });
  } finally {
    client.release();
  }
};

//get Service Charge Revision History
export const getServiceChargeRevisionHistory = async (req, res) => {
  const { charge_id } = req.params;

  try {
    const query = `
      SELECT
        srl.revision_id,
        srl.charge_id,
        srl.service_id,
        sm.service_code,
        sm.service_name,
        srl.patient_type,
        srl.old_rate,
        srl.new_rate,
        srl.changed_by,
        srl.changed_at,
        srl.remarks
      FROM service_charge_revision_log srl
      INNER JOIN service_master sm
        ON srl.service_id = sm.service_id
      WHERE srl.charge_id = $1
      ORDER BY srl.changed_at DESC;
    `;

    const result = await pool.query(query, [charge_id]);

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching revision history:", error);
    res.status(500).json({
      message: "Failed to fetch service charge revision history",
    });
  }
};
