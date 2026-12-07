import pool from "../../config/database.js";

// display all service consumed 
export const getServiceConsumed = async (req, res) => {
	const client = await pool.connect();

	try {
		const { patient_id, casesheet_id } = req.query;

		const conditions = [];
		const values = [];

		if (patient_id) {
			values.push(patient_id);
			conditions.push(`sc.patient_id = $${values.length}`);
		}

		if (casesheet_id) {
			values.push(casesheet_id);
			conditions.push(`sc.casesheet_id = $${values.length}`);
		}

		const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

		const query = `
			SELECT
				sc.service_consumed_id,
				sc.service_id,
				sc.patient_id,
				sc.casesheet_id,
				sc.price,
				sc.currency,
				sc.date_consumed,
				sc.created_date,
				sim.service_name,
				sim.service_type,
				sim.service_ref_id,
				sim.tax_id
			FROM service_consumed sc
			LEFT JOIN service_item_mapping sim ON sc.service_id = sim.service_id
			${whereClause}
			ORDER BY sc.date_consumed DESC
		`;

		const result = await client.query(query, values);

		return res.status(200).json({
			success: true,
			count: result.rowCount,
			data: result.rows,
		});
	} catch (error) {
		console.error("Error fetching service consumed records:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch service consumed records",
		});
	} finally {
		client.release();
	}
};

