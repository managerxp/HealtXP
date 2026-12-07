import pool from '../../config/database.js';
import {
    OPERATION_SURGERY_SERVICE_TYPE,
    syncSurgeryToServiceItemMapping,
} from '../../services/SurgeryModule/surgeryServiceSync.service.js';

const VALID_RISK_LEVELS = ['Low', 'Medium', 'High'];
const VALID_SURGERY_TYPES = ['Minor', 'Major'];

const resolveHospitalId = (req) => {
    const raw = req.user?.hospital_id ?? req.body?.hospital_id ?? req.query?.hospital_id;
    const parsed = parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const resolveUserId = (req, fallbackKey = 'updated_by') => {
    const raw = req.user?.employee_id ?? req.user?.id ?? req.body?.[fallbackKey];
    const parsed = parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const SURGERY_SELECT_BASE = `
    SELECT
        s.*,
        c.category_name,
        sp.name AS specialization_name,
        COALESCE(NULLIF(TRIM(s.specialty), ''), sp.name) AS resolved_specialty,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sim.service_id AS linked_service_id,
        sim.service_name AS linked_service_name,
        sim.service_type AS linked_service_type,
        sim.service_ref_id AS linked_service_ref_id,
        sim.price AS linked_service_price,
        sim.currency AS linked_service_currency,
        sim.tax_id AS linked_service_tax_id,
        sim.valid_from AS linked_service_valid_from,
        sim.valid_to AS linked_service_valid_to,
        sim.is_active AS linked_service_is_active,
        sim.created_at AS linked_service_created_at,
        CONCAT(e.first_name, ' ', e.last_name) AS created_by_name,
        CONCAT(e2.first_name, ' ', e2.last_name) AS updated_by_name,
        COALESCE(bii_cnt.usage_count, 0)::int AS billing_usage_count
    FROM surgery_master s
    LEFT JOIN surgery_category_master c ON s.category_id = c.category_id
    LEFT JOIN specializations sp ON s.specialty_id = sp.sp_id
    LEFT JOIN tax_master tm ON s.tax_id = tm.tax_id
    LEFT JOIN service_item_mapping sim
        ON (
            sim.service_id = s.service_id
            OR (
                sim.hospital_id = s.hospital_id
                AND sim.service_type = '${OPERATION_SURGERY_SERVICE_TYPE}'
                AND sim.service_ref_id = s.surgery_id
            )
        )
    LEFT JOIN employees e ON s.created_by = e.employee_id
    LEFT JOIN employees e2 ON s.updated_by = e2.employee_id
    LEFT JOIN (
        SELECT service_id, COUNT(*) AS usage_count
        FROM billing_invoice_items
        WHERE service_id IS NOT NULL
        GROUP BY service_id
    ) bii_cnt ON bii_cnt.service_id = sim.service_id
`;

const formatSurgeryRecord = (row) => {
    if (!row) return null;
    const {
        linked_service_id,
        linked_service_name,
        linked_service_type,
        linked_service_ref_id,
        linked_service_price,
        linked_service_currency,
        linked_service_tax_id,
        linked_service_valid_from,
        linked_service_valid_to,
        linked_service_is_active,
        linked_service_created_at,
        ...rest
    } = row;

    return {
        ...rest,
        specialty: row.resolved_specialty || row.specialty || null,
        linked_service: linked_service_id
            ? {
                service_id: linked_service_id,
                service_name: linked_service_name,
                service_type: linked_service_type,
                service_ref_id: linked_service_ref_id,
                service_code: row.surgery_code || null,
                service_category: row.category_name || null,
                price: linked_service_price,
                currency: linked_service_currency,
                tax_id: linked_service_tax_id,
                tax_name: row.tax_name || null,
                tax_code: row.tax_code || null,
                tax_percent: row.tax_percent ?? null,
                valid_from: linked_service_valid_from,
                valid_to: linked_service_valid_to,
                is_active: linked_service_is_active,
                created_at: linked_service_created_at,
            }
            : null,
    };
};

async function fetchFormattedSurgeryById(db, surgeryId, hospitalId = null) {
    const params = [surgeryId];
    let whereClause = `WHERE s.surgery_id = $1`;
    if (hospitalId) {
        params.push(hospitalId);
        whereClause += ` AND s.hospital_id = $2`;
    }
    const result = await db.query(`${SURGERY_SELECT_BASE} ${whereClause}`, params);
    return formatSurgeryRecord(result.rows[0]);
}

async function resolveSpecialty(db, hospitalId, specialtyId, specialtyText) {
    let resolvedId = specialtyId ? parseInt(specialtyId, 10) : null;
    let resolvedName = specialtyText ? String(specialtyText).trim() : null;

    if (resolvedId) {
        const spRes = await db.query(
            `SELECT sp_id, name FROM specializations WHERE sp_id = $1 AND hospital_id = $2`,
            [resolvedId, hospitalId]
        );
        if (spRes.rows.length === 0) {
            throw Object.assign(new Error('Selected specialty was not found for this hospital'), { statusCode: 400 });
        }
        if (!resolvedName) {
            resolvedName = spRes.rows[0].name;
        }
    }
    return { specialtyId: resolvedId, specialtyName: resolvedName || null };
}

// Create a new surgery + auto-create Operation Surgery entry in service_item_mapping
export const createSurgery = async (req, res) => {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
        return res.status(400).json({
            success: false,
            message: 'hospital_id is required',
        });
    }

    const createdBy = resolveUserId(req, 'created_by');
    const {
        category_id,
        surgery_name,
        surgery_code,
        specialty_id,
        specialty,
        description,
        default_duration_minutes = 60,
        surgery_price,
        price, // optional payload alias
        tax_id,
        required_ot_type,
        risk_level = 'Medium',
        surgery_type = 'Major',
        is_active = true,
    } = req.body;

    const effectivePrice = surgery_price !== undefined && surgery_price !== '' ? surgery_price : price;
    const trimmedName = surgery_name ? String(surgery_name).trim() : '';
    const trimmedCode = surgery_code ? String(surgery_code).trim() : null;

    if (!trimmedName) {
        return res.status(400).json({
            success: false,
            message: 'surgery_name is required',
        });
    }

    if (effectivePrice === undefined || effectivePrice === null || effectivePrice === '' || Number.isNaN(parseFloat(effectivePrice)) || parseFloat(effectivePrice) < 0) {
        return res.status(400).json({
            success: false,
            message: 'A valid non-negative surgery_price is required',
        });
    }

    const parsedDuration = parseInt(default_duration_minutes, 10);
    if (Number.isNaN(parsedDuration) || parsedDuration <= 0) {
        return res.status(400).json({
            success: false,
            message: 'default_duration_minutes must be a positive integer',
        });
    }

    if (risk_level && !VALID_RISK_LEVELS.includes(risk_level)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid risk_level. Must be Low, Medium, or High',
        });
    }

    if (surgery_type && !VALID_SURGERY_TYPES.includes(surgery_type)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid surgery_type. Must be Minor or Major',
        });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Validate optional category belongs to hospital
        const parsedCategoryId = category_id ? parseInt(category_id, 10) : null;
        if (parsedCategoryId) {
            const catRes = await client.query(
                `SELECT category_id FROM surgery_category_master WHERE category_id = $1`,
                [parsedCategoryId]
            );
            if (catRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    success: false,
                    message: 'Invalid category_id: surgery category not found',
                });
            }
        }

        // Validate optional tax belongs to hospital
        const parsedTaxId = tax_id ? parseInt(tax_id, 10) : null;
        if (parsedTaxId) {
            const taxRes = await client.query(
                `SELECT tax_id FROM tax_master WHERE tax_id = $1 AND hospital_id = $2`,
                [parsedTaxId, hospitalId]
            );
            if (taxRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    success: false,
                    message: 'Invalid tax_id for this hospital',
                });
            }
        }

        // Duplicate active surgery name check
        const dupName = await client.query(
            `SELECT surgery_id FROM surgery_master
             WHERE hospital_id = $1 AND LOWER(TRIM(surgery_name)) = LOWER($2) AND is_active = true`,
            [hospitalId, trimmedName]
        );
        if (dupName.rows.length > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                success: false,
                message: `An active surgery named "${trimmedName}" already exists`,
            });
        }

        // Duplicate surgery code check
        if (trimmedCode) {
            const dupCode = await client.query(
                `SELECT surgery_id FROM surgery_master
                 WHERE hospital_id = $1 AND LOWER(TRIM(surgery_code)) = LOWER($2)`,
                [hospitalId, trimmedCode]
            );
            if (dupCode.rows.length > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: `Surgery code "${trimmedCode}" already exists`,
                });
            }
        }

        const { specialtyId, specialtyName } = await resolveSpecialty(client, hospitalId, specialty_id, specialty);

        const insertQuery = `
            INSERT INTO surgery_master (
                hospital_id, category_id, surgery_name, surgery_code,
                specialty_id, specialty, description,
                default_duration_minutes, surgery_price, tax_id, required_ot_type,
                risk_level, surgery_type, is_active,
                created_by, created_at, updated_at
            ) VALUES (
                $1, $2, $3, $4,
                $5, $6, $7,
                $8, $9, $10, $11,
                $12, $13, $14,
                $15, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
            )
            RETURNING *
        `;

        const insertRes = await client.query(insertQuery, [
            hospitalId,
            parsedCategoryId,
            trimmedName,
            trimmedCode,
            specialtyId,
            specialtyName,
            description || null,
            parsedDuration,
            parseFloat(effectivePrice),
            parsedTaxId,
            required_ot_type ? String(required_ot_type).trim() : null,
            risk_level,
            surgery_type,
            is_active !== undefined ? Boolean(is_active) : true,
            createdBy,
        ]);

        const createdSurgery = insertRes.rows[0];

        // Atomically create the corresponding 'Operation Surgery' entry in service_item_mapping
        await syncSurgeryToServiceItemMapping(client, createdSurgery);

        await client.query('COMMIT');

        const fullData = await fetchFormattedSurgeryById(pool, createdSurgery.surgery_id, hospitalId);

        res.status(201).json({
            success: true,
            message: 'Surgery created and synchronized with Service Master (Operation Surgery)',
            data: fullData,
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in createSurgery:', error);
        const status = error.statusCode || (error.code === '23505' ? 409 : 500);
        res.status(status).json({
            success: false,
            message: error.code === '23505'
                ? 'Duplicate surgery name, code, or linked service detected'
                : (error.message || 'Internal server error'),
            error: error.message,
        });
    } finally {
        client.release();
    }
};

