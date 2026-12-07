import pool from "../../config/database.js";

// Helper functions
const generateNo = (prefix, hospitalCode, seq) => {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return `${hospitalCode}-${prefix}-${date}-${String(seq).padStart(3, "0")}`;
};

// const auditLog = async (
//     hospital_id,
//     action_type,
//     entity_type,
//     entity_id,
//     entity_ref,
//     performed_by,
//     details
// ) => {
//     await pool.query(
//         `
//         INSERT INTO cssd_audit_logs
//         (
//             hospital_id,
//             action_type,
//             entity_type,
//             entity_id,
//             entity_ref,
//             performed_by,
//             details
//         )
//         VALUES ($1,$2,$3,$4,$5,$6,$7)
//         `,
//         [
//             hospital_id,
//             action_type,
//             entity_type,
//             entity_id,
//             entity_ref,
//             performed_by,
//             JSON.stringify(details),
//         ]
//     );
// };

// Phase 1: Collection & Receipt
const auditLog = async (
    db,
    hospital_id,
    action_type,
    entity_type,
    entity_id,
    entity_ref,
    performed_by,
    details
) => {
    await db.query(
        `
        INSERT INTO cssd_audit_logs
        (
            hospital_id,
            action_type,
            entity_type,
            entity_id,
            entity_ref,
            performed_by,
            details
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        `,
        [
            hospital_id,
            action_type,
            entity_type,
            entity_id,
            entity_ref,
            performed_by,
            JSON.stringify(details),
        ]
    );
};



export const createReceipt = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const received_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        await client.query("BEGIN");

        const { department_id, notes, items } = req.body;

        // Validate department belongs to hospital
        const deptCheck = await client.query(
            `
            SELECT dept_id
            FROM departments
            WHERE dept_id = $1
              AND hospital_id = $2
            `,
            [department_id, hospital_id]
        );

        if (deptCheck.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid department for this hospital",
            });
        }

        // Get hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        if (hospitalRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid hospital",
            });
        }

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Hospital-specific sequence (race condition safe)
        const seqRes = await client.query(
            `
            INSERT INTO receipt_sequence (hospital_id, last_number)
            VALUES ($1, 1)
            ON CONFLICT (hospital_id)
            DO UPDATE
            SET last_number = receipt_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const nextNumber = seqRes.rows[0].last_number;

        const receipt_no =
            `${hospital_code}-CSSD-REC-${String(nextNumber).padStart(5, "0")}`;

        const {
            rows: [receipt],
        } = await client.query(
            `
            INSERT INTO cssd_receipts
            (
                hospital_id,
                receipt_no,
                department_id,
                received_by,
                notes
            )
            VALUES ($1,$2,$3,$4,$5)
            RETURNING *
            `,
            [hospital_id, receipt_no, department_id, received_by, notes]
        );

        const savedItems = [];

        for (const item of items) {
            // Validate instrument belongs to hospital
            const instrumentCheck = await client.query(
                `
                SELECT id
                FROM instruments
                WHERE id = $1
                  AND hospital_id = $2
                `,
                [item.instrument_id, hospital_id]
            );

            if (instrumentCheck.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: `Invalid instrument ${item.instrument_id} for this hospital`,
                });
            }

            const {
                rows: [ri],
            } = await client.query(
                `
                INSERT INTO cssd_receipt_items
                (
                    receipt_id,
                    hospital_id,
                    instrument_id,
                    barcode_rfid,
                    quantity,
                    condition,
                    notes
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7)
                RETURNING *
                `,
                [
                    receipt.id,
                    hospital_id,
                    item.instrument_id,
                    item.barcode_rfid,
                    item.quantity,
                    item.condition,
                    item.notes || null,
                ]
            );

            savedItems.push(ri);
        }

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "receipt",
            receipt.id,
            receipt_no,
            received_by,
            {
                items: items.length,
            }
        );

        await client.query("COMMIT");

        res.status(201).json({
            receipt,
            items: savedItems,
        });

    } catch (e) {
        await client.query("ROLLBACK").catch(() => { });
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};

export const getReceipts = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
      SELECT 
        r.*, 
        d.department AS department_name,

        COUNT(DISTINCT ri.id) AS item_count,

        CASE 
          WHEN COUNT(ci.id) > 0 THEN TRUE
          ELSE FALSE
        END AS is_inspected,

        COALESCE(
          JSON_AGG(
            DISTINCT JSONB_BUILD_OBJECT(
              'id', ri.id,
              'instrument_id', ri.instrument_id,
              'barcode_rfid', ri.barcode_rfid,
              'quantity', ri.quantity,
              'condition', ri.condition,
              'notes', ri.notes,
              'created_at', ri.created_at
            )
          ) FILTER (WHERE ri.id IS NOT NULL),
          '[]'
        ) AS receipt_items

      FROM cssd_receipts r

      JOIN departments d
        ON d.dept_id = r.department_id
       AND d.hospital_id = r.hospital_id

      LEFT JOIN cssd_receipt_items ri
        ON ri.receipt_id = r.id
       AND ri.hospital_id = r.hospital_id

      LEFT JOIN cssd_inspections ci
        ON ci.receipt_item_id = ri.id

      WHERE r.hospital_id = $1

      GROUP BY r.id, d.department
      ORDER BY r.received_at DESC
      LIMIT 100
      `,
            [hospital_id]
        );

        return res.json(rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

export const getReceiptById = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            rows: [receipt],
        } = await pool.query(
            `
      SELECT
        r.*,
        d.department AS department_name
      FROM cssd_receipts r
      JOIN departments d
        ON d.dept_id = r.department_id
       AND d.hospital_id = r.hospital_id
      WHERE r.id = $1
        AND r.hospital_id = $2
      `,
            [req.params.id, hospital_id]
        );

        if (!receipt) {
            return res.status(404).json({ error: "Not found" });
        }

        const { rows: items } = await pool.query(
            `
      SELECT
        ri.*,
        i.name AS instrument_name
      FROM cssd_receipt_items ri
      JOIN instruments i
        ON i.id = ri.instrument_id
       AND i.hospital_id = ri.hospital_id
      WHERE ri.receipt_id = $1
        AND ri.hospital_id = $2
      `,
            [req.params.id, hospital_id]
        );

        res.json({
            ...receipt,
            items
        });

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};

export const updateReceipt = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { id } = req.params;
        const { department_id, notes, items = [] } = req.body;

        await client.query("BEGIN");

        // Validate department belongs to same hospital
        const deptCheck = await client.query(
            `
      SELECT dept_id
      FROM departments
      WHERE dept_id = $1
        AND hospital_id = $2
      `,
            [department_id, hospital_id]
        );

        if (deptCheck.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid department for this hospital",
            });
        }

        // 1. Get old receipt + items
        const oldReceiptRes = await client.query(
            `
      SELECT *
      FROM cssd_receipts
      WHERE id = $1
        AND hospital_id = $2
      `,
            [id, hospital_id]
        );

        if (oldReceiptRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Receipt not found" });
        }

        const oldItemsRes = await client.query(
            `
      SELECT *
      FROM cssd_receipt_items
      WHERE receipt_id = $1
        AND hospital_id = $2
      `,
            [id, hospital_id]
        );

        const oldData = {
            receipt: oldReceiptRes.rows[0],
            items: oldItemsRes.rows,
        };

        // 2. Update receipt
        const receiptRes = await client.query(
            `
      UPDATE cssd_receipts
      SET department_id = $1,
          notes = $2
      WHERE id = $3
        AND hospital_id = $4
      RETURNING *
      `,
            [department_id, notes, id, hospital_id]
        );

        const updatedReceipt = receiptRes.rows[0];

        // 3. Handle items
        const existingIds = oldItemsRes.rows.map((i) => i.id);
        const incomingIds = items.filter((i) => i.id).map((i) => i.id);

        const toDelete = existingIds.filter((id) => !incomingIds.includes(id));

        if (toDelete.length > 0) {
            await client.query(
                `
        DELETE FROM cssd_receipt_items
        WHERE id = ANY($1::int[])
          AND hospital_id = $2
        `,
                [toDelete, hospital_id]
            );
        }

        // UPSERT items
        for (const item of items) {
            // Validate instrument
            const instrumentCheck = await client.query(
                `
        SELECT id
        FROM instruments
        WHERE id = $1
          AND hospital_id = $2
        `,
                [item.instrument_id, hospital_id]
            );

            if (instrumentCheck.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: `Invalid instrument ${item.instrument_id}`,
                });
            }

            if (item.id) {
                await client.query(
                    `
          UPDATE cssd_receipt_items
          SET instrument_id = $1,
              barcode_rfid = $2,
              quantity = $3,
              condition = $4,
              notes = $5
          WHERE id = $6
            AND hospital_id = $7
          `,
                    [
                        item.instrument_id,
                        item.barcode_rfid,
                        item.quantity,
                        item.condition,
                        item.notes,
                        item.id,
                        hospital_id,
                    ]
                );
            } else {
                await client.query(
                    `
          INSERT INTO cssd_receipt_items
          (
            receipt_id,
            hospital_id,
            instrument_id,
            barcode_rfid,
            quantity,
            condition,
            notes
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7)
          `,
                    [
                        id,
                        hospital_id,
                        item.instrument_id,
                        item.barcode_rfid,
                        item.quantity,
                        item.condition,
                        item.notes,
                    ]
                );
            }
        }

        // 4. Updated items
        const newItemsRes = await client.query(
            `
      SELECT *
      FROM cssd_receipt_items
      WHERE receipt_id = $1
        AND hospital_id = $2
      `,
            [id, hospital_id]
        );

        const newData = {
            receipt: updatedReceipt,
            items: newItemsRes.rows,
        };

        // 5. Audit log
        await auditLog(
            client,
            hospital_id,
            "UPDATE",
            "receipt",
            id,
            updatedReceipt.receipt_no,
            req.user.id,
            {
                before: oldData,
                after: newData,
            }
        );

        await client.query("COMMIT");

        return res.json(newData);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};

