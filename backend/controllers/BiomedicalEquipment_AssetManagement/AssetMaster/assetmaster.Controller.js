import pool from "../../../config/database.js";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";


export const getAssetsforAMC = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || "";
        const offset = (page - 1) * limit;

        const dataQuery = `
            SELECT 
                asset_id,
                asset_code,
                asset_name,
                serial_number,
                model,
                brand,
                asset_status
            FROM asset_master
            WHERE hospital_id = $1
              AND asset_status = 'Active'
              AND is_under_amc IS FALSE
              AND (
                asset_code ILIKE $2
                OR asset_name ILIKE $2
                OR serial_number ILIKE $2
                OR model ILIKE $2
              )
            ORDER BY asset_code
            LIMIT $3 OFFSET $4
        `;

        const countQuery = `
            SELECT COUNT(*) AS total
            FROM asset_master
            WHERE hospital_id = $1
              AND asset_status = 'Active'
              AND is_under_amc IS FALSE
              AND (
                asset_code ILIKE $2
                OR asset_name ILIKE $2
                OR serial_number ILIKE $2
                OR model ILIKE $2
              )
        `;

        const [dataResult, countResult] = await Promise.all([
            pool.query(dataQuery, [hospital_id, `%${search}%`, limit, offset]),
            pool.query(countQuery, [hospital_id, `%${search}%`])
        ]);

        return res.status(200).json({
            success: true,
            data: dataResult.rows,
            total: Number(countResult.rows[0].total),
            page,
            limit
        });

    } catch (error) {
        console.error("Error fetching assets for AMC:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

export const getAssetsforAMCEdit = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const search = req.query.search || "";
        const contract_id = req.query.contract_id
            ? parseInt(req.query.contract_id)
            : null;
        const offset = (page - 1) * limit;

        let dataResult, countResult;

        if (contract_id) {
            // Return assets that are free OR currently under this contract
            const dataQuery = `
                SELECT
                    asset_id,
                    asset_code,
                    asset_name,
                    serial_number,
                    model,
                    brand,
                    asset_status
                FROM asset_master
                WHERE hospital_id = $1
                  AND asset_status = 'Active'
                  AND (
                    COALESCE(is_under_amc, FALSE) = FALSE
                    OR current_amc_contract_id = $5
                  )
                  AND (
                    asset_code ILIKE $2
                    OR asset_name ILIKE $2
                    OR serial_number ILIKE $2
                    OR model ILIKE $2
                  )
                ORDER BY asset_code
                LIMIT $3 OFFSET $4
            `;

            const countQuery = `
                SELECT COUNT(*) AS total
                FROM asset_master
                WHERE hospital_id = $1
                  AND asset_status = 'Active'
                  AND (
                    COALESCE(is_under_amc, FALSE) = FALSE
                    OR current_amc_contract_id = $3
                  )
                  AND (
                    asset_code ILIKE $2
                    OR asset_name ILIKE $2
                    OR serial_number ILIKE $2
                    OR model ILIKE $2
                  )
            `;

            [dataResult, countResult] = await Promise.all([
                pool.query(dataQuery, [
                    hospital_id,
                    `%${search}%`,
                    limit,
                    offset,
                    contract_id
                ]),
                pool.query(countQuery, [
                    hospital_id,
                    `%${search}%`,
                    contract_id
                ])
            ]);
        } else {
            const dataQuery = `
                SELECT
                    asset_id,
                    asset_code,
                    asset_name,
                    serial_number,
                    model,
                    brand,
                    asset_status
                FROM asset_master
                WHERE hospital_id = $1
                  AND asset_status = 'Active'
                  AND (
                    asset_code ILIKE $2
                    OR asset_name ILIKE $2
                    OR serial_number ILIKE $2
                    OR model ILIKE $2
                  )
                ORDER BY asset_code
                LIMIT $3 OFFSET $4
            `;

            const countQuery = `
                SELECT COUNT(*) AS total
                FROM asset_master
                WHERE hospital_id = $1
                  AND asset_status = 'Active'
                  AND (
                    asset_code ILIKE $2
                    OR asset_name ILIKE $2
                    OR serial_number ILIKE $2
                    OR model ILIKE $2
                  )
            `;

            [dataResult, countResult] = await Promise.all([
                pool.query(dataQuery, [
                    hospital_id,
                    `%${search}%`,
                    limit,
                    offset
                ]),
                pool.query(countQuery, [
                    hospital_id,
                    `%${search}%`
                ])
            ]);
        }

        return res.status(200).json({
            success: true,
            data: dataResult.rows,
            total: Number(countResult.rows[0].total),
            page,
            limit
        });

    } catch (error) {
        console.error("Error fetching assets for AMC edit:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

export const getAllAssets = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
      //  console.log("Hospital ID:", hospital_id);
        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                error: "Hospital authentication required"
            });
        }

        const result = await pool.query(
            `
            SELECT 
                am.*,

                im.item_id AS asset_item_id,

                ac.category_id,
                ac.category_name,

                isc.subcategory_id,
                isc.subcategory_name,

                sm.vendor_id,
                sm.vendor_name,

                CONCAT(e1.first_name, ' ', e1.last_name) AS created_by_name,
                CONCAT(e2.first_name, ' ', e2.last_name) AS updated_by_name,

                al.asset_location_id,
                al.location_level,
                al.assigned_date,

                b.building_id,
                b.building_name,

                f.floor_id,
                f.floor_name,
                f.floor_code,

                w.ward_id,
                w.ward_name,
                w.ward_code,

                r.room_id,
                r.room_name

            FROM asset_master am

            LEFT JOIN items_master im
                ON im.item_id = am.asset_item_id
               AND im.hospital_id = am.hospital_id

            INNER JOIN items_category_master ac
                ON ac.category_id = im.category_id
               AND ac.hospital_id = am.hospital_id

            INNER JOIN items_subcategory_master isc
                ON isc.subcategory_id = im.subcategory_id
              

            LEFT JOIN vendor_master sm
                ON sm.vendor_id = am.vendor_id
               AND sm.hospital_id = am.hospital_id

            LEFT JOIN employees e1
                ON e1.employee_id = am.created_by

            LEFT JOIN employees e2
                ON e2.employee_id = am.updated_by

            LEFT JOIN asset_location al
                ON am.asset_id = al.asset_id
               AND al.hospital_id = am.hospital_id
               AND al.is_active = TRUE

            LEFT JOIN buildings b
                ON b.building_id = al.building_id
               AND b.hospital_id = am.hospital_id

            LEFT JOIN floors f
                ON f.floor_id = al.floor_id

            LEFT JOIN wards w
                ON w.ward_id = al.ward_id

            LEFT JOIN rooms r
                ON r.room_id = al.room_id

            WHERE am.hospital_id = $1

            ORDER BY am.asset_id DESC
            `,
            [hospital_id]
        );

        return res.status(200).json({
            success: true,
            total: result.rowCount,
            data: result.rows
        });

    } catch (err) {
        console.error("Error fetching assets:", err);
        return res.status(500).json({
            error: "Internal server error"
        });
    }
};

