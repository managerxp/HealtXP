import pool from "../../../config/database.js";

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



export const createCalibrationEntry = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;

        const {
            asset_id,
            calibration_date,
            next_calibration_date,
            calibration_type,
            performed_by_type,
            performed_by_id,
            calibration_result,
            remarks
        } = req.body;

        const created_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        if (
            !asset_id ||
            !calibration_date ||
            !next_calibration_date ||
            !calibration_type ||
            !performed_by_type ||
            !performed_by_id ||
            !calibration_result
        ) {
            return res.status(400).json({
                error: "Missing required fields"
            });
        }

        await client.query("BEGIN");

        // Validate asset belongs to hospital
        const assetCheck = await client.query(
            `
            SELECT asset_id
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        if (assetCheck.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                error: "Asset not found"
            });
        }

        const duplicateCheck = await client.query(
            `
            SELECT 1
            FROM calibration_log
            WHERE asset_id = $1
              AND calibration_date = $2
              AND hospital_id = $3
            `,
            [asset_id, calibration_date, hospital_id]
        );

        if (duplicateCheck.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Calibration already exists for this asset on the selected date"
            });
        }

        const activeCalibration = await client.query(
            `
            SELECT calibration_id
            FROM calibration_log
            WHERE asset_id = $1
              AND hospital_id = $2
              AND status IN ('Pending', 'Completed')
            `,
            [asset_id, hospital_id]
        );

        if (activeCalibration.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "Previous calibration is not yet closed or certificate not uploaded"
            });
        }

        const calibrationRes = await client.query(
            `
            INSERT INTO calibration_log (
                hospital_id,
                asset_id,
                calibration_date,
                next_calibration_date,
                calibration_type,
                performed_by_type,
                performed_by_id,
                calibration_result,
                remarks,
                status,
                created_by
            )
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Completed',$10)
            RETURNING calibration_id
            `,
            [
                hospital_id,
                asset_id,
                calibration_date,
                next_calibration_date,
                calibration_type,
                performed_by_type,
                performed_by_id,
                calibration_result,
                remarks || null,
                created_by || null
            ]
        );

        const calibration_id = calibrationRes.rows[0].calibration_id;

        let newStatus = "Available";
        let reason = "Calibration Completed";

        if (calibration_result === "Fail") {
            newStatus = "Out of Service";
            reason = "Calibration Failed";
        }

        const oldStatusRes = await client.query(
            `
            SELECT current_status
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        const oldStatus = oldStatusRes.rows[0]?.current_status || null;

        await client.query(
            `
            UPDATE asset_master
            SET
                current_status = $1,
                updated_by = $2,
                updated_at = NOW()
            WHERE asset_id = $3
              AND hospital_id = $4
            `,
            [newStatus, created_by, asset_id, hospital_id]
        );

        await client.query(
            `
            INSERT INTO asset_status_history (
                asset_id,
                old_status,
                new_status,
                reason,
                reference_type,
                reference_id,
                changed_by,
                hospital_id
            )
            VALUES ($1,$2,$3,$4,'Calibration',$5,$6,$7)
            `,
            [
                asset_id,
                oldStatus,
                newStatus,
                reason,
                calibration_id,
                created_by || null,
                hospital_id
            ]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Calibration entry saved successfully",
            calibration_id
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Calibration entry error:", err);
        return res.status(500).json({
            error: "Failed to save calibration entry"
        });
    } finally {
        client.release();
    }
};


