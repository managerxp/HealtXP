import pool from "../../config/database.js";

// GET ALL SCHEME GROUP PRICES
export const getAllSchemeGroupPrices = async (req, res) => {
	try {
		const result = await pool.query(
			`SELECT sgp.*, 
							sm.scheme_name,
							sm.schemme_code,
							e.first_name || ' ' || e.last_name AS created_by_name
			 FROM scheme_group_price sgp
			 LEFT JOIN scheme_master sm ON sgp.scheme_id = sm.scheme_id
			 LEFT JOIN employees e ON sgp.created_by = e.employee_id
			 ORDER BY sgp.group_price_id DESC`
		);

		res.status(200).json({ success: true, data: result.rows });
	} catch (error) {
		console.error("GET SCHEME GROUP PRICES ERROR:", error);
		res.status(500).json({
			success: false,
			message: "Failed to fetch scheme group prices",
		});
	}
};

// CREATE SCHEME GROUP PRICE
export const createSchemeGroupPrice = async (req, res) => {
	const client = await pool.connect();

	try {
		const { scheme_id, group_name, group_price_percentage, created_by } = req.body;

		if (!scheme_id || !group_name || group_price_percentage === undefined || group_price_percentage === null) {
			return res.status(400).json({
				success: false,
				message: "Scheme ID, group name and percentage are required",
			});
		}

		// Validate percentage range
		if (group_price_percentage < 0 || group_price_percentage > 100) {
			return res.status(400).json({
				success: false,
				message: "Group price percentage must be between 0 and 100",
			});
		}

		await client.query("BEGIN");

		// Check if scheme exists
		const schemeCheck = await client.query(
			`SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
			[scheme_id]
		);

		if (schemeCheck.rows.length === 0) {
			await client.query("ROLLBACK");
			return res.status(404).json({ success: false, message: "Scheme not found" });
		}

		const insertQuery = `
			INSERT INTO scheme_group_price 
			(scheme_id, group_name, group_price_percentage, created_by)
			VALUES ($1, $2, $3, $4)
			RETURNING *;
		`;

		const result = await client.query(insertQuery, [
			scheme_id,
			group_name,
			group_price_percentage,
			created_by || null,
		]);

		await client.query("COMMIT");

		res.status(201).json({
			success: true,
			message: "Scheme group price created successfully",
			data: result.rows[0],
		});
	} catch (error) {
		await client.query("ROLLBACK");
		console.error("CREATE SCHEME GROUP PRICE ERROR:", error);
		res.status(500).json({ success: false, message: "Failed to create scheme group price" });
	} finally {
		client.release();
	}
};

// UPDATE SCHEME GROUP PRICE
export const updateSchemeGroupPrice = async (req, res) => {
	const client = await pool.connect();

	try {
		const { id } = req.params; // expects route as /:id
		const { scheme_id, group_name, group_price_percentage } = req.body;

		if (!id) {
			return res.status(400).json({ success: false, message: "Group price ID is required" });
		}

		if (!scheme_id || !group_name || group_price_percentage === undefined || group_price_percentage === null) {
			return res.status(400).json({
				success: false,
				message: "Scheme ID, group name and percentage are required",
			});
		}

		if (group_price_percentage < 0 || group_price_percentage > 100) {
			return res.status(400).json({
				success: false,
				message: "Group price percentage must be between 0 and 100",
			});
		}

		await client.query("BEGIN");

		// Check if record exists
		const recordCheck = await client.query(
			`SELECT 1 FROM scheme_group_price WHERE group_price_id = $1`,
			[id]
		);

		if (recordCheck.rows.length === 0) {
			await client.query("ROLLBACK");
			return res.status(404).json({ success: false, message: "Scheme group price not found" });
		}

		// Check if scheme exists
		const schemeCheck = await client.query(
			`SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
			[scheme_id]
		);

		if (schemeCheck.rows.length === 0) {
			await client.query("ROLLBACK");
			return res.status(404).json({ success: false, message: "Scheme not found" });
		}

		const updateQuery = `
			UPDATE scheme_group_price 
			SET scheme_id = $1,
					group_name = $2,
					group_price_percentage = $3
			WHERE group_price_id = $4
			RETURNING *;
		`;

		const result = await client.query(updateQuery, [
			scheme_id,
			group_name,
			group_price_percentage,
			id,
		]);

		await client.query("COMMIT");

		res.status(200).json({
			success: true,
			message: "Scheme group price updated successfully",
			data: result.rows[0],
		});
	} catch (error) {
		await client.query("ROLLBACK");
		console.error("UPDATE SCHEME GROUP PRICE ERROR:", error);
		res.status(500).json({ success: false, message: "Failed to update scheme group price" });
	} finally {
		client.release();
	}
};

// DELETE SCHEME GROUP PRICE
export const deleteSchemeGroupPrice = async (req, res) => {
	const client = await pool.connect();

	try {
		const { id } = req.params; // expects route as /:id

		if (!id) {
			return res.status(400).json({ success: false, message: "Group price ID is required" });
		}

		await client.query("BEGIN");

		// Check if record exists
		const recordCheck = await client.query(
			`SELECT 1 FROM scheme_group_price WHERE group_price_id = $1`,
			[id]
		);

		if (recordCheck.rows.length === 0) {
			await client.query("ROLLBACK");
			return res.status(404).json({ success: false, message: "Scheme group price not found" });
		}

		const deleteQuery = `
			DELETE FROM scheme_group_price 
			WHERE group_price_id = $1
			RETURNING *;
		`;

		const result = await client.query(deleteQuery, [id]);

		await client.query("COMMIT");

		res.status(200).json({
			success: true,
			message: "Scheme group price deleted successfully",
			data: result.rows[0],
		});
	} catch (error) {
		await client.query("ROLLBACK");
		console.error("DELETE SCHEME GROUP PRICE ERROR:", error);
		res.status(500).json({ success: false, message: "Failed to delete scheme group price" });
	} finally {
		client.release();
	}
};

