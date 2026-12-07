import pool from '../../config/database.js';

//Get all accounts
export const getAllAccounts = async (req, res) => {
    const client = await pool.connect();
    const { hospital_id } = req.query;
    try {
        const query = `
            SELECT
                a.*,
                p.patient_id,
                pt.first_name || ' ' || pt.last_name AS patient_name,
                e.first_name || ' ' || e.last_name AS created_by_name
            FROM accounts a
            LEFT JOIN payments p ON a.payment_id = p.payment_id
            LEFT JOIN patients pt ON p.patient_id = pt.patient_id
            LEFT JOIN employees e ON a.created_by = e.employee_id
            WHERE a.hospital_id = $1
            ORDER BY a.created_at DESC
        `;
        const result = await client
            .query(query, [hospital_id]);
        return res.status(200).json({
            success: true,
            count: result.rowCount,
            data: result.rows,
        });
    }
    catch (error) {
        console.error('Error fetching accounts:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch accounts',
        });
    }
    finally {
        client.release();
    }
};


//get accounts by particluar date range
export const getAccountsByDateRange = async (req, res) => {
    const client = await pool.connect();
    const { hospital_id } = req.query;
    try {
        const { start_date, end_date } = req.query;
        const query = `
            SELECT
                a.*,
                p.patient_id,
                p.casesheet_id,
                pt.first_name || ' ' || pt.last_name AS patient_name,
                e.first_name || ' ' || e.last_name AS created_by_name
            FROM accounts a
            LEFT JOIN payments p ON a.payment_id = p.payment_id
            LEFT JOIN patients pt ON p.patient_id = pt.patient_id
            LEFT JOIN employees e ON a.created_by = e.employee_id
            WHERE a.transaction_date BETWEEN $1 AND $2
            AND a.hospital_id = $3
            ORDER BY a.transaction_date DESC
        `;
        const result = await
            client.query(query, [start_date, end_date, hospital_id]);
        return res.status(200).json({
            success: true,
            count: result.rowCount,
            data: result.rows,
        });
    }   
    catch (error) {
        console.error('Error fetching accounts by date range:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch accounts by date range',
        });
    }
    finally {
        client.release();
    }
};
