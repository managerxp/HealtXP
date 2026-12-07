import pool from "../config/database.js";

// Create a new floor
export const createFloor = async (req, res) => {
    const client = await pool.connect();
    const {
        building_id,
        floor_code,
        floor_name,
        status,
        description,
        total_wards,
        updated_by,
    } = req.body;


    if (!building_id || !floor_code || !floor_name) {
        return res.status(400).json({ error: 'Building ID, floor code, and floor name are required.' });
    }

    try {
        const query = `
      INSERT INTO floors (
        building_id,
        floor_code,
        floor_name,
        status,
        description,
        total_wards,
        updated_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `;
        const values = [building_id, floor_code, floor_name, status, description, total_wards || 0, updated_by];
        const result = await client.query(query, values);
        res.status(201).json({
            message: 'Floor Added Successfully',
            addedFloor: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        if (error.code === '23505') { // PostgreSQL unique violation error code
            return res.status(409).json({ error: 'A floor with this code already exists for this building.' });
        }
        res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

// Get all floors for a specific building
export const getFloorsByBuildingId = async (req, res) => {
    const client = await pool.connect();
    const { id } = req.params;

    try {
        const query = 'SELECT * FROM floors WHERE building_id = $1 ORDER BY floor_id ASC;';
        const values = [id];
        const result = await client.query(query, values);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

// Update an existing floor
export const updateFloor = async (req, res) => {
    const client = await pool.connect();
    const { id } = req.params;
    const {
        floor_code,
        floor_name,
        status,
        description,
        total_wards,
        updated_by,
    } = req.body;

    try {
        const query = `
      UPDATE floors
      SET
        floor_code = COALESCE($1, floor_code),
        floor_name = COALESCE($2, floor_name),
        status = COALESCE($3, status),
        description = COALESCE($4, description),
        total_wards = COALESCE($5, total_wards),
        updated_on = CURRENT_TIMESTAMP,
        updated_by = COALESCE($6, updated_by)
      WHERE floor_id = $7
      RETURNING *;
    `;
        const values = [floor_code, floor_name, status, description, total_wards, updated_by, id];
        const result = await client.query(query, values);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Floor not found.' });
        }

        res.status(200).json({
            message: "Successfully Updated",
            updateFloor: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        if (error.code === '23505') { // Unique violation
            return res.status(409).json({ error: 'A floor with this code already exists for this building.' });
        }
        res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

// Delete a floor
export const deleteFloor = async (req, res) => {
    const client = await pool.connect();
    const { id } = req.params;

    try {
        const query = 'DELETE FROM floors WHERE floor_id = $1 RETURNING *;';
        const values = [id];
        const result = await client.query(query, values);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Floor not found.' });
        }

        res.status(200).json({
            message: "Deleted",
            deletedFloor: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

//get all floors
export const getAllFloors = async (req, res) => {
    const client = await pool.connect();
    const { hospital_id } = req.query;
    try {
        const query = `
            SELECT f.*
            FROM floors f
            JOIN buildings b ON f.building_id = b.building_id
            WHERE b.hospital_id = $1
            ORDER BY f.floor_id ASC;
            `;
        const values = [hospital_id];
        const result = await client.query(query, values);

        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching all floors:', error);
        res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};
