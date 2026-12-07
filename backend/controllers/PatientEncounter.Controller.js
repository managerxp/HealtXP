import pool from '../config/database.js'

// Get all patient encounters
export const getAllEncounters = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM patient_encounters')
        res.json(result.rows)
    }
    catch (error) {
        res.status(500).json({ 
            message: 'Error retrieving all encounters', 
            error: error.message 
        })
    }
}

// Get encounters by patient ID
export const getEncountersByPatientId = async (req, res) => {
    try {
        const { patientId } = req.params
        const result = await pool.query(
            'SELECT * FROM patient_encounters WHERE patient_id = $1',
            [patientId]
        )
        res.json(result.rows)
    }
    catch (error) {
        res.status(500).json({ 
            message: 'Error retrieving patient encounters', 
            error: error.message 
        })
    }
}