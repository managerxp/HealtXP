import pool from "../../../config/database.js";

export const createLeaveApplication = async (req, res) => {

    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;
        const employee_id = req.user?.id;

        if (!hospital_id) {
            return res.status(403).json({
                success: false,
                message: "Hospital context missing"
            });
        }

        await client.query("BEGIN");

        const {

            leave_type_id,

            reporting_manager_id,

            from_date,

            to_date,

            is_half_day,

            half_day_type,

            reason,

            status

        } = req.body;

        //---------------------------------------------------
        // Required Fields
        //---------------------------------------------------

        if (
            !leave_type_id ||
            !reporting_manager_id ||
            !from_date ||
            !to_date
        ) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message: "Required fields are missing."

            });

        }

        //---------------------------------------------------
        // Validate Leave Type
        //---------------------------------------------------

        const leaveTypeRes = await client.query(

            `
            SELECT *
            FROM leave_type_master
            WHERE leave_type_id=$1
            AND hospital_id=$2
            AND is_active=true
            `,

            [
                leave_type_id,
                hospital_id
            ]

        );

        if (leaveTypeRes.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({

                success: false,

                message: "Invalid Leave Type."

            });

        }

        //---------------------------------------------------
        // Validate Reporting Manager
        //---------------------------------------------------

        const managerRes = await client.query(

            `
            SELECT employee_id

            FROM employees

            WHERE

            employee_id=$1

            AND hospital_id=$2

            AND is_active=true
            `,

            [

                reporting_manager_id,

                hospital_id

            ]

        );

        if (managerRes.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({

                success: false,

                message: "Reporting Manager not found."

            });

        }

        //---------------------------------------------------
        // Date Validation
        //---------------------------------------------------

        const from = new Date(from_date);
        const to = new Date(to_date);

        if (from > to) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message: "From Date cannot be greater than To Date."

            });

        }

        //---------------------------------------------------
        // Half Day Validation
        //---------------------------------------------------

        if (is_half_day) {

            if (from_date !== to_date) {

                await client.query("ROLLBACK");

                return res.status(400).json({

                    success: false,

                    message: "Half Day leave should have same From and To Date."

                });

            }

            if (
                !half_day_type ||
                !["First Half", "Second Half"].includes(half_day_type)
            ) {

                await client.query("ROLLBACK");

                return res.status(400).json({

                    success: false,

                    message: "Invalid Half Day Type."

                });

            }

        }
                //---------------------------------------------------
        // Calculate Leave Days
        //---------------------------------------------------

        let total_days = 0;

        if (is_half_day) {

            total_days = 0.5;

        } else {

            const oneDay = 1000 * 60 * 60 * 24;

            total_days =
                Math.floor((to - from) / oneDay) + 1;

        }

        //---------------------------------------------------
        // Check Leave Balance
        //---------------------------------------------------

        const year = from.getFullYear();

        const balanceRes = await client.query(

            `
            SELECT *

            FROM employee_leave_balance

            WHERE

            hospital_id=$1

            AND employee_id=$2

            AND leave_type_id=$3

            AND year=$4
            `,

            [
                hospital_id,
                employee_id,
                leave_type_id,
                year,
            ]

        );

        if (balanceRes.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message: "Leave balance not found."

            });

        }

        const balance = balanceRes.rows[0];

        if (Number(balance.remaining) < Number(total_days)) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message:
                    `Insufficient leave balance. Available : ${balance.remaining}`

            });

        }

        //---------------------------------------------------
        // Check Overlapping Leave
        //---------------------------------------------------

        const overlapRes = await client.query(

            `
            SELECT

            application_no,

            from_date,

            to_date

            FROM employee_leave_applications

            WHERE

            hospital_id=$1

            AND employee_id=$2

            AND status IN ('Pending','Approved')

            AND (

                from_date <= $4

                AND

                to_date >= $3

            )
            `,

            [

                hospital_id,

                employee_id,

                from_date,

                to_date

            ]

        );

        if (overlapRes.rowCount > 0) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message:
                    `Leave already exists between ${overlapRes.rows[0].from_date.toISOString().split("T")[0]} and ${overlapRes.rows[0].to_date.toISOString().split("T")[0]}`

            });

        }

        //---------------------------------------------------
        // Draft Validation
        //---------------------------------------------------

        const applicationStatus =
            status === "Draft"
                ? "Draft"
                : "Pending"; 
                        //---------------------------------------------------
        // Get Hospital Code
        //---------------------------------------------------

        const hospitalRes = await client.query(

            `
            SELECT hospital_code

            FROM hospital_info

            WHERE hospital_id = $1
            `,

            [hospital_id]

        );

        const hospital_code = hospitalRes.rows[0].hospital_code;

        //---------------------------------------------------
        // Generate Leave Application Number
        //---------------------------------------------------

        const seqRes = await client.query(

            `
            INSERT INTO leave_application_sequence
            (
                hospital_id,
                last_number
            )
            VALUES
            (
                $1,
                1
            )

            ON CONFLICT (hospital_id)

            DO UPDATE

            SET last_number =
                leave_application_sequence.last_number + 1

            RETURNING last_number
            `,

            [hospital_id]

        );

        const sequence = seqRes.rows[0].last_number;

        const application_no =
            `${hospital_code}-LA-${year}-${String(sequence).padStart(5, "0")}`;

        //---------------------------------------------------
        // Insert Leave Application
        //---------------------------------------------------

        const result = await client.query(

            `
            INSERT INTO employee_leave_applications
            (

                hospital_id,

                application_no,

                employee_id,

                leave_type_id,

                reporting_manager_id,

                from_date,

                to_date,

                total_days,

                is_half_day,

                half_day_type,

                reason,

                status,

                applied_on

            )

            VALUES
            (
                $1,$2,$3,$4,$5,
                $6,$7,$8,$9,$10,
                $11,$12,
                CURRENT_TIMESTAMP
            )

            RETURNING *
            `,

            [

                hospital_id,

                application_no,

                employee_id,

                leave_type_id,

                reporting_manager_id,

                from_date,

                to_date,

                total_days,

                is_half_day || false,

                is_half_day
                    ? half_day_type
                    : null,

                reason || null,

                applicationStatus

            ]

        );

        await client.query("COMMIT");

        return res.status(201).json({

            success: true,

            message:
                applicationStatus === "Draft"
                    ? "Leave Application Saved Successfully."
                    : "Leave Application Submitted Successfully.",

            data: result.rows[0]

        });

    } catch (e) {

        await client.query("ROLLBACK");

        console.error(e);

        return res.status(500).json({

            success: false,

            message: e.message

        });

    } finally {

        client.release();

    }

};
export const getMyApplications = async (req, res) => {

    try {

        const hospital_id = req.user?.hospital_id;
        const employee_id = req.user?.id;

        if (!hospital_id) {
            return res.status(403).json({
                success: false,
                message: "Hospital context missing"
            });
        }

        const {
            status,
            leave_type_id,
            year
        } = req.query;

        let query = `
            SELECT

                la.leave_application_id,

                la.application_no,

                lt.leave_name,

                lt.leave_code,

                la.from_date,

                la.to_date,

                la.total_days,

                la.is_half_day,

                la.half_day_type,

                la.reason,

                la.status,

                la.approver_remarks,

                la.applied_on,

                la.approved_rejected_at,

                CONCAT(emp.first_name,' ',emp.last_name) AS reporting_manager

            FROM employee_leave_applications la

            INNER JOIN leave_type_master lt

                ON lt.leave_type_id = la.leave_type_id

            INNER JOIN employees emp

                ON emp.employee_id = la.reporting_manager_id

            WHERE

                la.hospital_id = $1

            AND la.employee_id = $2
        `;

        const values = [hospital_id, employee_id];

        let index = 3;

        if (status) {

            query += ` AND la.status = $${index}`;

            values.push(status);

            index++;

        }

        if (leave_type_id) {

            query += ` AND la.leave_type_id = $${index}`;

            values.push(leave_type_id);

            index++;

        }

        if (year) {

            query += ` AND EXTRACT(YEAR FROM la.from_date) = $${index}`;

            values.push(year);

            index++;

        }

        query += `
            ORDER BY
            la.applied_on DESC
        `;

        const result = await pool.query(query, values);

        return res.status(200).json({

            success: true,

            count: result.rowCount,

            data: result.rows

        });

    } catch (e) {

        console.error(e);

        return res.status(500).json({

            success: false,

            message: e.message

        });

    }

};

