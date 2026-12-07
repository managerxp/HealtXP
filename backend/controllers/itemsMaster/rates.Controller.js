import pool from "../../config/database.js";

async function checkFKs(client, { item_id, vendor_id, uom_id, document_id, hospital_id }) {
  const checks = [];

  checks.push(
    client.query(
      "SELECT 1 FROM item_master WHERE item_id = $1 AND hospital_id = $2",
      [item_id, hospital_id]
    )
  );

  checks.push(
    client.query(
      "SELECT 1 FROM vendor_master WHERE vendor_id = $1 AND hospital_id = $2",
      [vendor_id, hospital_id]
    )
  );

  checks.push(
    client.query(
      "SELECT 1 FROM uom_master WHERE uom_id = $1 AND hospital_id = $2",
      [uom_id, hospital_id]
    )
  );

  if (document_id !== null && document_id !== undefined && document_id !== "") {
    checks.push(
      client.query(
        "SELECT 1 FROM documents_master WHERE document_id = $1 AND hospital_id = $2",
        [document_id, hospital_id]
      )
    );
  }

  const results = await Promise.all(checks);

  if (results[0].rowCount === 0) throw new Error("Invalid item_id");
  if (results[1].rowCount === 0) throw new Error("Invalid vendor_id");
  if (results[2].rowCount === 0) throw new Error("Invalid uom_id");

  if (
    document_id !== null &&
    document_id !== undefined &&
    document_id !== "" &&
    results[3].rowCount === 0
  ) {
    throw new Error("Invalid document_id");
  }
}