// Edit/Update surgery + synchronize existing linked Operation Surgery service
export const updateSurgery = async (req, res) => {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
        return res.status(400).json({
            success: false,
            message: 'hospital_id is required',
        });
    }

    const { id } = req.params;
    const surgeryId = parseInt(id, 10);
    if (Number.isNaN(surgeryId)) {
        return res.status(400).json({ success: false, message: 'Invalid surgery ID' });
    }

    const updatedBy = resolveUserId(req, 'updated_by');
    const {
        category_id,
        surgery_name,
        surgery_code,
        specialty_id,
        specialty,
        description,
        default_duration_minutes,
        surgery_price,
        price,
        tax_id,
        required_ot_type,
        risk_level,
        surgery_type,
        is_active,
    } = req.body;

    const effectivePrice = surgery_price !== undefined ? surgery_price : price;

    if (effectivePrice !== undefined && effectivePrice !== null && (Number.isNaN(parseFloat(effectivePrice)) || parseFloat(effectivePrice) < 0)) {
        return res.status(400).json({
            success: false,
            message: 'surgery_price must be a valid non-negative number',
        });
    }

    if (default_duration_minutes !== undefined && (Number.isNaN(parseInt(default_duration_minutes, 10)) || parseInt(default_duration_minutes, 10) <= 0)) {
        return res.status(400).json({
            success: false,
            message: 'default_duration_minutes must be a positive integer',
        });
    }

    if (risk_level && !VALID_RISK_LEVELS.includes(risk_level)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid risk_level. Must be Low, Medium, or High',
        });
    }

    if (surgery_type && !VALID_SURGERY_TYPES.includes(surgery_type)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid surgery_type. Must be Minor or Major',
        });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const existingRes = await client.query(
            `SELECT * FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 FOR UPDATE`,
            [surgeryId, hospitalId]
        );
        if (existingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Surgery not found',
            });
        }
        const existing = existingRes.rows[0];

        const nextName = surgery_name !== undefined ? String(surgery_name).trim() : existing.surgery_name;
        if (!nextName) {
            await client.query('ROLLBACK');
            return res.status(400).json({ success: false, message: 'surgery_name cannot be empty' });
        }

        const nextCode = surgery_code !== undefined
            ? (surgery_code ? String(surgery_code).trim() : null)
            : existing.surgery_code;
        const nextActive = is_active !== undefined ? Boolean(is_active) : existing.is_active;

        if (nextActive) {
            const dupName = await client.query(
                `SELECT surgery_id FROM surgery_master
                 WHERE hospital_id = $1 AND LOWER(TRIM(surgery_name)) = LOWER($2) AND is_active = true AND surgery_id != $3`,
                [hospitalId, nextName, surgeryId]
            );
            if (dupName.rows.length > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: `Another active surgery named "${nextName}" already exists`,
                });
            }
        }

        if (nextCode) {
            const dupCode = await client.query(
                `SELECT surgery_id FROM surgery_master
                 WHERE hospital_id = $1 AND LOWER(TRIM(surgery_code)) = LOWER($2) AND surgery_id != $3`,
                [hospitalId, nextCode, surgeryId]
            );
            if (dupCode.rows.length > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: `Surgery code "${nextCode}" already exists`,
                });
            }
        }

        let nextCategoryId = existing.category_id;
        if (category_id !== undefined) {
            nextCategoryId = category_id ? parseInt(category_id, 10) : null;
            if (nextCategoryId) {
                const catRes = await client.query(
                    `SELECT category_id FROM surgery_category_master WHERE category_id = $1`,
                    [nextCategoryId]
                );
                if (catRes.rows.length === 0) {
                    await client.query('ROLLBACK');
                    return res.status(400).json({ success: false, message: 'Invalid category_id' });
                }
            }
        }

        let nextTaxId = existing.tax_id;
        if (tax_id !== undefined) {
            nextTaxId = tax_id ? parseInt(tax_id, 10) : null;
            if (nextTaxId) {
                const taxRes = await client.query(
                    `SELECT tax_id FROM tax_master WHERE tax_id = $1 AND hospital_id = $2`,
                    [nextTaxId, hospitalId]
                );
                if (taxRes.rows.length === 0) {
                    await client.query('ROLLBACK');
                    return res.status(400).json({ success: false, message: 'Invalid tax_id for this hospital' });
                }
            }
        }

        let nextSpecialtyId = existing.specialty_id;
        let nextSpecialtyName = existing.specialty;
        if (specialty_id !== undefined || specialty !== undefined) {
            const resolvedSp = await resolveSpecialty(
                client,
                hospitalId,
                specialty_id !== undefined ? specialty_id : existing.specialty_id,
                specialty !== undefined ? specialty : null
            );
            nextSpecialtyId = resolvedSp.specialtyId;
            nextSpecialtyName = resolvedSp.specialtyName;
        }

        const updateQuery = `
            UPDATE surgery_master
            SET
                category_id = $1,
                surgery_name = $2,
                surgery_code = $3,
                specialty_id = $4,
                specialty = $5,
                description = $6,
                default_duration_minutes = $7,
                surgery_price = $8,
                tax_id = $9,
                required_ot_type = $10,
                risk_level = $11,
                surgery_type = $12,
                is_active = $13,
                updated_by = $14,
                updated_at = CURRENT_TIMESTAMP
            WHERE surgery_id = $15 AND hospital_id = $16
            RETURNING *
        `;

        const updateRes = await client.query(updateQuery, [
            nextCategoryId,
            nextName,
            nextCode,
            nextSpecialtyId,
            nextSpecialtyName,
            description !== undefined ? (description || null) : existing.description,
            default_duration_minutes !== undefined ? parseInt(default_duration_minutes, 10) : (existing.default_duration_minutes || 60),
            effectivePrice !== undefined && effectivePrice !== '' ? parseFloat(effectivePrice) : existing.surgery_price,
            nextTaxId,
            required_ot_type !== undefined ? (required_ot_type ? String(required_ot_type).trim() : null) : existing.required_ot_type,
            risk_level || existing.risk_level,
            surgery_type || existing.surgery_type,
            nextActive,
            updatedBy,
            surgeryId,
            hospitalId,
        ]);

        const updatedSurgery = updateRes.rows[0];

        // Update linked Operation Surgery service for future billing without altering historical invoices
        await syncSurgeryToServiceItemMapping(client, updatedSurgery);

        await client.query('COMMIT');

        const fullData = await fetchFormattedSurgeryById(pool, surgeryId, hospitalId);

        res.status(200).json({
            success: true,
            message: 'Surgery and linked Service Master record updated successfully',
            data: fullData,
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in updateSurgery:', error);
        const status = error.statusCode || (error.code === '23505' ? 409 : 500);
        res.status(status).json({
            success: false,
            message: error.code === '23505'
                ? 'Duplicate surgery name or code detected'
                : (error.message || 'Internal server error'),
            error: error.message,
        });
    } finally {
        client.release();
    }
};

