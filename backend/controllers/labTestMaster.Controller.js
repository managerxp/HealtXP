import pool from '../config/database.js';
import { LAB_TEST_LIBRARY } from '../utils/labTestLibrary.js';

// The ready-made tests this hospital does not have yet (same name). Returns how many were added.
export const addStandardLabTests = async (client, hospital_id) => {
  const existing = await client.query('SELECT lower(test_name) AS name FROM master_lab_tests WHERE hospital_id = $1', [hospital_id]);
  const have = new Set(existing.rows.map((row) => row.name));
  let added = 0;
  for (const item of LAB_TEST_LIBRARY) {
    if (have.has(item.test_name.toLowerCase())) continue;
    const category = await client.query(
      `INSERT INTO test_category_master (hospital_id, category_name) VALUES ($1, $2)
       ON CONFLICT (hospital_id, category_name) DO UPDATE SET category_name = EXCLUDED.category_name
       RETURNING category_id`,
      [hospital_id, item.category],
    );
    await client.query(
      'INSERT INTO master_lab_tests (test_name, parameters, category_id, hospital_id) VALUES ($1, $2::jsonb, $3, $4)',
      [item.test_name, JSON.stringify(item.parameters), category.rows[0].category_id, hospital_id],
    );
    added++;
  }
  return added;
};

// Copy the ready-made templates into one hospital; tests it already has (same name) are left alone.
export const importStandardLabTests = async (req, res) => {
  const hospital_id = req.body.hospital_id || req.user?.hospital_id;
  if (!hospital_id) return res.status(400).json({ success: false, error: 'hospital_id is required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // two clicks at once must not import twice
    await client.query('SELECT pg_advisory_xact_lock(7001, $1)', [hospital_id]);
    const added = await addStandardLabTests(client, hospital_id);
    await client.query('COMMIT');
    res.status(201).json({ success: true, added, skipped: LAB_TEST_LIBRARY.length - added });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('importStandardLabTests:', error);
    res.status(500).json({ success: false, error: 'Could not add the standard tests' });
  } finally {
    client.release();
  }
};

// CREATE Master Lab Test
export const createMasterLabTest = async (req, res) => {
  try {
    const { test_name, parameters, category_id, hospital_id } = req.body;

    // Stringify parameters for JSONB column
    const query = `
      INSERT INTO master_lab_tests (test_name, parameters, category_id, hospital_id)
      VALUES ($1, $2::jsonb, $3, $4) 
      RETURNING *
    `;
    const values = [test_name, JSON.stringify(parameters), category_id || null, hospital_id];
    const result = await pool.query(query, values);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// GET ALL Master Lab Tests
export const getAllMasterLabTests = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    
    if (!hospital_id) {
      return res.status(400).json({ 
        success: false, 
        error: "hospital_id is required" 
      });
    }

    const query = 'SELECT * FROM master_lab_tests WHERE hospital_id = $1 ORDER BY created_at DESC';
    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// GET Master Lab Test BY ID
export const getMasterLabTestById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'SELECT * FROM master_lab_tests WHERE test_id = $1';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lab test not found' });
    }
    
    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// UPDATE Master Lab Test
export const updateMasterLabTest = async (req, res) => {
  try {
    const { id } = req.params;
    const { test_name, parameters, category_id } = req.body;

    const query = `
      UPDATE master_lab_tests 
      SET test_name = $1, parameters = $2::jsonb, category_id = $3 
      WHERE test_id = $4 
      RETURNING *
    `;
    const values = [test_name, JSON.stringify(parameters), category_id || null, id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lab test not found' });
    }

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// DELETE Master Lab Test
export const deleteMasterLabTest = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM master_lab_tests WHERE test_id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lab test not found' });
    }
    
    res.status(200).json({ success: true, message: 'Lab test deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};