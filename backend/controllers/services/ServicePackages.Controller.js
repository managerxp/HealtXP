import pool from "../../config/database.js";

//create package
export const createServicePackage = async (req, res) => {
  const {
    package_code,
    package_name,
    description,
    total_cost,
    valid_from,
    valid_to,
    is_active = true,
    created_by,
  } = req.body;

  if (!package_code || !package_name) {
    return res
      .status(400)
      .json({ error: "package_code and package_name are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check duplicate package_code
    const duplicateCheck = await client.query(
      `SELECT 1 FROM service_package_master WHERE package_code = $1`,
      [package_code]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Package code already exists" });
    }

    const insertQuery = `
      INSERT INTO service_package_master
      (
        package_code,
        package_name,
        description,
        total_cost,
        valid_from,
        valid_to,
        is_active,
        created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *;
    `;

    const values = [
      package_code,
      package_name,
      description,
      total_cost,
      valid_from,
      valid_to,
      is_active,
      created_by,
    ];

    const result = await client.query(insertQuery, values);

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Service package created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

//get all packages
export const getAllServicePackages = async (req, res) => {
  try {
    const query = `
      SELECT
        package_id,
        package_code,
        package_name,
        description,
        total_cost,
        valid_from,
        valid_to,
        is_active,
        created_by,
        created_at,
        updated_at
      FROM service_package_master
      ORDER BY created_at DESC;
    `;

    const result = await pool.query(query);

    return res.status(200).json({
      packages: result.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

//put packages
export const updateServicePackage = async (req, res) => {
  const { package_id } = req.params;

  const {
    package_code,
    package_name,
    description,
    total_cost,
    valid_from,
    valid_to,
    is_active,
  } = req.body;

  if (!package_id) {
    return res.status(400).json({ error: "package_id is required" });
  }

  if (!package_code || !package_name) {
    return res
      .status(400)
      .json({ error: "package_code and package_name are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check if package exists
    const existingPackage = await client.query(
      `SELECT 1 FROM service_package_master WHERE package_id = $1`,
      [package_id]
    );

    if (existingPackage.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Package not found" });
    }

    // check duplicate package_code (excluding current package)
    const duplicateCheck = await client.query(
      `
      SELECT 1 
      FROM service_package_master 
      WHERE package_code = $1 AND package_id <> $2
      `,
      [package_code, package_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Package code already exists" });
    }

    const updateQuery = `
      UPDATE service_package_master
      SET
        package_code = $1,
        package_name = $2,
        description = $3,
        total_cost = $4,
        valid_from = $5,
        valid_to = $6,
        is_active = $7,
        updated_at = CURRENT_TIMESTAMP
      WHERE package_id = $8
      RETURNING *;
    `;

    const values = [
      package_code,
      package_name,
      description,
      total_cost,
      valid_from,
      valid_to,
      is_active,
      package_id,
    ];

    const result = await client.query(updateQuery, values);

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Service package updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

//map service to package
export const mapServicesToPackage = async (req, res) => {
  const { package_id, services } = req.body;

  if (!package_id || !Array.isArray(services) || services.length === 0) {
    return res
      .status(400)
      .json({ error: "package_id and services are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check if package exists
    const pkgCheck = await client.query(
      `SELECT 1 FROM service_package_master WHERE package_id = $1`,
      [package_id]
    );

    if (pkgCheck.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Package not found" });
    }

    for (const service of services) {
      const {
        service_id,
        quantity = 1,
        price_override,
        is_mandatory = true,
        patient_type,
      } = service;

      // check duplicate service mapping
      const duplicateCheck = await client.query(
        `
        SELECT 1 
        FROM service_package_items
        WHERE package_id = $1 AND service_id = $2
        `,
        [package_id, service_id]
      );

      if (duplicateCheck.rowCount > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          error: `Service ${service_id} already mapped to this package`,
        });
      }

      await client.query(
        `
        INSERT INTO service_package_items
        (
          package_id,
          service_id,
          quantity,
          price_override,
          is_mandatory,
          patient_type
        )
        VALUES ($1,$2,$3,$4,$5,$6)
        `,
        [
          package_id,
          service_id,
          quantity,
          price_override,
          is_mandatory,
          patient_type,
        ]
      );
    }

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Services mapped to package successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

//get pakages along with their servies
export const getPackageWithServicesById = async (req, res) => {
  const { package_id } = req.params;

  if (!package_id) {
    return res.status(400).json({ error: "package_id is required" });
  }

  try {
    // get package details
    const packageResult = await pool.query(
      `
      SELECT
        package_id,
        package_code,
        package_name,
        description,
        total_cost,
        valid_from,
        valid_to,
        is_active,
        created_by,
        created_at,
        updated_at
      FROM service_package_master
      WHERE package_id = $1
      `,
      [package_id]
    );

    if (packageResult.rowCount === 0) {
      return res.status(404).json({ error: "Package not found" });
    }

    // get package items
    const itemsResult = await pool.query(
      `
      SELECT
    spi.package_id,
    spi.service_id,
    sm.service_code,
    sm.service_name,
    spi.patient_type,
    spi.quantity,
    spi.price_override,
    spi.is_mandatory,
    scm.rate AS base_price
  FROM service_package_items spi
  JOIN service_master sm
    ON sm.service_id = spi.service_id
  LEFT JOIN service_charge_master scm
    ON scm.service_id = spi.service_id
  AND scm.patient_type = spi.patient_type
  AND scm.is_active = TRUE
  AND CURRENT_DATE BETWEEN scm.effective_from
                        AND COALESCE(scm.effective_to, CURRENT_DATE)
  WHERE spi.package_id = $1
  ORDER BY sm.service_name;
      `,
      [package_id]
    );

    return res.status(200).json({
      package: packageResult.rows[0],
      services: itemsResult.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

//delete service from a package
export const deleteServiceFromPackage = async (req, res) => {
  const { package_id, service_id, patient_type } = req.query;
  if (!package_id || !service_id || !patient_type) {
    return res
      .status(400)
      .json({ error: "package_id, service_id and patient_type are required" });
  }

  try {
    const result = await pool.query(
      `
      DELETE FROM service_package_items
      WHERE package_id = $1
        AND service_id = $2
        AND patient_type = $3
      RETURNING *;
      `,
      [package_id, service_id, patient_type]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: "Service not found in this package for given patient type",
      });
    }

    return res.status(200).json({
      message: "Service removed from package successfully",
      deletedService: result.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
