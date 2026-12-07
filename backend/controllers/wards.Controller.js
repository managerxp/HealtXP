import pool from "../config/database.js";

// Helper to safely parse nullable integers
const parseNullableInt = (val) => {
    if (val === undefined || val === null || val === "") return null;
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? null : parsed;
};

// 1. CREATE Ward 
export const createWard = async (req, res) => {
    const {
        ward_name,
        ward_code,
        department_id,
        floor_id,
        capacity,
        status,
        description,
        updated_by,
    } = req.body;

    if (!ward_name || !floor_id) {
        return res.status(400).json({ error: 'Ward name and Floor ID are required.' });
    }

    const parsedFloorId = parseNullableInt(floor_id);
    if (!parsedFloorId) {
        return res.status(400).json({ error: 'Valid Floor ID is required.' });
    }

    const parsedDepartmentId = parseNullableInt(department_id);
    const parsedCapacity = parseNullableInt(capacity);
    const parsedUpdatedBy = parseNullableInt(updated_by);
    const parsedWardCode = ward_code && typeof ward_code === 'string' && ward_code.trim() !== '' 
        ? ward_code.trim() 
        : null;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Check if ward_code already exists before inserting
        if (parsedWardCode) {
            const existingWard = await client.query(
                'SELECT ward_id FROM wards WHERE ward_code = $1',
                [parsedWardCode]
            );
            if (existingWard.rows.length > 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: 'Ward code already exists. Please use a unique ward code.'
                });
            }
        }

        const query = `
          INSERT INTO wards (
            ward_name,
            ward_code,
            department_id,
            floor_id,
            capacity,
            status,
            description,
            updated_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING *;
        `;
        const values = [
            ward_name.trim(),
            parsedWardCode,
            parsedDepartmentId,
            parsedFloorId,
            parsedCapacity,
            status || 'Active',
            description || '',
            parsedUpdatedBy,
        ];
        const result = await client.query(query, values);
        await client.query("COMMIT");

        return res.status(201).json({
            message: "Ward Created Successfully",
            created_Ward: result.rows[0]
        });
    } catch (error) {
        await client.query("ROLLBACK");
        console.error('Error creating ward:', error);

        // Handle unique constraint violation (duplicate ward_code)
        if (error.code === '23505') {
            return res.status(400).json({
                error: 'Ward code already exists. Please use a unique ward code.'
            });
        }

        // Check for specific foreign key constraint error (if department or floor doesn't exist)
        if (error.code === '23503') {
            return res.status(400).json({ error: 'Referenced department or floor does not exist.' });
        }

        return res.status(500).json({ error: error.message || 'Internal server error.' });
    } finally {
        client.release();
    }
};

// 2. RETRIEVE Wards (By Floor ID) ---
export const getWardsByFloorId = async (req, res) => {
    const { floorId } = req.params;
    const parsedFloorId = parseNullableInt(floorId);

    if (!parsedFloorId) {
        return res.status(400).json({ error: 'Valid Floor ID is required.' });
    }

    const client = await pool.connect();
    try {
        const query = 'SELECT * FROM wards WHERE floor_id = $1 ORDER BY ward_name ASC;';
        const values = [parsedFloorId];
        const result = await client.query(query, values);
        return res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching wards by floor ID:', error);
        return res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

// 3. UPDATE Ward 
export const updateWard = async (req, res) => {
    const { id: ward_id } = req.params; // Ward ID
    const parsedWardId = parseNullableInt(ward_id);

    if (!parsedWardId) {
        return res.status(400).json({ error: 'Valid Ward ID is required.' });
    }

    const {
        ward_name,
        ward_code,
        department_id,
        floor_id,
        capacity,
        status,
        description,
        updated_by,
    } = req.body;

    const parsedFloorId = parseNullableInt(floor_id);
    const parsedDepartmentId = parseNullableInt(department_id);
    const parsedCapacity = parseNullableInt(capacity);
    const parsedUpdatedBy = parseNullableInt(updated_by);
    const parsedWardCode = ward_code && typeof ward_code === 'string' && ward_code.trim() !== '' 
        ? ward_code.trim() 
        : null;

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Check if ward_code already exists for another ward before updating
        if (parsedWardCode) {
            const existingWard = await client.query(
                'SELECT ward_id FROM wards WHERE ward_code = $1 AND ward_id != $2',
                [parsedWardCode, parsedWardId]
            );
            if (existingWard.rows.length > 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    error: 'Ward code already exists. Please use a unique ward code.'
                });
            }
        }

        const query = `
          UPDATE wards
          SET
            ward_name = COALESCE($1, ward_name),
            ward_code = COALESCE($2, ward_code),
            department_id = COALESCE($3, department_id),
            floor_id = COALESCE($4, floor_id),
            capacity = COALESCE($5, capacity),
            status = COALESCE($6, status),
            description = COALESCE($7, description),
            updated_on = CURRENT_TIMESTAMP,
            updated_by = COALESCE($8, updated_by)
          WHERE ward_id = $9
          RETURNING *;
        `;
        const values = [
            ward_name !== undefined ? ward_name.trim() : null,
            parsedWardCode,
            parsedDepartmentId,
            parsedFloorId,
            parsedCapacity,
            status !== undefined ? status : null,
            description !== undefined ? description : null,
            parsedUpdatedBy,
            parsedWardId,
        ];
        const result = await client.query(query, values);

        if (result.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: 'Ward not found.' });
        }

        await client.query("COMMIT");
        return res.status(200).json(result.rows[0]);
    } catch (error) {
        await client.query("ROLLBACK");
        console.error('Error updating ward:', error);
        if (error.code === '23503') { // Foreign key error
            return res.status(400).json({ error: 'Referenced department or floor does not exist.' });
        }
        return res.status(500).json({ error: error.message || 'Internal server error.' });
    } finally {
        client.release();
    }
};

// 4. DELETE Ward 
export const deleteWard = async (req, res) => {
    const { id } = req.params;
    const parsedWardId = parseNullableInt(id);

    if (!parsedWardId) {
        return res.status(400).json({ error: 'Valid Ward ID is required.' });
    }

    const client = await pool.connect();

    try {
        const query = 'DELETE FROM wards WHERE ward_id = $1 RETURNING *;';
        const values = [parsedWardId];
        const result = await client.query(query, values);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Ward not found.' });
        }

        return res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error deleting ward:', error);
        if (error.code === '23503') {
            return res.status(400).json({ error: 'Cannot delete ward because it has rooms, beds, or admissions associated with it.' });
        }
        return res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};

// 5. GET all wards
export const getAllWards = async (req, res) => {
    const client = await pool.connect();
    const { hospital_id } = req.query;

    try {
        let query;
        let values = [];
        if (hospital_id) {
            query = `
                SELECT w.*
                FROM wards w
                JOIN floors f ON w.floor_id = f.floor_id
                JOIN buildings b ON f.building_id = b.building_id
                WHERE b.hospital_id = $1
                ORDER BY w.ward_id ASC;
            `;
            values = [hospital_id];
        } else {
            query = `
                SELECT w.*
                FROM wards w
                ORDER BY w.ward_id ASC;
            `;
        }
        const result = await client.query(query, values);
        return res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching all wards:', error);
        return res.status(500).json({ error: 'Internal server error.' });
    } finally {
        client.release();
    }
};