// Get service consumed grouped by patient and casesheet
export const getServiceConsumedGrouped = async (req, res) => {
	const client = await pool.connect();

	try {
		const { patient_id, casesheet_id } = req.query;

		const conditions = [];
		const values = [];

		if (patient_id) {
			values.push(patient_id);
			conditions.push(`sc.patient_id = $${values.length}`);
		}

		if (casesheet_id) {
			values.push(casesheet_id);
			conditions.push(`sc.casesheet_id = $${values.length}`);
		}

		const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

		const query = `
			SELECT
				sc.patient_id,
				sc.casesheet_id,
				p.first_name || ' ' || p.last_name as patient_name,
				COUNT(sc.service_consumed_id) as total_services,
				SUM(
					(CASE 
						WHEN sm.scheme_type = 'Tariff' AND st.tariff_price IS NOT NULL THEN 
							st.tariff_price * COALESCE(sc.qty, 1)
						WHEN sm.scheme_type = 'Category' AND sgp.group_price_percentage IS NOT NULL THEN
							sc.price * COALESCE(sc.qty, 1) * (1 - sgp.group_price_percentage / 100.0)
						WHEN sm.scheme_type = 'Percentage' AND spd.discount_percentage IS NOT NULL THEN
							sc.price * COALESCE(sc.qty, 1) * (1 - spd.discount_percentage / 100.0)
						ELSE 
							sc.price * COALESCE(sc.qty, 1)
					END) * (1 + COALESCE(tm.tax_percent, 0) / 100.0)
				) as total_amount,
				sc.currency,
				JSON_AGG(
					JSON_BUILD_OBJECT(
						'service_consumed_id', sc.service_consumed_id,
						'service_id', sc.service_id,
						'service_name', sim.service_name,
						'service_type', sim.service_type,
						'service_ref_id', sim.service_ref_id,
						'price', sc.price,
						'qty', sc.qty,
						'is_billed', sc.is_billed,
						'is_paid', sc.is_paid,
						'scheme_price', CASE 
							WHEN sm.scheme_type = 'Tariff' AND st.tariff_price IS NOT NULL THEN 
								st.tariff_price
							WHEN sm.scheme_type = 'Category' AND sgp.group_price_percentage IS NOT NULL THEN
								sc.price * (1 - sgp.group_price_percentage / 100.0)
							WHEN sm.scheme_type = 'Percentage' AND spd.discount_percentage IS NOT NULL THEN
								sc.price * (1 - spd.discount_percentage / 100.0)
							ELSE 
								sc.price
						END,
						'total_before_tax', CASE 
							WHEN sm.scheme_type = 'Tariff' AND st.tariff_price IS NOT NULL THEN 
								st.tariff_price * COALESCE(sc.qty, 1)
							WHEN sm.scheme_type = 'Category' AND sgp.group_price_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - sgp.group_price_percentage / 100.0)
							WHEN sm.scheme_type = 'Percentage' AND spd.discount_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - spd.discount_percentage / 100.0)
							ELSE 
								sc.price * COALESCE(sc.qty, 1)
						END,
						'tax_percent', tm.tax_percent,
						'tax_amount', (CASE 
							WHEN sm.scheme_type = 'Tariff' AND st.tariff_price IS NOT NULL THEN 
								st.tariff_price * COALESCE(sc.qty, 1)
							WHEN sm.scheme_type = 'Category' AND sgp.group_price_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - sgp.group_price_percentage / 100.0)
							WHEN sm.scheme_type = 'Percentage' AND spd.discount_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - spd.discount_percentage / 100.0)
							ELSE 
								sc.price * COALESCE(sc.qty, 1)
						END) * COALESCE(tm.tax_percent, 0) / 100.0,
						'total', (CASE 
							WHEN sm.scheme_type = 'Tariff' AND st.tariff_price IS NOT NULL THEN 
								st.tariff_price * COALESCE(sc.qty, 1)
							WHEN sm.scheme_type = 'Category' AND sgp.group_price_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - sgp.group_price_percentage / 100.0)
							WHEN sm.scheme_type = 'Percentage' AND spd.discount_percentage IS NOT NULL THEN
								sc.price * COALESCE(sc.qty, 1) * (1 - spd.discount_percentage / 100.0)
							ELSE 
								sc.price * COALESCE(sc.qty, 1)
						END) * (1 + COALESCE(tm.tax_percent, 0) / 100.0),
						'tax_id', sim.tax_id,
						'date_consumed', sc.date_consumed,
						'scheme_id', psm.scheme_id,
						'scheme_name', sm.scheme_name,
						'scheme_type', sm.scheme_type,
						'discount_percentage', COALESCE(sgp.group_price_percentage, spd.discount_percentage)
					) ORDER BY sc.date_consumed DESC
				) as services
			FROM service_consumed sc
			LEFT JOIN service_item_mapping sim ON sc.service_id = sim.service_id
			LEFT JOIN patients p ON sc.patient_id = p.patient_id
			LEFT JOIN Patients_scheme_mapping psm ON sc.patient_id = psm.patient_id AND psm.is_active = TRUE
			LEFT JOIN scheme_master sm ON psm.scheme_id = sm.scheme_id
			LEFT JOIN scheme_tariff st ON psm.scheme_id = st.scheme_id AND sc.service_id = st.service_id
			LEFT JOIN scheme_group_price sgp ON psm.scheme_id = sgp.scheme_id AND sim.service_type = sgp.group_name
			LEFT JOIN scheme_percentage_discount spd ON psm.scheme_id = spd.scheme_id
			LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id AND tm.is_active = TRUE
			${whereClause}
			GROUP BY sc.patient_id, sc.casesheet_id, p.first_name, p.last_name, sc.currency
			ORDER BY MAX(sc.date_consumed) DESC
		`;

		const result = await client.query(query, values);

		return res.status(200).json({
			success: true,
			count: result.rowCount,
			data: result.rows,
		});
	} catch (error) {
		console.error("Error fetching grouped service consumed records:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch grouped service consumed records",
		});
	} finally {
		client.release();
	}
};

//edit service consumed is_billed as true
export const markServiceConsumedAsBilled = async (req, res) => {
	const client = await pool.connect();
	try {
		const { service_consumed_id } = req.params;
		const query = `
			UPDATE service_consumed
			SET is_billed = TRUE
			WHERE service_consumed_id = $1
		`;
		const result = await client.query(query, [service_consumed_id]);
		if (result.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Service consumed record not found",
			});
		}
		return res.status(200).json({
			success: true,
			message: "Service consumed record marked as billed successfully",
		});
	}
	catch (error) {
		console.error("Error marking service consumed as billed:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to mark service consumed as billed",
		});
	}
	finally {
		client.release();
	}
};