// Phase 2: Inspection & Packaging
export const createInspection = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const packaged_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        await client.query("BEGIN");

        const {
            receipt_item_id,
            instrument_id,
            is_set_complete,
            is_damaged,
            chemical_indicator_placed,
            damage_notes,
        } = req.body;

        // Validate receipt item
        const receiptItemRes = await client.query(
            `
            SELECT *
            FROM cssd_receipt_items
            WHERE id = $1
              AND hospital_id = $2
            `,
            [receipt_item_id, hospital_id]
        );

        if (receiptItemRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid receipt item for this hospital"
            });
        }

        // Validate instrument
        const instrumentRes = await client.query(
            `
            SELECT id
            FROM instruments
            WHERE id = $1
              AND hospital_id = $2
            `,
            [instrument_id, hospital_id]
        );

        if (instrumentRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid instrument for this hospital"
            });
        }

        // Safety check
        if (
            Number(receiptItemRes.rows[0].instrument_id) !== Number(instrument_id)
        ) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Instrument mismatch with receipt item"
            });
        }

        // Prevent duplicate inspection
        const duplicateCheck = await client.query(
            `
            SELECT id
            FROM cssd_inspections
            WHERE receipt_item_id = $1
              AND hospital_id = $2
            `,
            [receipt_item_id, hospital_id]
        );

        if (duplicateCheck.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Inspection already exists for this receipt item"
            });
        }

        // Get hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        if (hospitalRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid hospital"
            });
        }

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Hospital-specific sequence
        const seqRes = await client.query(
            `
            INSERT INTO inspection_sequence (hospital_id, last_number)
            VALUES ($1, 1)
            ON CONFLICT (hospital_id)
            DO UPDATE
            SET last_number = inspection_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const nextNumber = seqRes.rows[0].last_number;

        const inspection_no =
            `${hospital_code}-INS-${String(nextNumber).padStart(3, "0")}`;

        const package_label = is_damaged
            ? null
            : `${hospital_code}-PKG-${String(nextNumber).padStart(3, "0")}`;

        const {
            rows: [ins],
        } = await client.query(
            `
            INSERT INTO cssd_inspections
            (
                hospital_id,
                inspection_no,
                receipt_item_id,
                instrument_id,
                is_set_complete,
                is_damaged,
                chemical_indicator_placed,
                package_label,
                packaged_by,
                damage_notes
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            RETURNING *
            `,
            [
                hospital_id,
                inspection_no,
                receipt_item_id,
                instrument_id,
                is_set_complete,
                is_damaged,
                chemical_indicator_placed,
                package_label,
                packaged_by,
                damage_notes,
            ]
        );

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "inspection",
            ins.id,
            inspection_no,
            packaged_by,
            {
                is_damaged,
            }
        );

        await client.query("COMMIT");

        res.status(201).json(ins);

    } catch (e) {
        await client.query("ROLLBACK").catch(() => { });
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};

export const updateInspection = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const { id } = req.params;

        const {
            is_set_complete,
            is_damaged,
            chemical_indicator_placed,
            damage_notes,
        } = req.body;

        // Check inspection belongs to hospital
        const inspectionCheck = await pool.query(
            `
            SELECT id
            FROM cssd_inspections
            WHERE id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (inspectionCheck.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Inspection record not found",
            });
        }

        // Block edit if loaded into sterilization batch
        const { rows: batchCheck } = await pool.query(
            `
            SELECT bp.id
            FROM cssd_batch_packages bp
            JOIN cssd_inspections ins
              ON ins.id = bp.inspection_id
            WHERE ins.id = $1
              AND ins.hospital_id = $2
              AND bp.hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (batchCheck.length > 0) {
            return res.status(400).json({
                success: false,
                message:
                    "Cannot edit — this package has already been loaded into a sterilization batch.",
            });
        }

        // If damaged, clear package label
        const packageLabelUpdate = is_damaged
            ? ", package_label = NULL"
            : "";

        const {
            rows: [updated],
        } = await pool.query(
            `
            UPDATE cssd_inspections
            SET
                is_set_complete = $1,
                is_damaged = $2,
                chemical_indicator_placed = $3,
                damage_notes = $4
                ${packageLabelUpdate}
            WHERE id = $5
              AND hospital_id = $6
            RETURNING *
            `,
            [
                is_set_complete,
                is_damaged,
                chemical_indicator_placed,
                damage_notes || null,
                id,
                hospital_id,
            ]
        );

        await auditLog(
            pool,
            hospital_id,
            "UPDATE",
            "inspection",
            updated.id,
            updated.inspection_no,
            req.user.id,
            {
                changes: {
                    is_set_complete,
                    is_damaged,
                    chemical_indicator_placed,
                    damage_notes,
                },
                package_label_cleared: is_damaged,
            }
        );

        return res.status(200).json({
            success: true,
            data: updated,
            message: is_damaged
                ? "Inspection updated. Package label cleared — item will not proceed to sterilization."
                : "Inspection updated successfully.",
        });
    } catch (e) {
        return res.status(500).json({
            success: false,
            error: e.message,
        });
    }
};

export const getInspections = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                ins.*,

                i.name AS instrument_name,
                i.is_set,
                i.set_composition_count,

                ri.barcode_rfid,
                ri.condition AS received_condition,
                ri.quantity,

                r.receipt_no,
                d.department AS department_name,

                CASE
                    WHEN bp.id IS NOT NULL THEN TRUE
                    ELSE FALSE
                END AS batch_loaded

            FROM cssd_inspections ins

            LEFT JOIN instruments i
                ON i.id = ins.instrument_id
               AND i.hospital_id = ins.hospital_id

            LEFT JOIN cssd_receipt_items ri
                ON ri.id = ins.receipt_item_id
               AND ri.hospital_id = ins.hospital_id

            LEFT JOIN cssd_receipts r
                ON r.id = ri.receipt_id
               AND r.hospital_id = ins.hospital_id

            LEFT JOIN departments d
                ON d.dept_id = r.department_id
               AND d.hospital_id = ins.hospital_id

            LEFT JOIN cssd_batch_packages bp
                ON bp.inspection_id = ins.id
               AND bp.hospital_id = ins.hospital_id

            WHERE ins.hospital_id = $1

            ORDER BY ins.packaged_at DESC
            LIMIT 100
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message
        });
    }
};

export const getPendingReceiptItems = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const query = `
            SELECT
                ri.id,
                ri.receipt_id,
                ri.instrument_id,
                ri.barcode_rfid,
                ri.quantity,
                ri.condition,
                ri.notes,

                r.receipt_no,
                r.received_at,

                i.name AS instrument_name,
                i.is_set,
                i.set_composition_count,

                d.department AS department_name

            FROM cssd_receipt_items ri

            JOIN cssd_receipts r
              ON r.id = ri.receipt_id
             AND r.hospital_id = ri.hospital_id

            JOIN instruments i
              ON i.id = ri.instrument_id
             AND i.hospital_id = ri.hospital_id

            JOIN departments d
              ON d.dept_id = r.department_id
             AND d.hospital_id = ri.hospital_id

            WHERE ri.hospital_id = $1
              AND NOT EXISTS (
                SELECT 1
                FROM cssd_inspections ci
                WHERE ci.receipt_item_id = ri.id
                  AND ci.hospital_id = ri.hospital_id
              )

            ORDER BY r.received_at ASC
        `;

        const { rows } = await pool.query(query, [hospital_id]);

        res.status(200).json({
            success: true,
            count: rows.length,
            data: rows,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch pending receipt items",
            error: error.message,
        });
    }
};

// Phase 3: Sterilization & Batch Management
export const createBatch = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const operated_by = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const {
            sterilizer_id,
            method,
            temperature_celsius,
            pressure_kpa,
            duration_minutes,
            cycle_start,
            cycle_end,
            cycle_result,
            notes,
            package_ids,
        } = req.body;

        // Get hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        if (hospitalRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid hospital"
            });
        }

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Validate sterilizer belongs to hospital
        const sterilizerRes = await client.query(
            `
            SELECT id
            FROM sterilizers
            WHERE id = $1
              AND hospital_id = $2
            `,
            [sterilizer_id, hospital_id]
        );

        if (sterilizerRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid sterilizer"
            });
        }

        // Race-condition safe sequence
        const seqRes = await client.query(
            `
            INSERT INTO batch_sequence (hospital_id, last_number)
            VALUES ($1, 1)
            ON CONFLICT (hospital_id)
            DO UPDATE
            SET last_number = batch_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const next_number = seqRes.rows[0].last_number;
        const year = new Date().getFullYear();

        const batch_no =
            `${hospital_code}-BATCH-${year}-${String(next_number).padStart(5, "0")}`;

        const {
            rows: [batch],
        } = await client.query(
            `
            INSERT INTO cssd_batches
            (
                hospital_id,
                batch_no,
                sterilizer_id,
                method,
                temperature_celsius,
                pressure_kpa,
                duration_minutes,
                cycle_start,
                cycle_end,
                cycle_result,
                operated_by,
                notes,
                status
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
            RETURNING *
            `,
            [
                hospital_id,
                batch_no,
                sterilizer_id,
                method,
                temperature_celsius,
                pressure_kpa || null,
                duration_minutes || null,
                cycle_start,
                cycle_end,
                cycle_result,
                operated_by,
                notes,
                cycle_result === "Pass"
                    ? "Completed"
                    : cycle_result === "Fail"
                        ? "Failed"
                        : "In Progress",
            ],
        );

        for (const pid of package_ids || []) {
            const {
                rows: [inspection],
            } = await client.query(
                `
                SELECT package_label
                FROM cssd_inspections
                WHERE id = $1
                  AND hospital_id = $2
                `,
                [pid, hospital_id]
            );

            if (!inspection) {
                throw new Error(`Invalid package id: ${pid}`);
            }

            await client.query(
                `
                INSERT INTO cssd_batch_packages
                (
                    batch_id,
                    inspection_id,
                    hospital_id,
                    package_label
                )
                VALUES ($1,$2,$3,$4)
                `,
                [batch.id, pid, hospital_id, inspection.package_label]
            );
        }

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "batch",
            batch.id,
            batch_no,
            operated_by,
            {
                method,
                cycle_result,
            }
        );

        await client.query("COMMIT");

        res.status(201).json(batch);

    } catch (e) {
        await client.query("ROLLBACK").catch(() => { });
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};