export const updateLeaveApplication = async (req, res) => {

    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;
        const employee_id = req.user?.id;

        if (!hospital_id) {

            return res.status(403).json({

                success: false,

                message: "Hospital context missing"

            });

        }

        await client.query("BEGIN");

        const { id } = req.params;

        const {

            leave_type_id,

            reporting_manager_id,

            from_date,

            to_date,

            is_half_day,

            half_day_type,

            reason,

            status

        } = req.body;

        //--------------------------------------------------
        // Existing Application
        //--------------------------------------------------

        const existingRes = await client.query(

            `
            SELECT *

            FROM employee_leave_applications

            WHERE

            leave_application_id=$1

            AND employee_id=$2

            AND hospital_id=$3
            `,

            [

                id,

                employee_id,

                hospital_id

            ]

        );

        if (existingRes.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({

                success:false,

                message:"Leave Application not found."

            });

        }

        const existing = existingRes.rows[0];

        //--------------------------------------------------
        // Status Validation
        //--------------------------------------------------

        if (

            !["Draft","Pending"].includes(existing.status)

        ){

            await client.query("ROLLBACK");

            return res.status(400).json({

                success:false,

                message:
                    "Only Draft or Pending applications can be edited."

            });

        }

        //--------------------------------------------------
        // Leave Type Validation
        //--------------------------------------------------

        const leaveTypeRes=await client.query(

            `
            SELECT leave_type_id

            FROM leave_type_master

            WHERE

            leave_type_id=$1

            AND hospital_id=$2

            AND is_active=true
            `,

            [

                leave_type_id,

                hospital_id

            ]

        );

        if(leaveTypeRes.rowCount===0){

            await client.query("ROLLBACK");

            return res.status(404).json({

                success:false,

                message:"Invalid Leave Type."

            });

        }

        //--------------------------------------------------
        // Reporting Manager
        //--------------------------------------------------

        const managerRes=await client.query(

            `
            SELECT employee_id

            FROM employees

            WHERE

            employee_id=$1

            AND hospital_id=$2

            AND is_active=true
            `,

            [

                reporting_manager_id,

                hospital_id

            ]

        );

        if(managerRes.rowCount===0){

            await client.query("ROLLBACK");

            return res.status(404).json({

                success:false,

                message:"Reporting Manager not found."

            });

        }

        //--------------------------------------------------
        // Date Validation
        //--------------------------------------------------

        const from=new Date(from_date);

        const to=new Date(to_date);

        if(from>to){

            await client.query("ROLLBACK");

            return res.status(400).json({

                success:false,

                message:"Invalid Date Range."

            });

        }

        //--------------------------------------------------
        // Half Day
        //--------------------------------------------------

        let total_days;

        if(is_half_day){

            if(from_date!==to_date){

                await client.query("ROLLBACK");

                return res.status(400).json({

                    success:false,

                    message:"Half Day should be same date."

                });

            }

            total_days=0.5;

        }

        else{

            const oneDay=1000*60*60*24;

            total_days=Math.floor((to-from)/oneDay)+1;

        }
                //--------------------------------------------------
        // Leave Balance Validation
        //--------------------------------------------------

        const year = from.getFullYear();

        const balanceRes = await client.query(

            `
            SELECT *

            FROM employee_leave_balance

            WHERE

            hospital_id=$1

            AND employee_id=$2

            AND leave_type_id=$3

            AND year=$4
            `,

            [

                hospital_id,

                employee_id,

                leave_type_id,

                year

            ]

        );

        if(balanceRes.rowCount===0){

            await client.query("ROLLBACK");

            return res.status(400).json({

                success:false,

                message:"Leave balance not found."

            });

        }

        const balance=balanceRes.rows[0];

        if(Number(balance.remaining)<Number(total_days)){

            await client.query("ROLLBACK");

            return res.status(400).json({

                success:false,

                message:`Insufficient Leave Balance. Available : ${balance.remaining}`

            });

        }

        //--------------------------------------------------
        // Overlapping Leave Validation
        //--------------------------------------------------

        const overlapRes=await client.query(

            `

            SELECT

            application_no,

            from_date,

            to_date

            FROM employee_leave_applications

            WHERE

            hospital_id=$1

            AND employee_id=$2

            AND leave_application_id<>$3

            AND status IN ('Pending','Approved')

            AND

            (

                from_date<=$5

                AND

                to_date>=$4

            )

            `,

            [

                hospital_id,

                employee_id,

                id,

                from_date,

                to_date

            ]

        );

        if(overlapRes.rowCount>0){

            await client.query("ROLLBACK");

            return res.status(400).json({

                success:false,

                message:"Another leave application already exists for the selected dates."

            });

        }

        //--------------------------------------------------
        // Draft / Pending
        //--------------------------------------------------

        const applicationStatus =

            status==="Draft"

            ? "Draft"

            : "Pending";

        //--------------------------------------------------
        // Update Leave Application
        //--------------------------------------------------

        const result=await client.query(

            `

            UPDATE employee_leave_applications

            SET

            leave_type_id=$1,

            reporting_manager_id=$2,

            from_date=$3,

            to_date=$4,

            total_days=$5,

            is_half_day=$6,

            half_day_type=$7,

            reason=$8,

            status=$9,

            updated_at=CURRENT_TIMESTAMP

            WHERE

            leave_application_id=$10

            RETURNING *

            `,

            [

                leave_type_id,

                reporting_manager_id,

                from_date,

                to_date,

                total_days,

                is_half_day || false,

                is_half_day
                    ? half_day_type
                    : null,

                reason || null,

                applicationStatus,

                id

            ]

        );

        await client.query("COMMIT");

        return res.status(200).json({

            success:true,

            message:"Leave Application Updated Successfully.",

            data:result.rows[0]

        });

    }

    catch(e){

        await client.query("ROLLBACK");

        console.error(e);

        return res.status(500).json({

            success:false,

            message:e.message

        });

    }

    finally{

        client.release();

    }

};

