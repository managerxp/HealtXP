import pool from "../../../config/database.js";

export const registerBreakdown = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const hospital_code = req.user?.hospital_code;

        const {
            asset_id,
            breakdown_type,
            priority,
            complaint_description
        } = req.body;
        const created_by = req.user?.id;

        if (!hospital_id)
            return res.status(401).json({ error: "Hospital authentication required" });

        if (!asset_id || !breakdown_type) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        await client.query("BEGIN");

        const existing = await client.query(
            `
            SELECT 1
            FROM breakdown_register
            WHERE asset_id = $1
              AND hospital_id = $2
              AND status IN ('Open','Assigned','In Progress')
            `,
            [asset_id, hospital_id]
        );

        if (existing.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "An active breakdown already exists for this asset"
            });
        }

        const complaintNoRes = await client.query(
            `
            SELECT 
            $1 || '-BD-' || TO_CHAR(NOW(),'YYYYMMDD') || '-' ||
            LPAD(
                (
                    SELECT COUNT(*) + 1
                    FROM breakdown_register
                    WHERE hospital_id = $2
                )::TEXT,
                4,
                '0'
            ) AS complaint_no
            `,
            [hospital_code, hospital_id]
        );

        const complaint_no = complaintNoRes.rows[0].complaint_no;

        const breakdownRes = await client.query(
            `
            INSERT INTO breakdown_register
            (hospital_id, complaint_no, asset_id, breakdown_type, priority, complaint_description, status, created_by)
            VALUES ($1,$2,$3,$4,$5,$6,'Open',$7)
            RETURNING breakdown_id
            `,
            [
                hospital_id,
                complaint_no,
                asset_id,
                breakdown_type,
                priority || "Medium",
                complaint_description || null,
                created_by || null
            ]
        );

        const breakdown_id = breakdownRes.rows[0].breakdown_id;

        await client.query(
            `
            INSERT INTO asset_downtime_log
            (hospital_id, asset_id, breakdown_id, downtime_start, created_by)
            VALUES ($1,$2,$3,NOW(),$4)
            `,
            [hospital_id, asset_id, breakdown_id, created_by]
        );

        await client.query(
            `
            UPDATE asset_master
            SET current_status = 'Out of Service',
                updated_by = $1,
                updated_at = NOW()
            WHERE asset_id = $2
              AND hospital_id = $3
            `,
            [created_by, asset_id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Breakdown registered successfully",
            breakdown_id,
            complaint_no
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error registering breakdown:", err);
        return res.status(500).json({ error: "Failed to register breakdown" });
    } finally {
        client.release();
    }
};

export const getOpenBreakdowns = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(
            `
            SELECT
                br.breakdown_id,
                br.complaint_no,
                br.status,
                br.priority,
                br.reported_date,
                br.breakdown_type,
                br.complaint_description,

                am.asset_code,
                am.asset_name,

                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name

            FROM breakdown_register br
            LEFT JOIN asset_master am ON am.asset_id = br.asset_id
            LEFT JOIN asset_location al ON al.asset_id = am.asset_id AND al.is_active = TRUE
            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id

            WHERE br.status IN ('Open')
              AND br.hospital_id = $1
            ORDER BY br.reported_date DESC
            `,
            [hospital_id]
        );

        return res.status(200).json(result.rows);

    } catch (err) {
        console.error("Error fetching open breakdowns:", err);
        return res.status(500).json({ error: "Failed to fetch breakdowns" });
    }
};

export const getBreakdownDetails = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { breakdown_id } = req.params;

        const result = await pool.query(
            `
            SELECT
                br.*,
                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number
            FROM breakdown_register br
            LEFT JOIN asset_master am ON am.asset_id = br.asset_id
            WHERE br.breakdown_id = $1
              AND br.hospital_id = $2
            `,
            [breakdown_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Breakdown not found" });
        }

        return res.status(200).json(result.rows[0]);

    } catch (err) {
        console.error("Error fetching breakdown details:", err);
        return res.status(500).json({ error: "Failed to fetch breakdown details" });
    }
};