export const listRates = async (req, res) => {
  const hospital_id = req.user?.hospital_id;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Number(req.query.limit) || 20);
  const offset = (page - 1) * limit;

  const search = (req.query.search || "").toLowerCase().trim();
  const item_id = req.query.item_id ? Number(req.query.item_id) : null;
  const vendor_id = req.query.vendor_id ? Number(req.query.vendor_id) : null;
  const status = (req.query.status || "all").toLowerCase();

  const wheres = [];
  const params = [];
  let idx = 1;

  wheres.push(`r.hospital_id = $${idx}`);
  params.push(hospital_id);
  idx++;

  if (search) {
    wheres.push(
      `(LOWER(i.item_name) LIKE $${idx} OR LOWER(s.vendor_name) LIKE $${idx})`
    );
    params.push(`%${search}%`);
    idx++;
  }

  if (item_id) {
    wheres.push(`r.item_id = $${idx}`);
    params.push(item_id);
    idx++;
  }

  if (vendor_id) {
    wheres.push(`r.vendor_id = $${idx}`);
    params.push(vendor_id);
    idx++;
  }

  if (status === "active") wheres.push("r.is_active = true");
  else if (status === "inactive") wheres.push("r.is_active = false");

  const whereSQL = wheres.length ? `WHERE ${wheres.join(" AND ")}` : "";

  const countSQL = `
    SELECT COUNT(*)::int AS total
    FROM rates_master r
    JOIN item_master i ON i.item_id = r.item_id
    JOIN vendor_master s ON s.vendor_id = r.vendor_id
    ${whereSQL}
  `;

  const listSQL = `
    SELECT 
      r.*, 
      i.item_name, i.item_code,
      s.vendor_name,
      u.uom_name,
      d.document_name, d.document_id
    FROM rates_master r
    JOIN item_master i ON i.item_id = r.item_id
    JOIN vendor_master s ON s.vendor_id = r.vendor_id
    LEFT JOIN uom_master u ON u.uom_id = r.uom_id
    LEFT JOIN documents_master d ON d.document_id = r.document_id
    ${whereSQL}
    ORDER BY r.rate_id DESC
    LIMIT $${idx} OFFSET $${idx + 1}
  `;

  try {
    const client = await pool.connect();

    try {
      const countRes = await client.query(countSQL, params);
      const total = countRes.rows[0].total;

      const listParams = [...params, limit, offset];
      const listRes = await client.query(listSQL, listParams);

      res.json({
        success: true,
        data: listRes.rows,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("listRates error:", err);
    res
      .status(500)
      .json({ success: false, message: "Failed to load rates" });
  }
};

export const getRate = async (req, res) => {
  const hospital_id = req.user?.hospital_id;
  const id = Number(req.params.id);

  if (!id)
    return res.status(400).json({ success: false, message: "Invalid ID" });

  const sql = `
    SELECT 
      r.*, 
      i.item_name, i.item_code,
      s.vendor_name,
      u.uom_name,
      d.document_name, d.document_id
    FROM rates_master r
    JOIN item_master i ON i.item_id = r.item_id
    JOIN vendor_master s ON s.vendor_id = r.vendor_id
    LEFT JOIN uom_master u ON u.uom_id = r.uom_id
    LEFT JOIN documents_master d ON d.document_id = r.document_id
    WHERE r.rate_id = $1 AND r.hospital_id = $2
  `;

  try {
    const { rows } = await pool.query(sql, [id, hospital_id]);

    if (!rows.length)
      return res.status(404).json({
        success: false,
        message: "Rate not found",
      });

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error("getRate error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getAllRates = async (req, res) => {
  const hospital_id = req.user?.hospital_id;

  const sql = `
    SELECT
      r.*,
      i.item_name, i.item_code,
      s.vendor_name,
      u.uom_name,
      d.document_name, d.document_id
    FROM rates_master r
    LEFT JOIN item_master i ON i.item_id = r.item_id
    LEFT JOIN vendor_master s ON s.vendor_id = r.vendor_id
    LEFT JOIN uom_master u ON u.uom_id = r.uom_id
    LEFT JOIN documents_master d ON d.document_id = r.document_id
    WHERE r.hospital_id = $1
    ORDER BY r.rate_id DESC
  `;

  try {
    const result = await pool.query(sql, [hospital_id]);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("getAllRates error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const createRate = async (req, res) => {
  const hospital_id = req.user?.hospital_id;

  const {
    item_id,
    vendor_id,
    uom_id,
    document_id,
    rate,
    mrp,
    gst_percentage = 0,
    discount_percentage = 0,
    pack_size,
    effective_from,
    effective_to,
    is_active = true,
    remarks,
    created_by,
  } = req.body;

  if (!item_id || !vendor_id || !uom_id || !document_id || !effective_from) {
    return res.status(400).json({
      success: false,
      message:
        "item_id, vendor_id, uom_id, document_id and effective_from are required",
    });
  }

  const rateNum = Number(rate);
  if (isNaN(rateNum)) {
    return res.status(400).json({
      success: false,
      message: "Rate must be numeric",
    });
  }

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      await checkFKs(client, {
        item_id,
        vendor_id,
        uom_id,
        document_id,
        hospital_id,
      });

      const overlapQuery = `
        SELECT 1
        FROM rates_master
        WHERE hospital_id = $1
          AND item_id = $2
          AND vendor_id = $3
          AND uom_id = $4
          AND is_active = TRUE
          AND (
            effective_from <= $5
            AND (
              effective_to IS NULL
              OR effective_to >= $6
            )
          )
        LIMIT 1
      `;

      const overlapParams = [
        hospital_id,
        item_id,
        vendor_id,
        uom_id,
        effective_to || effective_from,
        effective_from,
      ];

      const overlapResult = await client.query(
        overlapQuery,
        overlapParams
      );

      if (overlapResult.rowCount > 0) {
        throw new Error(
          "An active rate already exists for this item, vendor and UOM in the selected effective period"
        );
      }

      const insertSql = `
        INSERT INTO rates_master (
          hospital_id,
          item_id,
          vendor_id,
          uom_id,
          document_id,
          rate,
          mrp,
          gst_percentage,
          discount_percentage,
          pack_size,
          effective_from,
          effective_to,
          is_active,
          remarks,
          created_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        RETURNING *
      `;

      const params = [
        hospital_id,
        item_id,
        vendor_id,
        uom_id,
        document_id || null,
        rateNum,
        mrp ? Number(mrp) : null,
        Number(gst_percentage),
        Number(discount_percentage),
        pack_size || null,
        effective_from,
        effective_to || null,
        is_active,
        remarks || null,
        created_by || null,
      ];

      const { rows } = await client.query(insertSql, params);

      await client.query("COMMIT");

      return res.status(201).json({
        success: true,
        data: rows[0],
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("createRate error:", err.message);

      return res.status(400).json({
        success: false,
        message: err.message,
      });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("createRate outer error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const updateRate = async (req, res) => {
  const hospital_id = req.user?.hospital_id;
  const id = Number(req.params.id);

  if (!id)
    return res.status(400).json({ success: false, message: "Invalid ID" });

  const allowed = [
    "item_id", "vendor_id", "uom_id", "document_id", "rate", "mrp",
    "gst_percentage", "discount_percentage", "pack_size",
    "effective_from", "effective_to", "is_active",
    "remarks", "updated_by"
  ];

  const updates = {};
  for (const k of allowed) {
    if (Object.prototype.hasOwnProperty.call(req.body, k))
      updates[k] = req.body[k];
  }

  if (updates.effective_from === "") updates.effective_from = null;
  if (updates.effective_to === "") updates.effective_to = null;
  if (updates.document_id === "") updates.document_id = null;

  if (!Object.keys(updates).length) {
    return res.status(400).json({
      success: false,
      message: "Nothing to update",
    });
  }

  try {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existing = await client.query(
        "SELECT * FROM rates_master WHERE rate_id = $1 AND hospital_id = $2 FOR UPDATE",
        [id, hospital_id]
      );

      if (!existing.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Rate not found",
        });
      }

      const merged = {
        ...existing.rows[0],
        ...updates,
      };

      await checkFKs(client, {
        item_id: merged.item_id,
        vendor_id: merged.vendor_id,
        uom_id: merged.uom_id,
        document_id: merged.document_id,
        hospital_id,
      });

      const setParts = [];
      const params = [];
      let idx = 1;

      for (const [key, val] of Object.entries(updates)) {
        setParts.push(`${key} = $${idx}`);
        params.push(val);
        idx++;
      }

      setParts.push(`updated_at = CURRENT_TIMESTAMP`);

      const sql = `
        UPDATE rates_master
        SET ${setParts.join(", ")}
        WHERE rate_id = $${idx} AND hospital_id = $${idx + 1}
        RETURNING *
      `;

      params.push(id, hospital_id);

      const upd = await client.query(sql, params);

      await client.query("COMMIT");
      res.json({ success: true, data: upd.rows[0] });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("updateRate error:", err);
      res.status(400).json({ success: false, message: err.message });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("updateRate outer:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const deleteRate = async (req, res) => {
  const hospital_id = req.user?.hospital_id;
  const id = Number(req.params.id);

  if (!id)
    return res.status(400).json({ success: false, message: "Invalid ID" });

  try {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const exists = await client.query(
        "SELECT 1 FROM rates_master WHERE rate_id = $1 AND hospital_id = $2 FOR UPDATE",
        [id, hospital_id]
      );

      if (!exists.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Rate not found",
        });
      }

      await client.query(
        "DELETE FROM rates_master WHERE rate_id = $1 AND hospital_id = $2",
        [id, hospital_id]
      );

      await client.query("COMMIT");
      res.json({ success: true, message: "Rate deleted" });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("deleteRate error:", err);
      res.status(400).json({ success: false, message: err.message });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("deleteRate outer:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const toggleRateStatus = async (req, res) => {
  const hospital_id = req.user?.hospital_id;
  const id = Number(req.params.id);
  const updated_by = req.body.updated_by || null;

  if (!id) {
    return res.status(400).json({
      success: false,
      message: "Invalid rate_id",
    });
  }

  try {
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const cur = await client.query(
        "SELECT is_active FROM rates_master WHERE rate_id = $1 AND hospital_id = $2 FOR UPDATE",
        [id, hospital_id]
      );

      if (!cur.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Rate not found",
        });
      }

      const currentStatus = cur.rows[0].is_active;
      const newStatus = !currentStatus;

      const updateSQL = `
        UPDATE rates_master
        SET
          is_active = $1,
          updated_by = $2,
          updated_at = CURRENT_TIMESTAMP
        WHERE rate_id = $3 AND hospital_id = $4
        RETURNING *
      `;

      const { rows } = await client.query(updateSQL, [
        newStatus,
        updated_by,
        id,
        hospital_id,
      ]);

      await client.query("COMMIT");

      return res.json({
        success: true,
        message: `Rate status changed to ${newStatus ? "Active" : "Inactive"}`,
        data: rows[0],
      });
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("toggleRateStatus tx error:", err);
      return res.status(400).json({
        success: false,
        message: err.message || "Failed to toggle rate status",
      });
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("toggleRateStatus outer error:", err);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};