export const cancelLeaveApplication = async (req, res) => {

    const client = await pool.connect();

    try {

        const hospital_id = req.user?.hospital_id;
        const employee_id = req.user?.id;

        if (!hospital_id) {

            return res.status(403).json({
                success: false,
                message: "Hospital context missing."
            });

        }

        await client.query("BEGIN");

        const { id } = req.params;

        //--------------------------------------------------
        // Get Application
        //--------------------------------------------------

        const applicationRes = await client.query(

            `
            SELECT *

            FROM employee_leave_applications

            WHERE

            leave_application_id = $1

            AND hospital_id = $2

            AND employee_id = $3
            `,

            [

                id,

                hospital_id,

                employee_id

            ]

        );

        if (applicationRes.rowCount === 0) {

            await client.query("ROLLBACK");

            return res.status(404).json({

                success: false,

                message: "Leave Application not found."

            });

        }

        const application = applicationRes.rows[0];

        //--------------------------------------------------
        // Status Validation
        //--------------------------------------------------

        if (!["Draft", "Pending"].includes(application.status)) {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message: "Only Draft or Pending applications can be cancelled."

            });

        }

        //--------------------------------------------------
        // Already Cancelled
        //--------------------------------------------------

        if (application.status === "Cancelled") {

            await client.query("ROLLBACK");

            return res.status(400).json({

                success: false,

                message: "Application is already cancelled."

            });

        }

        //--------------------------------------------------
        // Cancel Application
        //--------------------------------------------------

        const result = await client.query(

            `
            UPDATE employee_leave_applications

            SET

            status='Cancelled',

            updated_at=CURRENT_TIMESTAMP

            WHERE leave_application_id=$1

            RETURNING *
            `,

            [

                id

            ]

        );

        await client.query("COMMIT");

        return res.status(200).json({

            success: true,

            message: "Leave Application Cancelled Successfully.",

            data: result.rows[0]

        });

    }

    catch (e) {

        await client.query("ROLLBACK");

        console.error(e);

        return res.status(500).json({

            success: false,

            message: e.message

        });

    }

    finally {

        client.release();

    }

};