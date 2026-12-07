import pool from  '../../config/database.js' ;

//get all countries and currencies
export const getAllCountryCurrencies = async (req, res) => {
    try {
        const result = await
            pool.query('SELECT * FROM country_currency ORDER BY country_name ASC');
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching country and currency data:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

//get active countries and currencies
export const getActiveCountryCurrencies = async (req, res) => {
    try {
        const result = await
            pool.query('SELECT * FROM country_currency WHERE is_active = TRUE ORDER BY country_name ASC');
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching active country and currency data:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};

//edit the active status of a country currency
export const updateCountryCurrencyStatus = async (req, res) => {
    const { country_id } = req.params;
    const { is_active } = req.body;
    try {
        const result
            = await pool.query(
                'UPDATE country_currency SET is_active = $1 WHERE country_id = $2 RETURNING *',
                [is_active, country_id]
            );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Country currency not found' });
        }
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error updating country currency status:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
};