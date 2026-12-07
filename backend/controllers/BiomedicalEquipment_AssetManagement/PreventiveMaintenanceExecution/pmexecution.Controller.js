import pool from "../../../config/database.js";

export const getAssignedPMTasks = async (req, res) => {
    try {
        const user_id = req.user?.id;
        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(
            `
      SELECT
        mea.assignment_id,
        mea.assignment_status,
        mea.is_active,
        mea.planned_visit_date,

        ms.schedule_id,
        ms.next_pm_date,

        ml.maintenance_log_id,
        ml.pm_status,
        ml.start_time,
        ml.end_time,

        CASE
          WHEN ml.maintenance_log_id IS NULL THEN 'NOT_STARTED'
          WHEN ml.pm_status = 'In-Progress' THEN 'IN_PROGRESS'
          WHEN ml.pm_status = 'Completed' THEN 'COMPLETED'
          ELSE 'UNKNOWN'
        END AS pm_display_status,

        am.asset_id,
        am.asset_code,
        am.asset_name,
        am.model,
        am.serial_number,

        mf.frequency_name,

        b.building_name,
        f.floor_name,
        w.ward_name,
        r.room_name

      FROM maintenance_engineer_assignment mea
      JOIN maintenance_schedule ms ON ms.schedule_id = mea.schedule_id
      JOIN maintenance_frequency_master mf ON mf.frequency_id = ms.frequency_id
      JOIN asset_master am ON am.asset_id = ms.asset_id
      LEFT JOIN maintenance_log ml ON ml.assignment_id = mea.assignment_id
      LEFT JOIN asset_location al ON al.asset_id = am.asset_id AND al.is_active = TRUE
      LEFT JOIN buildings b ON b.building_id = al.building_id
      LEFT JOIN floors f ON f.floor_id = al.floor_id
      LEFT JOIN wards w ON w.ward_id = al.ward_id
      LEFT JOIN rooms r ON r.room_id = al.room_id

      WHERE mea.engineer_id = $1
        AND mea.hospital_id = $2
        AND mea.is_active = TRUE
      ORDER BY ms.next_pm_date ASC
      `,
            [user_id, hospital_id]
        );

        return res.status(200).json(result.rows);
    } catch (err) {
        console.error("Error fetching assigned PM tasks:", err);
        return res.status(500).json({ error: "Failed to fetch assigned PM tasks" });
    }
};

export const startPM = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { asset_id, schedule_id, assignment_id } = req.body;
        const engineer_id = req.user?.id;

        if (!asset_id || !schedule_id || !assignment_id) {
            return res.status(400).json({ error: "Missing required fields" });
        }

        await client.query("BEGIN");

        const existingPM = await client.query(
            `
            SELECT maintenance_log_id
            FROM maintenance_log
            WHERE schedule_id = $1
              AND hospital_id = $2
              AND pm_status = 'In-Progress'
            `,
            [schedule_id, hospital_id]
        );

        if (existingPM.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "PM already in progress for this schedule",
            });
        }

        const insertLog = await client.query(
            `
            INSERT INTO maintenance_log (
                hospital_id,
                asset_id,
                schedule_id,
                assignment_id,
                engineer_id,
                pm_status,
                created_by
            )
            VALUES ($1,$2,$3,$4,$5,'In-Progress',$5)
            RETURNING maintenance_log_id
            `,
            [hospital_id, asset_id, schedule_id, assignment_id, engineer_id]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            maintenance_log_id: insertLog.rows[0].maintenance_log_id,
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error starting PM:", err);
        return res.status(500).json({ error: "Failed to start PM" });
    } finally {
        client.release();
    }
};

export const getPMExecutionDetails = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { maintenance_log_id } = req.params;

        const result = await pool.query(
            `
            SELECT
                ml.maintenance_log_id,
                ml.pm_status,
                ml.start_time,
                ml.remarks,
                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,
                mf.frequency_name
            FROM maintenance_log ml
            LEFT JOIN asset_master am ON am.asset_id = ml.asset_id
            LEFT JOIN maintenance_schedule ms ON ms.schedule_id = ml.schedule_id
            LEFT JOIN maintenance_frequency_master mf ON mf.frequency_id = ms.frequency_id
            WHERE ml.maintenance_log_id = $1
              AND ml.hospital_id = $2
            `,
            [maintenance_log_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "PM execution record not found" });
        }

        return res.status(200).json(result.rows[0]);
    } catch (err) {
        console.error("Error loading PM execution details:", err);
        return res.status(500).json({ error: "Failed to load PM execution details" });
    }
};

export const savePMProgress = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { maintenance_log_id } = req.params;
        const { remarks } = req.body;
        const updated_by = req.user?.id;

        const result = await pool.query(
            `
            UPDATE maintenance_log
            SET
                remarks = $1,
                updated_by = $2,
                updated_at = NOW()
            WHERE maintenance_log_id = $3
              AND hospital_id = $4
              AND pm_status = 'In-Progress'
            `,
            [remarks || null, updated_by || null, maintenance_log_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "PM log not found or already completed" });
        }

        return res.status(200).json({ message: "Progress saved successfully" });
    } catch (err) {
        console.error("Error saving PM progress:", err);
        return res.status(500).json({ error: "Failed to save PM progress" });
    }
};

export const completePM = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { maintenance_log_id } = req.params;
        const { remarks } = req.body;
        const updated_by = req.user?.id;

        await client.query("BEGIN");

        const pm = await client.query(
            `
            SELECT assignment_id, schedule_id
            FROM maintenance_log
            WHERE maintenance_log_id = $1
              AND hospital_id = $2
              AND pm_status = 'In-Progress'
            `,
            [maintenance_log_id, hospital_id]
        );

        if (pm.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "PM not found or already completed",
            });
        }

        const { assignment_id, schedule_id } = pm.rows[0];

        await client.query(
            `
            UPDATE maintenance_log
            SET
                pm_status = 'Completed',
                remarks = $1,
                end_time = NOW(),
                updated_by = $2,
                updated_at = NOW()
            WHERE maintenance_log_id = $3
              AND hospital_id = $4
            `,
            [remarks || null, updated_by || null, maintenance_log_id, hospital_id]
        );

        await client.query(
            `
            UPDATE maintenance_engineer_assignment
            SET
                assignment_status = 'Completed',
                is_active = FALSE,
                updated_by = $1,
                updated_at = NOW()
            WHERE assignment_id = $2
              AND hospital_id = $3
            `,
            [updated_by || null, assignment_id, hospital_id]
        );

        await client.query(
            `
            UPDATE maintenance_schedule
            SET
                last_pm_date = CURRENT_DATE,
                next_pm_date = CURRENT_DATE + (interval '1 day' * (
                    SELECT frequency_interval
                    FROM maintenance_frequency_master mf
                    WHERE mf.frequency_id = maintenance_schedule.frequency_id
                )),
                updated_at = NOW(),
                updated_by = $1
            WHERE schedule_id = $2
              AND hospital_id = $3
            `,
            [updated_by || null, schedule_id, hospital_id]
        );

        await client.query("COMMIT");

        return res.status(200).json({
            message: "PM completed successfully",
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error completing PM:", err);
        return res.status(500).json({ error: "Failed to complete PM" });
    } finally {
        client.release();
    }
};
