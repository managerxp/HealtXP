import pool from "../../../config/database.js";

export const getassetsforDisposal = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const result = await pool.query(`
            SELECT 
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.model,
                am.asset_status
            FROM asset_master am
            WHERE am.hospital_id = $1
              AND am.asset_status = 'Active'
              AND NOT EXISTS (
                  SELECT 1
                  FROM asset_disposal ad
                  WHERE ad.asset_id = am.asset_id
                    AND ad.hospital_id = $1
                    AND ad.approval_status = 'PENDING'
              )
            ORDER BY am.asset_name
        `, [hospital_id]);

        res.status(200).json(result.rows);

    } catch (err) {
        console.error("getassetsforDisposal Error:", err);
        res.status(500).json({ error: "Internal server error" });
    }
};

export const getassetdetailsforDisposalbyId = async (req, res) => {
    try {
        const { asset_id } = req.params;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                error: "Hospital authentication required",
            });
        }

        const result = await pool.query(
            `
      SELECT 
        am.asset_id,
        am.asset_code,
        am.asset_name,
        am.purchase_cost,
        am.model,
        am.serial_number,
        am.purchase_date,
        am.asset_status as status,

        im.item_id,
        ac.category_id,
        ac.category_name,

        isc.subcategory_id,
        isc.subcategory_name,

        sm.vendor_id,
        sm.vendor_name,

        CONCAT(e1.first_name, ' ', e1.last_name) AS created_by_name,
        CONCAT(e2.first_name, ' ', e2.last_name) AS updated_by_name,

        al.asset_location_id,
        al.assigned_date,

        b.building_name,
        f.floor_name,
        w.ward_name,
        r.room_name,

        CONCAT(
            COALESCE(b.building_name, ''),
            CASE WHEN f.floor_name IS NOT NULL THEN ' / ' || f.floor_name ELSE '' END,
            CASE WHEN w.ward_name IS NOT NULL THEN ' / ' || w.ward_name ELSE '' END,
            CASE WHEN r.room_name IS NOT NULL THEN ' / ' || r.room_name ELSE '' END
        ) AS location_name

      FROM asset_master am

      LEFT JOIN items_master im
        ON im.item_id = am.asset_item_id

      LEFT JOIN items_category_master ac
        ON ac.category_id = im.category_id
       AND ac.hospital_id = am.hospital_id

      LEFT JOIN items_subcategory_master isc
        ON isc.subcategory_id = im.subcategory_id

      LEFT JOIN vendor_master sm
        ON sm.vendor_id = am.vendor_id
       AND sm.hospital_id = am.hospital_id

      LEFT JOIN employees e1
        ON e1.employee_id = am.created_by

      LEFT JOIN employees e2
        ON e2.employee_id = am.updated_by

      LEFT JOIN asset_location al
        ON al.asset_id = am.asset_id
       AND al.hospital_id = am.hospital_id
       AND al.is_active = TRUE

      LEFT JOIN buildings b
        ON b.building_id = al.building_id

      LEFT JOIN floors f
        ON f.floor_id = al.floor_id

      LEFT JOIN wards w
        ON w.ward_id = al.ward_id

      LEFT JOIN rooms r
        ON r.room_id = al.room_id

      WHERE am.asset_id = $1
        AND am.hospital_id = $2
      `,
            [asset_id, hospital_id]
        );

        return res.status(200).json({
            success: true,
            data: result.rows[0] || null,
        });

    } catch (err) {
        console.error("Error fetching asset details:", err);
        return res.status(500).json({ error: "Internal server error" });
    }
};

