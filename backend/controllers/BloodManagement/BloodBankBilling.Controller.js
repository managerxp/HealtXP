import pool from "../../config/database.js";

export const createPrice = async (req, res) => {
  const { component_type, price_per_unit, hospital_id } = req.body;

  // Validation: Check for missing fields
  if (!component_type || price_per_unit === undefined) {
    return res
      .status(400)
      .json({ error: "component_type and price_per_unit are required." });
  }

  // Validation: Check if price is a positive number
  if (isNaN(price_per_unit) || price_per_unit < 0) {
    return res
      .status(400)
      .json({ error: "Price must be a valid positive number." });
  }

  try {
    await pool.query("BEGIN");
    // Validation: Check for existing component (Business Logic)
    const existing = await pool.query(
      "SELECT price_id FROM blood_component_price_master WHERE component_type = $1 AND hospital_id = $2",
      [component_type.toUpperCase(), hospital_id],
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: `Price for ${component_type} already exists. Use update instead.`,
      });
    }

    const result = await pool.query(
      "INSERT INTO blood_component_price_master (component_type, price_per_unit, hospital_id) VALUES ($1, $2, $3) RETURNING *",
      [component_type.toUpperCase(), price_per_unit, hospital_id],
    );

    const serviceItemMapQuery = `
      INSERT INTO service_item_mapping 
        (service_name, service_type, service_ref_id, price, currency, is_active, hospital_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      component_type,
      "blood",
      parseInt(result.rows[0].price_id),
      parseFloat(price_per_unit),
      "INR",
      true,
      hospital_id,
    ];

    const ServiceResult = await pool.query(serviceItemMapQuery, values);

    await pool.query("COMMIT");
    res.status(201).json(result.rows[0]);
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const updatePrice = async (req, res) => {
  const { id } = req.params;
  const { price_per_unit, is_active } = req.body;

  try {
    const result = await pool.query(
      `UPDATE blood_component_price_master 
             SET price_per_unit = COALESCE($1, price_per_unit), 
                 is_active = COALESCE($2, is_active)
             WHERE price_id = $3 RETURNING *`,
      [price_per_unit, is_active, id],
    );

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ error: "Component price record not found." });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const getPrices = async (req, res) => {
  const { hospital_id } = req.query; // Get hospital_id from query parameters
  try {
    const result = await pool.query(
      "SELECT * FROM blood_component_price_master WHERE hospital_id = $1 ORDER BY component_type ASC",
      [hospital_id],
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
};

export const deletePrice = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      "DELETE FROM blood_component_price_master WHERE price_id = $1 RETURNING *",
      [id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Record not found." });
    }
    res.json({ message: "Price record deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: "Internal Server Error" });
  }
};

//getting inventory and price details for billing
// GET available inventory (not expired) + price master
export const getAvailableInventoryAndPrices = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const { component_type } = req.query;

    //1 Get Available Inventory
    let inventoryQuery = `
      SELECT 
        bi.inventory_id,
        bi.component_type,
        dm.blood_group,
        bi.volume_ml,
       TO_CHAR(bi.expiry_date, 'YYYY-MM-DD') AS expiry_date,
        bi.status
      FROM blood_inventory bi
      JOIN donor_master dm 
        ON bi.donor_id = dm.donor_id
      WHERE 
        bi.status = 'Available'
        AND bi.expiry_date >= CURRENT_DATE
        AND bi.hospital_id = $1
    `;

    const values = [hospital_id];

    if (component_type) {
      inventoryQuery += ` AND bi.component_type = $2`;
      values.push(component_type);
    }

    inventoryQuery += ` ORDER BY bi.expiry_date ASC`;

    const inventoryResult = await pool.query(inventoryQuery, values);

    // 2 Get Price Master
    const priceResult = await pool.query(`
      SELECT component_type, price_per_unit
      FROM blood_component_price_master
      WHERE is_active = TRUE
         AND hospital_id = $1
    `,  [hospital_id]);

    const priceMaster = {};
    priceResult.rows.forEach((row) => {
      priceMaster[row.component_type] = Number(row.price_per_unit);
    });

    // 3 Response
    return res.status(200).json({
      inventory: inventoryResult.rows,
      priceMaster,
    });
  } catch (error) {
    console.error("Error fetching inventory & prices:", error);
    return res.status(500).json({
      message: "Failed to fetch inventory and prices",
    });
  }
};

// ISSUE BLOOD + CREATE CUSTOMER + CREATE BILL
export const issueOutsiderBloodAndCreateBill = async (req, res) => {
  if (!req.body?.customer || !Array.isArray(req.body?.items)) return res.status(400).json({ success: false, message: 'customer and items are required' });
  try {
    const {
      hospital_id,
      billNo,
      customer,
      items,
      total,
      paymentMethod,
      issued_by_staff_id,
    } = req.body;

    await pool.query("BEGIN");

    //Create Customer
    const customerInsert = await pool.query(
      `
      INSERT INTO blood_customers
        (full_name, gender, age, mobile_number, address, hospital_id)
      VALUES ($1,$2,$3,$4,$5, $6)
      RETURNING customer_id
      `,
      [
        customer.name,
        customer.gender,
        customer.age,
        customer.phone,
        customer.address,
        hospital_id
      ],
    );

    const customer_id = customerInsert.rows[0].customer_id;

    //Create Billing Master
    const billInsert = await pool.query(
      `
      INSERT INTO blood_billing_master
        (bill_number, customer_id, total_amount, final_amount, payment_method, hospital_id, payment_status)
      VALUES ($1,$2,$3,$4,$5,$6,'Paid')
      RETURNING bill_id
      `,
      [billNo, customer_id, total, total, paymentMethod, hospital_id],
    );

    const bill_id = billInsert.rows[0].bill_id;

    //Loop Items → Create blood_issue + Update Inventory
    for (const item of items) {
      // create issue
      await pool.query(
        `
        INSERT INTO blood_issue
          (inventory_id, customer_id, issue_source, issued_by_staff_id, hospital_id)
        VALUES ($1,$2,'OUTSIDER',$3, $4)
        `,
        [item.inventory_id, customer_id, issued_by_staff_id, hospital_id],
      );

      // update inventory status
      await pool.query(
        `
        UPDATE blood_inventory
        SET status='Issued',
            updated_at = CURRENT_TIMESTAMP
        WHERE inventory_id=$1
           AND hospital_id = $2
        `,
        [item.inventory_id, hospital_id],
      );
    }

    await pool.query("COMMIT");

    return res.status(201).json({
      message: "Blood issued and billing created successfully",
      bill_id,
      customer_id,
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error issuing outsider blood:", error);
    return res.status(500).json({
      message: "Failed to issue blood and create bill",
    });
  }
};

export const getBloodBillingDetails = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const { rows } = await pool.query(`
      SELECT 
        bb.bill_id,
        bb.bill_number,
        bb.total_amount,
        bb.final_amount,
        bb.payment_method,
        bb.payment_status,
        bb.created_at AS bill_date,

        -- Customer details
        bc.customer_id,
        bc.full_name AS customer_name,
        bc.mobile_number,
        bc.gender,
        bc.age,

        -- Issue details (ONLY OUTSIDER)
        bi.issue_id,
        bi.issue_date,
        bi.remarks,

        -- Inventory details
        inv.inventory_id,
        inv.component_type,
        inv.component_id,
        inv.bag_number,
        inv.volume_ml,
        inv.expiry_date,
        inv.status AS inventory_status

      FROM blood_billing_master bb

      INNER JOIN blood_customers bc
        ON bc.customer_id = bb.customer_id
       AND bc.hospital_id = bb.hospital_id

      LEFT JOIN blood_issue bi
        ON bi.customer_id = bb.customer_id
       AND bi.issue_source = 'OUTSIDER'
       AND bi.hospital_id = bb.hospital_id

      LEFT JOIN blood_inventory inv
        ON inv.inventory_id = bi.inventory_id
       AND inv.hospital_id = bb.hospital_id

      WHERE bb.hospital_id = $1

      ORDER BY bb.bill_id DESC;
    `, [hospital_id]);

    return res.status(200).json({
      success: true,
      count: rows.length,
      data: rows,
    });
  } catch (err) {
    console.error("Error fetching blood billing details:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch blood billing details",
    });
  }
};
