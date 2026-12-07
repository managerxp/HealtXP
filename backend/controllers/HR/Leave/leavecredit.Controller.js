import pool from "../../../config/database.js";

export const createLeaveCredit = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const credited_by = req.user?.id;

        if (!hospital_id) {
            return res.status(403).json({
                success: false,
                message: "Hospital context missing",
            });
        }

        await client.query("BEGIN");

        const {
            leave_type_id,
            year,
            credit_days,
            credit_reason,
            credit_to,
            department_id,
            employee_id,
        } = req.body;

        if (
            !leave_type_id ||
            !year ||
            !credit_days ||
            !credit_to
        ) {
            await client.query("ROLLBACK");

            return res.status(400).json({
                success: false,
                message: "Required fields are missing",
            });
        }

        //---------------------------------------------------------
        // Validate Leave Type
        //---------------------------------------------------------

        const leaveType = await client.query(
            `
            SELECT *
            FROM leave_type_master
            WHERE leave_type_id=$1
            AND hospital_id=$2
            AND is_active=true
            `,
            [
                leave_type_id,
                hospital_id,
            ]
        );

        if (leaveType.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Invalid Leave Type"
            });

        }

        //---------------------------------------------------------
        // Get Employees
        //---------------------------------------------------------

        let employeeQuery = "";
        let employeeParams = [];

        switch (credit_to) {

            case "ALL":

                employeeQuery = `
                    SELECT employee_id
                    FROM employees
                    WHERE hospital_id=$1
                    AND is_active=true
                `;

                employeeParams = [hospital_id];

                break;

            case "DEPARTMENT":

                if (!department_id) {

                    await client.query("ROLLBACK");

                    return res.status(400).json({
                        success: false,
                        message: "Department is required",
                    });

                }

                // Get Department Name
                const deptRes = await client.query(
                    `
        SELECT department
        FROM departments
        WHERE dept_id = $1
          AND hospital_id = $2
          AND is_active = true
        `,
                    [department_id, hospital_id]
                );

                if (deptRes.rowCount === 0) {

                    await client.query("ROLLBACK");

                    return res.status(404).json({
                        success: false,
                        message: "Department not found",
                    });

                }

                const departmentName = deptRes.rows[0].department;

                employeeQuery = `
        SELECT employee_id
        FROM employees
        WHERE hospital_id = $1
          AND department = $2
          AND is_active = true
    `;

                employeeParams = [
                    hospital_id,
                    departmentName,
                ];

                break;

            case "EMPLOYEE":

                if (!employee_id) {

                    await client.query("ROLLBACK");

                    return res.status(400).json({
                        success: false,
                        message: "Employee is required"
                    });

                }

                employeeQuery = `
                    SELECT employee_id
                    FROM employees
                    WHERE hospital_id=$1
                    AND employee_id=$2
                    AND is_active=true
                `;

                employeeParams = [
                    hospital_id,
                    employee_id,
                ];

                break;

            default:

                await client.query("ROLLBACK");

                return res.status(400).json({
                    success: false,
                    message: "Invalid Credit Type"
                });

        }

        const employeeResult = await client.query(
            employeeQuery,
            employeeParams
        );

        if (employeeResult.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "No Employees Found"
            });

        }

        let totalCredited = 0;
        //---------------------------------------------------------
        // Credit Leave
        //---------------------------------------------------------

        for (const emp of employeeResult.rows) {

            const balance = await client.query(
                `
                SELECT *
                FROM employee_leave_balance
                WHERE hospital_id=$1
                AND employee_id=$2
                AND leave_type_id=$3
                AND year=$4
                `,
                [
                    hospital_id,
                    emp.employee_id,
                    leave_type_id,
                    year,
                ]
            );

            if (balance.rowCount === 0) {

                //-------------------------------------------------
                // First Credit
                //-------------------------------------------------

                await client.query(
                    `
                    INSERT INTO employee_leave_balance
                    (
                        hospital_id,
                        employee_id,
                        leave_type_id,
                        year,
                        opening_balance,
                        credited,
                        used,
                        remaining,
                        last_credited_at,
                        last_credit_reason,
                        created_by,
                        updated_by
                    )
                    VALUES
                    (
                        $1,$2,$3,$4,
                        0,
                        $5,
                        0,
                        $5,
                        NOW(),
                        $6,
                        $7,
                        $7
                    )
                    `,
                    [
                        hospital_id,
                        emp.employee_id,
                        leave_type_id,
                        year,
                        credit_days,
                        credit_reason || null,
                        credited_by,
                    ]
                );

            } else {

                //-------------------------------------------------
                // Additional Credit
                //-------------------------------------------------

                const row = balance.rows[0];

                const credited =
                    Number(row.credited) +
                    Number(credit_days);

                const remaining =
                    Number(row.opening_balance) +
                    credited -
                    Number(row.used);

                await client.query(
                    `
                    UPDATE employee_leave_balance
                    SET

                    credited=$1,

                    remaining=$2,

                    last_credited_at=NOW(),

                    last_credit_reason=$3,

                    updated_by=$4,

                    updated_at=CURRENT_TIMESTAMP

                    WHERE balance_id=$5
                    `,
                    [
                        credited,
                        remaining,
                        credit_reason || null,
                        credited_by,
                        row.balance_id,
                    ]
                );

            }

            //-----------------------------------------------------
            // Credit History
            //-----------------------------------------------------

            await client.query(
                `
                INSERT INTO leave_credit_history
                (
                    hospital_id,
                    employee_id,
                    leave_type_id,
                    year,
                    credit_days,
                    credit_reason,
                    credited_by
                )
                VALUES
                ($1,$2,$3,$4,$5,$6,$7)
                `,
                [
                    hospital_id,
                    emp.employee_id,
                    leave_type_id,
                    year,
                    credit_days,
                    credit_reason || null,
                    credited_by,
                ]
            );

            totalCredited++;

        }

        await client.query("COMMIT");

        return res.status(201).json({

            success: true,

            message: `${totalCredited} employee(s) credited successfully.`,

            total_employees: totalCredited,

        });

    } catch (e) {

        await client.query("ROLLBACK");

        console.error(e);

        return res.status(500).json({

            success: false,

            message: e.message,

        });

    } finally {

        client.release();

    }

};