export const updateBatch = async (req, res) => {
    try {
        const { id } = req.params;
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const {
            cycle_result,
            cycle_start,
            cycle_end,
            temperature_celsius,
            pressure_kpa,
            duration_minutes,
            notes,
        } = req.body;

        // Block edit if indicator test already exists
        const { rows: testCheck } = await pool.query(
            `
            SELECT id
            FROM cssd_indicator_tests
            WHERE batch_id = $1
              AND hospital_id = $2
            LIMIT 1
            `,
            [id, hospital_id]
        );

        if (testCheck.length > 0) {
            return res.status(400).json({
                success: false,
                message:
                    "Cannot edit — Phase 4 indicator test has already been recorded for this batch.",
            });
        }

        // Check batch belongs to hospital and not recalled
        const { rows: [existing] } = await pool.query(
            `
            SELECT status, batch_no
            FROM cssd_batches
            WHERE id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Batch not found",
            });
        }

        if (existing.status === "Recalled") {
            return res.status(400).json({
                success: false,
                message: "Cannot edit — batch has been recalled.",
            });
        }

        // Derive status
        const newStatus =
            cycle_result === "Pass"
                ? "Completed"
                : cycle_result === "Fail"
                    ? "Failed"
                    : "In Progress";

        const { rows: [updated] } = await pool.query(
            `
            UPDATE cssd_batches
            SET
                cycle_result        = $1,
                cycle_start         = $2,
                cycle_end           = $3,
                temperature_celsius = $4,
                pressure_kpa        = $5,
                duration_minutes    = $6,
                notes               = $7,
                status              = $8
            WHERE id = $9
              AND hospital_id = $10
            RETURNING *
            `,
            [
                cycle_result,
                cycle_start,
                cycle_end || null,
                temperature_celsius || null,
                pressure_kpa || null,
                duration_minutes || null,
                notes || null,
                newStatus,
                id,
                hospital_id,
            ]
        );

        await auditLog(
            pool,
            hospital_id,
            "UPDATE",
            "batch",
            updated.id,
            updated.batch_no,
            req.user.id,
            {
                changes: {
                    cycle_result,
                    cycle_start,
                    cycle_end,
                    temperature_celsius,
                    pressure_kpa,
                    duration_minutes,
                    notes,
                },
                new_status: newStatus,
            }
        );

        return res.status(200).json({
            success: true,
            data: updated,
            message: "Batch updated successfully.",
        });

    } catch (e) {
        return res.status(500).json({
            success: false,
            error: e.message,
        });
    }
};

export const getBatches = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                b.*,
                s.name AS sterilizer_name,
                COUNT(DISTINCT bp.id) AS package_count,

                CASE
                    WHEN COUNT(DISTINCT it.id) > 0 THEN TRUE
                    ELSE FALSE
                END AS indicator_tested,

                (
                    SELECT it2.result
                    FROM cssd_indicator_tests it2
                    WHERE it2.batch_id = b.id
                      AND it2.hospital_id = b.hospital_id
                    ORDER BY it2.created_at DESC
                    LIMIT 1
                ) AS indicator_test_result

            FROM cssd_batches b

            LEFT JOIN sterilizers s
                ON s.id = b.sterilizer_id
               AND s.hospital_id = b.hospital_id

            LEFT JOIN cssd_batch_packages bp
                ON bp.batch_id = b.id
               AND bp.hospital_id = b.hospital_id

            LEFT JOIN cssd_indicator_tests it
                ON it.batch_id = b.id
               AND it.hospital_id = b.hospital_id

            WHERE b.hospital_id = $1

            GROUP BY b.id, s.name
            ORDER BY b.created_at DESC
            LIMIT 100
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message
        });
    }
};

export const getBatchById = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const {
            rows: [batch],
        } = await pool.query(
            `
            SELECT
                b.*,
                s.name AS sterilizer_name
            FROM cssd_batches b
            LEFT JOIN sterilizers s
                ON s.id = b.sterilizer_id
               AND s.hospital_id = b.hospital_id
            WHERE b.id = $1
              AND b.hospital_id = $2
            `,
            [req.params.id, hospital_id]
        );

        if (!batch) {
            return res.status(404).json({
                error: "Not found"
            });
        }

        const { rows: packages } = await pool.query(
            `
            SELECT
                bp.*,
                ins.inspection_no,
                i.name AS instrument_name
            FROM cssd_batch_packages bp
            LEFT JOIN cssd_inspections ins
                ON ins.id = bp.inspection_id
               AND ins.hospital_id = bp.hospital_id
            LEFT JOIN instruments i
                ON i.id = ins.instrument_id
               AND i.hospital_id = bp.hospital_id
            WHERE bp.batch_id = $1
              AND bp.hospital_id = $2
            `,
            [req.params.id, hospital_id]
        );

        res.json({
            ...batch,
            packages
        });
    } catch (e) {
        res.status(500).json({
            error: e.message
        });
    }
};

export const getPendingPackages = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const query = `
            SELECT
                ins.id,
                ins.inspection_no,
                ins.package_label,
                ins.packaged_at,
                ins.packaged_by,
                ins.instrument_id,

                i.name AS instrument_name,
                i.is_set,
                i.set_composition_count,

                r.receipt_no,
                d.department AS department_name

            FROM cssd_inspections ins

            JOIN instruments i
              ON i.id = ins.instrument_id
             AND i.hospital_id = ins.hospital_id

            JOIN cssd_receipt_items ri
              ON ri.id = ins.receipt_item_id
             AND ri.hospital_id = ins.hospital_id

            JOIN cssd_receipts r
              ON r.id = ri.receipt_id
             AND r.hospital_id = ins.hospital_id

            JOIN departments d
              ON d.dept_id = r.department_id
             AND d.hospital_id = ins.hospital_id

            WHERE ins.hospital_id = $1
              AND ins.chemical_indicator_placed = TRUE
              AND ins.is_damaged = FALSE
              AND ins.is_set_complete = TRUE
              AND ins.package_label IS NOT NULL
              AND NOT EXISTS (
                    SELECT 1
                    FROM cssd_batch_packages bp
                    WHERE bp.inspection_id = ins.id
                      AND bp.hospital_id = ins.hospital_id
              )

            ORDER BY ins.packaged_at ASC
        `;

        const { rows } = await pool.query(query, [hospital_id]);

        res.status(200).json({
            success: true,
            count: rows.length,
            data: rows,
        });
    } catch (e) {
        res.status(500).json({
            success: false,
            error: e.message,
        });
    }
};

// PHASE 4: Validation & QA
export const createIndicatorTest = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const tested_by = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            batch_id,
            indicator_type,
            indicator_brand,
            lot_no,
            result,
            incubation_hours,
            notes,
        } = req.body;

        // Validate batch
        const batchRes = await client.query(
            `
            SELECT id, batch_no
            FROM cssd_batches
            WHERE id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        if (batchRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid batch for this hospital",
            });
        }

        // Get hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Generate hospital-specific test no
        const seqRes = await client.query(
            `
            SELECT COALESCE(
                MAX(CAST(RIGHT(test_no, 5) AS INTEGER)),
                0
            ) + 1 AS next_number
            FROM cssd_indicator_tests
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        const test_no =
            `${hospital_code}-IND-${String(seqRes.rows[0].next_number).padStart(5, "0")}`;

        const {
            rows: [test],
        } = await client.query(
            `
            INSERT INTO cssd_indicator_tests
            (
                hospital_id,
                test_no,
                batch_id,
                indicator_type,
                indicator_brand,
                lot_no,
                result,
                incubation_hours,
                tested_by,
                notes
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
            RETURNING *
            `,
            [
                hospital_id,
                test_no,
                batch_id,
                indicator_type,
                indicator_brand,
                lot_no,
                result,
                incubation_hours,
                tested_by,
                notes,
            ]
        );

        // Auto recall if biological fail
        if (result === "Fail" && indicator_type === "Biological") {
            await client.query(
                `
                UPDATE cssd_batches
                SET status = 'Failed'
                WHERE id = $1
                  AND hospital_id = $2
                `,
                [batch_id, hospital_id]
            );

            await client.query(
                `
                UPDATE cssd_sterile_inventory
                SET status = 'Recalled'
                WHERE batch_id = $1
                  AND hospital_id = $2
                `,
                [batch_id, hospital_id]
            );

            // Generate recall number
            const recallSeq = await client.query(
                `
                SELECT COALESCE(
                    MAX(CAST(RIGHT(recall_no, 5) AS INTEGER)),
                    0
                ) + 1 AS next_number
                FROM cssd_recalls
                WHERE hospital_id = $1
                `,
                [hospital_id]
            );

            const recall_no =
                `${hospital_code}-RCL-${String(recallSeq.rows[0].next_number).padStart(5, "0")}`;

            const { rows: issuedRows } = await client.query(
                `
                SELECT
                    iss.qty_issued,
                    d.department AS dept_name
                FROM cssd_issues iss
                JOIN cssd_sterile_inventory si
                    ON si.id = iss.sterile_lot_id
                JOIN departments d
                    ON d.dept_id = iss.department_id
                WHERE si.batch_id = $1
                  AND iss.hospital_id = $2
                  AND si.hospital_id = $2
                  AND d.hospital_id = $2
                `,
                [batch_id, hospital_id]
            );

            const items_recalled = issuedRows.reduce(
                (sum, row) => sum + Number(row.qty_issued),
                0
            );

            const depts = [
                ...new Set(issuedRows.map((r) => r.dept_name)),
            ].join(", ");

            await client.query(
                `
                INSERT INTO cssd_recalls
                (
                    hospital_id,
                    recall_no,
                    batch_id,
                    recall_reason,
                    items_recalled,
                    depts_notified,
                    initiated_by
                )
                VALUES ($1,$2,$3,$4,$5,$6,$7)
                `,
                [
                    hospital_id,
                    recall_no,
                    batch_id,
                    "Biological indicator test failed — auto-initiated",
                    items_recalled,
                    depts || "None",
                    tested_by,
                ]
            );

            await auditLog(
                client,
                hospital_id,
                "FAIL_ALERT",
                "indicator_test",
                test.id,
                test_no,
                tested_by,
                {
                    message:
                        "Biological indicator failed — recall auto-initiated",
                    recall_no,
                }
            );
        }

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "indicator_test",
            test.id,
            test_no,
            tested_by,
            {
                indicator_type,
                result,
            }
        );

        await client.query("COMMIT");

        res.status(201).json(test);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};
export const updateIndicatorTest = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const updated_by = req.user?.id;
        const { id } = req.params;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const {
            result,
            indicator_brand,
            lot_no,
            incubation_hours,
            notes,
        } = req.body;

        // Get existing test
        const { rows: [existing] } = await client.query(
            `
            SELECT
                it.*,
                b.status AS batch_status,
                b.batch_no
            FROM cssd_indicator_tests it
            JOIN cssd_batches b
              ON b.id = it.batch_id
             AND b.hospital_id = it.hospital_id
            WHERE it.id = $1
              AND it.hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (!existing) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Test not found",
            });
        }

        // Block edit if recall exists
        const { rows: recallCheck } = await client.query(
            `
            SELECT id
            FROM cssd_recalls
            WHERE batch_id = $1
              AND hospital_id = $2
              AND status != 'Resolved'
            `,
            [existing.batch_id, hospital_id]
        );

        if (recallCheck.length > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message:
                    "Cannot edit — a recall has already been initiated for this batch.",
            });
        }

        // Update indicator test
        const { rows: [updated] } = await client.query(
            `
            UPDATE cssd_indicator_tests
            SET
                result = $1,
                indicator_brand = $2,
                lot_no = $3,
                incubation_hours = $4,
                notes = $5
            WHERE id = $6
              AND hospital_id = $7
            RETURNING *
            `,
            [
                result,
                indicator_brand || null,
                lot_no || null,
                incubation_hours || null,
                notes || null,
                id,
                hospital_id,
            ]
        );

        // Biological status handling
        if (existing.indicator_type === "Biological") {

            if (result === "Fail" && existing.result !== "Fail") {
                await client.query(
                    `
                    UPDATE cssd_batches
                    SET status = 'Failed'
                    WHERE id = $1
                      AND hospital_id = $2
                    `,
                    [existing.batch_id, hospital_id]
                );

                await auditLog(
                    client,
                    hospital_id,
                    "FAIL_ALERT",
                    "indicator_test",
                    updated.id,
                    updated.test_no,
                    updated_by || existing.tested_by,
                    {
                        message: `Biological indicator changed to Failed — batch ${existing.batch_no} flagged`
                    }
                );

            } else if (result === "Pass" && existing.result === "Fail") {
                await client.query(
                    `
                    UPDATE cssd_batches
                    SET status = 'Completed'
                    WHERE id = $1
                      AND hospital_id = $2
                    `,
                    [existing.batch_id, hospital_id]
                );

                await auditLog(
                    client,
                    hospital_id,
                    "STATUS_REVERT",
                    "indicator_test",
                    updated.id,
                    updated.test_no,
                    updated_by || existing.tested_by,
                    {
                        message: `Biological indicator corrected to Pass — batch ${existing.batch_no} reverted to Completed`
                    }
                );
            }
        }

        // Main audit log
        await auditLog(
            client,
            hospital_id,
            "UPDATE",
            "indicator_test",
            updated.id,
            updated.test_no,
            updated_by || existing.tested_by,
            {
                changes: {
                    result,
                    indicator_brand,
                    lot_no,
                    incubation_hours,
                    notes,
                },
                previous_result: existing.result,
                batch_id: existing.batch_id,
            }
        );

        await client.query("COMMIT");

        return res.status(200).json({
            success: true,
            data: updated,
            message: "Indicator test updated successfully.",
        });

    } catch (e) {
        await client.query("ROLLBACK");
        return res.status(500).json({
            success: false,
            error: e.message,
        });
    } finally {
        client.release();
    }
};

