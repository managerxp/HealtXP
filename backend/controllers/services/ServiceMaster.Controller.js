import pool from "../../config/database.js";

export const createService = async (req, res) => {
  const {
    service_code,
    service_name,
    category_id,
    unit_of_measure,
    is_active,
    created_by,
    selectedDepartments,
    service_type = "general",
    hourly_rate,
    bed_id,
    bed_type,
    selection_mode,
    bed_ids,
  } = req.body;

  // If creating a bed service or configuring bed hourly prices, delegate to saveBedHourlyPricing
  if (service_type === "bed" || selection_mode === "bed_type" || (bed_ids && bed_ids.length > 0)) {
    return saveBedHourlyPricing(req, res);
  }

  if (!service_code || !service_name) {
    return res
      .status(400)
      .json({ error: "service_code and service_name are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check duplicate service_code
    const duplicateCheck = await client.query(
      `SELECT 1 FROM service_master WHERE service_code = $1`,
      [service_code]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Service code already exists" });
    }

    const insertQuery = `
      INSERT INTO service_master (
        service_code,
        service_name,
        category_id,
        unit_of_measure,
        is_active,
        created_by,
        service_type,
        hourly_rate,
        bed_id,
        bed_type,
        created_at
      )
      VALUES ($1, $2, $3, $4, COALESCE($5, TRUE), $6, $7, $8, $9, $10, NOW())
      RETURNING *
    `;

    const values = [
      service_code,
      service_name,
      category_id || null,
      unit_of_measure || null,
      is_active,
      created_by || null,
      service_type || "general",
      parseFloat(hourly_rate || 0),
      bed_id || null,
      bed_type || null,
    ];

    const result = await client.query(insertQuery, values);

    if (selectedDepartments && selectedDepartments.length > 0) {
      const mappingValues = selectedDepartments
        .map((d) => `(${result.rows[0].service_id}, ${d.value})`)
        .join(",");

      const mapQuery = `
        INSERT INTO service_department_mapping (service_id, department_id)
        VALUES ${mappingValues}
        ON CONFLICT (service_id, department_id) DO NOTHING;
      `;

      await client.query(mapQuery);
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Service created successfully",
      service: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating service:", error);

    if (error.code === "23505") {
      return res.status(409).json({ error: "Service code already exists" });
    }

    res.status(500).json({ error: "Failed to create service" });
  } finally {
    client.release();
  }
};

//get all services
export const getAllServices = async (req, res) => {
  try {
    const query = `
  SELECT 
    s.service_id,
    s.service_code,
    s.service_name,
    s.category_id,
    c.category_name,
    s.unit_of_measure,
    s.is_active,
    COALESCE(s.service_type, 'general') as service_type,
    s.bed_id,
    s.bed_type,
    COALESCE(s.hourly_rate, b.hourly_rate, 0) as hourly_rate,
    b.bed_number,
    b.ward_code,
    b.room_code,
    s.created_by,
    s.updated_by,
    s.created_at,
    s.updated_at,

    COALESCE(
      JSON_AGG(
        DISTINCT JSONB_BUILD_OBJECT(
          'label', d.department,
          'value', d.dept_id
        )
      ) FILTER (WHERE d.dept_id IS NOT NULL),
      '[]'
    ) AS selectedDepartments

  FROM service_master s
  LEFT JOIN service_category c
    ON s.category_id = c.category_id

  LEFT JOIN beds b
    ON s.bed_id = b.bed_id

  LEFT JOIN service_department_mapping sdm
    ON s.service_id = sdm.service_id

  LEFT JOIN departments d
    ON sdm.department_id = d.dept_id

  GROUP BY 
    s.service_id,
    c.category_name,
    b.bed_number,
    b.ward_code,
    b.room_code,
    b.hourly_rate

  ORDER BY s.service_name;
`;

    const result = await pool.query(query);

    res.status(200).json({
      success: true,
      services: result.rows,
    });
  } catch (error) {
    console.error("Error fetching services:", error);
    res.status(500).json({ error: "Failed to fetch services" });
  }
};

//updateService
export const updateService = async (req, res) => {
  const { service_id } = req.params;

  const {
    service_code,
    service_name,
    category_id,
    unit_of_measure,
    is_active,
    updated_by,
    selectedDepartments,
    service_type,
    hourly_rate,
    bed_id,
    bed_type,
  } = req.body;

  if (!service_id) {
    return res.status(400).json({ error: "service_id is required" });
  }

  if (!service_code || !service_name) {
    return res
      .status(400)
      .json({ error: "service_code and service_name are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check if service exists
    const existingService = await client.query(
      `SELECT * FROM service_master WHERE service_id = $1`,
      [service_id]
    );

    if (existingService.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Service not found" });
    }

    // check duplicate service_code (exclude current service)
    const duplicateCheck = await client.query(
      `SELECT 1 FROM service_master 
       WHERE service_code = $1 AND service_id <> $2`,
      [service_code, service_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Service code already exists" });
    }

    const effectiveServiceType = service_type || existingService.rows[0].service_type || 'general';
    const effectiveBedId = bed_id !== undefined ? bed_id : existingService.rows[0].bed_id;
    const effectiveBedType = bed_type !== undefined ? bed_type : existingService.rows[0].bed_type;
    const effectiveRate = hourly_rate !== undefined ? parseFloat(hourly_rate) : existingService.rows[0].hourly_rate;

    const updateQuery = `
      UPDATE service_master
      SET
        service_code = $1,
        service_name = $2,
        category_id = $3,
        unit_of_measure = $4,
        is_active = $5,
        updated_by = $6,
        service_type = $7,
        hourly_rate = $8,
        bed_id = $9,
        bed_type = $10,
        updated_at = NOW()
      WHERE service_id = $11
      RETURNING *
    `;

    const values = [
      service_code,
      service_name,
      category_id || null,
      unit_of_measure || null,
      is_active,
      updated_by || null,
      effectiveServiceType,
      effectiveRate,
      effectiveBedId || null,
      effectiveBedType || null,
      service_id,
    ];

    const result = await client.query(updateQuery, values);

    // If bed service, also update linked bed hourly_rate
    if (effectiveBedId && effectiveRate !== undefined) {
      await client.query(
        `UPDATE beds SET hourly_rate = $1, service_id = $2, updated_on = NOW() WHERE bed_id = $3`,
        [effectiveRate, service_id, effectiveBedId]
      );

      // Upsert into service_charge_master
      const chargeCheck = await client.query(
        `SELECT charge_id FROM service_charge_master WHERE service_id = $1 AND patient_type = 'IPD'`,
        [service_id]
      );
      if (chargeCheck.rows.length > 0) {
        await client.query(
          `UPDATE service_charge_master SET rate = $1, is_active = true WHERE charge_id = $2`,
          [effectiveRate, chargeCheck.rows[0].charge_id]
        );
      } else {
        await client.query(
          `INSERT INTO service_charge_master (
             hospital_id, service_id, patient_type, rate, currency, effective_from, is_active, created_by, created_at
           ) VALUES (1, $1, 'IPD', $2, 'INR', CURRENT_DATE, true, $3, NOW())`,
          [service_id, effectiveRate, updated_by || null]
        );
      }
    }

    //updation logic for service_department_mapping
    const existingResult = await client.query(
      `SELECT department_id 
   FROM service_department_mapping
   WHERE service_id = $1`,
      [service_id]
    );

    const existingDeptIds = existingResult.rows.map((r) => r.department_id);
    const newDeptIds = (selectedDepartments || []).map((d) => d.value);

    // departments to ADD
    const deptIdsToAdd = newDeptIds.filter(
      (id) => !existingDeptIds.includes(id)
    );

    //departments to REMOVE
    const deptIdsToRemove = existingDeptIds.filter(
      (id) => !newDeptIds.includes(id)
    );

    //Delete removed mappings
    if (deptIdsToRemove.length > 0) {
      await client.query(
        `DELETE FROM service_department_mapping
     WHERE service_id = $1
       AND department_id = ANY($2)`,
        [service_id, deptIdsToRemove]
      );
    }

    //Insert new mappings
    if (deptIdsToAdd.length > 0) {
      const insertValues = deptIdsToAdd
        .map((_, i) => `($1, $${i + 2})`)
        .join(",");

      await client.query(
        `INSERT INTO service_department_mapping (service_id, department_id)
     VALUES ${insertValues}`,
        [service_id, ...deptIdsToAdd]
      );
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Service updated successfully",
      service: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating service:", error);
    res.status(500).json({ error: "Failed to update service" });
  } finally {
    client.release();
  }
};

// ==========================================
// BED HOURLY PRICING APIS
// ==========================================

// 1. Get all beds and bed types with current rates for service pricing
export const getBedsForPricing = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    const bedsRes = await pool.query(
      `SELECT 
         b.bed_id,
         b.bed_number,
         b.ward_code,
         b.room_code,
         b.bed_type,
         b.status,
         b.is_occupied,
         COALESCE(b.hourly_rate, sm.hourly_rate, 0) as hourly_rate,
         b.service_id,
         sm.service_code,
         sm.service_name
       FROM beds b
       LEFT JOIN service_master sm ON sm.service_id = b.service_id
       WHERE b.hospital_id = $1 OR b.hospital_id IS NULL
       ORDER BY b.bed_type ASC, b.bed_number ASC`,
      [hospital_id]
    );

    const typesRes = await pool.query(
      `SELECT 
         bed_type, 
         COUNT(*) as count,
         ROUND(AVG(COALESCE(hourly_rate, 0)), 2) as avg_hourly_rate,
         MAX(COALESCE(hourly_rate, 0)) as max_hourly_rate
       FROM beds
       WHERE hospital_id = $1 OR hospital_id IS NULL
       GROUP BY bed_type
       ORDER BY bed_type ASC`,
      [hospital_id]
    );

    return res.status(200).json({
      success: true,
      beds: bedsRes.rows,
      bed_types: typesRes.rows,
    });
  } catch (error) {
    console.error("Error fetching beds for pricing:", error);
    return res.status(500).json({ error: "Failed to fetch beds for pricing" });
  }
};

// 2. Set hourly prices for single bed, multiple beds, or bulk by bed_type
export const saveBedHourlyPricing = async (req, res) => {
  const {
    selection_mode = "bed_type", // 'bed_type' or 'individual'
    bed_type,
    bed_ids = [],
    hourly_rate,
    service_code,
    service_name,
    category_id,
    selectedDepartments = [],
    created_by,
  } = req.body;

  const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
  const rate = parseFloat(hourly_rate);

  if (isNaN(rate) || rate < 0) {
    return res.status(400).json({ error: "A valid non-negative hourly price is required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Ensure a Bed Accommodation service category exists
    let catId = category_id;
    if (!catId) {
      const catCheck = await client.query(
        `SELECT category_id FROM service_category WHERE category_name ILIKE '%Bed%' AND hospital_id = $1 LIMIT 1`,
        [hospital_id]
      );
      if (catCheck.rows.length > 0) {
        catId = catCheck.rows[0].category_id;
      } else {
        const newCat = await client.query(
          `INSERT INTO service_category (hospital_id, category_name, is_active, created_at)
           VALUES ($1, 'Bed Accommodation', true, NOW()) RETURNING category_id`,
          [hospital_id]
        );
        catId = newCat.rows[0].category_id;
      }
    }

    // 2. Identify target beds
    let targetBeds = [];
    if (selection_mode === "bed_type") {
      if (!bed_type) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "bed_type is required for bulk pricing by type" });
      }
      const bRes = await client.query(
        `SELECT bed_id, bed_number, ward_code, room_code, bed_type FROM beds 
         WHERE bed_type = $1 AND (hospital_id = $2 OR hospital_id IS NULL)`,
        [bed_type, hospital_id]
      );
      targetBeds = bRes.rows;
    } else {
      if (!bed_ids || !Array.isArray(bed_ids) || bed_ids.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({ error: "At least one bed must be selected" });
      }
      const bRes = await client.query(
        `SELECT bed_id, bed_number, ward_code, room_code, bed_type FROM beds 
         WHERE bed_id = ANY($1::int[]) AND (hospital_id = $2 OR hospital_id IS NULL)`,
        [bed_ids, hospital_id]
      );
      targetBeds = bRes.rows;
    }

    if (targetBeds.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "No matching beds found in system" });
    }

    const processedServiceIds = [];

    // 3. Process each bed
    for (const bed of targetBeds) {
      // a. Update bed table directly
      await client.query(
        `UPDATE beds SET hourly_rate = $1, updated_on = NOW() WHERE bed_id = $2`,
        [rate, bed.bed_id]
      );

      // b. Check if a bed service already exists for this bed
      const smCheck = await client.query(
        `SELECT service_id, service_code FROM service_master WHERE bed_id = $1 AND service_type = 'bed'`,
        [bed.bed_id]
      );

      let serviceId;
      const sCode = service_code 
        ? (targetBeds.length === 1 ? service_code : `${service_code}-${bed.bed_number}`) 
        : `BED-${bed.bed_number}`;
      const sName = service_name 
        ? (targetBeds.length === 1 ? service_name : `${service_name} (${bed.bed_number})`)
        : `Bed Accommodation - ${bed.bed_number} (${bed.bed_type || 'Standard'})`;

      if (smCheck.rows.length > 0) {
        serviceId = smCheck.rows[0].service_id;
        await client.query(
          `UPDATE service_master 
           SET hourly_rate = $1, 
               service_name = $2, 
               category_id = $3, 
               unit_of_measure = 'per_hour',
               bed_type = $4,
               is_active = true,
               updated_by = $5,
               updated_at = NOW()
           WHERE service_id = $6`,
          [rate, sName, catId, bed.bed_type, created_by || null, serviceId]
        );
      } else {
        // Generate unique code if collision
        let uniqueCode = sCode;
        const codeDup = await client.query(`SELECT 1 FROM service_master WHERE service_code = $1`, [uniqueCode]);
        if (codeDup.rows.length > 0) {
          uniqueCode = `${sCode}-${Date.now().toString().slice(-4)}`;
        }

        const newService = await client.query(
          `INSERT INTO service_master (
             hospital_id, service_code, service_name, category_id,
             unit_of_measure, service_type, bed_id, bed_type, hourly_rate,
             is_active, created_by, created_at
           ) VALUES ($1, $2, $3, $4, 'per_hour', 'bed', $5, $6, $7, true, $8, NOW())
           RETURNING service_id`,
          [hospital_id, uniqueCode, sName, catId, bed.bed_id, bed.bed_type, rate, created_by || null]
        );
        serviceId = newService.rows[0].service_id;
      }

      // c. Update beds.service_id
      await client.query(`UPDATE beds SET service_id = $1 WHERE bed_id = $2`, [serviceId, bed.bed_id]);

      // d. Upsert service_charge_master
      const chargeCheck = await client.query(
        `SELECT charge_id FROM service_charge_master WHERE service_id = $1 AND patient_type = 'IPD'`,
        [serviceId]
      );
      if (chargeCheck.rows.length > 0) {
        await client.query(
          `UPDATE service_charge_master SET rate = $1, is_active = true WHERE charge_id = $2`,
          [rate, chargeCheck.rows[0].charge_id]
        );
      } else {
        await client.query(
          `INSERT INTO service_charge_master (
             hospital_id, service_id, patient_type, rate, currency, effective_from, is_active, created_by, created_at
           ) VALUES ($1, $2, 'IPD', $3, 'INR', CURRENT_DATE, true, $4, NOW())`,
          [hospital_id, serviceId, rate, created_by || null]
        );
      }

      // e. Upsert service_item_mapping for billing invoice engine
      const simCheck = await client.query(
        `SELECT service_id FROM service_item_mapping WHERE service_type = 'Bed' AND service_ref_id = $1`,
        [bed.bed_id]
      );
      if (simCheck.rows.length > 0) {
        await client.query(
          `UPDATE service_item_mapping SET price = $1, service_name = $2, is_active = true WHERE service_id = $3`,
          [rate, sName, simCheck.rows[0].service_id]
        );
      } else {
        await client.query(
          `INSERT INTO service_item_mapping (
             hospital_id, service_name, service_type, service_ref_id, price, currency, valid_from, is_active, created_at
           ) VALUES ($1, $2, 'Bed', $3, $4, 'INR', CURRENT_DATE, true, NOW())`,
          [hospital_id, sName, bed.bed_id, rate]
        );
      }

      // f. Department mapping (IPD/General)
      const depts = selectedDepartments && selectedDepartments.length > 0 ? selectedDepartments : [{ value: 1 }];
      for (const d of depts) {
        await client.query(
          `INSERT INTO service_department_mapping (hospital_id, service_id, department_id)
           VALUES ($1, $2, $3) ON CONFLICT (service_id, department_id) DO NOTHING`,
          [hospital_id, serviceId, d.value]
        );
      }

      processedServiceIds.push(serviceId);
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Successfully set hourly price of ₹${rate}/hr for ${targetBeds.length} bed(s).`,
      affected_beds_count: targetBeds.length,
      affected_beds: targetBeds.map((b) => b.bed_number),
      service_ids: processedServiceIds,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error saving bed hourly pricing:", error);
    return res.status(500).json({ error: error.message || "Failed to save bed hourly pricing" });
  } finally {
    client.release();
  }
};
