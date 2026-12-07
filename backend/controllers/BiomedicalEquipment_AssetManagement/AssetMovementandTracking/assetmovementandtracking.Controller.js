import pool from "../../../config/database.js";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";

// export const transferAssetLocation = async (req, res) => {
//     const client = await pool.connect();

//     try {
//         const {
//             asset_id,
//             new_location,
//             movement_type,
//             reason,
//         } = req.body;
//         const transferred_by = req.user?.id;

//         const {
//             location_level,
//             building_id,
//             floor_id,
//             ward_id,
//             room_id,
//         } = new_location || {};
//         // BASIC VALIDATIONS
//         if (!asset_id)
//             return res.status(400).json({ error: "Asset ID is required" });

//         if (!location_level)
//             return res.status(400).json({ error: "Location level is required" });

//         if (!building_id)
//             return res.status(400).json({ error: "Building is required" });

//         if (!movement_type || !["TEMPORARY", "PERMANENT"].includes(movement_type))
//             return res.status(400).json({ error: "Invalid movement type" });

//         if (!reason || reason.trim() === "")
//             return res.status(400).json({ error: "Reason is required" });

//         // LOCATION LEVEL VALIDATION 
//         if (location_level === "FLOOR" && !floor_id)
//             return res.status(400).json({ error: "Floor is required for FLOOR level" });

//         if (location_level === "WARD" && (!floor_id || !ward_id))
//             return res.status(400).json({ error: "Floor and Ward are required for WARD level" });

//         if (location_level === "ROOM" && (!floor_id || !room_id))
//             return res.status(400).json({ error: "Floor and Room are required for ROOM level" });

//         await client.query("BEGIN");

//         // VERIFY ASSET EXISTS 
//         const assetRes = await client.query(
//             `SELECT asset_id FROM asset_master WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (assetRes.rowCount === 0) {
//             throw new Error("Invalid Asset ID");
//         }

//         // VALIDATE BUILDING 
//         const chkBuilding = await client.query(
//             `SELECT building_id FROM buildings WHERE building_id = $1`,
//             [building_id]
//         );

//         if (chkBuilding.rowCount === 0) {
//             throw new Error("Invalid building");
//         }
//         //VALIDATE FLOOR 
//         if (floor_id) {
//             const chkFloor = await client.query(
//                 `SELECT floor_id FROM floors WHERE floor_id = $1 AND building_id = $2`,
//                 [floor_id, building_id]
//             );
//             if (chkFloor.rowCount === 0)
//                 throw new Error("Invalid floor for selected building");
//         }
//         // VALIDATE WARD 
//         if (ward_id) {
//             const chkWard = await client.query(
//                 `SELECT ward_id FROM wards WHERE ward_id = $1 AND floor_id = $2`,
//                 [ward_id, floor_id]
//             );
//             if (chkWard.rowCount === 0)
//                 throw new Error("Invalid ward for selected floor");
//         }
//         // VALIDATE ROOM 
//         if (room_id) {
//             const chkRoom = await client.query(
//                 `SELECT room_id FROM rooms WHERE room_id = $1`,
//                 [room_id]
//             );
//             if (chkRoom.rowCount === 0)
//                 throw new Error("Invalid room");
//         }
//         // CHECK SAME LOCATION 
//         const currentLoc = await client.query(
//             `SELECT building_id, floor_id, ward_id, room_id, location_level
//              FROM asset_location
//              WHERE asset_id = $1 AND is_active = TRUE`,
//             [asset_id]
//         );

//         if (currentLoc.rowCount > 0) {
//             const c = currentLoc.rows[0];

//             if (
//                 c.building_id === Number(building_id) &&
//                 c.floor_id === (floor_id ? Number(floor_id) : null) &&
//                 c.ward_id === (ward_id ? Number(ward_id) : null) &&
//                 c.room_id === (room_id ? Number(room_id) : null) &&
//                 c.location_level === location_level
//             ) {
//                 throw new Error("Asset is already in the selected location");
//             }
//         }
//         // INSERT MOVEMENT 
//         const movementRes = await client.query(
//             `
//             INSERT INTO asset_movement (
//                 asset_id,
//                 to_building_id,
//                 to_floor_id,
//                 to_ward_id,
//                 to_room_id,
//                 to_location_level,
//                 movement_type,
//                 reason,
//                 moved_by
//             )
//             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
//             RETURNING movement_id
//             `,
//             [
//                 asset_id,
//                 building_id,
//                 floor_id || null,
//                 ward_id || null,
//                 room_id || null,
//                 location_level,
//                 movement_type,
//                 reason.trim(),
//                 transferred_by,
//             ]
//         );

