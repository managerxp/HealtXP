import pool from "../config/database.js";

//addDoctorAvailability
export const addDoctorAvailability = async (req, res) => {
    const client = await pool.connect();
    try {
        const { doctor_id, day_of_week, start_time, end_time, recurrence, notes } = req.body;

        await client.query("BEGIN");

        // Step 1: check if any doctor already has availability
        const checkQuery = `
      SELECT doctor_id FROM doctor_availability
      WHERE doctor_id = ANY($1)
    `;
        const { rows: existing } = await client.query(checkQuery, [doctor_id]);

        if (existing.length > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                message: "One or more selected doctors already have availability",
                existing_doctors: existing.map(r => r.doctor_id)
            });
        }

        // Step 2: insert for all doctors since none exist
        const values = doctor_id.map(docId => [
            docId, day_of_week, start_time, end_time, recurrence, notes || null
        ]);

        const insertQuery = `
      INSERT INTO doctor_availability 
      (doctor_id, day_of_week, start_time, end_time, recurrence, notes)
      VALUES ${values.map(
            (_, i) =>
                `($${i * 6 + 1}, $${i * 6 + 2}, $${i * 6 + 3}, $${i * 6 + 4}, $${i * 6 + 5}, $${i * 6 + 6})`
        ).join(", ")}
      RETURNING doctor_id;
    `;

        const result = await client.query(insertQuery, values.flat());

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Doctor availability added successfully",
            data: result.rows
        });

    } catch (error) {
        await client.query("ROLLBACK");
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
        throw error;
    }
    finally {
        client.release();
    }
};

//getDoctorAvailabilities
export const getDoctorAvailabilities = async (req, res) => {
    try {
        const query = `
      SELECT * FROM doctor_availability
      ORDER BY doctor_id, availability_id;
    `;

        const result = await pool.query(query);

        if (result.rowCount === 0) {
            return res.status(200).json({
                message: "No doctor availabilities found",
                data: []
            });
        }

        res.status(200).json({
            message: "Doctor availabilities fetched successfully",
            data: result.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
};

//Delete by availability_id
export const deleteDoctorAvailabilityByAvilabilityId = async (req, res) => {
    try {
        const { availability_id } = req.params;

        const query = `
      DELETE FROM doctor_availability
      WHERE availability_id = $1
      RETURNING *;
    `;

        const result = await pool.query(query, [availability_id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Availability not found" });
        }

        res.status(200).json({
            message: "Doctor availability deleted successfully",
            deleted: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
};

//Delete doctor_availability by doctor_Id
export const deleteDoctorAvailabilityByDoctor_Id = async (req, res) => {
    try {
        const { doctor_id } = req.params;

        const query = `
      DELETE FROM doctor_availability
      WHERE doctor_id = $1
      RETURNING *;
    `;

        const result = await pool.query(query, [doctor_id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "No availability found for this doctor" });
        }

        res.status(200).json({
            message: "Doctor availability deleted successfully",
            deleted: result.rows
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
};


//updateDoctorAvailability
export const updateDoctorAvailability = async (req, res) => {
    try {
        const { availability_id } = req.params;
        const { day_of_week, start_time, end_time, recurrence, notes } = req.body;

        const query = `
      UPDATE doctor_availability
      SET day_of_week = $1,
          start_time = $2,
          end_time = $3,
          recurrence = $4,
          notes = $5
      WHERE availability_id = $6
      RETURNING *;
    `;

        const values = [day_of_week, start_time, end_time, recurrence, notes || null, availability_id];

        const result = await pool.query(query, values);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: "Availability not found" });
        }

        res.status(200).json({
            message: "Doctor availability updated successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Internal server error" });
    }
};