export const getIndicatorTests = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                it.*,
                b.batch_no,
                b.method,
                b.status AS batch_status,

                CASE
                    WHEN COUNT(rc.id) > 0 THEN TRUE
                    ELSE FALSE
                END AS recall_initiated

            FROM cssd_indicator_tests it

            JOIN cssd_batches b
              ON b.id = it.batch_id
             AND b.hospital_id = it.hospital_id

            LEFT JOIN cssd_recalls rc
              ON rc.batch_id = it.batch_id
             AND rc.hospital_id = it.hospital_id
             AND rc.status != 'Resolved'

            WHERE it.hospital_id = $1

            GROUP BY
                it.id,
                b.batch_no,
                b.method,
                b.status

            ORDER BY it.tested_at DESC
            LIMIT 100
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message,
        });
    }
};

// PHASE 5: Storage & Inventory
export const createInventoryEntry = async (req, res) => {
    console.log("createInventoryEntry called");
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const performed_by = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            batch_id,
            instrument_id,
            qty_sterilized,
            sterilized_on,
            storage_location,
        } = req.body;

        // Validate batch
        const { rows: [batch] } = await client.query(
            `
            SELECT status
            FROM cssd_batches
            WHERE id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        if (!batch) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Batch not found" });
        }

        if (batch.status !== "Completed") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Only Completed batches can be added to inventory",
            });
        }

        // Validate instrument
        const { rows: [instr] } = await client.query(
            `
            SELECT shelf_life_days
            FROM instruments
            WHERE id = $1
              AND hospital_id = $2
            `,
            [instrument_id, hospital_id]
        );

        if (!instr) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid instrument",
            });
        }

        // Check instrument belongs to batch + get total batch quantity
        const qtyCheck = await client.query(
            `
            SELECT COALESCE(SUM(ri.quantity),0) AS total_qty
            FROM cssd_batch_packages bp
            JOIN cssd_inspections ci
              ON ci.id = bp.inspection_id
             AND ci.hospital_id = bp.hospital_id
            JOIN cssd_receipt_items ri
              ON ri.id = ci.receipt_item_id
             AND ri.hospital_id = ci.hospital_id
            WHERE bp.batch_id = $1
              AND bp.hospital_id = $2
              AND ci.instrument_id = $3
            `,
            [batch_id, hospital_id, instrument_id]
        );

        const totalBatchQty = Number(qtyCheck.rows[0].total_qty);

        if (totalBatchQty === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Selected instrument does not belong to this sterilization batch",
            });
        }

        // Already existing inventory qty for same batch + instrument
        const usedQtyRes = await client.query(
            `
            SELECT COALESCE(SUM(qty_sterilized),0) AS used_qty
            FROM cssd_sterile_inventory
            WHERE batch_id = $1
              AND instrument_id = $2
              AND hospital_id = $3
            `,
            [batch_id, instrument_id, hospital_id]
        );

        const alreadyUsedQty = Number(usedQtyRes.rows[0].used_qty);

        if ((alreadyUsedQty + Number(qty_sterilized)) > totalBatchQty) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: `Quantity exceeds sterilized batch quantity. Available: ${totalBatchQty - alreadyUsedQty}`,
            });
        }

        // Get hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Generate sequence
        const seqRes = await client.query(
            `
            INSERT INTO sterile_lot_sequence (hospital_id, last_number)
            VALUES ($1,1)
            ON CONFLICT (hospital_id)
            DO UPDATE SET last_number = sterile_lot_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const seq = seqRes.rows[0].last_number;
        const year = new Date().getFullYear();

        const sterile_lot_no =
            `${hospital_code}-SL-${year}-${String(seq).padStart(5, "0")}`;

        // Calculate expiry
        const expiry_date = new Date(sterilized_on);
        expiry_date.setDate(
            expiry_date.getDate() + (instr.shelf_life_days || 180)
        );

        // Insert inventory
        const { rows: [entry] } = await client.query(
            `
            INSERT INTO cssd_sterile_inventory
            (
                sterile_lot_no,
                hospital_id,
                batch_id,
                instrument_id,
                qty_sterilized,
                qty_available,
                sterilized_on,
                expiry_date,
                storage_location
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
            RETURNING *
            `,
            [
                sterile_lot_no,
                hospital_id,
                batch_id,
                instrument_id,
                qty_sterilized,
                qty_sterilized,
                sterilized_on,
                expiry_date.toISOString().slice(0, 10),
                storage_location,
            ]
        );

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "inventory",
            entry.id,
            entry.sterile_lot_no,
            performed_by,
            {
                batch_id,
                instrument_id,
                qty_sterilized,
            }
        );
console.log("Inventory entry created");
        await client.query("COMMIT");

        res.status(201).json(entry);

    } catch (e) {
        await client.query("ROLLBACK");
        console.log("Error creating inventory entry:", e);
        res.status(500).json({
            error: e.message,
        });
    } finally {
        client.release();
    }
};