export const getCompletedCalibrations = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const result = await pool.query(
            `
            SELECT
                cl.calibration_id,
                cl.asset_id,
                cl.calibration_date,
                cl.next_calibration_date,
                cl.calibration_type,
                cl.performed_by_type,
                cl.performed_by_id,
                cl.calibration_result,
                cl.remarks,
                cl.status,
                cl.created_at,

                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,

                cc.certificate_id,

                CASE
                    WHEN cl.performed_by_type = 'Engineer'
                    THEN CONCAT(COALESCE(e.first_name,''), ' ', COALESCE(e.last_name,''))
                    WHEN cl.performed_by_type = 'Vendor'
                    THEN vm.vendor_name
                END AS performed_by_name

            FROM calibration_log cl

            LEFT JOIN asset_master am
                ON am.asset_id = cl.asset_id
               AND am.hospital_id = cl.hospital_id

            LEFT JOIN employees e
                ON e.employee_id = cl.performed_by_id
               AND cl.performed_by_type = 'Engineer'

            LEFT JOIN vendor_master vm
                ON vm.vendor_id = cl.performed_by_id
               AND vm.hospital_id = cl.hospital_id
               AND cl.performed_by_type = 'Vendor'

            LEFT JOIN calibration_certificate cc
                ON cc.calibration_id = cl.calibration_id
               AND cc.hospital_id = cl.hospital_id

            WHERE cl.hospital_id = $1
              AND cl.status = 'Completed'

            ORDER BY cl.calibration_id DESC
            `,
            [hospital_id]
        );

        return res.status(200).json(result.rows);

    } catch (err) {
        console.error("Error fetching completed calibrations:", err);
        return res.status(500).json({
            error: "Failed to fetch completed calibrations"
        });
    }
};
export const uploadCalibrationCertificate = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { calibration_id } = req.params;
        const uploaded_by = req.user?.id;
        const file = req.file;

        if (!hospital_id) {
            if (file) fs.unlink(file.path, () => { });
            return res.status(401).json({
                success: false,
                message: "Hospital authentication required",
            });
        }

        if (!calibration_id) {
            if (file) fs.unlink(file.path, () => { });
            return res.status(400).json({
                success: false,
                message: "Calibration ID is required",
            });
        }

        if (!file) {
            return res.status(400).json({
                success: false,
                message: "Certificate file is required",
            });
        }

        await client.query("BEGIN");

        const calRes = await client.query(
            `
            SELECT asset_id, status
            FROM calibration_log
            WHERE calibration_id = $1
              AND hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (calRes.rowCount === 0) {
            fs.unlink(file.path, () => { });
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Calibration record not found",
            });
        }

        if (calRes.rows[0].status !== "Completed") {
            fs.unlink(file.path, () => { });
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Certificate can only be uploaded for calibrations in 'Completed' status",
            });
        }

        const existingCert = await client.query(
            `
            SELECT 1
            FROM calibration_certificate cc
            JOIN calibration_log cl
              ON cl.calibration_id = cc.calibration_id
            WHERE cc.calibration_id = $1
              AND cl.hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (existingCert.rowCount > 0) {
            fs.unlink(file.path, () => { });
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Certificate already uploaded for this calibration",
            });
        }

        const asset_id = calRes.rows[0].asset_id;

        const baseUrl = process.env.BASE_URL || "http://localhost:5000";
        const fileUrl = `${baseUrl}/uploads/calibration-certificates/${file.filename}`;

        await client.query(
            `
            INSERT INTO calibration_certificate
            (calibration_id, file_name, file_path, file_type, uploaded_by)
            VALUES ($1,$2,$3,$4,$5)
            `,
            [
                calibration_id,
                file.originalname,
                fileUrl,
                file.mimetype,
                uploaded_by || null,
            ]
        );

        await client.query(
            `
            UPDATE calibration_log
            SET status = 'Certificate Uploaded',
                updated_at = NOW()
            WHERE calibration_id = $1
              AND hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        const oldStatusRes = await client.query(
            `
            SELECT current_status
            FROM asset_master
            WHERE asset_id = $1
              AND hospital_id = $2
            `,
            [asset_id, hospital_id]
        );

        const oldStatus = oldStatusRes.rows[0]?.current_status || null;

        await client.query(
            `
            INSERT INTO asset_status_history (
                asset_id,
                old_status,
                new_status,
                reason,
                reference_type,
                reference_id,
                changed_by,
                hospital_id
            )
            VALUES ($1,$2,$3,$4,'Calibration',$5,$6,$7)
            `,
            [
                asset_id,
                oldStatus,
                "Calibrated",
                "Calibration certificate uploaded",
                calibration_id,
                uploaded_by,
                hospital_id
            ]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Calibration certificate uploaded successfully",
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Calibration upload error:", err);

        if (req.file) {
            fs.unlink(req.file.path, () => { });
        }

        return res.status(500).json({
            success: false,
            message: "Upload failed. Please try again.",
        });
    } finally {
        client.release();
    }
};

export const getCalibrationCertificate = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { calibration_id } = req.params;

        if (!hospital_id) {
            return res.status(401).json({
                message: "Hospital authentication required"
            });
        }

        if (!calibration_id) {
            return res.status(400).json({
                message: "Calibration ID is required"
            });
        }

        const result = await pool.query(
            `
            SELECT
                cc.certificate_id,
                cc.file_name,
                cc.file_path AS certificate_url,
                cc.file_type,
                cc.uploaded_at,

                cl.calibration_date,
                am.asset_name,
                am.asset_code,
                am.serial_number

            FROM calibration_certificate cc

            LEFT JOIN calibration_log cl
                ON cl.calibration_id = cc.calibration_id

            LEFT JOIN asset_master am
                ON am.asset_id = cl.asset_id
               AND am.hospital_id = cl.hospital_id

            WHERE cc.calibration_id = $1
              AND cl.hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Certificate not found"
            });
        }

        return res.status(200).json({
            certificate_url: result.rows[0].certificate_url,
            certificate_type: result.rows[0].file_type,
            data: result.rows[0]
        });

    } catch (err) {
        console.error("Get certificate error:", err);
        return res.status(500).json({
            message: "Failed to fetch certificate"
        });
    }
};

