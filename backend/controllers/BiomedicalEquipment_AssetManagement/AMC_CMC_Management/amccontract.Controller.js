import pool from "../../../config/database.js";
export const createAMCContract = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            contract_type,
            contract_number,
            vendor_id,
            contract_start_date,
            contract_end_date,
            contract_value,
            coverage_pm,
            coverage_breakdown,
            coverage_spares,
            response_time_hours,
            resolution_time_hours,
            remarks,
            asset_ids
        } = req.body;

        const created_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        /* ---------- VALIDATIONS ---------- */
        if (
            !contract_type ||
            !contract_number ||
            !vendor_id ||
            !contract_start_date ||
            !contract_end_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Missing mandatory fields"
            });
        }

        if (new Date(contract_end_date) <= new Date(contract_start_date)) {
            return res.status(400).json({
                success: false,
                message: "Contract end date must be after start date"
            });
        }

        await client.query("BEGIN");

        /* ---------- DUPLICATE CONTRACT NUMBER CHECK ---------- */
        const dupCheck = await client.query(
            `
            SELECT 1
            FROM amc_contract
            WHERE contract_number = $1
              AND hospital_id = $2
            `,
            [contract_number, hospital_id]
        );

        if (dupCheck.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: "A contract with this contract number already exists"
            });
        }

        /* ---------- VENDOR ACTIVE CHECK ---------- */
        const vendorCheck = await client.query(
            `
            SELECT 1
            FROM vendor_master
            WHERE vendor_id = $1
              AND hospital_id = $2
              AND is_active = true
            `,
            [vendor_id, hospital_id]
        );

        if (vendorCheck.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Selected vendor is not active or does not exist"
            });
        }

        /* ---------- INSERT CONTRACT ---------- */
        const contractResult = await client.query(
            `
            INSERT INTO amc_contract (
                hospital_id,
                contract_type,
                contract_number,
                vendor_id,
                contract_start_date,
                contract_end_date,
                contract_value,
                coverage_pm,
                coverage_breakdown,
                coverage_spares,
                response_time_hours,
                resolution_time_hours,
                remarks,
                created_by
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
            RETURNING amc_contract_id
            `,
            [
                hospital_id,
                contract_type,
                contract_number,
                vendor_id,
                contract_start_date,
                contract_end_date,
                contract_value ?? null,
                coverage_pm ?? false,
                coverage_breakdown ?? false,
                coverage_spares ?? false,
                response_time_hours ?? null,
                resolution_time_hours ?? null,
                remarks || null,
                created_by || null
            ]
        );

        const amc_contract_id = contractResult.rows[0].amc_contract_id;

        /* ---------- MAP ASSETS ---------- */
        if (Array.isArray(asset_ids) && asset_ids.length > 0) {
            for (const asset_id of asset_ids) {

                const assetCheck = await client.query(
                    `
                    SELECT asset_id
                    FROM asset_master
                    WHERE asset_id = $1
                      AND hospital_id = $2
                      AND is_under_amc = TRUE
                    `,
                    [asset_id, hospital_id]
                );

                if (assetCheck.rowCount > 0) {
                    await client.query("ROLLBACK");
                    return res.status(409).json({
                        success: false,
                        message: `Asset ${asset_id} is already under an active AMC contract`
                    });
                }

                await client.query(
                    `
                    INSERT INTO amc_contract_assets
                    (amc_contract_id, hospital_id, asset_id)
                    VALUES ($1, $2, $3)
                    `,
                    [amc_contract_id, hospital_id, asset_id]
                );

                await client.query(
                    `
                    UPDATE asset_master
                    SET is_under_amc = TRUE,
                        current_amc_contract_id = $1
                    WHERE asset_id = $2
                      AND hospital_id = $3
                    `,
                    [amc_contract_id, asset_id, hospital_id]
                );
            }
        }

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "AMC / CMC contract created successfully",
            amc_contract_id
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);

        return res.status(500).json({
            success: false,
            message: error.message || "Contract creation failed"
        });
    } finally {
        client.release();
    }
};