export const getInventory = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                si.*,
                i.name AS instrument_name,
                i.shelf_life_days,
                b.batch_no,
                CASE
                    WHEN si.status = 'Recalled' THEN 'Recalled'
                    WHEN si.expiry_date < CURRENT_DATE THEN 'Expired'
                    WHEN si.expiry_date < CURRENT_DATE + INTERVAL '30 days'
                        THEN 'Expiring Soon'
                    ELSE si.status
                END AS display_status
            FROM cssd_sterile_inventory si
            JOIN instruments i
                ON i.id = si.instrument_id
               AND i.hospital_id = si.hospital_id
            JOIN cssd_batches b
                ON b.id = si.batch_id
               AND b.hospital_id = si.hospital_id
            WHERE si.hospital_id = $1
            ORDER BY si.expiry_date ASC
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message,
        });
    }
};

export const updateInventory = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const performed_by = req.user?.id;
        const { id } = req.params;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            batch_id,
            instrument_id,
            qty_sterilized,
            sterilized_on,
            storage_location,
        } = req.body;

        await client.query("BEGIN");

        // 1. Get old inventory
        const oldRes = await client.query(
            `
            SELECT *
            FROM cssd_sterile_inventory
            WHERE id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (oldRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Lot not found",
            });
        }

        const oldData = oldRes.rows[0];

        // 2. Validate batch
        const batchRes = await client.query(
            `
            SELECT status
            FROM cssd_batches
            WHERE id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        if (batchRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid batch",
            });
        }

        // 3. Validate instrument
        const instrumentRes = await client.query(
            `
            SELECT shelf_life_days
            FROM instruments
            WHERE id = $1
              AND hospital_id = $2
            `,
            [instrument_id, hospital_id]
        );

        if (instrumentRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid instrument",
            });
        }

        const shelf_life_days =
            instrumentRes.rows[0].shelf_life_days || 180;

        // 4. Validate quantity against batch quantity
        const qtyCheck = await client.query(
            `
            SELECT COALESCE(SUM(ri.quantity),0) AS total_qty
            FROM cssd_batch_packages bp
            JOIN cssd_inspections ci
              ON ci.id = bp.inspection_id
             AND ci.hospital_id = bp.hospital_id
            JOIN cssd_receipt_items ri
              ON ri.id = ci.receipt_item_id
             AND ri.hospital_id = ci.hospital_id
            WHERE bp.batch_id = $1
              AND bp.hospital_id = $2
              AND ci.instrument_id = $3
            `,
            [batch_id, hospital_id, instrument_id]
        );

        const totalBatchQty = Number(qtyCheck.rows[0].total_qty);

        if (totalBatchQty === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Instrument does not belong to batch",
            });
        }

        const otherInventoryRes = await client.query(
            `
            SELECT COALESCE(SUM(qty_sterilized),0) AS used_qty
            FROM cssd_sterile_inventory
            WHERE batch_id = $1
              AND instrument_id = $2
              AND hospital_id = $3
              AND id != $4
            `,
            [batch_id, instrument_id, hospital_id, id]
        );

        const usedQty = Number(otherInventoryRes.rows[0].used_qty);

        if ((usedQty + Number(qty_sterilized)) > totalBatchQty) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: `Quantity exceeds batch quantity. Available: ${totalBatchQty - usedQty
                    }`,
            });
        }

        // 5. Qty available adjustment
        const qtyDiff = qty_sterilized - oldData.qty_sterilized;
        const newQtyAvailable = oldData.qty_available + qtyDiff;

        if (newQtyAvailable < 0) {
            throw new Error(
                "Invalid quantity update (already issued items)"
            );
        }

        // 6. Expiry date recalculation
        const expiry_date = new Date(sterilized_on);
        expiry_date.setDate(
            expiry_date.getDate() + shelf_life_days
        );

        // 7. Update
        const { rows } = await client.query(
            `
            UPDATE cssd_sterile_inventory
            SET batch_id = $1,
                instrument_id = $2,
                qty_sterilized = $3,
                qty_available = $4,
                sterilized_on = $5,
                expiry_date = $6,
                storage_location = $7
            WHERE id = $8
              AND hospital_id = $9
            RETURNING *
            `,
            [
                batch_id,
                instrument_id,
                qty_sterilized,
                newQtyAvailable,
                sterilized_on,
                expiry_date.toISOString().slice(0, 10),
                storage_location,
                id,
                hospital_id,
            ]
        );

        const updated = rows[0];

        await auditLog(
            client,
            hospital_id,
            "UPDATE",
            "inventory",
            id,
            updated.sterile_lot_no,
            performed_by,
            {
                before: oldData,
                after: updated,
            }
        );

        await client.query("COMMIT");

        return res.json(updated);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({
            error: e.message,
        });
    } finally {
        client.release();
    }
};

//  PHASE 6: Issue & Distribution
export const createIssue = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const issued_by = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            department_id,
            sterile_lot_id,
            instrument_id,
            qty_issued,
            notes,
        } = req.body;

        // Validate department
        const deptRes = await client.query(
            `
            SELECT dept_id
            FROM departments
            WHERE dept_id = $1
              AND hospital_id = $2
              AND is_active = true
            `,
            [department_id, hospital_id]
        );

        if (deptRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid department",
            });
        }

        // Lock sterile lot
        const lotRes = await client.query(
            `
            SELECT *
            FROM cssd_sterile_inventory
            WHERE id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [sterile_lot_id, hospital_id]
        );

        if (lotRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Sterile lot not found",
            });
        }

        const lot = lotRes.rows[0];

        if (lot.status === "Recalled") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Cannot issue recalled inventory",
            });
        }

        if (lot.instrument_id !== Number(instrument_id)) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Instrument does not match sterile lot",
            });
        }

        if (Number(lot.qty_available) < Number(qty_issued)) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Insufficient stock",
            });
        }

        // Hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Sequence
        const seqRes = await client.query(
            `
            INSERT INTO issue_sequence (hospital_id, last_number)
            VALUES ($1,1)
            ON CONFLICT (hospital_id)
            DO UPDATE SET last_number = issue_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const seq = seqRes.rows[0].last_number;
        const year = new Date().getFullYear();

        const issue_no =
            `${hospital_code}-ISS-${year}-${String(seq).padStart(5, "0")}`;

        const {
            rows: [issue],
        } = await client.query(
            `
            INSERT INTO cssd_issues
            (
                hospital_id,
                issue_no,
                department_id,
                sterile_lot_id,
                instrument_id,
                qty_issued,
                issued_by,
                notes
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            RETURNING *
            `,
            [
                hospital_id,
                issue_no,
                department_id,
                sterile_lot_id,
                instrument_id,
                qty_issued,
                issued_by,
                notes || null,
            ]
        );

        await client.query(
            `
            UPDATE cssd_sterile_inventory
            SET qty_available = qty_available - $1,
                status = CASE
                    WHEN qty_available - $1 = 0 THEN 'Issued'
                    ELSE status
                END
            WHERE id = $2
              AND hospital_id = $3
            `,
            [qty_issued, sterile_lot_id, hospital_id]
        );

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "issue",
            issue.id,
            issue_no,
            issued_by,
            {
                qty_issued,
                sterile_lot_id,
            }
        );

        await client.query("COMMIT");

        res.status(201).json(issue);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};

export const updateIssue = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const issued_by = req.user?.id;
        const { id } = req.params;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const {
            department_id,
            sterile_lot_id,
            instrument_id,
            qty_issued,
            notes,
        } = req.body;

        // Validate department
        const deptRes = await client.query(
            `
            SELECT dept_id
            FROM departments
            WHERE dept_id = $1
              AND hospital_id = $2
              AND is_active = true
            `,
            [department_id, hospital_id]
        );

        if (deptRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Invalid department",
            });
        }

        // Get existing issue
        const oldIssueRes = await client.query(
            `
            SELECT *
            FROM cssd_issues
            WHERE id = $1
              AND hospital_id = $2
            `,
            [id, hospital_id]
        );

        if (oldIssueRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Issue not found",
            });
        }

        const oldIssue = oldIssueRes.rows[0];

        // Prevent changing sterile lot
        if (Number(sterile_lot_id) !== Number(oldIssue.sterile_lot_id)) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Changing sterile lot is not allowed. Cancel and create new issue.",
            });
        }

        // Prevent changing instrument
        if (Number(instrument_id) !== Number(oldIssue.instrument_id)) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Changing instrument is not allowed. Cancel and create new issue.",
            });
        }

        // Lock inventory row
        const invRes = await client.query(
            `
            SELECT *
            FROM cssd_sterile_inventory
            WHERE id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [oldIssue.sterile_lot_id, hospital_id]
        );

        if (invRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Inventory not found",
            });
        }

        const inventory = invRes.rows[0];

        // Restore old issued quantity
        let newQtyAvailable =
            Number(inventory.qty_available) + Number(oldIssue.qty_issued);

        // Apply new issued quantity
        newQtyAvailable -= Number(qty_issued);

        if (newQtyAvailable < 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Not enough stock available",
            });
        }

        // Update inventory
        await client.query(
            `
            UPDATE cssd_sterile_inventory
            SET qty_available = $1,
                status = CASE
                    WHEN $1 > 0 THEN 'In Stock'
                    ELSE 'Issued'
                END
            WHERE id = $2
              AND hospital_id = $3
            `,
            [newQtyAvailable, oldIssue.sterile_lot_id, hospital_id]
        );

        // Update issue
        const { rows: [updated] } = await client.query(
            `
            UPDATE cssd_issues
            SET department_id = $1,
                qty_issued = $2,
                issued_by = $3,
                notes = $4
            WHERE id = $5
              AND hospital_id = $6
            RETURNING *
            `,
            [
                department_id,
                qty_issued,
                issued_by,
                notes || null,
                id,
                hospital_id,
            ]
        );

        await auditLog(
            client,
            hospital_id,
            "UPDATE",
            "issue",
            updated.id,
            updated.issue_no,
            issued_by,
            {
                before: oldIssue,
                after: updated,
            }
        );

        await client.query("COMMIT");

        return res.json(updated);

    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({
            error: e.message,
        });
    } finally {
        client.release();
    }
};

export const acknowledgeIssue = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const user_id = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { id } = req.params;
        const { acknowledged_by } = req.body;

        // Check issue belongs to hospital
        const { rows: [existing] } = await client.query(
            `
            SELECT *
            FROM cssd_issues
            WHERE id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [id, hospital_id]
        );

        if (!existing) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Issue not found",
            });
        }

        // Prevent double acknowledge
        if (existing.acknowledged_at) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Issue already acknowledged",
            });
        }

        const ackUser = acknowledged_by || user_id;

        const { rows: [issue] } = await client.query(
            `
            UPDATE cssd_issues
            SET acknowledged_by = $1,
                acknowledged_at = NOW()
            WHERE id = $2
              AND hospital_id = $3
            RETURNING *
            `,
            [ackUser, id, hospital_id]
        );

        await auditLog(
            client,
            hospital_id,
            "ACKNOWLEDGE",
            "issue",
            issue.id,
            issue.issue_no,
            user_id,
            {
                acknowledged_by: ackUser,
            }
        );

        await client.query("COMMIT");

        res.json(issue);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({
            error: e.message,
        });
    } finally {
        client.release();
    }
};

