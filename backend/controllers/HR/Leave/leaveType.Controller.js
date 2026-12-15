import pool from "../../../config/database.js";

export const createLeaveType = async (req, res) => {
    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;
        const created_by = req.user?.id;

        if (!hospital_id) {
            return res.status(403).json({
                success: false,
                message: "Hospital context missing",
            });
        }

        await client.query("BEGIN");

        const {
            leave_name,
            leave_code,
            default_days,
            carry_forward,
            description,
        } = req.body;

        if (!leave_name || !leave_code) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Leave Name and Leave Code are required",
            });
        }

        const duplicate = await client.query(
            `SELECT 1
             FROM leave_type_master
             WHERE hospital_id=$1
             AND UPPER(leave_code)=UPPER($2)`,
            [hospital_id, leave_code]
        );

        if (duplicate.rowCount > 0) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Leave Code already exists",
            });
        }

        const result = await client.query(
            `
            INSERT INTO leave_type_master
            (
                hospital_id,
                leave_name,
                leave_code,
                default_days,
                carry_forward,
                description,
                created_by,
                updated_by
            )
            VALUES($1,$2,$3,$4,$5,$6,$7,$8)
            RETURNING *
            `,
            [
                hospital_id,
                leave_name,
                leave_code.toUpperCase(),
                default_days || 0,
                carry_forward || false,
                description || null,
                created_by,
                created_by,
            ]
        );

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: "Leave Type created successfully",
            data: result.rows[0],
        });

    } catch (e) {

        await client.query("ROLLBACK");

        res.status(500).json({
            success: false,
            message: e.message,
        });

    } finally {

        client.release();

    }
};

export const getAllLeaveTypes = async (req, res) => {

    try {

        const hospital_id = req.user?.hospital_id;

        const result = await pool.query(
            `
            SELECT *
            FROM leave_type_master
            WHERE hospital_id=$1
            ORDER BY leave_name
            `,
            [hospital_id]
        );

        res.status(200).json({
            success: true,
            data: result.rows,
        });

    } catch (e) {

        res.status(500).json({
            success: false,
            message: e.message,
        });

    }

};

export const updateLeaveType = async (req, res) => {
  if (!req.body?.leave_code) return res.status(400).json({ success: false, message: 'leave_code is required' });

    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;
        const updated_by = req.user?.id;

        await client.query("BEGIN");

        const { id } = req.params;

        const {
            leave_name,
            leave_code,
            default_days,
            carry_forward,
            description,
            is_active,
        } = req.body;

        const duplicate = await client.query(
            `
            SELECT 1
            FROM leave_type_master
            WHERE hospital_id=$1
            AND UPPER(leave_code)=UPPER($2)
            AND leave_type_id<>$3
            `,
            [
                hospital_id,
                leave_code,
                id,
            ]
        );

        if (duplicate.rowCount > 0) {

            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Leave Code already exists",
            });

        }

        const result = await client.query(
            `
            UPDATE leave_type_master
            SET

            leave_name=$1,

            leave_code=$2,

            default_days=$3,

            carry_forward=$4,

            description=$5,

            is_active=$6,

            updated_by=$7,

            updated_at=CURRENT_TIMESTAMP

            WHERE leave_type_id=$8

            AND hospital_id=$9

            RETURNING *
            `,
            [
                leave_name,
                leave_code.toUpperCase(),
                default_days,
                carry_forward,
                description,
                is_active,
                updated_by,
                id,
                hospital_id,
            ]
        );

        if (result.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Leave Type not found",
            });

        }

        await client.query("COMMIT");

        res.status(200).json({
            success: true,
            message: "Leave Type updated successfully",
            data: result.rows[0],
        });

    } catch (e) {

        await client.query("ROLLBACK");

        res.status(500).json({
            success: false,
            message: e.message,
        });

    } finally {

        client.release();

    }

};

export const deleteLeaveType = async (req, res) => {

    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;

        await client.query("BEGIN");

        const { id } = req.params;

        // Future validation
        // employee_leave_balance
        // employee_leaves

        const result = await client.query(
            `
            DELETE
            FROM leave_type_master
            WHERE leave_type_id=$1
            AND hospital_id=$2
            RETURNING *
            `,
            [
                id,
                hospital_id,
            ]
        );

        if (result.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Leave Type not found",
            });

        }

        await client.query("COMMIT");

        res.status(200).json({
            success: true,
            message: "Leave Type deleted successfully",
        });

    } catch (e) {

        await client.query("ROLLBACK");

        res.status(500).json({
            success: false,
            message: e.message,
        });

    } finally {

        client.release();

    }

};