export const getActiveAMCContracts = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        const result = await pool.query(`
            SELECT 
                ac.amc_contract_id,
                ac.contract_number,
                ac.contract_type,
                vm.vendor_name,
                ac.contract_start_date,
                ac.contract_end_date,
                ac.status,
                COUNT(aca.asset_id) AS asset_count
            FROM amc_contract ac
            LEFT JOIN vendor_master vm
                ON vm.vendor_id = ac.vendor_id
               AND vm.hospital_id = ac.hospital_id
            LEFT JOIN amc_contract_assets aca
                ON aca.amc_contract_id = ac.amc_contract_id
               AND aca.hospital_id = ac.hospital_id
            WHERE ac.status = 'Active'
              AND ac.hospital_id = $1
            GROUP BY 
                ac.amc_contract_id,
                ac.contract_number,
                ac.contract_type,
                vm.vendor_name,
                ac.contract_start_date,
                ac.contract_end_date,
                ac.status
            ORDER BY ac.contract_end_date ASC
        `, [hospital_id]);

        return res.status(200).json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        console.error("Error fetching active AMC contracts:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

export const getAMCContractDetailsById = async (req, res) => {
    try {
        const { id } = req.params;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        const contractQuery = `
            SELECT 
                ac.amc_contract_id,
                ac.contract_number,
                ac.contract_type,
                ac.contract_start_date,
                ac.contract_end_date,
                ac.contract_value,
                ac.coverage_pm,
                ac.coverage_breakdown,
                ac.coverage_spares,
                ac.response_time_hours,
                ac.resolution_time_hours,
                ac.remarks,
                ac.status,
                vm.vendor_id,
                vm.vendor_name,
                vm.contact_person,
                vm.contact_number,
                vm.email
            FROM amc_contract ac
            LEFT JOIN vendor_master vm
                ON vm.vendor_id = ac.vendor_id
               AND vm.hospital_id = ac.hospital_id
            WHERE ac.amc_contract_id = $1
              AND ac.hospital_id = $2
        `;

        const assetsQuery = `
            SELECT 
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.serial_number,
                am.model,
                am.brand,
                am.asset_status
            FROM amc_contract_assets aca
            LEFT JOIN asset_master am
                ON am.asset_id = aca.asset_id
               AND am.hospital_id = aca.hospital_id
            WHERE aca.amc_contract_id = $1
              AND aca.hospital_id = $2
            ORDER BY am.asset_code
        `;

        const [contractResult, assetsResult] = await Promise.all([
            pool.query(contractQuery, [id, hospital_id]),
            pool.query(assetsQuery, [id, hospital_id])
        ]);

        if (contractResult.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "AMC Contract not found"
            });
        }

        return res.status(200).json({
            success: true,
            contract: contractResult.rows[0],
            assets: assetsResult.rows
        });

    } catch (error) {
        console.error("Error fetching AMC contract details:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

export const remapAMCAssets = async (req, res) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { asset_ids } = req.body;
        const updated_by = req.user?.id;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        if (!Array.isArray(asset_ids)) {
            return res.status(400).json({
                success: false,
                message: "asset_ids must be an array"
            });
        }

        await client.query("BEGIN");

        const existingRes = await client.query(
            `
            SELECT asset_id
            FROM amc_contract_assets
            WHERE amc_contract_id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        const existingAssets = existingRes.rows.map(r => r.asset_id);

        const assetsToRemove = existingAssets.filter(
            assetId => !asset_ids.includes(assetId)
        );

        const assetsToAdd = asset_ids.filter(
            assetId => !existingAssets.includes(assetId)
        );

        if (assetsToRemove.length > 0) {

            await client.query(
                `
                DELETE FROM amc_contract_assets
                WHERE amc_contract_id = $1
                  AND hospital_id = $2
                  AND asset_id = ANY($3)
                `,
                [id, hospital_id, assetsToRemove]
            );

            await client.query(
                `
                UPDATE asset_master
                SET is_under_amc = FALSE,
                    current_amc_contract_id = NULL
                WHERE hospital_id = $1
                  AND asset_id = ANY($2)
                `,
                [hospital_id, assetsToRemove]
            );
        }

        for (const asset_id of assetsToAdd) {

            const check = await client.query(
                `
                SELECT asset_id
                FROM asset_master
                WHERE asset_id = $1
                  AND hospital_id = $2
                  AND COALESCE(is_under_amc, FALSE) = TRUE
                `,
                [asset_id, hospital_id]
            );

            if (check.rowCount > 0) {
                throw new Error(
                    `Asset ${asset_id} is already mapped to another AMC`
                );
            }

            await client.query(
                `
                INSERT INTO amc_contract_assets
                (amc_contract_id, hospital_id, asset_id)
                VALUES ($1, $2, $3)
                `,
                [id, hospital_id, asset_id]
            );

            await client.query(
                `
                UPDATE asset_master
                SET is_under_amc = TRUE,
                    current_amc_contract_id = $1
                WHERE asset_id = $2
                  AND hospital_id = $3
                `,
                [id, asset_id, hospital_id]
            );
        }

        await client.query(
            `
            UPDATE amc_contract
            SET updated_by = $1,
                updated_on = NOW()
            WHERE amc_contract_id = $2
              AND hospital_id = $3
            `,
            [updated_by || null, id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "AMC assets remapped successfully"
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("AMC remap error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "AMC asset remapping failed"
        });

    } finally {
        client.release();
    }
};

export const getAMCExpiryReminder = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        const result = await pool.query(`
            SELECT 
                ac.amc_contract_id,
                ac.contract_number,
                ac.contract_type,
                vm.vendor_name,
                ac.contract_start_date,
                ac.contract_end_date,
                ac.status,
                COUNT(aca.asset_id) AS asset_count,
                (ac.contract_end_date - CURRENT_DATE) AS days_left
            FROM amc_contract ac
            LEFT JOIN vendor_master vm
                ON vm.vendor_id = ac.vendor_id
               AND vm.hospital_id = ac.hospital_id
            LEFT JOIN amc_contract_assets aca
                ON aca.amc_contract_id = ac.amc_contract_id
               AND aca.hospital_id = ac.hospital_id
            WHERE ac.status IN ('Active', 'Expired')
              AND ac.hospital_id = $1
            GROUP BY
                ac.amc_contract_id,
                ac.contract_number,
                ac.contract_type,
                vm.vendor_name,
                ac.contract_start_date,
                ac.contract_end_date,
                ac.status
            ORDER BY ac.contract_end_date ASC
        `, [hospital_id]);

        return res.status(200).json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        console.error("AMC Expiry Reminder Error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error"
        });
    }
};

export const getAMCRenewalData = async (req, res) => {
    try {
        const { id } = req.params;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required"
            });
        }

        if (!id || isNaN(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid AMC contract ID"
            });
        }

        const contractRes = await pool.query(
            `
            SELECT ac.*, vm.vendor_name
            FROM amc_contract ac
            LEFT JOIN vendor_master vm
                ON vm.vendor_id = ac.vendor_id
               AND vm.hospital_id = ac.hospital_id
            WHERE ac.amc_contract_id = $1
              AND ac.hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (contractRes.rowCount === 0) {
            return res.status(404).json({
                message: "AMC not found"
            });
        }

        const assetsRes = await pool.query(
            `
            SELECT 
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,
                am.brand
            FROM amc_contract_assets aca
            LEFT JOIN asset_master am
                ON am.asset_id = aca.asset_id
               AND am.hospital_id = aca.hospital_id
            WHERE aca.amc_contract_id = $1
              AND aca.hospital_id = $2
            `,
            [id, hospital_id]
        );

        const availableAssetsRes = await pool.query(
            `
            SELECT
                asset_id,
                asset_code,
                asset_name,
                model,
                serial_number,
                brand
            FROM asset_master
            WHERE hospital_id = $1
              AND asset_status = 'Active'
              AND COALESCE(is_under_amc, FALSE) = FALSE
            `,
            [hospital_id]
        );

        return res.json({
            contract: contractRes.rows[0],
            mapped_assets: assetsRes.rows,
            available_assets: availableAssetsRes.rows
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({
            message: "Internal error"
        });
    }
};

export const renewAMCContract = async (req, res) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const hospital_id = req.user?.hospital_id;

        const {
            contract_number,
            contract_start_date,
            contract_end_date,
            contract_value,
            asset_ids,
            renewal_reason
        } = req.body;

        const created_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                message: "Hospital authentication required"
            });
        }

        if (!id || isNaN(id)) {
            return res.status(400).json({
                message: "Invalid AMC contract ID"
            });
        }

        if (!contract_number || !contract_start_date || !contract_end_date) {
            return res.status(400).json({
                message: "Missing required fields"
            });
        }

        if (new Date(contract_end_date) <= new Date(contract_start_date)) {
            return res.status(400).json({
                message: "End date must be after start date"
            });
        }

        if (!Array.isArray(asset_ids) || asset_ids.length === 0) {
            return res.status(400).json({
                message: "At least one asset must be selected"
            });
        }

        await client.query("BEGIN");

        // Duplicate contract number check (hospital specific)
        const dupCheck = await client.query(
            `
            SELECT 1
            FROM amc_contract
            WHERE contract_number = $1
              AND hospital_id = $2
            `,
            [contract_number, hospital_id]
        );

        if (dupCheck.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                message: "A contract with this contract number already exists"
            });
        }

        const oldRes = await client.query(
            `
            SELECT *
            FROM amc_contract
            WHERE amc_contract_id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (oldRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                message: "Old AMC contract not found"
            });
        }

        const oldAMC = oldRes.rows[0];

        if (oldAMC.status === "Renewed") {
            await client.query("ROLLBACK");
            return res.status(409).json({
                message: "This AMC contract is already renewed"
            });
        }

        const newRes = await client.query(
            `
            INSERT INTO amc_contract (
                hospital_id,
                contract_type,
                contract_number,
                vendor_id,
                contract_start_date,
                contract_end_date,
                contract_value,
                coverage_pm,
                coverage_breakdown,
                coverage_spares,
                response_time_hours,
                resolution_time_hours,
                status,
                renewed_from_contract_id,
                renewal_reason,
                renewed_on,
                created_by
            )
            VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,
                'Active',$13,$14,NOW(),$15
            )
            RETURNING amc_contract_id
            `,
            [
                hospital_id,
                oldAMC.contract_type,
                contract_number,
                oldAMC.vendor_id,
                contract_start_date,
                contract_end_date,
                contract_value ? Number(contract_value) : null,
                oldAMC.coverage_pm ?? false,
                oldAMC.coverage_breakdown ?? false,
                oldAMC.coverage_spares ?? false,
                oldAMC.response_time_hours ?? null,
                oldAMC.resolution_time_hours ?? null,
                id,
                renewal_reason || null,
                created_by || null
            ]
        );

        const newAMCId = newRes.rows[0].amc_contract_id;

        for (const asset_id of asset_ids) {
            const check = await client.query(
                `
                SELECT asset_id
                FROM asset_master
                WHERE asset_id = $1
                  AND hospital_id = $2
                  AND COALESCE(is_under_amc, FALSE) = TRUE
                  AND current_amc_contract_id <> $3
                `,
                [asset_id, hospital_id, id]
            );

            if (check.rowCount > 0) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: `Asset ${asset_id} is already under another AMC contract`
                });
            }

            await client.query(
                `
                INSERT INTO amc_contract_assets
                (amc_contract_id, hospital_id, asset_id)
                VALUES ($1, $2, $3)
                `,
                [newAMCId, hospital_id, asset_id]
            );

            await client.query(
                `
                UPDATE asset_master
                SET is_under_amc = TRUE,
                    current_amc_contract_id = $1
                WHERE asset_id = $2
                  AND hospital_id = $3
                `,
                [newAMCId, asset_id, hospital_id]
            );
        }

        const placeholders = asset_ids.map((_, i) => `$${i + 3}`).join(",");

        await client.query(
            `
            UPDATE asset_master
            SET is_under_amc = FALSE,
                current_amc_contract_id = NULL
            WHERE hospital_id = $2
              AND asset_id IN (
                    SELECT asset_id
                    FROM amc_contract_assets
                    WHERE amc_contract_id = $1
                      AND hospital_id = $2
              )
              AND asset_id NOT IN (${placeholders})
            `,
            [id, hospital_id, ...asset_ids]
        );

        await client.query(
            `
            UPDATE amc_contract
            SET status = 'Renewed',
                updated_by = $2,
                updated_on = NOW()
            WHERE amc_contract_id = $1
              AND hospital_id = $3
            `,
            [id, created_by || null, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "AMC renewed successfully",
            new_amc_contract_id: newAMCId
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error("AMC Renewal Error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "AMC renewal failed"
        });

    } finally {
        client.release();
    }
};