//         const movement_id = movementRes.rows[0].movement_id;

//         // CLOSE PREVIOUS HISTORY 
//         await client.query(
//             `
//             UPDATE asset_location_history
//             SET to_date = NOW(),
//                 updated_by = $2,
//                 updated_at = NOW()
//             WHERE asset_id = $1
//               AND to_date IS NULL
//             `,
//             [asset_id, transferred_by]
//         );

//         // INSERT NEW HISTORY 
//         await client.query(
//             `
//             INSERT INTO asset_location_history (
//                 asset_id,
//                 building_id,
//                 floor_id,
//                 ward_id,
//                 room_id,
//                 location_level,
//                 movement_id,
//                 from_date,
//                 updated_by
//             )
//             VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),$8)
//             `,
//             [
//                 asset_id,
//                 building_id,
//                 floor_id || null,
//                 ward_id || null,
//                 room_id || null,
//                 location_level,
//                 movement_id,
//                 transferred_by,
//             ]
//         );

//         // UPDATE CURRENT LOCATION 
//         const existsLoc = await client.query(
//             `SELECT asset_location_id FROM asset_location WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (existsLoc.rowCount > 0) {
//             await client.query(
//                 `
//                 UPDATE asset_location
//                 SET building_id=$2,
//                     floor_id=$3,
//                     ward_id=$4,
//                     room_id=$5,
//                     location_level=$6,
//                     is_active=TRUE,
//                     updated_by=$7,
//                     updated_at=NOW()
//                 WHERE asset_id=$1
//                 `,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     transferred_by,
//                 ]
//             );
//         } else {
//             await client.query(
//                 `
//                 INSERT INTO asset_location (
//                     asset_id,
//                     building_id,
//                     floor_id,
//                     ward_id,
//                     room_id,
//                     location_level,
//                     is_active,
//                     created_by
//                 )
//                 VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7)
//                 `,
//                 [
//                     asset_id,
//                     building_id,
//                     floor_id || null,
//                     ward_id || null,
//                     room_id || null,
//                     location_level,
//                     transferred_by,
//                 ]
//             );
//         }

//         // updating beds table if asset is a bed and moved to/from ward or room
//         const assetInfoRes = await client.query(
//             `SELECT asset_name FROM asset_master WHERE asset_id = $1`,
//             [asset_id]
//         );

//         if (assetInfoRes.rowCount === 0) {
//             throw new Error("Asset not found");
//         }

//         const asset_name = assetInfoRes.rows[0].asset_name || "";

//         // Regex to detect real bed assets
//         const bedRegex = /(^|[\s\-])bed([\s\-]|$)/i;

//         // updating the beds table if the asset is a bed
//         if (bedRegex.test(asset_name)) {
//             // If moving out of a ward/room, check if bed is occupied before allowing transfer
//             const bedStatusRes = await client.query(
//                 `SELECT status FROM beds WHERE asset_id = $1`,
//                 [asset_id]
//             );

//             if (bedStatusRes.rowCount > 0) {
//                 const currentStatus = bedStatusRes.rows[0].status;

//                 if (currentStatus === "Occupied") {
//                     throw new Error("Bed is currently occupied by a patient and cannot be moved");
//                 }
//             }
//             // extracting the bed type from old location 
//             const oldBedRes = await client.query(
//                 `SELECT bed_type FROM beds WHERE asset_id = $1`,
//                 [asset_id]
//             );

//             let bed_type = "Regular";
//             if (oldBedRes.rowCount > 0) {
//                 bed_type = oldBedRes.rows[0].bed_type || "Regular";
//             }

//             await client.query(`DELETE FROM beds WHERE asset_id = $1`, [asset_id]);

//             if (["ROOM", "WARD"].includes(location_level)) {