export const assignBreakdown = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { breakdown_id } = req.params;
        const {
            assignment_type,
            assigned_to,
            remarks
        } = req.body;
        const assigned_by = req.user?.id;

        if (!hospital_id)
            return res.status(401).json({
                error: "Hospital authentication required"
            });

        if (!breakdown_id || !assignment_type || !assigned_to) {
            return res.status(400).json({
                error: "Missing required fields"
            });
        }

        if (!["Internal", "Vendor"].includes(assignment_type)) {
            return res.status(400).json({
                error: "Invalid assignment type"
            });
        }

        const assignedTo = parseInt(assigned_to, 10);
        if (isNaN(assignedTo)) {
            return res.status(400).json({
                error: "Invalid assigned_to value"
            });
        }

        await client.query("BEGIN");

        const breakdownRes = await client.query(
            `
            SELECT status
            FROM breakdown_register
            WHERE breakdown_id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [breakdown_id, hospital_id]
        );

        if (breakdownRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Breakdown not found"
            });
        }

        if (breakdownRes.rows[0].status !== "Open") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Only OPEN breakdowns can be assigned"
            });
        }

        if (assignment_type === "Internal") {
            const emp = await client.query(
                `
                SELECT employee_id
                FROM employees
                WHERE employee_id = $1
                `,
                [assignedTo]
            );

            if (emp.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: "Invalid or inactive engineer"
                });
            }
        }

        if (assignment_type === "Vendor") {
            const vendor = await client.query(
                `
                SELECT vendor_id
                FROM vendor_master
                WHERE vendor_id = $1
                  AND hospital_id = $2
                  AND is_active = true
                `,
                [assignedTo, hospital_id]
            );

            if (vendor.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: "Invalid or inactive vendor"
                });
            }
        }

        const existingAssignment = await client.query(
            `
            SELECT 1
            FROM breakdown_actions
            WHERE breakdown_id = $1
              AND hospital_id = $2
              AND assignment_type = $3
              AND assigned_to = $4
            `,
            [breakdown_id, hospital_id, assignment_type, assignedTo]
        );

        if (existingAssignment.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "This breakdown is already assigned to the selected entity"
            });
        }

        await client.query(
            `
            INSERT INTO breakdown_actions (
                hospital_id,
                breakdown_id,
                assignment_type,
                assigned_to,
                remarks,
                created_by,
                created_at
            )
            VALUES ($1,$2,$3,$4,$5,$6,NOW())
            `,
            [
                hospital_id,
                breakdown_id,
                assignment_type,
                assignedTo,
                remarks || null,
                assigned_by || null
            ]
        );

        await client.query(
            `
            UPDATE breakdown_register
            SET status = 'Assigned',
                updated_by = $1,
                updated_at = NOW()
            WHERE breakdown_id = $2
              AND hospital_id = $3
            `,
            [assigned_by, breakdown_id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Breakdown assigned successfully"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error assigning breakdown:", err);
        return res.status(500).json({
            error: "Failed to assign breakdown"
        });
    } finally {
        client.release();
    }
};

export const getEngineerBreakdowns = async (req, res) => {
    try {
        const engineer_id = req.user?.id;
        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(
            `
            SELECT
                br.breakdown_id,
                br.complaint_no,
                br.breakdown_type,
                br.priority,
                br.status,
                br.complaint_description,
                br.reported_date,

                ba.remarks AS assignment_remarks,

                am.asset_id,
                am.asset_name,
                am.asset_code,

                b.building_name,
                f.floor_name,
                w.ward_name,
                r.room_name

            FROM breakdown_register br

            JOIN breakdown_actions ba
              ON ba.breakdown_id = br.breakdown_id
             AND ba.assignment_type = 'Internal'
             AND ba.assigned_to = $1
             AND ba.hospital_id = $2

            JOIN asset_master am
              ON am.asset_id = br.asset_id

            LEFT JOIN asset_location al
              ON al.asset_id = am.asset_id
             AND al.is_active = TRUE

            LEFT JOIN buildings b ON b.building_id = al.building_id
            LEFT JOIN floors f ON f.floor_id = al.floor_id
            LEFT JOIN wards w ON w.ward_id = al.ward_id
            LEFT JOIN rooms r ON r.room_id = al.room_id

            WHERE br.status IN ('Assigned','In Progress')
              AND br.hospital_id = $2
            ORDER BY br.reported_date DESC
            `,
            [engineer_id, hospital_id]
        );

        return res.status(200).json(result.rows);

    } catch (err) {
        console.error("Engineer breakdown fetch error:", err);
        return res.status(500).json({
            error: "Failed to load assigned breakdowns"
        });
    }
};

export const startBreakdownWork = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { breakdown_id } = req.params;
        const engineer_id = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        await client.query("BEGIN");

        const br = await client.query(
            `
            SELECT status
            FROM breakdown_register
            WHERE breakdown_id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [breakdown_id, hospital_id]
        );

        if (br.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Breakdown not found" });
        }

        if (br.rows[0].status !== "Assigned") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Only ASSIGNED breakdowns can be started"
            });
        }

        const assignment = await client.query(
            `
            SELECT 1
            FROM breakdown_actions
            WHERE breakdown_id = $1
              AND hospital_id = $2
              AND assignment_type = 'Internal'
              AND assigned_to = $3
            `,
            [breakdown_id, hospital_id, engineer_id || null]
        );

        if (assignment.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                error: "You are not assigned to this breakdown"
            });
        }

        await client.query(
            `
            UPDATE breakdown_register
            SET status = 'In Progress',
                updated_by = $1,
                updated_at = NOW()
            WHERE breakdown_id = $2
              AND hospital_id = $3
            `,
            [engineer_id || null, breakdown_id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Breakdown work started"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Start breakdown error:", err);
        return res.status(500).json({ error: "Failed to start work" });
    } finally {
        client.release();
    }
};