export const getAssetById = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { asset_id } = req.params;

        if (!hospital_id) {
            return res.status(401).json({
                msg: "Hospital authentication required"
            });
        }

        const result = await pool.query(
            `
            SELECT *
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                msg: "Asset not found"
            });
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

export const addAsset = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            asset_code,
            asset_name,
            vendor_id,
            brand,
            model,
            serial_number,
            asset_description,
            purchase_date,
            installation_date,
            purchase_cost,
            invoice_number,
            purchase_order_number,
            warranty_start,
            warranty_end,
            amc_start,
            amc_end,
            cmc_start,
            cmc_end,
            asset_item_id
        } = req.body;

        const created_by = req.user?.id;

        if (!hospital_id)
            return res.status(401).json({ error: "Hospital authentication required" });

        // --- VALIDATIONS ---
        if (!asset_code || asset_code.trim() === "")
            return res.status(400).json({ error: "Asset Code is required" });

        if (!asset_name || asset_name.trim() === "")
            return res.status(400).json({ error: "Asset Name is required" });

        if (!vendor_id)
            return res.status(400).json({ error: "Vendor is required" });

        if (!model || model.trim() === "")
            return res.status(400).json({ error: "Model is mandatory" });

        if (!serial_number || serial_number.trim() === "")
            return res.status(400).json({ error: "Serial Number is mandatory" });

        if (!asset_item_id)
            return res.status(400).json({ error: "Asset Item is mandatory" });

        await client.query("BEGIN");

        // Duplicate asset code
        const dupCode = await client.query(
            `SELECT asset_id
             FROM asset_master
             WHERE asset_code = $1
               AND hospital_id = $2`,
            [asset_code.trim(), hospital_id]
        );

        if (dupCode.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Asset code already exists" });
        }

        // Duplicate serial number
        const dupSerial = await client.query(
            `SELECT asset_id
             FROM asset_master
             WHERE serial_number = $1
               AND hospital_id = $2`,
            [serial_number.trim(), hospital_id]
        );

        if (dupSerial.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Serial number already exists" });
        }

        // Vendor check
        const chkVendor = await client.query(
            `SELECT vendor_id
             FROM vendor_master
             WHERE vendor_id = $1
               AND hospital_id = $2`,
            [vendor_id, hospital_id]
        );

        if (chkVendor.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Invalid Vendor" });
        }

        // Procured item check
        const chkProcured = await client.query(
            `SELECT 1
             FROM item_stock
             WHERE item_id = $1
               AND hospital_id = $2
             LIMIT 1`,
            [asset_item_id, hospital_id]
        );

        if (chkProcured.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "This item has never been procured. Raise a GRN before registering as an asset."
            });
        }

        const insertQuery = `
            INSERT INTO asset_master (
                hospital_id,
                asset_code, asset_name, vendor_id,
                brand, model, serial_number, asset_description,
                purchase_date, installation_date, purchase_cost,
                invoice_number, purchase_order_number,
                warranty_start, warranty_end,
                amc_start, amc_end,
                cmc_start, cmc_end,
                created_by, asset_item_id
            )
            VALUES (
                $1,$2,$3,$4,
                $5,$6,$7,$8,
                $9,$10,$11,
                $12,$13,
                $14,$15,
                $16,$17,
                $18,$19,
                $20,$21
            )
            RETURNING *;
        `;

        const result = await client.query(insertQuery, [
            hospital_id,
            asset_code.trim(),
            asset_name.trim(),
            vendor_id,
            brand || null,
            model.trim(),
            serial_number.trim(),
            asset_description || null,
            purchase_date || null,
            installation_date || null,
            purchase_cost || null,
            invoice_number || null,
            purchase_order_number || null,
            warranty_start || null,
            warranty_end || null,
            amc_start || null,
            amc_end || null,
            cmc_start || null,
            cmc_end || null,
            created_by || null,
            asset_item_id
        ]);

        const newAsset = result.rows[0];

        const locRes = await client.query(
            `
            SELECT 
                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name,
                al.location_level,
                al.assigned_date
            FROM asset_location al
            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id
            WHERE al.asset_id = $1
              AND al.hospital_id = $2
            `,
            [newAsset.asset_id, hospital_id]
        );

        const loc = locRes.rows[0] || {};
        const qrId = uuidv4();

        const formatDate = (d) =>
            (!d ? "N/A" : new Date(d).toLocaleDateString("en-GB"));

        const qrText = `
ASSET INFORMATION
========================
QR ID: ${qrId}

ASSET DETAILS
------------------------
Code: ${newAsset.asset_code}
Name: ${newAsset.asset_name}
Brand: ${newAsset.brand || "N/A"}
Model: ${newAsset.model}
Serial: ${newAsset.serial_number}

PURCHASE & INSTALLATION
------------------------
Purchase Date: ${formatDate(newAsset.purchase_date)}
Installation Date: ${formatDate(newAsset.installation_date)}
Purchase Cost: ${newAsset.purchase_cost || "N/A"}
Invoice No: ${newAsset.invoice_number || "N/A"}

WARRANTY / CONTRACT
------------------------
Warranty: ${formatDate(newAsset.warranty_start)} → ${formatDate(newAsset.warranty_end)}
AMC: ${formatDate(newAsset.amc_start)} → ${formatDate(newAsset.amc_end)}
CMC: ${formatDate(newAsset.cmc_start)} → ${formatDate(newAsset.cmc_end)}

LOCATION DETAILS
-------------------------
Building: ${loc.building_name || "N/A"}
Floor: ${loc.floor_name || "N/A"}
Ward: ${loc.ward_name || "N/A"}
Room: ${loc.room_name || "N/A"}
Level: ${loc.location_level || "N/A"}
Assigned: ${loc.assigned_date ? formatDate(loc.assigned_date) : "N/A"}

SYSTEM INFO
------------------------
Asset ID: ${newAsset.asset_id}
Generated On: ${new Date().toLocaleString("en-GB")}
`.trim();

        const qrCodeURL = await QRCode.toDataURL(qrText, {
            errorCorrectionLevel: "H",
            margin: 1,
            width: 350
        });

        await client.query(
            `
            UPDATE asset_master
            SET qr_code_url = $2,
                updated_at = NOW(),
                updated_by = $3
            WHERE asset_id = $1
              AND hospital_id = $4
            `,
            [newAsset.asset_id, qrCodeURL, created_by || null, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Asset added successfully",
            asset_id: result.rows[0].asset_id
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error adding asset:", err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const updateAsset = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { asset_id } = req.params;

        const {
            asset_code,
            asset_name,
            vendor_id,
            brand,
            model,
            serial_number,
            asset_description,
            purchase_date,
            installation_date,
            purchase_cost,
            invoice_number,
            purchase_order_number,
            warranty_start,
            warranty_end,
            amc_start,
            amc_end,
            cmc_start,
            cmc_end,
            asset_status,
            current_status,
            asset_item_id
        } = req.body;

        const updated_by = req.user?.id;

        if (!hospital_id)
            return res.status(401).json({ error: "Hospital authentication required" });

        if (!asset_id)
            return res.status(400).json({ error: "Asset ID is required" });

        if (!asset_code || asset_code.trim() === "")
            return res.status(400).json({ error: "Asset Code is required" });

        if (!asset_name || asset_name.trim() === "")
            return res.status(400).json({ error: "Asset Name is required" });

        if (!vendor_id)
            return res.status(400).json({ error: "Vendor is required" });

        if (!model || model.trim() === "")
            return res.status(400).json({ error: "Model is mandatory" });

        if (!serial_number || serial_number.trim() === "")
            return res.status(400).json({ error: "Serial Number is mandatory" });

        if (!asset_item_id)
            return res.status(400).json({ error: "Asset Item is mandatory" });

        await client.query("BEGIN");

        const chkAsset = await client.query(
            `SELECT asset_id 
             FROM asset_master 
             WHERE asset_id = $1 AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (chkAsset.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Asset not found" });
        }

        const dupCode = await client.query(
            `SELECT asset_id 
             FROM asset_master
             WHERE asset_code = $1 
             AND asset_id <> $2
             AND hospital_id = $3`,
            [asset_code.trim(), asset_id, hospital_id]
        );

        if (dupCode.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Asset code already exists" });
        }

        const dupSerial = await client.query(
            `SELECT asset_id 
             FROM asset_master
             WHERE serial_number = $1 
             AND asset_id <> $2
             AND hospital_id = $3`,
            [serial_number.trim(), asset_id, hospital_id]
        );

        if (dupSerial.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Serial number already exists" });
        }

        const chkVendor = await client.query(
            `SELECT vendor_id 
             FROM vendor_master 
             WHERE vendor_id = $1 
             AND hospital_id = $2`,
            [vendor_id, hospital_id]
        );

        if (chkVendor.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Invalid Vendor" });
        }

        const updateQuery = `
            UPDATE asset_master SET
                asset_code = $1,
                asset_name = $2,
                vendor_id = $3,
                brand = $4,
                model = $5,
                serial_number = $6,
                asset_description = $7,
                purchase_date = $8,
                installation_date = $9,
                purchase_cost = $10,
                invoice_number = $11,
                purchase_order_number = $12,
                warranty_start = $13,
                warranty_end = $14,
                amc_start = $15,
                amc_end = $16,
                cmc_start = $17,
                cmc_end = $18,
                asset_status = $19,
                current_status = $20,
                updated_by = $21,
                updated_at = NOW(),
                asset_item_id = $22
            WHERE asset_id = $23
              AND hospital_id = $24
        `;

        await client.query(updateQuery, [
            asset_code.trim(),
            asset_name.trim(),
            vendor_id,
            brand || null,
            model.trim(),
            serial_number.trim(),
            asset_description || null,
            purchase_date || null,
            installation_date || null,
            purchase_cost || null,
            invoice_number || null,
            purchase_order_number || null,
            warranty_start || null,
            warranty_end || null,
            amc_start || null,
            amc_end || null,
            cmc_start || null,
            cmc_end || null,
            asset_status || "Active",
            current_status || "Available",
            updated_by || null,
            asset_item_id,
            asset_id,
            hospital_id
        ]);

        const fullRes = await client.query(
            `SELECT 
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.brand,
                am.model,
                am.serial_number,
                am.asset_description,
                am.purchase_date,
                am.installation_date,
                am.purchase_cost,
                am.invoice_number,
                am.warranty_start,
                am.warranty_end,
                am.amc_start,
                am.amc_end,
                am.cmc_start,
                am.cmc_end,
                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name,
                al.location_level,
                al.assigned_date
            FROM asset_master am
            LEFT JOIN asset_location al 
                ON al.asset_id = am.asset_id
               AND al.hospital_id = am.hospital_id
            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id
            WHERE am.asset_id = $1
              AND am.hospital_id = $2`,
            [asset_id, hospital_id]
        );

        const data = fullRes.rows[0];
        const formatDate = (d) => (!d ? "N/A" : new Date(d).toLocaleDateString("en-GB"));
        const qrId = uuidv4();

        const qrText = `
ASSET INFORMATION
========================
QR ID: ${qrId}
Code: ${data.asset_code}
Name: ${data.asset_name}
Brand: ${data.brand || "N/A"}
Model: ${data.model}
Serial: ${data.serial_number}
Purchase Date: ${formatDate(data.purchase_date)}
Installation Date: ${formatDate(data.installation_date)}
Purchase Cost: ${data.purchase_cost || "N/A"}
Invoice No: ${data.invoice_number || "N/A"}
Warranty: ${formatDate(data.warranty_start)} → ${formatDate(data.warranty_end)}
AMC: ${formatDate(data.amc_start)} → ${formatDate(data.amc_end)}
CMC: ${formatDate(data.cmc_start)} → ${formatDate(data.cmc_end)}
Building: ${data.building_name || "N/A"}
Floor: ${data.floor_name || "N/A"}
Ward: ${data.ward_name || "N/A"}
Room: ${data.room_name || "N/A"}
Level: ${data.location_level || "N/A"}
Assigned: ${data.assigned_date ? formatDate(data.assigned_date) : "N/A"}
Asset ID: ${data.asset_id}
Generated On: ${new Date().toLocaleString("en-GB")}
`.trim();

        const qrCodeURL = await QRCode.toDataURL(qrText, {
            errorCorrectionLevel: "H",
            margin: 1,
            width: 350
        });

        await client.query(
            `UPDATE asset_master
             SET qr_code_url = $2,
                 updated_at = NOW(),
                 updated_by = $3
             WHERE asset_id = $1
               AND hospital_id = $4`,
            [asset_id, qrCodeURL, updated_by, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Asset updated successfully"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error updating asset:", err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const deleteAsset = async (req, res) => {
    const { asset_id } = req.params;
    const hospital_id = req.user?.hospital_id;

    const client = await pool.connect();

    try {
        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        if (!asset_id) {
            return res.status(400).json({
                error: "Asset ID is required"
            });
        }

        await client.query("BEGIN");

        const chkAsset = await client.query(
            `SELECT asset_id
             FROM asset_master
             WHERE asset_id = $1
               AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (chkAsset.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Asset not found"
            });
        }

        await client.query(
            `DELETE FROM asset_location
             WHERE asset_id = $1
               AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        const result = await client.query(
            `DELETE FROM asset_master
             WHERE asset_id = $1
               AND hospital_id = $2
             RETURNING asset_id`,
            [asset_id, hospital_id]
        );

        if (result.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Asset not found during delete"
            });
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Asset and location deleted successfully",
            asset_id: result.rows[0].asset_id
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error deleting asset:", err);
        return res.status(500).json({
            error: "Internal server error"
        });
    } finally {
        client.release();
    }
};

export const getAssetLocation = async (req, res) => {
    const { asset_id } = req.params;
    const hospital_id = req.user?.hospital_id;

    try {
        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        if (!asset_id) {
            return res.status(400).json({
                error: "Asset ID is required"
            });
        }

        const chkAsset = await pool.query(
            `SELECT asset_id, asset_name, asset_code
             FROM asset_master
             WHERE asset_id = $1
               AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (chkAsset.rowCount === 0) {
            return res.status(404).json({
                success: false,
                error: "Asset not found in asset master",
            });
        }

        const query = `
            SELECT 
                al.asset_location_id,
                al.asset_id,
                al.location_level,
                al.assigned_date,
                al.is_active,

                b.building_id,
                b.building_name,

                f.floor_id,
                f.floor_name,
                f.floor_code,

                w.ward_id,
                w.ward_name,
                w.ward_code,

                r.room_id,
                r.room_name,

                CONCAT(e.first_name, ' ', e.last_name) AS created_by_name,
                al.created_at

            FROM asset_location al
            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id
            LEFT JOIN employees e ON e.employee_id = al.created_by

            WHERE al.asset_id = $1
              AND al.hospital_id = $2
              AND al.is_active = TRUE
        `;

        const result = await pool.query(query, [asset_id, hospital_id]);

        if (result.rowCount === 0) {
            return res.status(200).json({
                success: true,
                message: "Asset exists but no active location found",
                asset: chkAsset.rows[0],
                location: null
            });
        }

        return res.status(200).json({
            success: true,
            asset: chkAsset.rows[0],
            location: result.rows[0]
        });

    } catch (error) {
        console.error("Error fetching asset location:", error);
        return res.status(500).json({
            error: "Internal server error"
        });
    }
};

// export const assignAssetLocation = async (req, res) => {
//     const client = await pool.connect();

//     try {
//         const { asset_id } = req.params;

//         const {
//             building_id,
//             floor_id,
//             ward_id,
//             room_id,
//             location_level,
//             assigned_date,
//             created_by
//         } = req.body;

//         if (!asset_id)
//             return res.status(400).json({ error: "Asset ID is required in params" });

//         if (!building_id)
//             return res.status(400).json({ error: "Building is required" });

//         if (!location_level)
//             return res.status(400).json({ error: "Location level is required" });

//         if (!["BUILDING", "FLOOR", "WARD", "ROOM"].includes(location_level))
//             return res.status(400).json({ error: "Invalid location level" });


//         await client.query("BEGIN");

//         const chkAsset = await client.query(
//             `SELECT asset_id FROM asset_master WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (chkAsset.rowCount === 0) {
//             await client.query("ROLLBACK");
//             return res.status(400).json({ error: "Invalid Asset ID" });
//         }

//         const chkBuilding = await client.query(
//             `SELECT building_id FROM buildings WHERE building_id = $1`,
//             [building_id]
//         );

//         if (chkBuilding.rowCount === 0) {
//             await client.query("ROLLBACK");
//             return res.status(400).json({ error: "Invalid Building" });
//         }

//         if (location_level !== "BUILDING") {
//             if (!floor_id) {
//                 await client.query("ROLLBACK");
//                 return res.status(400).json({ error: "Floor is required" });
//             }

//             const chkFloor = await client.query(
//                 `SELECT floor_id FROM floors 
//                  WHERE floor_id = $1 AND building_id = $2`,
//                 [floor_id, building_id]
//             );

//             if (chkFloor.rowCount === 0) {
//                 await client.query("ROLLBACK");
//                 return res.status(400).json({ error: "Invalid Floor for this Building" });
//             }
//         }

//         if (location_level === "WARD" || location_level === "ROOM") {
//             if (ward_id) {
//                 const chkWard = await client.query(
//                     `SELECT ward_id FROM wards 
//                      WHERE ward_id = $1 AND floor_id = $2`,
//                     [ward_id, floor_id]
//                 );

//                 if (chkWard.rowCount === 0) {
//                     await client.query("ROLLBACK");
//                     return res.status(400).json({ error: "Invalid Ward for this Floor" });
//                 }
//             }
//         }

//         if (location_level === "ROOM") {
//             if (!room_id) {
//                 await client.query("ROLLBACK");
//                 return res.status(400).json({ error: "Room is required" });
//             }

//             const chkRoom = await client.query(
//                 `SELECT room_id FROM rooms WHERE room_id = $1`,
//                 [room_id]
//             );

//             if (chkRoom.rowCount === 0) {
//                 await client.query("ROLLBACK");
//                 return res.status(400).json({ error: "Invalid Room" });
//             }
//         }

//         const chkLocation = await client.query(
//             `SELECT asset_location_id 
//              FROM asset_location 
//              WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (chkLocation.rowCount > 0) {
//             await client.query(
//                 `UPDATE asset_location
//                  SET building_id = $2,
//                      floor_id = $3,
//                      ward_id = $4,
//                      room_id = $5,
//                      location_level = $6,
//                      assigned_date = $7,
//                      updated_by = $8,
//                      updated_at = NOW()
//                  WHERE asset_id = $1`,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     assigned_date || new Date(),
//                     created_by || null
//                 ]
//             );
//         } else {
//             await client.query(
//                 `INSERT INTO asset_location (
//                     asset_id,
//                     building_id,
//                     floor_id,
//                     ward_id,
//                     room_id,
//                     location_level,
//                     assigned_date,
//                     created_by
//                 )
//                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     assigned_date || new Date(),
//                     created_by || null
//                 ]
//             );
//         }

//         await client.query(
//             `UPDATE asset_master
//              SET current_status = 'Assigned',
//                  updated_by = $2,
//                  updated_at = NOW()
//              WHERE asset_id = $1`,
//             [asset_id, created_by || null]
//         );

//         await client.query("COMMIT");

//         return res.status(200).json({
//             success: true,
//             message: "Asset location saved and status updated to 'Assigned'"
//         });

//     } catch (err) {
//         await client.query("ROLLBACK");
//         console.error("Error assigning/updating asset location:", err);
//         return res.status(500).json({ error: "Internal server error" });
//     } finally {
//         client.release();
//     }
// };



// export const assignAssetLocation = async (req, res) => {
//     const client = await pool.connect();

//     try {
//         const { asset_id } = req.params;

//         const {
//             building_id,
//             floor_id,
//             ward_id,
//             room_id,
//             location_level,
//             assigned_date,
//             created_by
//         } = req.body;

//         if (!asset_id)
//             return res.status(400).json({ error: "Asset ID is required" });

//         if (!building_id)
//             return res.status(400).json({ error: "Building is required" });

//         if (!location_level)
//             return res.status(400).json({ error: "Location level is required" });

//         if (!["BUILDING", "FLOOR", "WARD", "ROOM"].includes(location_level))
//             return res.status(400).json({ error: "Invalid location level" });

//         await client.query("BEGIN");

//         // -------------------------------
//         // 1️⃣ Validate Asset Exists
//         // -------------------------------
//         const assetRes = await client.query(
//             `SELECT 
//                    am.*,

//                    im.item_name,
//                    im.category_id,
//                    im.subcategory_id,

//                    cat.category_name,
//                    sub.subcategory_name

//                FROM asset_master am

//                LEFT JOIN items_master im 
//                    ON im.item_id = am.asset_item_id

//                LEFT JOIN items_category_master cat
//                    ON cat.category_id = im.category_id

//                LEFT JOIN items_subcategory_master sub
//                    ON sub.subcategory_id = im.subcategory_id

//                WHERE am.asset_id = $1;
//                `,
//             [asset_id]
//         );

//         if (assetRes.rowCount === 0) {
//             await client.query("ROLLBACK");
//             return res.status(400).json({ error: "Invalid Asset ID" });
//         }

//         const asset = assetRes.rows[0];

//         // -------------------------------
//         // 2️⃣ Validate Building, Floor, Ward, Room
//         // -------------------------------
//         const chkBuilding = await client.query(
//             `SELECT building_name FROM buildings WHERE building_id = $1`,
//             [building_id]
//         );

//         if (chkBuilding.rowCount === 0)
//             return res.status(400).json({ error: "Invalid Building" });

//         let floorName = null,
//             wardName = null,
//             roomName = null;

//         if (location_level !== "BUILDING" && floor_id) {
//             const f = await client.query(
//                 `SELECT floor_name FROM floors WHERE floor_id = $1 AND building_id = $2`,
//                 [floor_id, building_id]
//             );
//             if (f.rowCount === 0)
//                 return res.status(400).json({ error: "Invalid Floor" });
//             floorName = f.rows[0].floor_name;
//         }

//         if ((location_level === "WARD" || location_level === "ROOM") && ward_id) {
//             const w = await client.query(
//                 `SELECT ward_name FROM wards WHERE ward_id = $1 AND floor_id = $2`,
//                 [ward_id, floor_id]
//             );
//             if (w.rowCount === 0)
//                 return res.status(400).json({ error: "Invalid Ward" });
//             wardName = w.rows[0].ward_name;
//         }

//         if (location_level === "ROOM" && room_id) {
//             const r = await client.query(
//                 `SELECT room_name FROM rooms WHERE room_id = $1`,
//                 [room_id]
//             );
//             if (r.rowCount === 0)
//                 return res.status(400).json({ error: "Invalid Room" });
//             roomName = r.rows[0].room_name;
//         }

//         const buildingName = chkBuilding.rows[0].building_name;

//         // -------------------------------
//         // 3️⃣ Insert / Update asset_location
//         // -------------------------------

//         const existsLocation = await client.query(
//             `SELECT asset_location_id FROM asset_location WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (existsLocation.rowCount > 0) {
//             // Update existing location
//             await client.query(
//                 `UPDATE asset_location
//                  SET building_id=$2, floor_id=$3, ward_id=$4, room_id=$5,
//                      location_level=$6, assigned_date=$7, updated_by=$8, updated_at=NOW()
//                  WHERE asset_id=$1`,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     assigned_date || new Date(),
//                     created_by,
//                 ]
//             );
//         } else {
//             // Insert new location row
//             await client.query(
//                 `INSERT INTO asset_location 
//                     (asset_id, building_id, floor_id, ward_id, room_id,
//                      location_level, assigned_date, created_by)
//                  VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     assigned_date || new Date(),
//                     created_by,
//                 ]
//             );
//         }

//         // -------------------------------
//         // 4️⃣ Generate QR Code Text
//         // -------------------------------
//         const qrId = uuidv4();
//         const now = new Date();
//         const dateStr = now.toLocaleDateString();
//         const timeStr = now.toLocaleTimeString();

//         const qrText = `
// ASSET INFORMATION
// ==============================
// QR ID: ${qrId}

// ASSET DETAILS
// ------------------------------
// Asset ID: ${asset.asset_id}
// Category: ${asset.category_name}
// Subcategory: ${asset.subcategory_name}
// Name: ${asset.asset_name}
// Code: ${asset.asset_code}
// Brand: ${asset.brand || "N/A"}
// Model: ${asset.model}
// Serial No: ${asset.serial_number}
// Description: ${asset.asset_description}

// LOCATION DETAILS
// ------------------------------
// Building: ${buildingName}
// Floor: ${floorName || "N/A"}
// Ward: ${wardName || "N/A"}
// Room: ${roomName || "N/A"}
// Level: ${location_level}
// Assigned: ${assigned_date || dateStr}

// WARRANTY & AMC
// ------------------------------
// Warranty: ${asset.warranty_start || "N/A"} → ${asset.warranty_end || "N/A"}
// AMC: ${asset.amc_start || "N/A"} → ${asset.amc_end || "N/A"}
// CMC: ${asset.cmc_start || "N/A"} → ${asset.cmc_end || "N/A"}

// META
// ------------------------------
// Generated On: ${now.toISOString()}
//         `.trim();

//         // -------------------------------
//         // 5️⃣ Generate QR Code Image
//         // -------------------------------
//         const qrCodeURL = await QRCode.toDataURL(qrText, {
//             errorCorrectionLevel: "H",
//             scale: 10,
//             margin: 2,
//             color: {
//                 dark: "#000000",
//                 light: "#FFFFFF"
//             }
//         });

//         // -------------------------------
//         // 6️⃣ Save QR code in asset_master
//         // -------------------------------
//         await client.query(
//             `UPDATE asset_master
//              SET qr_code_url=$2, updated_by=$3, updated_at=NOW()
//              WHERE asset_id=$1`,
//             [asset_id, qrCodeURL, created_by]
//         );

//         await client.query("COMMIT");

//         return res.json({
//             success: true,
//             message: "Asset location assigned + QR code generated",
//             asset_id,
//             qr_code_url: qrCodeURL
//         });

//     } catch (err) {
//         await client.query("ROLLBACK");
//         console.error("assignAssetLocation Error:", err);
//         return res.status(500).json({ error: "Internal server error", detail: err.message });
//     } finally {
//         client.release();
//     }
// };

export const assignAssetLocation = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { asset_id } = req.params;

        const {
            building_id,
            floor_id,
            ward_id,
            room_id,
            location_level,
            assigned_date
        } = req.body;
        const created_by = req.user?.id;

        if (!hospital_id)
            return res.status(401).json({ error: "Hospital authentication required" });

        if (!asset_id)
            return res.status(400).json({ error: "Asset ID is required" });

        if (!building_id)
            return res.status(400).json({ error: "Building is required" });

        if (!location_level)
            return res.status(400).json({ error: "Location level is required" });

        if (!["BUILDING", "FLOOR", "WARD", "ROOM"].includes(location_level))
            return res.status(400).json({ error: "Invalid location level" });

        await client.query("BEGIN");

        const assetRes = await client.query(
            `
            SELECT 
                am.*,
                im.item_name,
                im.category_id,
                im.subcategory_id,
                cat.category_name,
                sub.subcategory_name
            FROM asset_master am
            LEFT JOIN items_master im ON im.item_id = am.asset_item_id
            LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
            LEFT JOIN items_subcategory_master sub ON sub.subcategory_id = im.subcategory_id
            WHERE am.asset_id = $1
              AND am.hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (assetRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Invalid Asset ID" });
        }

        const chkBuilding = await client.query(
            `SELECT building_name FROM buildings 
             WHERE building_id = $1 AND hospital_id = $2`,
            [building_id, hospital_id]
        );

        if (chkBuilding.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Invalid Building" });
        }

        if (location_level !== "BUILDING" && floor_id) {
            const f = await client.query(
                `SELECT floor_name FROM floors 
                 WHERE floor_id = $1 AND building_id = $2`,
                [floor_id, building_id]
            );
            if (f.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Invalid Floor" });
            }
        }

        if ((location_level === "WARD" || location_level === "ROOM") && ward_id) {
            const w = await client.query(
                `SELECT ward_name FROM wards 
                 WHERE ward_id = $1 AND floor_id = $2`,
                [ward_id, floor_id]
            );
            if (w.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Invalid Ward" });
            }
        }

        if (location_level === "ROOM" && room_id) {
            const r = await client.query(
                `SELECT room_name FROM rooms WHERE room_id = $1`,
                [room_id]
            );
            if (r.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Invalid Room" });
            }
        }

        const existsLocation = await client.query(
            `SELECT asset_location_id
             FROM asset_location
             WHERE asset_id = $1
               AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (existsLocation.rowCount > 0) {
            await client.query(
                `
                UPDATE asset_location
                SET building_id=$2,
                    floor_id=$3,
                    ward_id=$4,
                    room_id=$5,
                    location_level=$6,
                    assigned_date=$7,
                    updated_by=$8,
                    updated_at=NOW()
                WHERE asset_id=$1
                  AND hospital_id=$9
                `,
                [
                    asset_id,
                    building_id,
                    floor_id || null,
                    ward_id || null,
                    room_id || null,
                    location_level,
                    assigned_date || new Date(),
                    created_by,
                    hospital_id
                ]
            );
        } else {
            await client.query(
                `
                INSERT INTO asset_location
                (hospital_id, asset_id, building_id, floor_id, ward_id, room_id,
                 location_level, assigned_date, created_by)
                VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
                `,
                [
                    hospital_id,
                    asset_id,
                    building_id,
                    floor_id || null,
                    ward_id || null,
                    room_id || null,
                    location_level,
                    assigned_date || new Date(),
                    created_by
                ]
            );
        }

        await client.query(
            `
            INSERT INTO asset_location_history (
                asset_id,
                hospital_id,
                building_id,
                floor_id,
                ward_id,
                room_id,
                location_level,
                movement_id,
                from_date,
                updated_by
            )
            SELECT
                al.asset_id,
                al.hospital_id,
                al.building_id,
                al.floor_id,
                al.ward_id,
                al.room_id,
                al.location_level,
                NULL,
                NOW(),
                $2
            FROM asset_location al
            WHERE al.asset_id = $1
              AND al.hospital_id = $3
              AND al.is_active = TRUE
              AND NOT EXISTS (
                  SELECT 1
                  FROM asset_location_history h
                  WHERE h.asset_id = al.asset_id
                    AND h.hospital_id = al.hospital_id
              )
            `,
            [asset_id, created_by, hospital_id]
        );

        const fullRes = await client.query(
            `SELECT 
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.brand,
                am.model,
                am.serial_number,
                am.asset_description,
                am.purchase_date,
                am.installation_date,
                am.purchase_cost,
                am.invoice_number,
                am.warranty_start,
                am.warranty_end,
                am.amc_start,
                am.amc_end,
                am.cmc_start,
                am.cmc_end,
                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name,
                al.location_level,
                al.assigned_date
            FROM asset_master am
            LEFT JOIN asset_location al ON al.asset_id = am.asset_id
            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id
            WHERE am.asset_id = $1
              AND am.hospital_id = $2`,
            [asset_id, hospital_id]
        );

        const data = fullRes.rows[0];
        const formatDate = (d) => (!d ? "N/A" : new Date(d).toLocaleDateString("en-GB"));
        const qrId = uuidv4();

        const qrText = `ASSET INFORMATION
QR ID: ${qrId}
Code: ${data.asset_code}
Name: ${data.asset_name}`.trim();

        const qrCodeURL = await QRCode.toDataURL(qrText, {
            errorCorrectionLevel: "H",
            margin: 1,
            width: 350
        });

        await client.query(
            `
            UPDATE asset_master
            SET qr_code_url=$2,
                updated_by=$3,
                updated_at=NOW(),
                current_status='Assigned'
            WHERE asset_id=$1
              AND hospital_id=$4
            `,
            [asset_id, qrCodeURL, created_by, hospital_id]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Asset location assigned and initial history created",
            asset_id,
            qr_code_url: qrCodeURL
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("assignAssetLocation Error:", err);
        return res.status(500).json({
            error: "Internal server error",
            detail: err.message
        });
    } finally {
        client.release();
    }
};