export const getLeaveBalances = async (req, res) => {

    try {

        const hospital_id = req.user.hospital_id;

        const result = await pool.query(`
            SELECT

                e.employee_id,

                CONCAT(e.first_name,' ',e.last_name) employee_name,

                e.department,

                COUNT(lb.leave_type_id) total_leave_types,

                COALESCE(SUM(lb.remaining),0) total_remaining,

                MAX(lb.updated_at) last_updated

            FROM employees e

            LEFT JOIN employee_leave_balance lb

                ON lb.employee_id=e.employee_id

               AND lb.hospital_id=e.hospital_id

            WHERE e.hospital_id=$1

            AND e.is_active=true

            GROUP BY

                e.employee_id,

                e.first_name,

                e.last_name,

                e.department

            ORDER BY employee_name
        `, [hospital_id]);

        res.json({

            success: true,

            data: result.rows

        });

    } catch (e) {

        res.status(500).json({

            success: false,

            message: e.message

        });

    }

};

export const getCreditHistory = async (req, res) => {

    try {

        const hospital_id = req.user.hospital_id;

        const result = await pool.query(

            `
SELECT

e.employee_id,

CONCAT(e.first_name,' ',e.last_name) employee_name,

e.department,

COUNT(h.history_id) total_transactions,

SUM(h.credit_days) total_days,

MAX(h.credited_at) last_credit

FROM leave_credit_history h

INNER JOIN employees e

ON e.employee_id=h.employee_id

WHERE h.hospital_id=$1

GROUP BY

e.employee_id,

e.first_name,

e.last_name,

e.department

ORDER BY last_credit DESC
`,

            [hospital_id]

        );

        res.json({

            success: true,

            data: result.rows

        });

    }

    catch (e) {

        res.status(500).json({

            success: false,

            message: e.message

        });

    }

};

export const getEmployeeLeaveBalances = async (req, res) => {

    try {

        const hospital_id = req.user.hospital_id;

        const { employeeId } = req.params;

        const result = await pool.query(

            `
        SELECT

        lb.balance_id,

        lt.leave_name,

        lt.leave_code,

        lb.year,

        lb.opening_balance,

        lb.credited,

        lb.used,

        lb.remaining,

        lb.updated_at

        FROM employee_leave_balance lb

        INNER JOIN leave_type_master lt

        ON lt.leave_type_id=lb.leave_type_id

        WHERE

        lb.hospital_id=$1

        AND lb.employee_id=$2

        ORDER BY lt.leave_name
        `,

            [hospital_id, employeeId]

        );

        res.json({

            success: true,

            data: result.rows

        });

    }

    catch (e) {

        res.status(500).json({

            success: false,

            message: e.message

        });

    }

};

export const getEmployeeCreditHistory = async (req, res) => {

    try {

        const hospital_id = req.user.hospital_id;

        const { employeeId } = req.params;

        const result = await pool.query(

            `
SELECT

h.history_id,

lt.leave_name,

lt.leave_code,

h.year,

h.credit_days,

h.credit_reason,

h.credited_by,

h.credited_at

FROM leave_credit_history h

INNER JOIN leave_type_master lt

ON lt.leave_type_id=h.leave_type_id

WHERE

h.hospital_id=$1

AND h.employee_id=$2

ORDER BY h.credited_at DESC
`,

            [hospital_id, employeeId]

        );

        res.json({

            success: true,

            data: result.rows

        });

    }

    catch (e) {

        res.status(500).json({

            success: false,

            message: e.message

        });

    }

};