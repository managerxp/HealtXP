import pool from '../../../config/database.js';

export const createInsuranceCompany = async (req, res) => {
    const { company_name, email, contact_number, address, created_by } = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `INSERT INTO insurance_company_master 
             (company_name, email, contact_number, address, created_by)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [company_name, email, contact_number, address, created_by]
        );

        await client.query('COMMIT');

        res.status(201).json({
            success: true,
            message: 'Insurance company created successfully',
            data: result.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('CREATE ERROR:', error);

        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Insurance company already exists'
            });
        }

        if (error.code === '23502') {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to create insurance company'
        });
    } finally {
        client.release();
    }
};

export const getAllInsuranceCompanies = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * 
             FROM insurance_company_master 
             WHERE is_active = TRUE
             ORDER BY company_name`
        );

        res.status(200).json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        console.error('FETCH ERROR:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch insurance companies'
        });
    }
};

export const getInsuranceCompanyById = async (req, res) => {
    const { id } = req.params;

    try {
        const result = await pool.query(
            `SELECT * 
             FROM insurance_company_master 
             WHERE insurance_id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Insurance company not found'
            });
        }

        res.status(200).json({
            success: true,
            data: result.rows[0]
        });

    } catch (error) {
        console.error('FETCH BY ID ERROR:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch insurance company'
        });
    }
};

export const updateInsuranceCompany = async (req, res) => {
    const { id } = req.params;
    const { company_name, email, contact_number, address, updated_by } = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE insurance_company_master
             SET company_name = $1,
                 email = $2,
                 contact_number = $3,
                 address = $4,
                 updated_by = $5,
                 updated_at = CURRENT_TIMESTAMP
             WHERE insurance_id = $6
             RETURNING *`,
            [company_name, email, contact_number, address, updated_by, id]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Insurance company not found'
            });
        }

        await client.query('COMMIT');

        res.status(200).json({
            success: true,
            message: 'Insurance company updated successfully',
            data: result.rows[0]
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('UPDATE ERROR:', error);

        if (error.code === '23505') {
            return res.status(409).json({
                success: false,
                message: 'Insurance company name already exists'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to update insurance company'
        });
    } finally {
        client.release();
    }
};

export const deleteInsuranceCompany = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const result = await client.query(
            `DELETE FROM insurance_company_master
             WHERE insurance_id = $1
             RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Insurance company not found'
            });
        }

        await client.query('COMMIT');

        res.status(200).json({
            success: true,
            message: 'Insurance company deleted successfully'
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('DELETE ERROR:', error);

        if (error.code === '23503') {
            return res.status(409).json({
                success: false,
                message: 'Insurance company is linked to plans and cannot be deleted'
            });
        }

        res.status(500).json({
            success: false,
            message: 'Failed to delete insurance company'
        });
    } finally {
        client.release();
    }
};