export const closeBreakdown = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { breakdown_id } = req.params;
        const {
            diagnosis,
            action_taken,
            repair_type,
            remarks
        } = req.body;
        const engineer_id = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        if (!breakdown_id || !diagnosis?.trim() || !action_taken?.trim() || !repair_type) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        await client.query("BEGIN");

        const br = await client.query(
            `
            SELECT asset_id, status
            FROM breakdown_register
            WHERE breakdown_id = $1
              AND hospital_id = $2
            FOR UPDATE
            `,
            [breakdown_id, hospital_id]
        );

        if (br.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Breakdown not found" });
        }

        if (br.rows[0].status !== "In Progress") {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Only IN-PROGRESS breakdowns can be closed"
            });
        }

        const assignment = await client.query(
            `
            SELECT 1
            FROM breakdown_actions
            WHERE breakdown_id = $1
              AND hospital_id = $2
              AND assignment_type = 'Internal'
              AND assigned_to = $3
            `,
            [breakdown_id, hospital_id, engineer_id || null]
        );

        if (assignment.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                error: "You are not assigned to this breakdown"
            });
        }

        const asset_id = br.rows[0].asset_id;

        await client.query(
            `
            UPDATE breakdown_actions
            SET diagnosis = $1,
                action_taken = $2,
                repair_type = $3,
                remarks = $4,
                closure_date = NOW(),
                updated_by = $5,
                updated_at = NOW()
            WHERE breakdown_id = $6
              AND hospital_id = $7
              AND assignment_type = 'Internal'
              AND assigned_to = $5
            `,
            [
                diagnosis,
                action_taken,
                repair_type,
                remarks || null,
                engineer_id || null,
                breakdown_id,
                hospital_id
            ]
        );

        await client.query(
            `
            UPDATE asset_downtime_log
            SET downtime_end = NOW(),
                total_downtime_hours =
                    EXTRACT(EPOCH FROM (NOW() - downtime_start)) / 3600,
                updated_by = $1,
                updated_at = NOW()
            WHERE breakdown_id = $2
              AND hospital_id = $3
              AND downtime_end IS NULL
            `,
            [engineer_id || null, breakdown_id, hospital_id]
        );

        await client.query(
            `
            UPDATE breakdown_register
            SET status = 'Closed',
                updated_by = $1,
                updated_at = NOW()
            WHERE breakdown_id = $2
              AND hospital_id = $3
            `,
            [engineer_id || null, breakdown_id, hospital_id]
        );

        await client.query(
            `
            UPDATE asset_master
            SET current_status = 'Available',
                updated_by = $1,
                updated_at = NOW()
            WHERE asset_id = $2
              AND hospital_id = $3
            `,
            [engineer_id || null, asset_id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Breakdown closed successfully"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Close breakdown error:", err);
        return res.status(500).json({ error: "Failed to close breakdown" });
    } finally {
        client.release();
    }
};