// Toggle Active/Inactive status cleanly and sync service_item_mapping
export const toggleSurgeryStatus = async (req, res) => {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
        return res.status(400).json({ success: false, message: 'hospital_id is required' });
    }

    const surgeryId = parseInt(req.params.id, 10);
    if (Number.isNaN(surgeryId)) {
        return res.status(400).json({ success: false, message: 'Invalid surgery ID' });
    }

    const updatedBy = resolveUserId(req, 'updated_by');
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const existingRes = await client.query(
            `SELECT * FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 FOR UPDATE`,
            [surgeryId, hospitalId]
        );
        if (existingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Surgery not found' });
        }

        const nextActive = req.body.is_active !== undefined
            ? Boolean(req.body.is_active)
            : !existingRes.rows[0].is_active;

        const updateRes = await client.query(
            `UPDATE surgery_master
             SET is_active = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP
             WHERE surgery_id = $3 AND hospital_id = $4
             RETURNING *`,
            [nextActive, updatedBy, surgeryId, hospitalId]
        );

        await syncSurgeryToServiceItemMapping(client, updateRes.rows[0]);
        await client.query('COMMIT');

        const fullData = await fetchFormattedSurgeryById(pool, surgeryId, hospitalId);
        res.status(200).json({
            success: true,
            message: `Surgery ${nextActive ? 'activated' : 'deactivated'} along with linked service`,
            data: fullData,
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in toggleSurgeryStatus:', error);
        res.status(500).json({
            success: false,
            message: error.code === '23505'
                ? 'Cannot reactivate because another active surgery with this name already exists'
                : 'Internal server error',
            error: error.message,
        });
    } finally {
        client.release();
    }
};