export const getIssues = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                iss.*,
                d.department AS department_name,
                i.name AS instrument_name,
                si.sterile_lot_no
            FROM cssd_issues iss
            JOIN departments d
                ON d.dept_id = iss.department_id
               AND d.hospital_id = iss.hospital_id
            JOIN instruments i
                ON i.id = iss.instrument_id
               AND i.hospital_id = iss.hospital_id
            JOIN cssd_sterile_inventory si
                ON si.id = iss.sterile_lot_id
               AND si.hospital_id = iss.hospital_id
            WHERE iss.hospital_id = $1
            ORDER BY iss.issued_at DESC
            LIMIT 100
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message,
        });
    }
};

//  PHASE 7: Recall & Audit
export const createRecall = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const initiated_by = req.user?.id;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { batch_id, recall_reason } = req.body;

        // Validate batch
        const { rows: [batch] } = await client.query(
            `
            SELECT *
            FROM cssd_batches
            WHERE id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        if (!batch) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Batch not found",
            });
        }

        // Prevent duplicate active recalls
        const duplicateRecall = await client.query(
            `
            SELECT id
            FROM cssd_recalls
            WHERE batch_id = $1
              AND hospital_id = $2
              AND status != 'Resolved'
            `,
            [batch_id, hospital_id]
        );

        if (duplicateRecall.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Active recall already exists for this batch",
            });
        }

        // Get affected issued items
        const { rows: issued } = await client.query(
            `
            SELECT iss.qty_issued, d.department AS dept_name
            FROM cssd_issues iss
            JOIN cssd_sterile_inventory si
              ON si.id = iss.sterile_lot_id
             AND si.hospital_id = iss.hospital_id
            JOIN departments d
              ON d.dept_id = iss.department_id
             AND d.hospital_id = iss.hospital_id
            WHERE si.batch_id = $1
              AND si.hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        const items_recalled = issued.reduce(
            (sum, row) => sum + Number(row.qty_issued),
            0
        );

        const depts = [
            ...new Set(issued.map((r) => r.dept_name))
        ].join(", ");

        // Hospital code
        const hospitalRes = await client.query(
            `
            SELECT hospital_code
            FROM hospital_info
            WHERE hospital_id = $1
            `,
            [hospital_id]
        );

        const hospital_code = hospitalRes.rows[0].hospital_code;

        // Recall sequence
        const seqRes = await client.query(
            `
            INSERT INTO recall_sequence (hospital_id, last_number)
            VALUES ($1,1)
            ON CONFLICT (hospital_id)
            DO UPDATE SET last_number = recall_sequence.last_number + 1
            RETURNING last_number
            `,
            [hospital_id]
        );

        const seq = seqRes.rows[0].last_number;
        const year = new Date().getFullYear();

        const recall_no =
            `${hospital_code}-RCL-${year}-${String(seq).padStart(5, "0")}`;

        const { rows: [recall] } = await client.query(
            `
            INSERT INTO cssd_recalls
            (
                hospital_id,
                recall_no,
                batch_id,
                recall_reason,
                items_recalled,
                depts_notified,
                initiated_by
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7)
            RETURNING *
            `,
            [
                hospital_id,
                recall_no,
                batch_id,
                recall_reason,
                items_recalled,
                depts || "None",
                initiated_by,
            ]
        );

        // Mark batch recalled
        await client.query(
            `
            UPDATE cssd_batches
            SET status = 'Recalled'
            WHERE id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        // Mark inventory recalled
        await client.query(
            `
            UPDATE cssd_sterile_inventory
            SET status = 'Recalled'
            WHERE batch_id = $1
              AND hospital_id = $2
            `,
            [batch_id, hospital_id]
        );

        await auditLog(
            client,
            hospital_id,
            "CREATE",
            "recall",
            recall.id,
            recall_no,
            initiated_by,
            {
                items_recalled,
                depts_notified: depts,
            }
        );

        await client.query("COMMIT");

        res.status(201).json(recall);

    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
};


export const resolveRecall = async (req, res) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const hospital_id = req.user?.hospital_id;
        const resolved_by = req.user?.id;
        const { id } = req.params;
        const { resolution_notes } = req.body;

        if (!hospital_id) {
            await client.query("ROLLBACK");
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        // Lock recall row
        const { rows: [existing] } = await client.query(
            `
            SELECT *
            FROM cssd_recalls
            WHERE id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [id, hospital_id]
        );

        if (!existing) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Recall not found",
            });
        }

        // Prevent double resolve
        if (existing.status === "Resolved") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Recall already resolved",
            });
        }

        const { rows: [recall] } = await client.query(
            `
            UPDATE cssd_recalls
            SET status = 'Resolved',
                resolved_at = NOW(),
                resolution_notes = $1
            WHERE id = $2
              AND hospital_id = $3
            RETURNING *
            `,
            [resolution_notes || null, id, hospital_id]
        );

        await auditLog(
            client,
            hospital_id,
            "RESOLVE",
            "recall",
            recall.id,
            recall.recall_no,
            resolved_by,
            {
                resolution_notes,
                previous_status: existing.status,
            }
        );

        await client.query("COMMIT");

        res.json(recall);
    } catch (e) {
        await client.query("ROLLBACK");
        res.status(500).json({
            error: e.message,
        });
    } finally {
        client.release();
    }
};

export const getRecalls = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
            SELECT
                rc.*,
                b.batch_no,
                b.method
            FROM cssd_recalls rc
            JOIN cssd_batches b
                ON b.id = rc.batch_id
               AND b.hospital_id = rc.hospital_id
            WHERE rc.hospital_id = $1
            ORDER BY rc.initiated_at DESC
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message,
        });
    }
};

export const getAuditLogs = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required",
            });
        }

        const { rows } = await pool.query(
            `
            SELECT *
            FROM cssd_audit_logs
            WHERE hospital_id = $1
            ORDER BY performed_at DESC
            LIMIT 200
            `,
            [hospital_id]
        );

        res.json(rows);
    } catch (e) {
        res.status(500).json({
            error: e.message,
        });
    }
};

export const getDashboardStats = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const [
            overviewStats,
            dailyActivityStats,
            sterilizationStats,
            inventoryStats,
            qualityControlStats,
            recallStats,
            recentActivities,
            departmentStats,
        ] = await Promise.all([
            getOverviewStats(hospital_id),
            getDailyActivityStats(hospital_id),
            getSterilizationStats(hospital_id),
            getInventoryStats(hospital_id),
            getQualityControlStats(hospital_id),
            getRecallStats(hospital_id),
            getRecentActivities(hospital_id),
            getDepartmentStats(hospital_id),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                overview: overviewStats,
                daily_activity: dailyActivityStats,
                sterilization: sterilizationStats,
                inventory: inventoryStats,
                quality_control: qualityControlStats,
                recalls: recallStats,
                recent_activities: recentActivities,
                department_stats: departmentStats,
                timestamp: new Date(),
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error fetching dashboard statistics",
            error: error.message,
        });
    }
};

export const getDashboardStatsByDateRange = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        const { start_date, end_date } = req.query;

        if (!start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "Start date and end date are required",
            });
        }

        const [
            rangeOverview,
            rangeSterilization,
            rangeQuality,
        ] = await Promise.all([
            getRangeOverviewStats(hospital_id, start_date, end_date),
            getRangeSterilizationStats(hospital_id, start_date, end_date),
            getRangeQualityStats(hospital_id, start_date, end_date),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                overview: rangeOverview,
                sterilization: rangeSterilization,
                quality_control: rangeQuality,
                date_range: {
                    start_date,
                    end_date,
                },
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Error fetching range statistics",
            error: error.message,
        });
    }
};