export const downloadCalibrationCertificate = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { calibration_id } = req.params;

        if (!hospital_id) {
            return res.status(401).json({
                message: "Hospital authentication required"
            });
        }

        const result = await pool.query(
            `
            SELECT cc.file_path
            FROM calibration_certificate cc
            INNER JOIN calibration_log cl
                ON cl.calibration_id = cc.calibration_id
            WHERE cc.calibration_id = $1
              AND cl.hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Certificate not found"
            });
        }

        return res.json({
            certificate_url: result.rows[0].file_path
        });

    } catch (err) {
        console.error("Download certificate error:", err);
        return res.status(500).json({
            message: "Failed to download certificate"
        });
    }
};

export const deleteCalibrationCertificate = async (req, res) => {
    const client = await pool.connect();

    try {
        const hospital_id = req.user?.hospital_id;
        const { calibration_id } = req.params;
        const deleted_by = req.user?.id;

        if (!hospital_id) {
            return res.status(401).json({
                message: "Hospital authentication required"
            });
        }

        await client.query("BEGIN");

        const certRes = await client.query(
            `
            SELECT 
                cc.file_path,
                cl.asset_id,
                am.current_status
            FROM calibration_certificate cc
            JOIN calibration_log cl
                ON cl.calibration_id = cc.calibration_id
            JOIN asset_master am
                ON am.asset_id = cl.asset_id
               AND am.hospital_id = cl.hospital_id
            WHERE cc.calibration_id = $1
              AND cl.hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (certRes.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                message: "Certificate not found"
            });
        }

        const { file_path, asset_id, current_status } = certRes.rows[0];

        await client.query(
            `
            DELETE FROM calibration_certificate
            WHERE calibration_id IN (
                SELECT calibration_id
                FROM calibration_log
                WHERE calibration_id = $1
                  AND hospital_id = $2
            )
            `,
            [calibration_id, hospital_id]
        );

        await client.query(
            `
            UPDATE calibration_log
            SET status = 'Completed',
                updated_at = NOW()
            WHERE calibration_id = $1
              AND hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        await client.query(
            `
            UPDATE asset_master
            SET current_status = 'Available',
                updated_by = $1,
                updated_at = NOW()
            WHERE asset_id = $2
              AND hospital_id = $3
            `,
            [deleted_by || null, asset_id, hospital_id]
        );

        await client.query(
            `
            INSERT INTO asset_status_history (
                asset_id,
                old_status,
                new_status,
                reason,
                reference_type,
                reference_id,
                changed_by,
                hospital_id
            )
            VALUES ($1,$2,$3,$4,'Calibration',$5,$6,$7)
            `,
            [
                asset_id,
                current_status,
                'Available',
                'Calibration certificate deleted',
                calibration_id,
                deleted_by || null,
                hospital_id
            ]
        );

        await client.query("COMMIT");

        if (file_path) {
            const relativePath = file_path.split("/uploads/")[1];
            const diskPath = path.join(process.cwd(), "uploads", relativePath);
            fs.unlink(diskPath, () => {});
        }

        return res.json({
            message: "Certificate deleted and asset history updated"
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Delete certificate error:", err);
        return res.status(500).json({
            message: "Failed to delete certificate"
        });
    } finally {
        client.release();
    }
};
export const getCalibrationDueReport = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const result = await pool.query(`
            SELECT *
            FROM (
                SELECT DISTINCT ON (cl.asset_id)
                    cl.calibration_id,
                    cl.asset_id,
                    cl.calibration_date,
                    cl.next_calibration_date,
                    cl.status,

                    am.asset_code,
                    am.asset_name,
                    am.model,
                    am.current_status,

                    CASE
                        WHEN cl.next_calibration_date < CURRENT_DATE THEN 'Overdue'
                        WHEN cl.next_calibration_date BETWEEN CURRENT_DATE
                             AND CURRENT_DATE + INTERVAL '30 days'
                        THEN 'Due Soon'
                        ELSE 'OK'
                    END AS due_status

                FROM calibration_log cl

                LEFT JOIN asset_master am
                    ON am.asset_id = cl.asset_id
                   AND am.hospital_id = cl.hospital_id

                WHERE cl.status IN ('Completed', 'Certificate Uploaded')
                  AND cl.hospital_id = $1

                ORDER BY cl.asset_id, cl.calibration_date DESC
            ) latest
            ORDER BY next_calibration_date ASC
        `, [hospital_id]);

        res.status(200).json(result.rows);

    } catch (err) {
        console.error("Calibration due report error:", err);
        res.status(500).json({
            error: "Failed to fetch calibration due report"
        });
    }
};

export const getCalibrationViewDetails = async (req, res) => {
    try {
        const hospital_id = req.user?.hospital_id;
        const { calibration_id } = req.params;

        if (!hospital_id) {
            return res.status(401).json({
                error: "Hospital authentication required"
            });
        }

        const result = await pool.query(
            `
            SELECT
                cl.calibration_id,
                cl.calibration_date,
                cl.next_calibration_date,
                cl.calibration_type,
                cl.calibration_result,
                cl.status,
                cl.remarks,

                am.asset_id,
                am.asset_code,
                am.asset_name,
                am.model,
                am.serial_number,
                am.current_status,

                cl.performed_by_type,

                CASE
                    WHEN cl.performed_by_type = 'Engineer'
                    THEN CONCAT(e.first_name, ' ', e.last_name)
                    ELSE sm.vendor_name
                END AS performed_by_name,

                cc.certificate_id,
                cc.file_path AS certificate_url,
                cc.uploaded_at,
                cc.uploaded_by,

                CASE
                    WHEN cl.next_calibration_date < CURRENT_DATE THEN 'Overdue'
                    WHEN cl.next_calibration_date BETWEEN CURRENT_DATE 
                         AND CURRENT_DATE + INTERVAL '30 days'
                    THEN 'Due Soon'
                    ELSE 'OK'
                END AS due_status

            FROM calibration_log cl

            LEFT JOIN asset_master am
                ON am.asset_id = cl.asset_id
               AND am.hospital_id = cl.hospital_id

            LEFT JOIN employees e
                ON e.employee_id = cl.performed_by_id
               AND cl.performed_by_type = 'Engineer'

            LEFT JOIN vendor_master sm
                ON sm.vendor_id = cl.performed_by_id
               AND sm.hospital_id = cl.hospital_id
               AND cl.performed_by_type = 'Vendor'

            LEFT JOIN calibration_certificate cc
                ON cc.calibration_id = cl.calibration_id

            WHERE cl.calibration_id = $1
              AND cl.hospital_id = $2
            `,
            [calibration_id, hospital_id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                message: "Calibration record not found",
            });
        }

        res.status(200).json(result.rows[0]);

    } catch (err) {
        console.error("Calibration view error:", err);
        res.status(500).json({
            error: "Failed to fetch calibration details",
        });
    }
};




