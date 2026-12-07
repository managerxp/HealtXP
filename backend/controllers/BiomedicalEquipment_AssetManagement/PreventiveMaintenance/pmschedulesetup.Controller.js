import pool from "../../../config/database.js";

const calcNextPM = (date, interval) => {
    const d = new Date(date);
    d.setDate(d.getDate() + interval);
    return d;
};
export const getAllPMSchedules = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(`
            SELECT
                ms.schedule_id,
                ms.asset_id,
                ms.frequency_id,
                TO_CHAR(ms.start_date, 'YYYY-MM-DD') AS start_date,
                TO_CHAR(ms.next_pm_date, 'YYYY-MM-DD') AS next_pm_date,
                ms.priority,
                ms.is_active,
                ms.created_at,
                ms.created_by,
                ms.updated_at,
                ms.updated_by,
                am.asset_name,
                am.asset_code,
                am.model,
                am.serial_number,
                mf.frequency_name,
                mf.frequency_interval
            FROM maintenance_schedule ms
            LEFT JOIN asset_master am
                ON am.asset_id = ms.asset_id
            LEFT JOIN maintenance_frequency_master mf
                ON mf.frequency_id = ms.frequency_id
            WHERE ms.hospital_id = $1
            ORDER BY ms.next_pm_date ASC
        `, [hospital_id]);

        res.status(200).json(result.rows);
    } catch (err) {
        console.error("Get PM Schedules Error:", err);
        res.status(500).json({ error: "Internal server error" });
    }
};
export const addPMSchedule = async (req, res) => {
    const client = await pool.connect();
    try {
        const hospital_id = req.user?.hospital_id;

        const {
            asset_id,
            frequency_id,
            start_date,
            priority,
            is_active = true,
        } = req.body;

        const created_by = req.user?.id;

        if (!asset_id || !frequency_id || !start_date) {
            return res.status(400).json({ error: "Required fields missing" });
        }

        await client.query("BEGIN");

        const dup = await client.query(`
            SELECT 1
            FROM maintenance_schedule
            WHERE asset_id = $1
              AND frequency_id = $2
              AND hospital_id = $3
              AND is_active = TRUE
        `, [asset_id, frequency_id, hospital_id]);

        if (dup.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Active PM schedule already exists for this asset & frequency",
            });
        }

        const freqRes = await client.query(`
            SELECT frequency_interval
            FROM maintenance_frequency_master
            WHERE frequency_id = $1
            AND hospital_id = $2
        `, [frequency_id, hospital_id]);

        if (freqRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Invalid frequency selected" });
        }

        const nextPM = calcNextPM(start_date, freqRes.rows[0].frequency_interval);

        await client.query(`
            INSERT INTO maintenance_schedule (
                hospital_id,
                asset_id,
                frequency_id,
                start_date,
                next_pm_date,
                priority,
                is_active,
                created_by
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        `, [
            hospital_id,
            asset_id,
            frequency_id,
            start_date,
            nextPM,
            priority || "Medium",
            is_active,
            created_by || null,
        ]);

        await client.query("COMMIT");
        res.status(201).json({ message: "PM Schedule created successfully" });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Add PM Schedule Error:", err);
        res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};
export const updatePMSchedule = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { start_date, frequency_id, priority } = req.body;
        const updated_by = req.user?.id;

        await client.query("BEGIN");

        const existingRes = await client.query(`
            SELECT frequency_id,start_date
            FROM maintenance_schedule
            WHERE schedule_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        if (existingRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "PM Schedule not found" });
        }

        const existing = existingRes.rows[0];
        let nextPMDate = null;

        const frequencyChanged =
            frequency_id && Number(frequency_id) !== Number(existing.frequency_id);

        const startDateChanged = Boolean(start_date);

        if (frequencyChanged || startDateChanged) {
            const freqIdToUse = frequency_id || existing.frequency_id;
            const baseDate = start_date || existing.start_date;

            const freqRes = await client.query(`
                SELECT frequency_interval
                FROM maintenance_frequency_master
                WHERE frequency_id = $1
                AND hospital_id = $2
            `, [freqIdToUse, hospital_id]);

            if (freqRes.rowCount === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Invalid frequency selected" });
            }

            nextPMDate = calcNextPM(baseDate, freqRes.rows[0].frequency_interval);
        }

        await client.query(`
            UPDATE maintenance_schedule
            SET
                start_date = COALESCE($1,start_date),
                frequency_id = COALESCE($2,frequency_id),
                next_pm_date = COALESCE($3,next_pm_date),
                priority = COALESCE($4,priority),
                updated_by = $5,
                updated_at = NOW()
            WHERE schedule_id = $6
            AND hospital_id = $7
        `, [
            start_date || null,
            frequency_id || null,
            nextPMDate,
            priority || null,
            updated_by || null,
            id,
            hospital_id
        ]);

        await client.query("COMMIT");
        res.status(200).json({ message: "PM Schedule updated successfully" });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Update PM Schedule Error:", err);
        res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};
export const deletePMSchedule = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        await client.query("BEGIN");

        const existingRes = await client.query(`
            SELECT schedule_id
            FROM maintenance_schedule
            WHERE schedule_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        if (existingRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "PM Schedule not found" });
        }

        const inUseRes = await client.query(`
            SELECT 1
            FROM maintenance_log
            WHERE schedule_id = $1
            LIMIT 1
        `, [id]);

        if (inUseRes.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                error: "Cannot delete: PM Schedule is referenced by maintenance log records",
            });
        }

        await client.query(`
            DELETE FROM maintenance_schedule
            WHERE schedule_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        await client.query("COMMIT");

        res.status(200).json({ message: "PM Schedule deleted successfully" });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Delete PM Schedule Error:", err);
        res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};
export const togglePMScheduleStatus = async (req, res) => {
    const { id } = req.params;
    const { is_active } = req.body;
    const updated_by = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (typeof is_active !== "boolean") {
        return res.status(400).json({ error: "is_active must be a boolean" });
    }

    try {
        const result = await pool.query(`
            UPDATE maintenance_schedule
            SET
                is_active = $1,
                updated_by = $2,
                updated_at = NOW()
            WHERE schedule_id = $3
            AND hospital_id = $4
            RETURNING schedule_id
        `, [
            is_active,
            updated_by || null,
            id,
            hospital_id
        ]);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "PM Schedule not found" });
        }

        res.status(200).json({ message: "Schedule status updated" });

    } catch (err) {
        console.error("Toggle Schedule Status Error:", err);
        res.status(500).json({ error: "Internal server error" });
    }
};