// Helper functions
const getOverviewStats = async (hospital_id) => {
    const queries = {
        totalInstruments: `
            SELECT COUNT(*) AS total
            FROM instruments
            WHERE hospital_id = $1
              AND active = true
        `,

        instrumentBreakdown: `
            SELECT
                COUNT(CASE WHEN is_set = true THEN 1 END) AS total_sets,
                COUNT(CASE WHEN is_set = false THEN 1 END) AS total_individual
            FROM instruments
            WHERE hospital_id = $1
              AND active = true
        `,

        todayReceipts: `
            SELECT
                COUNT(DISTINCT r.id) AS count,
                COALESCE(SUM(ri.quantity),0) AS total_items
            FROM cssd_receipts r
            LEFT JOIN cssd_receipt_items ri
                ON ri.receipt_id = r.id
               AND ri.hospital_id = r.hospital_id
            WHERE r.hospital_id = $1
              AND DATE(r.received_at) = CURRENT_DATE
        `,

        todayIssues: `
            SELECT
                COUNT(*) AS count,
                COALESCE(SUM(qty_issued),0) AS total_issued
            FROM cssd_issues
            WHERE hospital_id = $1
              AND DATE(issued_at) = CURRENT_DATE
        `,

        activeBatches: `
            SELECT COUNT(*) AS count
            FROM cssd_batches
            WHERE hospital_id = $1
              AND status = 'In Progress'
        `,

        pendingInspections: `
            SELECT COUNT(DISTINCT ri.id) AS count
            FROM cssd_receipt_items ri
            LEFT JOIN cssd_inspections i
                ON i.receipt_item_id = ri.id
               AND i.hospital_id = ri.hospital_id
            WHERE ri.hospital_id = $1
              AND i.id IS NULL
              AND ri.created_at >= CURRENT_DATE - INTERVAL '7 days'
        `,
    };

    const results = {};

    for (const [key, query] of Object.entries(queries)) {
        const result = await pool.query(query, [hospital_id]);
        results[key] = result.rows[0];
    }

    return results;
};

const getDailyActivityStats = async (hospital_id) => {
    const query = `
        WITH last_7_days AS (
            SELECT generate_series(
                CURRENT_DATE - INTERVAL '6 days',
                CURRENT_DATE,
                INTERVAL '1 day'
            )::DATE AS activity_date
        )
        SELECT
            l7d.activity_date,
            COALESCE(receipts.count, 0) AS receipts_count,
            COALESCE(receipts.items_count, 0) AS items_received,
            COALESCE(issues.count, 0) AS issues_count,
            COALESCE(issues.items_issued, 0) AS items_issued,
            COALESCE(batches.completed, 0) AS batches_completed
        FROM last_7_days l7d

        LEFT JOIN (
            SELECT
                DATE(r.received_at) AS date,
                COUNT(DISTINCT r.id) AS count,
                COALESCE(SUM(ri.quantity), 0) AS items_count
            FROM cssd_receipts r
            LEFT JOIN cssd_receipt_items ri
                ON ri.receipt_id = r.id
               AND ri.hospital_id = r.hospital_id
            WHERE r.hospital_id = $1
            GROUP BY DATE(r.received_at)
        ) receipts
            ON l7d.activity_date = receipts.date

        LEFT JOIN (
            SELECT
                DATE(issued_at) AS date,
                COUNT(*) AS count,
                COALESCE(SUM(qty_issued), 0) AS items_issued
            FROM cssd_issues
            WHERE hospital_id = $1
            GROUP BY DATE(issued_at)
        ) issues
            ON l7d.activity_date = issues.date

        LEFT JOIN (
            SELECT
                DATE(cycle_end) AS date,
                COUNT(*) AS completed
            FROM cssd_batches
            WHERE hospital_id = $1
              AND cycle_result = 'Pass'
              AND status = 'Completed'
            GROUP BY DATE(cycle_end)
        ) batches
            ON l7d.activity_date = batches.date

        ORDER BY l7d.activity_date DESC
    `;

    const result = await pool.query(query, [hospital_id]);
    return result.rows;
};

const getSterilizationStats = async (hospital_id) => {
    const queries = {
        successRate: `
            SELECT
                COUNT(*) AS total_batches,
                COUNT(CASE WHEN cycle_result = 'Pass' THEN 1 END) AS successful_batches,
                ROUND(
                    COUNT(CASE WHEN cycle_result = 'Pass' THEN 1 END)::NUMERIC
                    / NULLIF(COUNT(*), 0) * 100,
                    2
                ) AS success_rate
            FROM cssd_batches
            WHERE hospital_id = $1
              AND status = 'Completed'
        `,

        byMethod: `
            SELECT
                method,
                COUNT(*) AS total_batches,
                COUNT(CASE WHEN cycle_result = 'Pass' THEN 1 END) AS successful,
                ROUND(AVG(duration_minutes))::INT AS avg_duration_minutes,
                ROUND(AVG(temperature_celsius), 1) AS avg_temperature
            FROM cssd_batches
            WHERE hospital_id = $1
              AND status = 'Completed'
            GROUP BY method
        `,

        recentPerformance: `
            SELECT
                DATE(cycle_end) AS date,
                COUNT(*) AS batches,
                COUNT(CASE WHEN cycle_result = 'Pass' THEN 1 END) AS passed,
                COUNT(CASE WHEN cycle_result = 'Fail' THEN 1 END) AS failed
            FROM cssd_batches
            WHERE hospital_id = $1
              AND cycle_end >= CURRENT_DATE - INTERVAL '30 days'
              AND status = 'Completed'
            GROUP BY DATE(cycle_end)
            ORDER BY date DESC
            LIMIT 30
        `,

        sterilizerUtilization: `
            SELECT
                s.name AS sterilizer_name,
                s.method,
                COUNT(b.id) AS total_cycles,
                COUNT(CASE WHEN b.cycle_result = 'Pass' THEN 1 END) AS successful_cycles,
                MAX(b.cycle_end) AS last_cycle
            FROM sterilizers s
            LEFT JOIN cssd_batches b
                ON s.id = b.sterilizer_id
               AND b.hospital_id = s.hospital_id
            WHERE s.hospital_id = $1
              AND s.active = true
            GROUP BY s.id, s.name, s.method
            ORDER BY total_cycles DESC
        `,
    };

    const results = {};

    for (const [key, query] of Object.entries(queries)) {
        const result = await pool.query(query, [hospital_id]);
        results[key] = result.rows;
    }

    return results;
};

const getInventoryStats = async (hospital_id) => {
    const queries = {
        currentStatus: `
            SELECT
                status,
                COUNT(*) AS lot_count,
                COALESCE(SUM(qty_available), 0) AS total_available
            FROM cssd_sterile_inventory
            WHERE hospital_id = $1
            GROUP BY status
        `,

        nearExpiry: `
            SELECT
                i.name AS instrument_name,
                si.sterile_lot_no,
                si.qty_available,
                si.expiry_date,
                (si.expiry_date - CURRENT_DATE) AS days_until_expiry
            FROM cssd_sterile_inventory si
            JOIN instruments i
                ON i.id = si.instrument_id
               AND i.hospital_id = si.hospital_id
            WHERE si.hospital_id = $1
              AND si.status = 'In Stock'
              AND si.expiry_date BETWEEN CURRENT_DATE
                                     AND CURRENT_DATE + INTERVAL '30 days'
            ORDER BY si.expiry_date ASC
            LIMIT 20
        `,

        topIssued: `
            SELECT
                i.name AS instrument_name,
                COUNT(DISTINCT iss.id) AS issue_count,
                COALESCE(SUM(iss.qty_issued), 0) AS total_issued
            FROM cssd_issues iss
            JOIN instruments i
                ON i.id = iss.instrument_id
               AND i.hospital_id = iss.hospital_id
            WHERE iss.hospital_id = $1
              AND iss.issued_at >= CURRENT_DATE - INTERVAL '30 days'
            GROUP BY i.id, i.name
            ORDER BY total_issued DESC
            LIMIT 10
        `,

        turnoverRate: `
            WITH sterilized AS (
                SELECT
                    instrument_id,
                    SUM(qty_sterilized) AS total_sterilized
                FROM cssd_sterile_inventory
                WHERE hospital_id = $1
                GROUP BY instrument_id
            ),
            issued AS (
                SELECT
                    instrument_id,
                    SUM(qty_issued) AS total_issued
                FROM cssd_issues
                WHERE hospital_id = $1
                  AND issued_at >= CURRENT_DATE - INTERVAL '30 days'
                GROUP BY instrument_id
            )
            SELECT
                i.name,
                COALESCE(s.total_sterilized,0) AS total_sterilized,
                COALESCE(u.total_issued,0) AS total_issued,
                CASE
                    WHEN COALESCE(s.total_sterilized,0) > 0
                    THEN ROUND(
                        (COALESCE(u.total_issued,0)::NUMERIC /
                        s.total_sterilized) * 100,
                        2
                    )
                    ELSE 0
                END AS turnover_rate_percentage
            FROM instruments i
            LEFT JOIN sterilized s
                ON s.instrument_id = i.id
            LEFT JOIN issued u
                ON u.instrument_id = i.id
            WHERE i.hospital_id = $1
              AND i.active = true
              AND COALESCE(s.total_sterilized,0) > 0
            ORDER BY turnover_rate_percentage DESC
            LIMIT 10
        `,
    };

    const results = {};

    for (const [key, query] of Object.entries(queries)) {
        const result = await pool.query(query, [hospital_id]);
        results[key] = result.rows;
    }

    return results;
};