export const createAssetDisposalRequest = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            asset_id,
            disposal_type,
            disposal_reason,
            proposed_disposal_date,
            scrap_value = 0,
            remarks,
        } = req.body;

        const user_id = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        // BASIC VALIDATIONS
        if (!asset_id || !disposal_type || !disposal_reason?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Required fields are missing",
            });
        }

        if (
            scrap_value !== undefined &&
            scrap_value !== null &&
            Number(scrap_value) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Scrap value cannot be negative",
            });
        }

        await client.query("BEGIN");

        // CHECK ASSET EXISTS & STATUS
        const assetCheck = await client.query(
            `
            SELECT asset_status
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (assetCheck.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Asset not found",
            });
        }

        if (assetCheck.rows[0].asset_status !== "Active") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Only ACTIVE assets can be disposed",
            });
        }

        // CHECK PENDING DISPOSAL
        const pendingCheck = await client.query(
            `
            SELECT 1
            FROM asset_disposal
            WHERE asset_id = $1
              AND hospital_id = $2
              AND approval_status = 'PENDING'
            `,
            [asset_id, hospital_id]
        );

        if (pendingCheck.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Disposal request already pending for this asset",
            });
        }

        // INSERT DISPOSAL REQUEST
        const insertResult = await client.query(
            `
            INSERT INTO asset_disposal (
                hospital_id,
                asset_id,
                disposal_type,
                disposal_reason,
                proposed_disposal_date,
                scrap_value,
                approval_status,
                requested_by,
                additional_remarks
            )
            VALUES ($1,$2,$3,$4,$5,$6,'PENDING',$7,$8)
            RETURNING disposal_id
            `,
            [
                hospital_id,
                asset_id,
                disposal_type,
                disposal_reason,
                proposed_disposal_date,
                scrap_value,
                user_id,
                remarks,
            ]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Asset disposal request submitted successfully",
            disposal_id: insertResult.rows[0].disposal_id,
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("Error creating disposal request:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    } finally {
        client.release();
    }
};

export const getMyDisposalRequests = async (req, res) => {
    try {
        const user_id = req.user?.id;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const result = await pool.query(
            `
            SELECT 
                ad.disposal_id,
                ad.disposal_type,
                ad.disposal_reason,
                ad.proposed_disposal_date,
                ad.scrap_value,
                ad.approval_status,
                ad.request_date,
                ad.approval_date,
                ad.approval_remarks,
                ad.additional_remarks AS remarks,

                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number

            FROM asset_disposal ad
            INNER JOIN asset_master am
                ON am.asset_id = ad.asset_id
               AND am.hospital_id = ad.hospital_id

            WHERE ad.requested_by = $1
              AND ad.hospital_id = $2

            ORDER BY ad.request_date DESC
            `,
            [user_id, hospital_id]
        );

        return res.status(200).json({
            success: true,
            data: result.rows,
        });

    } catch (err) {
        console.error("Error fetching disposal requests:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const getPendingDisposalRequests = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const result = await pool.query(`
            SELECT 
                ad.disposal_id,
                ad.asset_id,
                ad.disposal_type,
                ad.disposal_reason,
                ad.proposed_disposal_date,
                ad.scrap_value,
                ad.request_date,
                ad.additional_remarks AS remarks,

                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,
                al.asset_location_id,

                CONCAT(e.first_name, ' ', e.last_name) AS requested_by_name,
                e.department,
                e.designation,

                CONCAT(
                    COALESCE(b.building_name, ''),
                    CASE WHEN f.floor_name IS NOT NULL THEN ' / ' || f.floor_name ELSE '' END,
                    CASE WHEN w.ward_name IS NOT NULL THEN ' / ' || w.ward_name ELSE '' END,
                    CASE WHEN r.room_name IS NOT NULL THEN ' / ' || r.room_name ELSE '' END
                ) AS location_name

            FROM asset_disposal ad

            INNER JOIN asset_master am
                ON am.asset_id = ad.asset_id
               AND am.hospital_id = ad.hospital_id

            LEFT JOIN employees e
                ON e.employee_id = ad.requested_by

            LEFT JOIN asset_location al
                ON al.asset_id = am.asset_id
               AND al.hospital_id = ad.hospital_id
               AND al.is_active = TRUE

            LEFT JOIN buildings b
                ON b.building_id = al.building_id

            LEFT JOIN floors f
                ON f.floor_id = al.floor_id

            LEFT JOIN wards w
                ON w.ward_id = al.ward_id

            LEFT JOIN rooms r
                ON r.room_id = al.room_id

            WHERE ad.approval_status = 'PENDING'
              AND ad.hospital_id = $1

            ORDER BY ad.request_date DESC
        `, [hospital_id]);

        return res.status(200).json({
            success: true,
            data: result.rows,
        });

    } catch (err) {
        console.error("Error fetching pending disposal requests:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};

export const approveRejectDisposalRequest = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { disposal_id } = req.params;
        const { action, remarks } = req.body;
        const approved_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        if (!["APPROVED", "REJECTED"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid approval action",
            });
        }

        if (!remarks) {
            return res.status(400).json({
                success: false,
                message: "Remarks and approver are required",
            });
        }

        await client.query("BEGIN");

        const disposalRes = await client.query(
            `
            SELECT asset_id
            FROM asset_disposal
            WHERE disposal_id = $1
              AND hospital_id = $2
              AND approval_status = 'PENDING'
            `,
            [disposal_id, hospital_id]
        );

        if (disposalRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Disposal request not found or already processed",
            });
        }

        const asset_id = disposalRes.rows[0].asset_id;

        await client.query(
            `
            UPDATE asset_disposal
            SET approval_status = $1,
                approval_remarks = $2,
                approved_by = $3,
                approval_date = CURRENT_DATE
            WHERE disposal_id = $4
              AND hospital_id = $5
            `,
            [action, remarks, approved_by, disposal_id, hospital_id]
        );

        // Update asset status ONLY if approved
        if (action === "APPROVED") {
            await client.query(
                `
                UPDATE asset_master
                SET asset_status = 'Disposed',
                    updated_by = $2,
                    updated_at = NOW()
                WHERE asset_id = $1
                  AND hospital_id = $3
                `,
                [asset_id, approved_by, hospital_id]
            );

            await client.query(
                `
                UPDATE asset_location
                SET is_active = FALSE,
                    updated_by = $2,
                    updated_at = NOW()
                WHERE asset_id = $1
                  AND hospital_id = $3
                `,
                [asset_id, approved_by, hospital_id]
            );
        }

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: `Disposal request ${action.toLowerCase()} successfully`,
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error approving disposal:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    } finally {
        client.release();
    }
};

export const getDisposalHistory = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const result = await pool.query(`
            SELECT
                ad.disposal_id,
                ad.disposal_type,
                ad.disposal_reason,
                ad.scrap_value,
                ad.request_date,
                ad.approval_status,
                ad.approval_date,
                ad.approval_remarks,
                ad.proposed_disposal_date,

                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,

                CONCAT(req_emp.first_name, ' ', req_emp.last_name) AS requested_by_name,
                CONCAT(app_emp.first_name, ' ', app_emp.last_name) AS approved_by_name

            FROM asset_disposal ad

            INNER JOIN asset_master am
                ON am.asset_id = ad.asset_id
               AND am.hospital_id = ad.hospital_id

            LEFT JOIN employees req_emp
                ON req_emp.employee_id = ad.requested_by

            LEFT JOIN employees app_emp
                ON app_emp.employee_id = ad.approved_by

            WHERE ad.approval_status IN ('APPROVED', 'REJECTED')
              AND ad.hospital_id = $1

            ORDER BY ad.approval_date DESC, ad.request_date DESC
        `, [hospital_id]);

        return res.status(200).json({
            success: true,
            total: result.rowCount,
            data: result.rows,
        });

    } catch (err) {
        console.error("Error fetching disposal history:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
};