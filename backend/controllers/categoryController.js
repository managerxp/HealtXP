import pool from '../config/database.js';

// GET all categories
export const getCategories = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM category_master ORDER BY category_id DESC');
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// GET single category by ID
export const getCategoryById = async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('SELECT * FROM category_master WHERE category_id=$1', [id]);
        if (result.rows.length === 0) return res.status(404).json({ msg: "Category not found" });
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// CREATE category
export const createCategory = async (req, res) => {
    const { name, description, status, created_by, category_code } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO category_master (name, description, status, created_by, category_code) 
             VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [name, description, status || 'active', created_by, category_code]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// UPDATE category
export const updateCategory = async (req, res) => {
    const { id } = req.params;
    const { name, description, status, updated_by, category_code } = req.body;

    try {
        const result = await pool.query(
            `UPDATE category_master 
             SET name=$1, description=$2, status=$3, updated_by=$4, updated_at=NOW(), category_code=$6
             WHERE category_id=$5 RETURNING *`,
            [name, description, status, updated_by, id, category_code]
        );

        if (result.rows.length === 0) return res.status(404).json({ msg: "Category not found" });
        res.json(result.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};

// DELETE category
export const deleteCategory = async (req, res) => {
    const { id } = req.params;
    try {
        const r = await pool.query('DELETE FROM category_master WHERE category_id=$1', [id]);
        if (!r.rowCount) return res.status(404).json({ msg: 'Category not found' });
        res.json({ msg: "Category deleted" });
    } catch (err) {
        console.error(err.message);
        res.status(500).send("Server Error");
    }
};