// Soft delete (deactivates surgery + linked service_item_mapping; historical billing untouched)
export const deleteSurgery = async (req, res) => {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
        return res.status(400).json({ success: false, message: 'hospital_id is required' });
    }

    const surgeryId = parseInt(req.params.id, 10);
    if (Number.isNaN(surgeryId)) {
        return res.status(400).json({ success: false, message: 'Invalid surgery ID' });
    }

    const updatedBy = resolveUserId(req, 'updated_by');
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const checkRes = await client.query(
            `SELECT * FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 FOR UPDATE`,
            [surgeryId, hospitalId]
        );
        if (checkRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Surgery not found' });
        }

        const updateRes = await client.query(
            `UPDATE surgery_master
             SET is_active = false, updated_by = $1, updated_at = CURRENT_TIMESTAMP
             WHERE surgery_id = $2 AND hospital_id = $3
             RETURNING *`,
            [updatedBy, surgeryId, hospitalId]
        );

        await syncSurgeryToServiceItemMapping(client, updateRes.rows[0]);
        await client.query('COMMIT');

        const fullData = await fetchFormattedSurgeryById(pool, surgeryId, hospitalId);
        res.status(200).json({
            success: true,
            message: 'Surgery and linked service deactivated successfully',
            data: fullData,
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in deleteSurgery:', error);
        res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
    } finally {
        client.release();
    }
};