const getQualityControlStats = async (hospital_id) => {
    const queries = {
        inspectionSummary: `
            SELECT
                ri.condition,
                COUNT(*) AS count,
                COUNT(CASE WHEN ci.is_damaged = true THEN 1 END) AS damaged_count,
                COUNT(CASE WHEN ci.is_set_complete = false THEN 1 END) AS incomplete_sets
            FROM cssd_receipt_items ri
            LEFT JOIN cssd_inspections ci
                ON ri.id = ci.receipt_item_id
               AND ci.hospital_id = ri.hospital_id
            WHERE ri.hospital_id = $1
              AND ri.created_at >= CURRENT_DATE - INTERVAL '30 days'
            GROUP BY ri.condition
        `,

        indicatorTestSummary: `
            SELECT
                indicator_type,
                COUNT(*) AS total_tests,
                COUNT(CASE WHEN result = 'Pass' THEN 1 END) AS passed,
                COUNT(CASE WHEN result = 'Fail' THEN 1 END) AS failed,
                ROUND(
                    COUNT(CASE WHEN result = 'Pass' THEN 1 END)::NUMERIC
                    / NULLIF(COUNT(*),0) * 100,
                    2
                ) AS pass_rate
            FROM cssd_indicator_tests
            WHERE hospital_id = $1
              AND tested_at >= CURRENT_DATE - INTERVAL '30 days'
            GROUP BY indicator_type
        `,

        recentFailures: `
            SELECT
                b.batch_no,
                b.method,
                b.cycle_start,
                b.cycle_end,
                it.indicator_type,
                it.result AS indicator_result,
                it.notes AS failure_notes
            FROM cssd_batches b
            LEFT JOIN cssd_indicator_tests it
                ON b.id = it.batch_id
               AND it.hospital_id = b.hospital_id
            WHERE b.hospital_id = $1
              AND (b.cycle_result = 'Fail' OR it.result = 'Fail')
              AND b.created_at >= CURRENT_DATE - INTERVAL '30 days'
            ORDER BY b.created_at DESC
            LIMIT 20
        `,

        damageTrends: `
            SELECT
                DATE(ri.created_at) AS date,
                i.name AS instrument_name,
                COUNT(*) AS damage_count
            FROM cssd_receipt_items ri
            JOIN instruments i
                ON i.id = ri.instrument_id
               AND i.hospital_id = ri.hospital_id
            WHERE ri.hospital_id = $1
              AND ri.condition = 'Damaged'
              AND ri.created_at >= CURRENT_DATE - INTERVAL '30 days'
            GROUP BY DATE(ri.created_at), i.name
            ORDER BY date DESC
            LIMIT 50
        `,
    };

    const results = {};

    for (const [key, query] of Object.entries(queries)) {
        const result = await pool.query(query, [hospital_id]);
        results[key] = result.rows;
    }

    return results;
};

const getRecallStats = async (hospital_id) => {
    const queries = {
        activeRecalls: `
            SELECT
                recall_no,
                recall_reason,
                items_recalled,
                depts_notified,
                initiated_by,
                initiated_at,
                status
            FROM cssd_recalls
            WHERE hospital_id = $1
              AND status IN ('Open', 'In Progress')
            ORDER BY initiated_at DESC
        `,

        recallSummary: `
            SELECT
                status,
                COUNT(*) AS count,
                ROUND(
                    AVG(
                        EXTRACT(
                            EPOCH FROM (
                                COALESCE(resolved_at, CURRENT_TIMESTAMP) - initiated_at
                            )
                        ) / 86400
                    ),
                    1
                ) AS avg_days_to_resolve
            FROM cssd_recalls
            WHERE hospital_id = $1
            GROUP BY status
        `,

        recalledItems: `
            SELECT
                r.recall_no,
                b.batch_no,
                i.name AS instrument_name,
                COALESCE(si.qty_available, 0) AS recalled_quantity,
                r.recall_reason,
                r.initiated_at
            FROM cssd_recalls r
            JOIN cssd_batches b
                ON b.id = r.batch_id
               AND b.hospital_id = r.hospital_id
            LEFT JOIN cssd_sterile_inventory si
                ON si.batch_id = b.id
               AND si.hospital_id = b.hospital_id
            LEFT JOIN instruments i
                ON i.id = si.instrument_id
               AND i.hospital_id = si.hospital_id
            WHERE r.hospital_id = $1
              AND r.status <> 'Resolved'
            ORDER BY r.initiated_at DESC
            LIMIT 20
        `,
    };

    const results = {};

    for (const [key, query] of Object.entries(queries)) {
        const result = await pool.query(query, [hospital_id]);
        results[key] = result.rows;
    }

    return results;
};

const getRecentActivities = async (hospital_id, limit = 20) => {
    const query = `
        (
            SELECT
                'Receipt' AS activity_type,
                receipt_no AS reference,
                'Items received: ' || (
                    SELECT COUNT(*)
                    FROM cssd_receipt_items ri
                    WHERE ri.receipt_id = r.id
                      AND ri.hospital_id = r.hospital_id
                ) AS description,
                r.received_at AS activity_time,
                r.received_by::VARCHAR AS performed_by
            FROM cssd_receipts r
            WHERE r.hospital_id = $1
              AND r.received_at >= CURRENT_DATE - INTERVAL '7 days'
        )

        UNION ALL

        (
            SELECT
                'Issue' AS activity_type,
                issue_no AS reference,
                'Issued ' || qty_issued || ' units to department ID ' || department_id AS description,
                issued_at AS activity_time,
                issued_by AS performed_by
            FROM cssd_issues
            WHERE hospital_id = $1
              AND issued_at >= CURRENT_DATE - INTERVAL '7 days'
        )

        UNION ALL

        (
            SELECT
                'Batch' AS activity_type,
                batch_no AS reference,
                method || ' cycle ' || cycle_result AS description,
                created_at AS activity_time,
                operated_by AS performed_by
            FROM cssd_batches
            WHERE hospital_id = $1
              AND created_at >= CURRENT_DATE - INTERVAL '7 days'
        )

        UNION ALL

        (
            SELECT
                'Recall' AS activity_type,
                recall_no AS reference,
                recall_reason AS description,
                initiated_at AS activity_time,
                initiated_by AS performed_by
            FROM cssd_recalls
            WHERE hospital_id = $1
              AND initiated_at >= CURRENT_DATE - INTERVAL '7 days'
        )

        ORDER BY activity_time DESC
        LIMIT $2
    `;

    const result = await pool.query(query, [hospital_id, limit]);
    return result.rows;
};

const getDepartmentStats = async (hospital_id) => {
    const query = `
        SELECT
            d.department,
            d.dept_id,

            COUNT(DISTINCT r.id) AS receipts_count,

            COALESCE(SUM(ri.quantity), 0) AS items_received,

            COUNT(DISTINCT iss.id) AS issues_count,

            COALESCE(SUM(iss.qty_issued), 0) AS items_issued,

            COUNT(DISTINCT rc.id) AS recalls_affected

        FROM departments d

        LEFT JOIN cssd_receipts r
            ON d.dept_id = r.department_id
           AND d.hospital_id = r.hospital_id
           AND r.received_at >= CURRENT_DATE - INTERVAL '30 days'

        LEFT JOIN cssd_receipt_items ri
            ON r.id = ri.receipt_id
           AND ri.hospital_id = r.hospital_id

        LEFT JOIN cssd_issues iss
            ON d.dept_id = iss.department_id
           AND d.hospital_id = iss.hospital_id
           AND iss.issued_at >= CURRENT_DATE - INTERVAL '30 days'

        LEFT JOIN cssd_recalls rc
            ON rc.hospital_id = d.hospital_id
           AND rc.depts_notified LIKE '%' || d.department || '%'

        WHERE d.hospital_id = $1
          AND d.is_active = true

        GROUP BY d.dept_id, d.department

        ORDER BY items_issued DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    return result.rows;
};

const getRangeOverviewStats = async (hospital_id, start_date, end_date) => {
    const query = `
        SELECT
            (
                SELECT COUNT(*)
                FROM cssd_receipts
                WHERE hospital_id = $1
                  AND DATE(received_at) BETWEEN $2 AND $3
            ) AS total_receipts,

            (
                SELECT COALESCE(SUM(ri.quantity),0)
                FROM cssd_receipts r
                JOIN cssd_receipt_items ri
                  ON ri.receipt_id = r.id
                 AND ri.hospital_id = r.hospital_id
                WHERE r.hospital_id = $1
                  AND DATE(r.received_at) BETWEEN $2 AND $3
            ) AS total_items_received,

            (
                SELECT COUNT(*)
                FROM cssd_issues
                WHERE hospital_id = $1
                  AND DATE(issued_at) BETWEEN $2 AND $3
            ) AS total_issues,

            (
                SELECT COALESCE(SUM(qty_issued),0)
                FROM cssd_issues
                WHERE hospital_id = $1
                  AND DATE(issued_at) BETWEEN $2 AND $3
            ) AS total_items_issued,

            (
                SELECT COUNT(*)
                FROM cssd_batches
                WHERE hospital_id = $1
                  AND DATE(created_at) BETWEEN $2 AND $3
            ) AS total_batches,

            (
                SELECT COUNT(*)
                FROM cssd_batches
                WHERE hospital_id = $1
                  AND cycle_result = 'Pass'
                  AND DATE(created_at) BETWEEN $2 AND $3
            ) AS successful_batches
    `;

    const result = await pool.query(query, [
        hospital_id,
        start_date,
        end_date,
    ]);

    return result.rows[0];
};

const getRangeSterilizationStats = async (
    hospital_id,
    start_date,
    end_date
) => {
    const query = `
        SELECT
            method,
            COUNT(*) AS total_cycles,
            COUNT(CASE WHEN cycle_result = 'Pass' THEN 1 END) AS passed,
            COUNT(CASE WHEN cycle_result = 'Fail' THEN 1 END) AS failed,
            ROUND(AVG(duration_minutes))::INT AS avg_duration
        FROM cssd_batches
        WHERE hospital_id = $1
          AND DATE(created_at) BETWEEN $2 AND $3
        GROUP BY method
    `;

    const result = await pool.query(query, [
        hospital_id,
        start_date,
        end_date,
    ]);

    return result.rows;
};

const getRangeQualityStats = async (
    hospital_id,
    start_date,
    end_date
) => {
    const query = `
        SELECT
            ri.condition,
            COUNT(*) AS items_received,
            COUNT(CASE WHEN ci.is_damaged = true THEN 1 END) AS damaged_during_inspection
        FROM cssd_receipt_items ri
        LEFT JOIN cssd_inspections ci
            ON ri.id = ci.receipt_item_id
           AND ci.hospital_id = ri.hospital_id
        WHERE ri.hospital_id = $1
          AND DATE(ri.created_at) BETWEEN $2 AND $3
        GROUP BY ri.condition
    `;

    const result = await pool.query(query, [
        hospital_id,
        start_date,
        end_date,
    ]);

    return result.rows;
};
