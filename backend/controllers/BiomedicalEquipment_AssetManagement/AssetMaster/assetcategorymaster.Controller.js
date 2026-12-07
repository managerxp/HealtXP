import pool from "../../../config/database.js";

export const getAllAssetCategories = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT *
            FROM asset_category
            ORDER BY category_id ASC
        `);

        return res.status(200).json(result.rows);
    } catch (err) {
        console.error("Error fetching asset categories:", err);
        return res.status(500).json({ error: "Internal server error" });
    }
};
const generateCategoryCode = (name) => {
    if (!name) return null;

    return name
        .trim()
        .split(" ")
        .map(w => w[0])
        .join("")
        .substring(0, 3)
        .toUpperCase();
};


export const addAssetCategory = async (req, res) => {
    const client = await pool.connect();

    try {
        const {
            category_name,
            category_code,
            description,
            is_biomedical
        } = req.body;
        const created_by = req.user?.id;
        if (!category_name || category_name.trim() === "") {
            return res.status(400).json({ error: "Category Name is required" });
        }

        const finalCode = category_code?.trim() !== ""
            ? category_code.trim().toUpperCase()
            : generateCategoryCode(category_name);

        await client.query("BEGIN");

        // Duplicate name
        const dupName = await client.query(
            "SELECT category_id FROM asset_category WHERE LOWER(category_name) = LOWER($1)",
            [category_name]
        );
        if (dupName.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Category name already exists" });
        }

        // Duplicate code
        if (finalCode) {
            const dupCode = await client.query(
                "SELECT category_id FROM asset_category WHERE category_code = $1",
                [finalCode]
            );
            if (dupCode.rowCount > 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Category code already exists" });
            }
        }

        const insertQuery = `
            INSERT INTO asset_category (
                category_name, category_code, description,
                is_biomedical, is_active, created_by
            )
            VALUES ($1,$2,$3,$4,TRUE,$5)
            RETURNING category_id;
        `;

        const result = await client.query(insertQuery, [
            category_name.trim(),
            finalCode,
            description || null,
            is_biomedical ?? true,
            created_by || "system"
        ]);

        await client.query("COMMIT");

        return res.status(201).json({
            message: "Asset category added successfully",
            category_id: result.rows[0].category_id,
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error adding asset category:", err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const updateAssetCategory = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        const {
            category_name,
            category_code,
            description,
            is_biomedical,
            is_active
        } = req.body;
        const updated_by = req.user?.id;

        if (!category_name || category_name.trim() === "") {
            return res.status(400).json({ error: "Category Name is required" });
        }

        const finalCode = category_code?.trim() !== ""
            ? category_code.trim().toUpperCase()
            : generateCategoryCode(category_name);

        await client.query("BEGIN");

        // Check category exists
        const exists = await client.query(
            "SELECT category_id FROM asset_category WHERE category_id = $1",
            [id]
        );
        if (exists.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Category not found" });
        }

        // Duplicate name (exclude current row)
        const dupName = await client.query(
            "SELECT category_id FROM asset_category WHERE LOWER(category_name) = LOWER($1) AND category_id != $2",
            [category_name, id]
        );
        if (dupName.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: "Category name already exists" });
        }

        // Duplicate code
        if (finalCode) {
            const dupCode = await client.query(
                "SELECT category_id FROM asset_category WHERE category_code = $1 AND category_id != $2",
                [finalCode, id]
            );
            if (dupCode.rowCount > 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "Category code already exists" });
            }
        }

        const updateQuery = `
            UPDATE asset_category
            SET
                category_name = $1,
                category_code = $2,
                description = $3,
                is_biomedical = $4,
                is_active = $5,
                updated_by = $6,
                updated_at = NOW()
            WHERE category_id = $7
            RETURNING category_id;
        `;

        await client.query(updateQuery, [
            category_name.trim(),
            finalCode,
            description || null,
            is_biomedical,
            is_active,
            updated_by || "system",
            id
        ]);

        await client.query("COMMIT");

        return res.status(200).json({
            message: "Asset category updated successfully",
        });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error updating asset category:", err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const deleteAssetCategory = async (req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // Check if any assets use this category (via items_master)
        const linked = await client.query(
            `SELECT am.asset_id FROM asset_master am
             JOIN items_master im ON im.item_id = am.asset_item_id
             WHERE im.category_id = $1 LIMIT 1`,
            [id]
        );

        if (linked.rowCount > 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                error: "This category cannot be deleted because it is linked to assets."
            });
        }

        const result = await client.query(
            "DELETE FROM asset_category WHERE category_id = $1 RETURNING *",
            [id]
        );

        if (result.rowCount === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Category not found" });
        }

        await client.query("COMMIT");

        return res.status(200).json({ message: "Asset category deleted successfully" });

    } catch (err) {
        await client.query("ROLLBACK");
        console.error("Error deleting category:", err);
        return res.status(500).json({ error: "Internal server error" });
    } finally {
        client.release();
    }
};

export const toggleAssetCategoryStatus = async (req, res) => {
    const { id } = req.params;
    const { is_active } = req.body;
    const updated_by = req.user?.id;

    if (typeof is_active !== "boolean") {
        return res.status(400).json({ error: "is_active must be boolean" });
    }

    try {
        const result = await pool.query(
            `
            UPDATE asset_category
            SET is_active = $1, updated_by = $2, updated_at = NOW()
            WHERE category_id = $3
            RETURNING category_id, category_name, is_active;
        `,
            [is_active, updated_by || "system", id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Category not found" });
        }

        return res.status(200).json({
            message: `Category ${is_active ? "activated" : "deactivated"} successfully`,
            data: result.rows[0],
        });

    } catch (err) {
        console.error("Error toggling status:", err);
        return res.status(500).json({ error: "Internal server error" });
    }
};


