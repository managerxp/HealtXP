import pool from "../../../config/database.js";

export const submitEnhancement = async (req, res) => {
    const { preauth_id, requested_amount, reason, created_by } = req.body;

    try {
        const result = await pool.query(
            `INSERT INTO preauth_enhancement
       (preauth_id, requested_amount, status, reason, created_by)
       VALUES ($1,$2,'SUBMITTED',$3,$4)
       RETURNING *`,
            [preauth_id, requested_amount, reason, created_by]
        );

        res.json({ success: true, data: result.rows[0] });
    } catch (err) {
        console.error("SUBMIT ENH ERROR:", err);
        res.status(500).json({ success: false, message: "Failed to submit enhancement" });
    }
};

export const approveRejectEnhancement = async (req, res) => {
    const { enhancementId } = req.params;
    const { approved_amount, approval_reference_no, status } = req.body;

    if (!status) {
        return res.status(400).json({ success: false, message: "status is required" });
    }

    try {
        const updated = await pool.query(
            `UPDATE preauth_enhancement
       SET approved_amount = $1,
           approval_reference_no = $2,
           status = $3
       WHERE enhancement_id = $4`,
            [approved_amount, approval_reference_no, status, enhancementId]
        );
        if (!updated.rowCount) {
            return res.status(404).json({ success: false, message: "Enhancement not found" });
        }

        res.json({ success: true, message: "Enhancement updated" });
    } catch (err) {
        console.error("UPDATE ENH ERROR:", err);
        res.status(500).json({ success: false, message: "Failed to update enhancement" });
    }
};

export const getpendingEnhancementsbyPatient = async (req, res) => {
    const { patientId } = req.params;

    try {
        const result = await pool.query(
            `SELECT 
                pe.*, 
                pm.preauth_id,
                pm.patient_id,
                pm.admission_id,
                pm.insurance_id,
                pm.plan_id,
                pm.handled_by_type,
                pm.handler_name,
                pm.created_at AS preauth_created_at,
                p.first_name,
                p.last_name,
                p.patient_id,
                icm.company_name,
                ipm.plan_name
            
             FROM preauth_enhancement pe
             JOIN preauth_master pm 
                ON pm.preauth_id = pe.preauth_id
             JOIN patients p ON p.patient_id = pm.patient_id
             JOIN insurance_company_master icm ON icm.insurance_id = pm.insurance_id
             JOIN insurance_plan_master ipm ON ipm.plan_id = pm.plan_id
             WHERE pm.patient_id = $1
               AND pe.status = 'SUBMITTED'
             ORDER BY pe.created_at DESC`,
            [patientId]
        );

        res.json({ success: true, data: result.rows });

    } catch (err) {
        console.error("GET ENH QUERIES BY PATIENT ERROR:", err);
        res.status(500).json({
            success: false,
            message: "Failed to fetch enhancement queries by patient"
        });
    }
};

export const getprocessedenhancementsbyPatient = async (req, res) => {
    const { patientId } = req.params;
    try {
        const result = await pool.query(
            `SELECT 
                pe.*, 
                pm.preauth_id,
                pm.patient_id,
                pm.admission_id,
                pm.insurance_id,
                pm.plan_id,
                pm.handled_by_type,
                pm.handler_name,
                pm.created_at AS preauth_created_at,
                p.first_name,
                p.last_name,
                p.patient_id,
                icm.company_name,
                ipm.plan_name
            
             FROM preauth_enhancement pe
             JOIN preauth_master pm 
                ON pm.preauth_id = pe.preauth_id
             JOIN patients p ON p.patient_id = pm.patient_id
             JOIN insurance_company_master icm ON icm.insurance_id = pm.insurance_id
             JOIN insurance_plan_master ipm ON ipm.plan_id = pm.plan_id
             WHERE pm.patient_id = $1
               AND pe.status IN ('APPROVED', 'REJECTED')
             ORDER BY pe.created_at DESC`,
            [patientId]
        );
        res.json({ success: true, data: result.rows });
    } catch (err) {
        console.error("GET ENH QUERIES BY PATIENT ERROR:", err);
        res.status(500).json({ success: false, message: "Failed to fetch enhancement queries by patient" });
    }
};