//                 let ward_code = null;
//                 if (ward_id) {
//                     const wardRes = await client.query(
//                         `SELECT ward_code FROM wards WHERE ward_id = $1`,
//                         [ward_id]
//                     );
//                     if (wardRes.rowCount === 0)
//                         throw new Error("Invalid ward — cannot assign bed");
//                     ward_code = wardRes.rows[0].ward_code;
//                 }

//                 let room_code = null;
//                 if (room_id) {
//                     const roomRes = await client.query(
//                         `SELECT room_code FROM rooms WHERE room_id = $1`,
//                         [room_id]
//                     );
//                     if (roomRes.rowCount === 0)
//                         throw new Error("Invalid room — cannot assign bed");

//                     room_code = roomRes.rows[0].room_code;
//                 }

//                 const assetCodeRes = await client.query(
//                     `SELECT asset_code FROM asset_master WHERE asset_id = $1`,
//                     [asset_id]
//                 );
//                 const asset_code = assetCodeRes.rows[0].asset_code;

//                 const lastBedRes = await client.query(
//                     `SELECT bed_number
//                      FROM beds
//                      WHERE ward_code = $1
//                      AND (room_code IS NOT DISTINCT FROM $2)
//                      ORDER BY CAST(SUBSTRING(bed_number FROM '[0-9]+') AS INT) DESC
//                      LIMIT 1`,
//                     [ward_code, room_code]
//                 );

//                 let nextBedNumber = 1;

//                 if (lastBedRes.rowCount > 0) {
//                     const lastNumber = parseInt(lastBedRes.rows[0].bed_number.match(/\d+/)[0]);
//                     nextBedNumber = lastNumber + 1;
//                 }

//                 const bedNumberFormatted = `B-${String(nextBedNumber).padStart(3, "0")}`;


//                 await client.query(
//                     `INSERT INTO beds (
//                 bed_number,
//                 ward_code,
//                 room_code,
//                 asset_id,
//                 asset_code,
//                 bed_type,
//                 status,
//                 updated_by
//             )
//             VALUES ($1,$2,$3,$4,$5,$6,'Available',$7)`,
//                     [
//                         bedNumberFormatted,
//                         ward_code,
//                         room_code,
//                         asset_id,
//                         asset_code,
//                         bed_type,
//                         transferred_by
//                     ]
//                 );
//             }
//         }

//         // REGENERATE QR CODE WITH NEW LOCATION
//         const qrDataRes = await client.query(
//             `SELECT
//                 am.asset_id, am.asset_code, am.asset_name,
//                 am.brand, am.model, am.serial_number,
//                 am.purchase_date, am.installation_date, am.purchase_cost,
//                 am.invoice_number, am.warranty_start, am.warranty_end,
//                 am.amc_start, am.amc_end, am.cmc_start, am.cmc_end,
//                 b.building_name, f.floor_name, w.ward_name, r.room_name,
//                 al.location_level, al.assigned_date
//              FROM asset_master am
//              LEFT JOIN asset_location al ON al.asset_id = am.asset_id AND al.is_active = TRUE
//              LEFT JOIN buildings b ON b.building_id = al.building_id
//              LEFT JOIN floors f ON f.floor_id = al.floor_id
//              LEFT JOIN wards w ON w.ward_id = al.ward_id
//              LEFT JOIN rooms r ON r.room_id = al.room_id
//              WHERE am.asset_id = $1`,
//             [asset_id]
//         );

//         const d = qrDataRes.rows[0];
//         const formatDate = (dt) => (!dt ? "N/A" : new Date(dt).toLocaleDateString("en-GB"));
//         const qrText = `
//              ASSET INFORMATION
//              ========================
//              QR ID: ${uuidv4()}

//              ASSET DETAILS
//              ------------------------
//              Code: ${d.asset_code}
//              Name: ${d.asset_name}
//              Brand: ${d.brand || "N/A"}
//              Model: ${d.model}
//              Serial: ${d.serial_number}

//              PURCHASE & INSTALLATION
//              ------------------------
//              Purchase Date: ${formatDate(d.purchase_date)}
//              Installation Date: ${formatDate(d.installation_date)}
//              Purchase Cost: ${d.purchase_cost || "N/A"}
//              Invoice No: ${d.invoice_number || "N/A"}

