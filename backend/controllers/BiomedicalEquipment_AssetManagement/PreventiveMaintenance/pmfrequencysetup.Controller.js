import pool from "../../../config/database.js";

export const getAllPMFrequencies = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(`
            SELECT *
            FROM maintenance_frequency_master
            WHERE hospital_id = $1
            ORDER BY frequency_id ASC
        `, [hospital_id]);

        return res.status(200).json(result.rows);
    } catch (err) {
        console.error("Error fetching PM frequencies:", err);
        return res.status(500).json({ error: "Internal server error" });
    }
};

export const addPMFrequency = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            frequency_name,
            frequency_interval,
            description,
            status,
        } = req.body;

        const created_by = req.user?.id;

        if (!frequency_name || frequency_name.trim() === "")
            return res.status(400).json({ error: "Frequency name is required" });

        if (!frequency_interval || frequency_interval <= 0)
            return res.status(400).json({ error: "Valid interval is required" });

        await client.query("BEGIN");

        const dup = await client.query(`
            SELECT frequency_id
            FROM maintenance_frequency_master
            WHERE LOWER(frequency_name) = LOWER($1)
            AND hospital_id = $2
        `, [frequency_name, hospital_id]);

        if (dup.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Frequency already exists" });
        }

        const result = await client.query(`
            INSERT INTO maintenance_frequency_master (
                hospital_id,
                frequency_name,
                frequency_interval,
                description,
                status,
                created_by
            )
            VALUES ($1,$2,$3,$4,$5,$6)
            RETURNING frequency_id
        `, [
            hospital_id,
            frequency_name.trim(),
            frequency_interval,
            description || null,
            status ?? true,
            created_by || null
        ]);

        await client.query("COMMIT");

        return res.status(201).json({
            message: "PM frequency added successfully",
            frequency_id: result.rows[0].frequency_id,
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const updatePMFrequency = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            frequency_name,
            frequency_interval,
            description,
            status,
        } = req.body;

        const updated_by = req.user?.id;

        if (!frequency_name || frequency_name.trim() === "")
            return res.status(400).json({ error: "Frequency name is required" });

        if (!frequency_interval || frequency_interval <= 0)
            return res.status(400).json({ error: "Valid interval is required" });

        await client.query("BEGIN");

        const exists = await client.query(`
            SELECT frequency_id
            FROM maintenance_frequency_master
            WHERE frequency_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        if (exists.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Frequency not found" });
        }

        const dup = await client.query(`
            SELECT frequency_id
            FROM maintenance_frequency_master
            WHERE LOWER(frequency_name)=LOWER($1)
            AND frequency_id != $2
            AND hospital_id = $3
        `, [frequency_name, id, hospital_id]);

        if (dup.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Frequency already exists" });
        }

        await client.query(`
            UPDATE maintenance_frequency_master
            SET
                frequency_name = $1,
                frequency_interval = $2,
                description = $3,
                status = $4,
                updated_by = $5,
                updated_at = NOW()
            WHERE frequency_id = $6
            AND hospital_id = $7
        `, [
            frequency_name.trim(),
            frequency_interval,
            description || null,
            status,
            updated_by || null,
            id,
            hospital_id
        ]);

        await client.query("COMMIT");

        return res.status(200).json({
            message: "PM frequency updated successfully",
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const deletePMFrequency = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        await client.query("BEGIN");

        const exists = await client.query(`
            SELECT frequency_id
            FROM maintenance_frequency_master
            WHERE frequency_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        if (exists.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Frequency not found" });
        }

        const inUse = await client.query(`
            SELECT 1
            FROM maintenance_schedule
            WHERE frequency_id = $1
            LIMIT 1
        `, [id]);

        if (inUse.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                error: "Cannot delete this frequency — it is assigned to schedules."
            });
        }

        await client.query(`
            DELETE FROM maintenance_frequency_master
            WHERE frequency_id = $1
            AND hospital_id = $2
        `, [id, hospital_id]);

        await client.query("COMMIT");

        return res.status(200).json({
            message: "PM frequency deleted successfully"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const togglePMFrequencyStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const updated_by = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (typeof status !== "boolean")
        return res.status(400).json({ error: "status must be boolean" });

    try {
        const result = await pool.query(`
            UPDATE maintenance_frequency_master
            SET status = $1,
                updated_by = $2,
                updated_at = NOW()
            WHERE frequency_id = $3
            AND hospital_id = $4
            RETURNING frequency_id, frequency_name, status
        `, [
            status,
            updated_by || "system",
            id,
            hospital_id
        ]);

        if (result.rowCount === 0)
            return res.status(404).json({ error: "Frequency not found" });

        return res.status(200).json({
            message: `Frequency ${status ? "activated" : "deactivated"} successfully`,
            data: result.rows[0],
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: "Internal server error" });
    }
};
