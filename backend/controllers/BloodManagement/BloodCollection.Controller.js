import pool from "../../config/database.js";

export const addBloodCollection = async (req, res) => {
  const {
    hospital_id,
    donor_id,
    screening_id,
    donation_type,
    bag_type,
    bag_number,
    volume_ml,
    collection_method,
    phlebotomist_id,
    collection_site,
    adverse_reaction,
    reaction_details,
    remarks,
  } = req.body;

  try {
    const checkQuery = `
      SELECT 1 
      FROM blood_collection 
      WHERE donor_id = $1 
       AND hospital_id = $2
        AND DATE(collection_date) = CURRENT_DATE
    `;
    const existing = await pool.query(checkQuery, [donor_id, hospital_id]);

    if (existing.rows.length > 0) {
      return res.status(409).json({
        message: "Blood collection already recorded for this donor today.",
      });
    }

    // Insert new collection
    const insertQuery = `
      INSERT INTO blood_collection (
        donor_id, screening_id, donation_type, bag_type, bag_number,
        volume_ml, collection_method, phlebotomist_id, collection_site,
        adverse_reaction, reaction_details, remarks, hospital_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
      RETURNING collection_id
    `;

    const values = [
      donor_id,
      screening_id,
      donation_type,
      bag_type,
      bag_number,
      volume_ml,
      collection_method,
      phlebotomist_id,
      collection_site,
      adverse_reaction || false,
      reaction_details || null,
      remarks || null,
      hospital_id
    ];

    const result = await pool.query(insertQuery, values);

    return res.status(201).json({
      message: "Blood collection recorded successfully.",
      collection_id: result.rows[0].collection_id,
    });
  } catch (error) {
    console.error("Error adding blood collection:", error);
    return res.status(500).json({
      message: "Server error while adding blood collection.",
    });
  }
};

//get Donors With Collection Details
export const getDonorsWithCollectionDetails = async (req, res) => {
  const {hospital_id} = req.query;
  const sqlQuery = `
            SELECT 
            d.donor_id,
            d.full_name,
            bc.*
        FROM donor_master d
        INNER JOIN blood_collection bc 
            ON d.donor_id = bc.donor_id
            WHERE bc.hospital_id = $1
        ORDER BY d.donor_id, bc.collection_date DESC;
`;

  try {
    const result = await pool.query(sqlQuery, [hospital_id]);

    // Send the structured data as a successful JSON response
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error in getDonorsWithCollectionDetails:", error.message);
    res.status(500).json({
      success: false,
      error: "Server Error: Could not retrieve donor collection data.",
      details: error.message,
    });
  }
};

