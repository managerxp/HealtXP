import pool from '../config/database.js';
// GET all manufacturers
export const getManufacturers = async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM manufacturer_master ORDER BY manufacturer_id DESC'
        );
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// GET single manufacturer by ID
export const getManufacturerById = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query(
            'SELECT * FROM manufacturer_master WHERE manufacturer_id=$1', [id]
        );
        if (result.rows.length === 0) 
            return res.status(404).json({ msg: "Manufacturer not found" });
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// CREATE manufacturer
export const createManufacturer = async (req, res) => {
    const { name, country, status, description, created_by, contact, email, address } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO manufacturer_master (name, country, status, description, created_by, contact_number, email, address)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
            [name, country, status || 'active', description || null, created_by,contact, email, address]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        if (err.code === '23505') { // unique violation
            return res.status(400).json({ msg: "Manufacturer name already exists" });
        }
        res.status(500).send("Server Error");
    }
};

// UPDATE manufacturer
export const updateManufacturer = async (req, res) => {
    const { id } = req.params;
    const { name, country, status, description, updated_by, contact, email, address } = req.body;
    try {
        const result = await pool.query(
            `UPDATE manufacturer_master 
             SET name=$1, country=$2, status=$3, description=$4, updated_by=$5, updated_at=NOW(), contact_number=$7, email=$8, address=$9
             WHERE manufacturer_id=$6 RETURNING *`,
            [name, country, status, description, updated_by, id, contact, email, address]
        );
        if (result.rows.length === 0) 
            return res.status(404).json({ msg: "Manufacturer not found" });
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        if (err.code === '23505') { // unique violation
            return res.status(400).json({ msg: "Manufacturer name already exists" });
        }
        res.status(500).send("Server Error");
    }
};

// DELETE manufacturer
export const deleteManufacturer = async (req, res) => {
    const { id } = req.params;
    try {
        const r = await pool.query('DELETE FROM manufacturer_master WHERE manufacturer_id=$1', [id]);
        if (!r.rowCount) return res.status(404).json({ msg: 'Manufacturer not found' });
        res.json({ msg: "Manufacturer deleted" });
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};