// Hard delete (blocked whenever historical clinical or billing references exist)
export const hardDeleteSurgery = async (req, res) => {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
        return res.status(400).json({ success: false, message: 'hospital_id is required' });
    }

    const surgeryId = parseInt(req.params.id, 10);
    if (Number.isNaN(surgeryId)) {
        return res.status(400).json({ success: false, message: 'Invalid surgery ID' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const checkRes = await client.query(
            `SELECT * FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 FOR UPDATE`,
            [surgeryId, hospitalId]
        );
        if (checkRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Surgery not found' });
        }

        const surgery = checkRes.rows[0];
        const linkedSvcRes = await client.query(
            `SELECT service_id FROM service_item_mapping
             WHERE (service_id = $1 OR (hospital_id = $2 AND service_type = $3 AND service_ref_id = $4))`,
            [surgery.service_id || -1, hospitalId, OPERATION_SURGERY_SERVICE_TYPE, surgeryId]
        );
        const linkedServiceIds = linkedSvcRes.rows.map((r) => r.service_id);

        // Guard against deleting clinical or billing history
        const orderRef = await client.query(
            `SELECT COUNT(*)::int AS cnt FROM surgery_orders WHERE surgery_id = $1`,
            [surgeryId]
        );
        if (orderRef.rows[0].cnt > 0) {
            await client.query('ROLLBACK');
            return res.status(409).json({
                success: false,
                message: 'Cannot permanently delete: surgery is referenced by historical surgery orders. Deactivate it instead.',
            });
        }

        if (linkedServiceIds.length > 0) {
            const billRef = await client.query(
                `SELECT
                    (SELECT COUNT(*)::int FROM billing_invoice_items WHERE service_id = ANY($1)) +
                    (SELECT COUNT(*)::int FROM service_consumed WHERE service_id = ANY($1)) +
                    (SELECT COUNT(*)::int FROM scheme_tariff WHERE service_id = ANY($1)) AS total_refs`,
                [linkedServiceIds]
            );
            if (parseInt(billRef.rows[0].total_refs, 10) > 0) {
                await client.query('ROLLBACK');
                return res.status(409).json({
                    success: false,
                    message: 'Cannot permanently delete: linked service has historical billing, consumed, or tariff references. Deactivate it instead.',
                });
            }
        }

        const delSurgery = await client.query(
            `DELETE FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 RETURNING *`,
            [surgeryId, hospitalId]
        );

        if (linkedServiceIds.length > 0) {
            await client.query(
                `DELETE FROM service_item_mapping WHERE service_id = ANY($1)`,
                [linkedServiceIds]
            );
        }

        await client.query('COMMIT');
        res.status(200).json({
            success: true,
            message: 'Surgery and unreferenced service permanently deleted',
            data: delSurgery.rows[0],
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error in hardDeleteSurgery:', error);
        res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
    } finally {
        client.release();
    }
};

// Display/Get all surgeries with filters and linked Service Master info
export const getAllSurgeries = async (req, res) => {
    try {
        const hospitalId = resolveHospitalId(req);
        const {
            is_active,
            risk_level,
            surgery_type,
            category_id,
            specialty,
            required_ot_type,
            search,
            page = 1,
            limit = 10,
        } = req.query;

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.max(1, Math.min(200, parseInt(limit, 10) || 10));

        const conditions = ['1=1'];
        const values = [];

        if (hospitalId) {
            values.push(hospitalId);
            conditions.push(`s.hospital_id = $${values.length}`);
        }

        if (is_active !== undefined && is_active !== '') {
            values.push(is_active === 'true' || is_active === true);
            conditions.push(`s.is_active = $${values.length}`);
        }

        if (risk_level) {
            values.push(risk_level);
            conditions.push(`s.risk_level = $${values.length}`);
        }

        if (surgery_type) {
            values.push(surgery_type);
            conditions.push(`s.surgery_type = $${values.length}`);
        }

        if (category_id) {
            values.push(parseInt(category_id, 10));
            conditions.push(`s.category_id = $${values.length}`);
        }

        if (specialty) {
            values.push(specialty);
            conditions.push(`LOWER(COALESCE(NULLIF(TRIM(s.specialty), ''), sp.name, '')) = LOWER($${values.length})`);
        }

        if (required_ot_type) {
            values.push(required_ot_type);
            conditions.push(`LOWER(COALESCE(s.required_ot_type, '')) = LOWER($${values.length})`);
        }

        if (search && String(search).trim()) {
            values.push(`%${String(search).trim()}%`);
            const idx = values.length;
            conditions.push(`(
                s.surgery_name ILIKE $${idx}
                OR COALESCE(s.surgery_code, '') ILIKE $${idx}
                OR COALESCE(s.description, '') ILIKE $${idx}
                OR COALESCE(s.specialty, '') ILIKE $${idx}
                OR COALESCE(sp.name, '') ILIKE $${idx}
                OR COALESCE(c.category_name, '') ILIKE $${idx}
            )`);
        }

        const whereSql = `WHERE ${conditions.join(' AND ')}`;
        const offset = (pageNum - 1) * limitNum;

        const dataQuery = `
            ${SURGERY_SELECT_BASE}
            ${whereSql}
            ORDER BY s.created_at DESC, s.surgery_id DESC
            LIMIT $${values.length + 1} OFFSET $${values.length + 2}
        `;

        const countQuery = `
            SELECT
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE s.is_active = true)::int AS active_count,
                COUNT(*) FILTER (WHERE sim.service_id IS NOT NULL)::int AS linked_count
            FROM surgery_master s
            LEFT JOIN surgery_category_master c ON s.category_id = c.category_id
            LEFT JOIN specializations sp ON s.specialty_id = sp.sp_id
            LEFT JOIN service_item_mapping sim
                ON (sim.service_id = s.service_id OR (sim.hospital_id = s.hospital_id AND sim.service_type = '${OPERATION_SURGERY_SERVICE_TYPE}' AND sim.service_ref_id = s.surgery_id))
            ${whereSql}
        `;

        const [dataRes, countRes] = await Promise.all([
            pool.query(dataQuery, [...values, limitNum, offset]),
            pool.query(countQuery, values),
        ]);

        const total = countRes.rows[0]?.total || 0;

        res.status(200).json({
            success: true,
            message: 'Surgeries retrieved successfully',
            data: dataRes.rows.map(formatSurgeryRecord),
            summary: {
                total_records: total,
                active_records: countRes.rows[0]?.active_count || 0,
                linked_services: countRes.rows[0]?.linked_count || 0,
            },
            pagination: {
                current_page: pageNum,
                total_pages: Math.max(1, Math.ceil(total / limitNum)),
                total_records: total,
                limit: limitNum,
            },
        });
    } catch (error) {
        console.error('Error in getAllSurgeries:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
        });
    }
};

// Distinct surgical specialties from existing surgery_master rows + hospital specializations
export const getSurgerySpecialties = async (req, res) => {
    try {
        const hospitalId = resolveHospitalId(req);
        const params = [];
        let hospFilter1 = '';
        let hospFilter2 = '';

        if (hospitalId) {
            params.push(hospitalId);
            hospFilter1 = `AND hospital_id = $1`;
            hospFilter2 = `AND hospital_id = $1`;
        }

        const result = await pool.query(
            `SELECT DISTINCT specialty_name FROM (
                SELECT TRIM(specialty) AS specialty_name
                FROM surgery_master
                WHERE specialty IS NOT NULL AND TRIM(specialty) <> '' ${hospFilter1}
                UNION
                SELECT TRIM(name) AS specialty_name
                FROM specializations
                WHERE is_active = true AND name IS NOT NULL AND TRIM(name) <> '' ${hospFilter2}
            ) t
            ORDER BY specialty_name ASC`,
            params
        );

        res.status(200).json({
            success: true,
            data: result.rows.map((r) => r.specialty_name),
        });
    } catch (error) {
        console.error('Error in getSurgerySpecialties:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
        });
    }
};

// Get single surgery by ID
export const getSurgeryById = async (req, res) => {
    try {
        const { id } = req.params;
        const surgeryId = parseInt(id, 10);
        if (Number.isNaN(surgeryId)) {
            return res.status(400).json({ success: false, message: 'Invalid surgery ID' });
        }

        const hospitalId = resolveHospitalId(req);
        const record = await fetchFormattedSurgeryById(pool, surgeryId, hospitalId);

        if (!record) {
            return res.status(404).json({
                success: false,
                message: 'Surgery not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'Surgery retrieved successfully',
            data: record,
        });
    } catch (error) {
        console.error('Error in getSurgeryById:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
        });
    }
};

// Get active surgeries only
export const getActiveSurgeries = async (req, res) => {
    try {
        const hospitalId = resolveHospitalId(req);
        const params = [];
        let whereClause = `WHERE s.is_active = true`;
        if (hospitalId) {
            params.push(hospitalId);
            whereClause += ` AND s.hospital_id = $1`;
        }

        const result = await pool.query(
            `${SURGERY_SELECT_BASE} ${whereClause} ORDER BY s.surgery_name ASC`,
            params
        );

        res.status(200).json({
            success: true,
            message: 'Active surgeries retrieved successfully',
            data: result.rows.map(formatSurgeryRecord),
            count: result.rows.length,
        });
    } catch (error) {
        console.error('Error in getActiveSurgeries:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
            error: error.message,
        });
    }
};