//update Blood Collection
export const updateBloodCollection = async (req, res) => {
  const { id } = req.params;
  const {
    donation_type,
    bag_type,
    volume_ml,
    collection_method,
    collection_site,
    adverse_reaction,
    reaction_details,
    remarks,
  } = req.body;

  try {
    const query = `
      UPDATE blood_collection
      SET 
        donation_type = $1,
        bag_type = $2,
        volume_ml = $3,
        collection_method = $4,
        collection_site = $5,
        adverse_reaction = $6,
        reaction_details = $7,
        remarks = $8,
        updated_at = CURRENT_TIMESTAMP
      WHERE collection_id = $9
      RETURNING *;
    `;

    const values = [
      donation_type,
      bag_type,
      volume_ml,
      collection_method,
      collection_site,
      adverse_reaction,
      reaction_details,
      remarks,
      id,
    ];

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Collection not found" });
    }

    res.json({
      message: "Blood collection updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Update error:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

//get Collected Blood Details
export const getCollectedBloodDetails = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
      SELECT DISTINCT ON (dm.donor_id)
  bc.collection_id,
  bc.bag_number,
  bc.volume_ml,
  dm.full_name AS donor_name,
  dm.donor_id,
  dm.blood_group,
  bc.collection_date
    FROM blood_collection bc
    JOIN donor_master dm ON bc.donor_id = dm.donor_id
    WHERE bc.hospital_id = $1
    ORDER BY dm.donor_id, bc.collection_date DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    return res.json({
      success: true,
      results: result.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

//save components to inventory
export const storeComponentsToInventory = async (req, res) => {
  if (!req.body?.separationData) return res.status(400).json({ success: false, message: 'separationData is required' });
  const { separationData, inventoryData, hospital_id } = req.body;

  try {
    await pool.query("BEGIN");

    // Insert into component_separation
    const sepQuery = `
      INSERT INTO component_separation 
      (collection_id, separated_by, separation_method, separation_date, remarks, hospital_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING separation_id
    `;

    const sepValues = [
      separationData.collection_id,
      separationData.separated_by,
      separationData.separation_method,
      separationData.separation_date,
      separationData.remarks,
      hospital_id
    ];

    const sepResult = await pool.query(sepQuery, sepValues);

    // Insert each inventory item
    for (const item of inventoryData) {
      const invQuery = `
        INSERT INTO blood_inventory
        (collection_id, donor_id, component_id, component_type, bag_number, volume_ml, 
         storage_location, storage_temperature, expiry_date, status, hospital_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      `;

      const invValues = [
        item.collection_id,
        item.donor_id,
        item.component_id,
        item.component_type,
        item.bag_number,
        item.volume_ml,
        item.storage_location,
        item.storage_temperature,
        item.expiry_date,
        item.status,
        hospital_id
      ];

      await pool.query(invQuery, invValues);
    }

    await pool.query("COMMIT");
    return res.json({ message: "Component separation and inventory saved." });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error(error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

//get all inventory components
export const getBloodComponentsFromInventory = async (req, res) => {
  try {
    const query = `SELECT * from blood_inventory WHERE status = 'Available'`;
    const result = await pool.query(query);
    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Database Error during blood components:", error);
    res.status(500).json({
      success: false,
      error: "Internal Server Error: Could not process blood request.",
    });
  }
};

//raise blood request
export const createBloodRequest = async (req, res) => {
  const {
    hospital_id,
    patient_id,
    doctor_id,
    requested_by_staff_id,
    blood_group_required,
    component_type,
    units_required,
    priority,
    clinical_reason,
    remarks,
    status,
  } = req.body;

  if (
    !patient_id ||
    !blood_group_required ||
    !component_type ||
    !units_required ||
    !priority
  ) {
    return res.status(400).json({
      success: false,
      error:
        "Missing required request fields: patient_id, blood_group_required, component_type, units_required, and priority are mandatory.",
    });
  }

  try {
    const pendingCheckSql = `
            SELECT request_id
            FROM blood_requests
            WHERE patient_id = $1
            AND hospital_id = $2
            AND status IN ('Pending', 'Crossmatch')
            LIMIT 1;
        `;
    const pendingRequest = await pool.query(pendingCheckSql, [patient_id, hospital_id]);

    if (pendingRequest.rows.length > 0) {
      return res.status(409).json({
        // 409 Conflict status code is appropriate here
        success: false,
        error: `Patient ID ${patient_id} already has an active request (ID: ${pendingRequest.request_id}). Please resolve the current request before submitting a new one.`,
      });
    }

    const insertSql = `
            INSERT INTO blood_requests (
                patient_id,
                doctor_id,
                requested_by_staff_id,
                blood_group_required,
                component_type,
                units_required,
                priority,
                clinical_reason,
                remarks,
                status,
                hospital_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING request_id, request_date, status;
        `;

    const params = [
      patient_id,
      doctor_id || null,
      requested_by_staff_id || null,
      blood_group_required,
      component_type,
      units_required,
      priority,
      clinical_reason || null,
      remarks || null,
      status || "Pending",
      hospital_id
    ];

    const result = await pool.query(insertSql, params);

    res.status(201).json({
      success: true,
      message: "Blood request created successfully.",
      data: result.rows,
    });
  } catch (error) {
    console.error("Database Error during blood request insertion:", error);
    res.status(500).json({
      success: false,
      error: "Internal Server Error: Could not process blood request.",
    });
  }
};

//get blood requests
export const getBloodRequests = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
      SELECT 
        br.request_id,
        br.patient_id,
        c.casesheet_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        br.doctor_id,
        CONCAT(doc.first_name, ' ', doc.last_name) AS doctor_name,
        br.requested_by_staff_id,
        CONCAT(staff.first_name, ' ', staff.last_name) AS requested_by,
        br.blood_group_required,
        br.component_type,
        br.units_required,
        br.priority,
        br.clinical_reason,
        br.status,
        br.test_results,
        br.remarks,
        to_char(br.created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD HH24:MI:SS') AS created_at,
        to_char(br.updated_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD HH24:MI:SS') AS updated_at
      FROM blood_requests br
      LEFT JOIN patients p ON br.patient_id = p.patient_id
      JOIN casesheets c 
        ON c.patient_id = p.patient_id 
      AND c.status = 'open'
      LEFT JOIN employees doc ON br.doctor_id = doc.employee_id
      LEFT JOIN employees staff ON br.requested_by_staff_id = staff.employee_id
      WHERE br.hospital_id = $1
      ORDER BY br.created_at DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    // Send success response
    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching blood requests:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error: Unable to retrieve blood requests",
      error: error.message,
    });
  }
};

//add crossmatch results
// UPDATE blood request with test results & status
export const addCrossmatchTestResults = async (req, res) => {
  const { request_id } = req.params;
  const { hospital_id } = req.query;
  const { tests: test_results } = req.body;

  try {
    const query = `
      UPDATE blood_requests
      SET test_results = $1,
          updated_at = NOW()
      WHERE request_id = $2
          AND hospital_id = $3
      RETURNING *;
    `;

    const values = [test_results, request_id, hospital_id];

    const result = await pool.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Request not found" });
    }

    return res.status(200).json({
      message: "Crossmatch results updated",
      data: result.rows[0],
    });
  } catch (err) {
    return res
      .status(500)
      .json({ error: "Server error", details: err.message });
  }
};

//function to update status in blood_requests, inventory and add Issue details into blood_issue table
export const updateStatusAndIssue = async (req, res) => {
  const { hospital_id } = req.query;
  const {
    inventory_id,
    issued_by_staff_id,
    new_status,
    patient_id,
    remarks,
    request_id,
    casesheet_id,
    component_type,
  } = req.body;

  if (!new_status || !request_id) {
    return res.status(400).json({ error: "new_status and request_id are required" });
  }

  try {
    await pool.query("BEGIN");

    // If new_status is Issued but no inventory_id → Block issuing
    if (new_status === "Issued" && !inventory_id) {
      return res.status(400).json({
        error: "Add crossmatching results to issue",
      });
    }

    // If NOT Issue → Just update status in blood_requests
    if (new_status !== "Issued") {
      await pool.query(
        `UPDATE blood_requests SET status = $1, updated_at = NOW() WHERE request_id = $2 AND hospital_id = $3`,
        [new_status, request_id, hospital_id],
      );

      await pool.query("COMMIT");
      return res.json({ message: "Status updated successfully" });
    }

    // If Issued → Insert into blood_issue
    await pool.query(
      `
      INSERT INTO blood_issue 
        (request_id, inventory_id, patient_id, issued_by_staff_id, remarks, hospital_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [request_id, inventory_id, patient_id, issued_by_staff_id, remarks, hospital_id],
    );

    // Update blood_requests status
    await pool.query(
      `UPDATE blood_requests SET status = 'Issued' WHERE request_id = $1 AND hospital_id = $2`,
      [request_id, hospital_id],
    );

    // Update inventory to Issued
    await pool.query(
      `UPDATE blood_inventory SET status = 'Issued', updated_at = NOW() WHERE inventory_id = $1 AND hospital_id = $2`,
      [inventory_id, hospital_id],
    );

    //inserting into services consumed table for billing
    //1. get service_id, price, currency from service_item_mapping table
    const serviceItemMapQuery = `
      SELECT service_id, price, currency 
      FROM service_item_mapping
      WHERE service_type = 'blood' AND service_name = $1 AND hospital_id = $2`;

    const componentTypeResult = await pool.query(serviceItemMapQuery, [
      component_type, hospital_id
    ]);

    const { service_id, price, currency } = componentTypeResult.rows[0];

    await pool.query(
      `
        INSERT INTO service_consumed (
          service_id,
          patient_id,
          casesheet_id,
          price,
          currency,
          hospital_id
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
      [service_id, patient_id, casesheet_id, price, currency, hospital_id],
    );

    await pool.query("COMMIT");

    if (new_status !== "Issued") {
      res.json({ message: "Status Updated successfully" });
    } else {
      res.json({ message: "Blood issued successfully" });
    }
  } catch (error) {
    console.error("Error fetching blood requests:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error: Unable to update blood requests",
      error: error.message,
    });
  }
};

//get components stats from inventory
// Get Blood Inventory Count by Component Type
export const getInventoryStats = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
  WITH inv AS (
    SELECT component_type, COUNT(*) AS total
    FROM blood_inventory
    WHERE hospital_id = $1
    GROUP BY component_type
  )
  SELECT 
    json_agg(inv) AS components,
    (SELECT SUM(total) FROM inv) AS overall_total
  FROM inv;
`;

    const result = await pool.query(query, [hospital_id]);
    // console.log(result.rows[0].components);

    // Format for Pie Chart
    const formatted = result.rows.map((row) => ({
      label: row.component_type,
      value: Number(row.total),
    }));

    return res.status(200).json({
      success: true,
      data: result.rows[0].components || [],
      total: result.rows[0].overall_total || 0,
    });
  } catch (error) {
    console.error("Inventory stats error:", error.message);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

//get blood donation sats
export const getBloodDonationStats = async (req, res) => {
  try {
    const { month, year, hospital_id } = req.query;

    // Base query
    let query = `
      SELECT 
        blood_group,
        COUNT(*) AS total
      FROM donor_master
    `;

    const params = [hospital_id];
    query += ` WHERE hospital_id = $1 `;

    // Add filters dynamically
    if (year && month) {
      params.push(year, month);
      query += ` AND EXTRACT(YEAR FROM created_at) = $2
                AND EXTRACT(MONTH FROM created_at) = $3 `;
    } else if (year) {
      params.push(year);
      query += ` AND EXTRACT(YEAR FROM created_at) = $2 `;
    } else if (month) {
      params.push(month);
      query += ` AND EXTRACT(MONTH FROM created_at) = $2 `;
    }

    query += ` GROUP BY blood_group ORDER BY blood_group;`;

    const result = await pool.query(query, params);
    // console.log(result.rows);

    // Format like chart dataset example
    const formatted = {};

    result.rows.forEach((r) => {
      formatted[r.blood_group] = Number(r.total);
    });

    //month string(December)
    const monthStr = new Date().toLocaleString("default", { month: "long" });

    // Label to use in chart (x-axis)
    const label =
      month && year
        ? `${year}-${monthStr}`
        : year
          ? `${year}`
          : month
            ? `Month-${monthStr}`
            : "All Time";

    return res.status(200).json({
      success: true,
      data: {
        ...formatted,
        label, // ← x-axis name for bar chart
      },
    });
  } catch (error) {
    console.error("Stats error:", error);
    res.status(500).json({ success: false, message: "Server Error" });
  }
};

// Get Full Blood Inventory with Blood Group (for expiry tracking etc.)
export const getBloodInventory = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
      SELECT 
          bi.inventory_id,
          bi.donor_id,
          dm.blood_group,
          dm.full_name,
          bi.collection_id,
          bi.component_type,
          bi.component_id,
          bi.bag_number,
          bi.volume_ml,
          bi.expiry_date,
          bi.storage_location,
          bi.storage_temperature,
          bi.status,
          bi.created_at,
          bi.updated_at
      FROM blood_inventory bi
      JOIN donor_master dm ON dm.donor_id = bi.donor_id
      WHERE bi.hospital_id = $1
      ORDER BY bi.inventory_id DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    return res.status(200).json({
      success: true,
      count: result.rowCount,
      data: result.rows,
    });
  } catch (error) {
    console.error("Inventory Fetch Error:", error.message);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

//get blood component from inventory based on request blood_group and component type(using in blood-request crossmatching)
export const getMatchingComponents = async (req, res) => {
  try {
    const { blood_group_required, component_type, hospital_id } = req.query;

    const query = `
      SELECT 
        bi.inventory_id,
        bi.component_id,
        bi.component_type,
        bi.bag_number,
        bi.volume_ml,
        bi.expiry_date,
        bi.status,
        dm.donor_id,
        dm.blood_group
      FROM blood_inventory bi
      JOIN donor_master dm 
        ON dm.donor_id = bi.donor_id
      WHERE dm.blood_group = $1
        AND bi.component_type = $2
        AND bi.hospital_id = $3
        AND bi.status = 'Available'
        AND (bi.expiry_date IS NULL OR bi.expiry_date >= CURRENT_DATE)
      ORDER BY bi.expiry_date ASC NULLS LAST
    `;

    const values = [blood_group_required, component_type, hospital_id];

    const { rows } = await pool.query(query, values);

    return res.status(200).json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching blood components:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