//              WARRANTY / CONTRACT
//              ------------------------
//              Warranty: ${formatDate(d.warranty_start)} → ${formatDate(d.warranty_end)}
//              AMC: ${formatDate(d.amc_start)} → ${formatDate(d.amc_end)}
//              CMC: ${formatDate(d.cmc_start)} → ${formatDate(d.cmc_end)}

//              LOCATION DETAILS
//              -------------------------
//              Building: ${d.building_name || "N/A"}
//              Floor: ${d.floor_name || "N/A"}
//              Ward: ${d.ward_name || "N/A"}
//              Room: ${d.room_name || "N/A"}
//              Level: ${d.location_level || "N/A"}
//              Assigned: ${d.assigned_date ? formatDate(d.assigned_date) : "N/A"}

//              SYSTEM INFO
//              ------------------------
//              Asset ID: ${d.asset_id}
//              Generated On: ${new Date().toLocaleString("en-GB")}
//              `.trim();

//         const qrCodeURL = await QRCode.toDataURL(qrText, {
//             errorCorrectionLevel: "H",
//             margin: 1,
//             width: 350
//         });

//         await client.query(
//             `UPDATE asset_master
//              SET qr_code_url = $2, updated_by = $3, updated_at = NOW()
//              WHERE asset_id = $1`,
//             [asset_id, qrCodeURL, transferred_by]
//         );

//         await client.query("COMMIT");

//         return res.status(200).json({
//             success: true,
//             message: "Asset transferred successfully",
//             movement_id,
//             qr_code_url: qrCodeURL,
//         });

//     } catch (err) {
//         await client.query("ROLLBACK");
//         console.error("Asset Transfer Error:", err);

//         return res.status(400).json({
//             success: false,
//             error: err.message || "Internal server error",
//         });
//     } finally {
//         client.release();
//     }
// };


export const transferAssetLocation = async (req, res) => {
    const client = await pool.connect();

    try {
        const {
            asset_id,
            new_location,
            movement_type,
            reason,
        } = req.body;

        const transferred_by = req.user?.id;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const {
            location_level,
            building_id,
            floor_id,
            ward_id,
            room_id,
        } = new_location || {};

        // BASIC VALIDATIONS
        if (!asset_id)
            return res.status(400).json({ error: "Asset ID is required" });

        if (!location_level)
            return res.status(400).json({ error: "Location level is required" });

        if (!building_id)
            return res.status(400).json({ error: "Building is required" });

        if (!movement_type || !["TEMPORARY", "PERMANENT"].includes(movement_type))
            return res.status(400).json({ error: "Invalid movement type" });

        if (!reason || reason.trim() === "")
            return res.status(400).json({ error: "Reason is required" });

        // LOCATION LEVEL VALIDATION 
        if (location_level === "FLOOR" && !floor_id)
            return res.status(400).json({ error: "Floor is required for FLOOR level" });

        if (location_level === "WARD" && (!floor_id || !ward_id))
            return res.status(400).json({ error: "Floor and Ward are required for WARD level" });

        if (location_level === "ROOM" && (!floor_id || !room_id))
            return res.status(400).json({ error: "Floor and Room are required for ROOM level" });

        await client.query("BEGIN");

        // VERIFY ASSET EXISTS 
        const assetRes = await client.query(
            `SELECT asset_id 
             FROM asset_master 
             WHERE asset_id = $1
             AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (assetRes.rowCount === 0) {
            throw new Error("Invalid Asset ID");
        }

        // VALIDATE BUILDING 
        const chkBuilding = await client.query(
            `SELECT building_id 
             FROM buildings 
             WHERE building_id = $1
             AND hospital_id = $2`,
            [building_id, hospital_id]
        );

        if (chkBuilding.rowCount === 0) {
            throw new Error("Invalid building");
        }

        //VALIDATE FLOOR 
        if (floor_id) {
            const chkFloor = await client.query(
                `SELECT floor_id 
                 FROM floors 
                 WHERE floor_id = $1 
                 AND building_id = $2`,
                [floor_id, building_id]
            );
            if (chkFloor.rowCount === 0)
                throw new Error("Invalid floor for selected building");
        }

        // VALIDATE WARD 
        if (ward_id) {
            const chkWard = await client.query(
                `SELECT ward_id 
                 FROM wards 
                 WHERE ward_id = $1 
                 AND floor_id = $2`,
                [ward_id, floor_id]
            );
            if (chkWard.rowCount === 0)
                throw new Error("Invalid ward for selected floor");
        }

        // VALIDATE ROOM 
        if (room_id) {
            const chkRoom = await client.query(
                `SELECT room_id 
                 FROM rooms 
                 WHERE room_id = $1`,
                [room_id]
            );
            if (chkRoom.rowCount === 0)
                throw new Error("Invalid room");
        }

        // CHECK SAME LOCATION 
        const currentLoc = await client.query(
            `SELECT building_id, floor_id, ward_id, room_id, location_level
             FROM asset_location
             WHERE asset_id = $1 
             AND hospital_id = $2
             AND is_active = TRUE`,
            [asset_id, hospital_id]
        );

        if (currentLoc.rowCount > 0) {
            const c = currentLoc.rows[0];

            if (
                c.building_id === Number(building_id) &&
                c.floor_id === (floor_id ? Number(floor_id) : null) &&
                c.ward_id === (ward_id ? Number(ward_id) : null) &&
                c.room_id === (room_id ? Number(room_id) : null) &&
                c.location_level === location_level
            ) {
                throw new Error("Asset is already in the selected location");
                            }
        }

        // INSERT MOVEMENT 
        const movementRes = await client.query(
            `
            INSERT INTO asset_movement (
                hospital_id,
                asset_id,
                to_building_id,
                to_floor_id,
                to_ward_id,
                to_room_id,
                to_location_level,
                movement_type,
                reason,
                moved_by
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            RETURNING movement_id
            `,
            [
                hospital_id,
                asset_id,
                building_id,
                floor_id || null,
                ward_id || null,
                room_id || null,
                location_level,
                movement_type,
                reason.trim(),
                transferred_by,
            ]
        );

        const movement_id = movementRes.rows[0].movement_id;

        // CLOSE PREVIOUS HISTORY 
        await client.query(
            `
            UPDATE asset_location_history
            SET to_date = NOW(),
                updated_by = $3,
                updated_at = NOW()
            WHERE asset_id = $1
              AND hospital_id = $2
              AND to_date IS NULL
            `,
            [asset_id, hospital_id, transferred_by]
        );

        // INSERT NEW HISTORY 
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
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9)
            `,
            [
                asset_id,
                hospital_id,
                building_id,
                floor_id || null,
                ward_id || null,
                room_id || null,
                location_level,
                movement_id,
                transferred_by,
            ]
        );

        // UPDATE CURRENT LOCATION 
        const existsLoc = await client.query(
            `SELECT asset_location_id 
             FROM asset_location 
             WHERE asset_id = $1
             AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (existsLoc.rowCount > 0) {
            await client.query(
                `
                UPDATE asset_location
                SET building_id=$2,
                    floor_id=$3,
                    ward_id=$4,
                    room_id=$5,
                    location_level=$6,
                    is_active=TRUE,
                    updated_by=$7,
                    updated_at=NOW()
                WHERE asset_id=$1
                AND hospital_id=$8
                `,
                [
                    asset_id,
                    building_id,
                    floor_id || null,
                    ward_id || null,
                    room_id || null,
                    location_level,
                    transferred_by,
                    hospital_id
                ]
            );
        } else {
            await client.query(
                `
                INSERT INTO asset_location (
                    hospital_id,
                    asset_id,
                    building_id,
                    floor_id,
                    ward_id,
                    room_id,
                    location_level,
                    is_active,
                    created_by
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8)
                `,
                [
                    hospital_id,
                    asset_id,
                    building_id,
                    floor_id || null,
                    ward_id || null,
                    room_id || null,
                    location_level,
                    transferred_by,
                ]
            );
        }

        // updating beds table if asset is a bed and moved to/from ward or room
        const assetInfoRes = await client.query(
            `SELECT asset_name 
             FROM asset_master 
             WHERE asset_id = $1
             AND hospital_id = $2`,
            [asset_id, hospital_id]
        );

        if (assetInfoRes.rowCount === 0) {
            throw new Error("Asset not found");
        }

        const asset_name = assetInfoRes.rows[0].asset_name || "";

        // Regex to detect real bed assets
        const bedRegex = /(^|[\s\-])bed([\s\-]|$)/i;

        // updating the beds table if the asset is a bed
        if (bedRegex.test(asset_name)) {
            // If moving out of a ward/room, check if bed is occupied before allowing transfer
            const bedStatusRes = await client.query(
                `SELECT status 
                 FROM beds 
                 WHERE asset_id = $1`,
                [asset_id]
            );

            if (bedStatusRes.rowCount > 0) {
                const currentStatus = bedStatusRes.rows[0].status;

                if (currentStatus === "Occupied") {
                    throw new Error("Bed is currently occupied by a patient and cannot be moved");
                }
            }

            // extracting the bed type from old location 
            const oldBedRes = await client.query(
                `SELECT bed_type 
                 FROM beds 
                 WHERE asset_id = $1`,
                [asset_id]
            );

            let bed_type = "Regular";
            if (oldBedRes.rowCount > 0) {
                bed_type = oldBedRes.rows[0].bed_type || "Regular";
            }

            await client.query(
                `DELETE FROM beds WHERE asset_id = $1`,
                [asset_id]
            );

            if (["ROOM", "WARD"].includes(location_level)) {
                let ward_code = null;

                if (ward_id) {
                    const wardRes = await client.query(
                        `SELECT ward_code 
                         FROM wards 
                         WHERE ward_id = $1`,
                        [ward_id]
                    );

                    if (wardRes.rowCount === 0)
                        throw new Error("Invalid ward — cannot assign bed");

                    ward_code = wardRes.rows[0].ward_code;
                }
                                let room_code = null;

                if (room_id) {
                    const roomRes = await client.query(
                        `SELECT room_code
                         FROM rooms
                         WHERE room_id = $1`,
                        [room_id]
                    );

                    if (roomRes.rowCount === 0)
                        throw new Error("Invalid room — cannot assign bed");

                    room_code = roomRes.rows[0].room_code;
                }

                const assetCodeRes = await client.query(
                    `SELECT asset_code
                     FROM asset_master
                     WHERE asset_id = $1
                     AND hospital_id = $2`,
                    [asset_id, hospital_id]
                );

                const asset_code = assetCodeRes.rows[0].asset_code;

                const lastBedRes = await client.query(
                    `SELECT bed_number
                     FROM beds
                     WHERE ward_code = $1
                     AND (room_code IS NOT DISTINCT FROM $2)
                     ORDER BY CAST(SUBSTRING(bed_number FROM '[0-9]+') AS INT) DESC
                     LIMIT 1`,
                    [ward_code, room_code]
                );

                let nextBedNumber = 1;

                if (lastBedRes.rowCount > 0) {
                    const lastNumber = parseInt(
                        lastBedRes.rows[0].bed_number.match(/\d+/)[0]
                    );
                    nextBedNumber = lastNumber + 1;
                }

                const bedNumberFormatted = `B-${String(nextBedNumber).padStart(3, "0")}`;

                await client.query(
                    `
                    INSERT INTO beds (
                        bed_number,
                        ward_code,
                        room_code,
                        asset_id,
                        asset_code,
                        bed_type,
                        status,
                        updated_by,
                        hospital_id
                    )
                    VALUES ($1,$2,$3,$4,$5,$6,'Available',$7,$8)
                    `,
                    [
                        bedNumberFormatted,
                        ward_code,
                        room_code,
                        asset_id,
                        asset_code,
                        bed_type,
                        transferred_by,
                        hospital_id
                    ]
                );
            }
        }

        // REGENERATE QR CODE WITH NEW LOCATION
        const qrDataRes = await client.query(
            `
            SELECT
                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.brand,
                am.model,
                am.serial_number,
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
               AND al.is_active = TRUE
               AND al.hospital_id = am.hospital_id
            LEFT JOIN buildings b
                ON b.building_id = al.building_id
               AND b.hospital_id = am.hospital_id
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

        const d = qrDataRes.rows[0];

        const formatDate = (dt) =>
            (!dt ? "N/A" : new Date(dt).toLocaleDateString("en-GB"));

        const qrText = `
             ASSET INFORMATION
             ========================
             QR ID: ${uuidv4()}

             ASSET DETAILS
             ------------------------
             Code: ${d.asset_code}
             Name: ${d.asset_name}
             Brand: ${d.brand || "N/A"}
             Model: ${d.model}
             Serial: ${d.serial_number}

             PURCHASE & INSTALLATION
             ------------------------
             Purchase Date: ${formatDate(d.purchase_date)}
             Installation Date: ${formatDate(d.installation_date)}
             Purchase Cost: ${d.purchase_cost || "N/A"}
             Invoice No: ${d.invoice_number || "N/A"}

             WARRANTY / CONTRACT
             ------------------------
             Warranty: ${formatDate(d.warranty_start)} → ${formatDate(d.warranty_end)}
             AMC: ${formatDate(d.amc_start)} → ${formatDate(d.amc_end)}
             CMC: ${formatDate(d.cmc_start)} → ${formatDate(d.cmc_end)}

             LOCATION DETAILS
             -------------------------
             Building: ${d.building_name || "N/A"}
             Floor: ${d.floor_name || "N/A"}
             Ward: ${d.ward_name || "N/A"}
             Room: ${d.room_name || "N/A"}
             Level: ${d.location_level || "N/A"}
             Assigned: ${d.assigned_date ? formatDate(d.assigned_date) : "N/A"}

             SYSTEM INFO
             ------------------------
             Asset ID: ${d.asset_id}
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
                updated_by = $3,
                updated_at = NOW()
            WHERE asset_id = $1
              AND hospital_id = $4
            `,
            [asset_id, qrCodeURL, transferred_by, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Asset transferred successfully",
            movement_id,
            qr_code_url: qrCodeURL,
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Asset Transfer Error:", err);

        return res.status(400).json({
            success: false,
            error: err.message || "Internal server error",
        });
    } finally {
        client.release();
    }
};


export const logAssetVerification = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            asset_id,

            assigned_building_id,
            assigned_floor_id,
            assigned_ward_id,
            assigned_room_id,
            assigned_location_level,

            scanned_building_id,
            scanned_floor_id,
            scanned_ward_id,
            scanned_room_id,
            scanned_location_level,

            verification_status,
            mismatch_reason,
            remarks
        } = req.body;

        const verified_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        // BASIC VALIDATIONS
        if (!asset_id)
            return res.status(400).json({ error: "Asset ID is required" });

        if (!assigned_building_id)
            return res.status(400).json({ error: "Assigned building is required" });

        if (!scanned_building_id)
            return res.status(400).json({ error: "Scanned building is required" });

        if (!assigned_location_level || !scanned_location_level)
            return res.status(400).json({ error: "Location level is required" });

        if (!["BUILDING", "FLOOR", "WARD", "ROOM"].includes(assigned_location_level))
            return res.status(400).json({ error: "Invalid assigned location level" });

        if (!["BUILDING", "FLOOR", "WARD", "ROOM"].includes(scanned_location_level))
            return res.status(400).json({ error: "Invalid scanned location level" });

        if (!["VERIFIED", "MISMATCH"].includes(verification_status))
            return res.status(400).json({ error: "Invalid verification status" });

        if (
            verification_status === "MISMATCH" &&
            (!mismatch_reason || mismatch_reason.trim() === "")
        ) {
            return res.status(400).json({
                error: "Mismatch reason is required when status is MISMATCH",
            });
        }

        await client.query("BEGIN");

        // VERIFY ASSET EXISTS
        const assetRes = await client.query(
            `
            SELECT asset_id
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (assetRes.rowCount === 0)
            throw new Error("Invalid Asset ID");

        // SOURCE OF TRUTH: asset_location
        const assignedLocRes = await client.query(
            `
            SELECT *
            FROM asset_location
            WHERE asset_id = $1
              AND hospital_id = $2
              AND is_active = TRUE
            `,
            [asset_id, hospital_id]
        );

        if (assignedLocRes.rowCount === 0)
            throw new Error("No active assigned location found for this asset");

        const systemLocation = assignedLocRes.rows[0];

        // ANTI-TAMPERING CHECK
        if (
            Number(systemLocation.building_id) !== Number(assigned_building_id) ||
            systemLocation.location_level !== assigned_location_level
        ) {
            throw new Error(
                "Assigned location data does not match system records"
            );
        }

        // GET LATEST MOVEMENT
        const movementRes = await client.query(
            `
            SELECT movement_id
            FROM asset_movement
            WHERE asset_id = $1
              AND hospital_id = $2
            ORDER BY moved_on DESC
            LIMIT 1
            `,
            [asset_id, hospital_id]
        );

        const movement_id =
            movementRes.rowCount > 0 ? movementRes.rows[0].movement_id : null;

        // INSERT VERIFICATION LOG
        const insertRes = await client.query(
            `
            INSERT INTO asset_verification_log (
                hospital_id,
                asset_id,
                movement_id,

                assigned_building_id,
                assigned_floor_id,
                assigned_ward_id,
                assigned_room_id,
                assigned_location_level,

                scanned_building_id,
                scanned_floor_id,
                scanned_ward_id,
                scanned_room_id,
                scanned_location_level,

                verification_status,
                mismatch_reason,
                remarks,
                verified_by
            )
            VALUES (
                $1,$2,$3,
                $4,$5,$6,$7,$8,
                $9,$10,$11,$12,$13,
                $14,$15,$16,$17
            )
            RETURNING verification_id
            `,
            [
                hospital_id,
                asset_id,
                movement_id,

                assigned_building_id,
                assigned_floor_id || null,
                assigned_ward_id || null,
                assigned_room_id || null,
                assigned_location_level,

                scanned_building_id,
                scanned_floor_id || null,
                scanned_ward_id || null,
                scanned_room_id || null,
                scanned_location_level,

                verification_status,
                mismatch_reason || null,
                remarks || null,
                verified_by
            ]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            message: "Asset verification logged successfully",
            verification_id: insertRes.rows[0].verification_id,
            movement_id
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Asset Verification Error:", err);

        return res.status(400).json({
            success: false,
            error: err.message || "Internal server error",
        });
    } finally {
        client.release();
    }
};

export const getAssetFullHistory = async (req, res) => {
    const { asset_id } = req.params;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
        return res.status(401).json({
            success: false,
            error: "Hospital authentication required",
        });
    }

    if (!asset_id) {
        return res.status(400).json({
            success: false,
            error: "Asset ID is required",
        });
    }

    try {
        // Verify asset belongs to hospital
        const assetCheck = await pool.query(
            `
            SELECT asset_id
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (assetCheck.rowCount === 0) {
            return res.status(404).json({
                success: false,
                error: "Asset not found",
            });
        }

        const result = await pool.query(
            `
            SELECT
                am.movement_id::text        AS event_id,
                am.moved_on                 AS event_date,
                'MOVEMENT'                  AS event_type,
                am.movement_type,
                am.reason                   AS remarks,
                am.to_location_level        AS location_level,
                am.moved_by                 AS transferred_by,
                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name,
                NULL::text                  AS verification_status,
                NULL::text                  AS mismatch_reason

            FROM asset_movement am
            LEFT JOIN buildings b ON b.building_id = am.to_building_id
            LEFT JOIN floors f ON f.floor_id = am.to_floor_id
            LEFT JOIN wards w ON w.ward_id = am.to_ward_id
            LEFT JOIN rooms r ON r.room_id = am.to_room_id
            WHERE am.asset_id = $1
              AND am.hospital_id = $2

            UNION ALL

            SELECT
                avl.verification_id::text   AS event_id,
                avl.verified_at             AS event_date,
                'VERIFICATION'              AS event_type,
                NULL::text                  AS movement_type,
                avl.remarks,
                avl.assigned_location_level AS location_level,
                avl.verified_by             AS transferred_by,
                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name,
                avl.verification_status,
                avl.mismatch_reason

            FROM asset_verification_log avl
            LEFT JOIN buildings b ON b.building_id = avl.assigned_building_id
            LEFT JOIN floors f ON f.floor_id = avl.assigned_floor_id
            LEFT JOIN wards w ON w.ward_id = avl.assigned_ward_id
            LEFT JOIN rooms r ON r.room_id = avl.assigned_room_id
            WHERE avl.asset_id = $1
              AND avl.hospital_id = $2

            ORDER BY event_date DESC
            `,
            [asset_id, hospital_id]
        );

        return res.status(200).json({
            success: true,
            total: result.rowCount,
            data: result.rows,
        });

    } catch (err) {
        console.error("Asset Movement History Error:", err);

        return res.status(500).json({
            success: false,
            error: "Failed to fetch asset movement history",
        });
    }
};

