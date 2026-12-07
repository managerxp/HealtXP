import pool from "../../config/database.js";

// Create billing record (with duplicate check)
export const createBilling = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const {
			patient_id,
			casesheet_id,
			service_consumed_id,
			total_amount,
			currency = 'INR',
			is_paid = false,
			logs,
			updated_by
		} = req.body;

		// Validate required fields
		if (!patient_id || !total_amount) {
			return res.status(400).json({
				success: false,
				message: "patient_id and total_amount are required"
			});
		}

		// Check if this specific service has already been billed (prevent duplicate billing)
		if (service_consumed_id) {
			const checkQuery = `
				SELECT billing_id FROM billing 
				WHERE service_consumed_id = $1
			`;
			
			const existingRecord = await client.query(checkQuery, [service_consumed_id]);

			if (existingRecord.rowCount > 0) {
				return res.status(409).json({
					success: false,
					message: "This service has already been billed",
					existing_billing_id: existingRecord.rows[0].billing_id
				});
			}
		}

		// Create new billing record
		const insertQuery = `
			INSERT INTO billing (
				patient_id, casesheet_id, service_consumed_id, 
				total_amount, currency, is_paid, logs, updated_by, hospital_id
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
			RETURNING *
		`;

		const values = [
			patient_id, 
			casesheet_id, 
			service_consumed_id,
			total_amount,
			currency,
			is_paid,
			logs ? JSON.stringify(logs) : null, 
			updated_by,
			hospital_id
		];

		const result = await client.query(insertQuery, values);

		return res.status(201).json({
			success: true,
			message: "Billing record created successfully",
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error creating billing record:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to create billing record",
			error: error.message
		});
	} finally {
		client.release();
	}
};

// Get all billing records
export const getAllBilling = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { patient_id, casesheet_id, is_paid } = req.query;

		const conditions = [];
		const values = [];

		//adding hospital_id in where cluase
		values.push(hospital_id);
		conditions.push(`b.hospital_id = $${values.length}`);

		if (patient_id) {
			values.push(patient_id);
			conditions.push(`b.patient_id = $${values.length}`);
		}

		if (casesheet_id) {
			values.push(casesheet_id);
			conditions.push(`b.casesheet_id = $${values.length}`);
		}

		if (is_paid !== undefined) {
			values.push(is_paid === 'true');
			conditions.push(`b.is_paid = $${values.length}`);
		}

		const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

		const query = `
			SELECT 
				b.*,
				p.first_name || ' ' || p.last_name as patient_name,
				c.phone_number as patient_phone,
				c.email_id as patient_email,
				e.first_name || ' ' || e.last_name as updated_by_name
			FROM billing b
			LEFT JOIN patients p ON b.patient_id = p.patient_id
			LEFT JOIN communication c ON p.contact_id = c.contact_id
			LEFT JOIN employees e ON b.updated_by = e.employee_id
			${whereClause}
			ORDER BY b.created_at DESC
		`;

		const result = await client.query(query, values);

		return res.status(200).json({
			success: true,
			count: result.rowCount,
			data: result.rows
		});

	} catch (error) {
		console.error("Error fetching billing records:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch billing records"
		});
	} finally {
		client.release();
	}
};

// Get billing record by ID
export const getBillingById = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { billing_id } = req.params;

		const query = `
			SELECT 
				b.*,
				p.first_name || ' ' || p.last_name as patient_name,
				c.phone_number as patient_phone,
				c.email_id as patient_email,
				e.first_name || ' ' || e.last_name as updated_by_name
			FROM billing b
			LEFT JOIN patients p ON b.patient_id = p.patient_id
			LEFT JOIN communication c ON p.contact_id = c.contact_id
			LEFT JOIN employees e ON b.updated_by = e.employee_id
			WHERE b.billing_id = $1
				AND b.hospital_id = $2
		`;

		const result = await client.query(query, [billing_id, hospital_id]);

		if (result.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found"
			});
		}

		return res.status(200).json({
			success: true,
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error fetching billing record:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch billing record"
		});
	} finally {
		client.release();
	}
};

// Update billing record
export const updateBilling = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { billing_id } = req.params;
		const {
			service_consumed_id,
			total_amount,
			currency,
			is_paid,
			logs,
			updated_by
		} = req.body;

		// Check if billing record exists
		const checkQuery = `SELECT billing_id FROM billing WHERE billing_id = $1 AND hospital_id = $2`;
		const checkResult = await client.query(checkQuery, [billing_id, hospital_id]);

		if (checkResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found"
			});
		}

		// Build dynamic update query
		const updates = [];
		const values = [];
		let valueCounter = 1;

		if (service_consumed_id !== undefined) {
			updates.push(`service_consumed_id = $${valueCounter++}`);
			values.push(service_consumed_id);
		}
		if (total_amount !== undefined) {
			updates.push(`total_amount = $${valueCounter++}`);
			values.push(total_amount);
		}
		if (currency !== undefined) {
			updates.push(`currency = $${valueCounter++}`);
			values.push(currency);
		}
		if (is_paid !== undefined) {
			updates.push(`is_paid = $${valueCounter++}`);
			values.push(is_paid);
		}
		if (logs !== undefined) {
			updates.push(`logs = $${valueCounter++}`);
			values.push(JSON.stringify(logs));
		}
		if (updated_by !== undefined) {
			updates.push(`updated_by = $${valueCounter++}`);
			values.push(updated_by);
		}

		if (updates.length === 0) {
			return res.status(400).json({
				success: false,
				message: "No fields provided for update"
			});
		}

		updates.push(`updated_at = CURRENT_TIMESTAMP`);
		values.push(billing_id);
		values.push(hospital_id);

		const updateQuery = `
			UPDATE billing 
			SET ${updates.join(", ")}
			WHERE billing_id = $${valueCounter}
  				AND hospital_id = $${valueCounter + 1}
			RETURNING *
		`;

		const result = await client.query(updateQuery, values);

		return res.status(200).json({
			success: true,
			message: "Billing record updated successfully",
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error updating billing record:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to update billing record"
		});
	} finally {
		client.release();
	}
};

// Delete billing record
export const deleteBilling = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { billing_id } = req.params;

		// Check if billing record exists
		const checkQuery = `SELECT billing_id FROM billing WHERE billing_id = $1 AND hospital_id = $2`;
		const checkResult = await client.query(checkQuery, [billing_id, hospital_id]);

		if (checkResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found"
			});
		}

		const deleteQuery = `DELETE FROM billing WHERE billing_id = $1 AND hospital_id = $2 RETURNING *`;
		const result = await client.query(deleteQuery, [billing_id, hospital_id]);

		return res.status(200).json({
			success: true,
			message: "Billing record deleted successfully",
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error deleting billing record:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to delete billing record"
		});
	} finally {
		client.release();
	}
};

// Get billing summary by patient
export const getBillingSummary = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { patient_id } = req.params;

		const query = `
			SELECT 
				COUNT(*) as total_bills,
				SUM(total_amount) as total_billed,
				COUNT(CASE WHEN is_paid = true THEN 1 END) as paid_bills,
				COUNT(CASE WHEN is_paid = false THEN 1 END) as unpaid_bills,
				SUM(CASE WHEN is_paid = true THEN total_amount ELSE 0 END) as total_paid,
				SUM(CASE WHEN is_paid = false THEN total_amount ELSE 0 END) as total_unpaid
			FROM billing 
			WHERE patient_id = $1
  				AND hospital_id = $2
		`;

		const result = await client.query(query, [patient_id, hospital_id]);

		return res.status(200).json({
			success: true,
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error fetching billing summary:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch billing summary"
		});
	} finally {
		client.release();
	}
};

// Mark billing as paid
export const settleBilling = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { billing_id } = req.params;
		const { payment_notes, updated_by } = req.body;

		// Check if billing record exists
		const checkQuery = `SELECT * FROM billing WHERE billing_id = $1 AND hospital_id = $2`;
		const checkResult = await client.query(checkQuery, [billing_id, hospital_id]);

		if (checkResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found"
			});
		}

		const billingRecord = checkResult.rows[0];

		if (billingRecord.is_paid) {
			return res.status(400).json({
				success: false,
				message: "Billing is already marked as paid"
			});
		}

		// Update logs
		const currentLogs = billingRecord.logs || [];
		const newLogEntry = {
			action: "marked_as_paid",
			notes: payment_notes,
			timestamp: new Date(),
			updated_by: updated_by
		};
		const updatedLogs = [...currentLogs, newLogEntry];

		const updateQuery = `
			UPDATE billing 
			SET 
				is_paid = true,
				logs = $1,
				updated_by = $2,
				updated_at = CURRENT_TIMESTAMP
			WHERE billing_id = $3
				 AND hospital_id = $4
			RETURNING *
		`;

		const values = [
			JSON.stringify(updatedLogs),
			updated_by,
			billing_id,
			hospital_id
		];

		const result = await client.query(updateQuery, values);

		return res.status(200).json({
			success: true,
			message: "Billing marked as paid",
			data: result.rows[0]
		});

	} catch (error) {
		console.error("Error settling billing:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to settle billing"
		});
	} finally {
		client.release();
	}
};

//Get Billing by casesheetId
export const getBillingByCasesheetId = async (req, res) => {
    const client = await pool.connect();
	const { hospital_id } = req.query;
    try {
        const { casesheet_id } = req.params;

        const query = `
            SELECT  
                b.*,
                p.first_name || ' ' || p.last_name as patient_name,
                c.phone_number as patient_phone, 
                c.email_id as patient_email,
                e.first_name || ' ' || e.last_name as updated_by_name
            FROM billing b
            LEFT JOIN patients p ON b.patient_id = p.patient_id
            LEFT JOIN communication c ON p.contact_id = c.contact_id
            LEFT JOIN employees e ON b.updated_by = e.employee_id
            WHERE b.casesheet_id = $1
				AND b.hospital_id = $2
        `;
        const result = await client.query(query, [casesheet_id, hospital_id]);
        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Billing record not found for the given casesheet ID"
            });
        }
        return res.status(200).json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error("Error fetching billing by casesheet ID:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch billing by casesheet ID"
        });
    }
    finally {
        client.release();
    }
};

// Update billing payment status
export const updatePaymentStatus = async (req, res) => {
	const client = await pool.connect();
	try {
		const { hospital_id } = req.query;
		const { billing_id } = req.params;
		const { is_paid, updated_by, notes } = req.body;

		// Check if billing record exists
		const checkQuery = `SELECT * FROM billing WHERE billing_id = $1 AND hospital_id = $2`;
		const checkResult = await client.query(checkQuery, [billing_id, hospital_id]);

		if (checkResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found",
			});
		}

		const billingRecord = checkResult.rows[0];

		// Update logs
		const currentLogs = billingRecord.logs || [];
		const newLogEntry = {
			action: "payment_status_update",
			is_paid: is_paid,
			notes: notes,
			timestamp: new Date(),
			updated_by: updated_by
		};
		const updatedLogs = [...currentLogs, newLogEntry];

		const updateQuery = `
			UPDATE billing
			SET is_paid = $1, logs = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP
			WHERE billing_id = $4
				AND hospital_id = $5
			RETURNING *
		`;
		const result = await client.query(updateQuery, [is_paid, JSON.stringify(updatedLogs), updated_by, billing_id, hospital_id]);

		return res.status(200).json({
			success: true,
			message: "Payment status updated successfully",
			data: result.rows[0],
		});
	}
	catch (error) {
		console.error("Error updating payment status:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to update payment status",
		});
	}
	finally {
		client.release();
	}
};

// Process payment for billing (creates payment record and marks billing as paid)
export const processBillingPayment = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { billing_id } = req.params;
		const { payment_amount, payment_mode, payment_reference, received_by, payment_notes } = req.body;

		// Get current billing record
		const billingQuery = `SELECT * FROM billing WHERE billing_id = $1 AND hospital_id = $2`;
		const billingResult = await client.query(billingQuery, [billing_id, hospital_id]);

		if (billingResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found"
			});
		}

		const billing = billingResult.rows[0];
		const paymentAmount = Number(payment_amount);
		const totalAmount = Number(billing.total_amount);

		if (paymentAmount <= 0) {
			return res.status(400).json({
				success: false,
				message: "Payment amount must be greater than zero"
			});
		}

		if (billing.is_paid) {
			return res.status(400).json({
				success: false,
				message: "Billing has already been marked as paid"
			});
		}

		// Start transaction
		await client.query('BEGIN');

		// Create payment record
		const paymentQuery = `
			INSERT INTO payments (patient_id, billing_id, amount, payment_mode, payment_type, payment_reference, received_by, received_at, remarks, hospital_id)
			VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, $9)
			RETURNING *
		`;
		const paymentValues = [billing.patient_id, billing_id, paymentAmount, payment_mode, 'bill', payment_reference, received_by, payment_notes, hospital_id];
		const paymentResult = await client.query(paymentQuery, paymentValues);

		// Update logs
		const currentLogs = billing.logs || [];
		const newLogEntry = {
			action: "payment_received",
			payment_amount: paymentAmount,
			payment_mode: payment_mode,
			payment_reference: payment_reference,
			received_by: received_by,
			timestamp: new Date()
		};
		const updatedLogs = [...currentLogs, newLogEntry];

		// Mark billing as paid if payment amount equals or exceeds total amount
		const isPaid = paymentAmount >= totalAmount;

		const updateBillingQuery = `
			UPDATE billing 
			SET is_paid = $1, logs = $2, updated_by = $3, updated_at = NOW()
			WHERE billing_id = $4
				 AND hospital_id = $5
			RETURNING *
		`;
		const billingUpdateResult = await client.query(updateBillingQuery, [isPaid, JSON.stringify(updatedLogs), received_by, billing_id, hospital_id]);

		// Commit transaction
		await client.query('COMMIT');

		return res.status(200).json({
			success: true,
			message: isPaid ? "Payment processed - Bill marked as paid" : "Payment processed - Partial payment received",
			data: {
				payment: paymentResult.rows[0],
				billing: billingUpdateResult.rows[0]
			}
		});

	} catch (error) {
		// Rollback transaction on error
		await client.query('ROLLBACK');
		console.error("Error processing payment:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to process payment"
		});
	} finally {
		client.release();
	}
};

// Group billing records by patient and casesheet with totals
export const groupByPatientAndCasesheet = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { patient_id, casesheet_id } = req.query;
		const conditions = [];
		const values = [];

		//adding hosptial id into where conditions
		values.push(hospital_id);
		conditions.push(`b.hospital_id = $${values.length}`);

		if (patient_id) {
			values.push(patient_id);
			conditions.push(`b.patient_id = $${values.length}`);
		}

		if (casesheet_id) {
			values.push(casesheet_id);
			conditions.push(`b.casesheet_id = $${values.length}`);
		}

		const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

		const query = `
			SELECT
				b.patient_id,
				b.casesheet_id,
				p.first_name || ' ' || p.last_name as patient_name,
				p.patient_id as patient_code,
				c.phone_number as patient_phone,
				c.email_id as patient_email,
				COUNT(b.billing_id) as total_services,
				SUM(b.total_amount) as total_amount,
				COUNT(CASE WHEN b.is_paid = true THEN 1 END) as paid_count,
				COUNT(CASE WHEN b.is_paid = false THEN 1 END) as unpaid_count,
				SUM(CASE WHEN b.is_paid = true THEN b.total_amount ELSE 0 END) as paid_amount,
				SUM(CASE WHEN b.is_paid = false THEN b.total_amount ELSE 0 END) as unpaid_amount,
				COALESCE(ap.total_advance_amount, 0) as advance_amount,
				SUM(b.total_amount) - COALESCE(ap.total_advance_amount, 0) as amount_to_pay,
				b.currency,
				JSON_AGG(
					JSON_BUILD_OBJECT(
						'billing_id', b.billing_id,
						'service_consumed_id', b.service_consumed_id,
						'total_amount', b.total_amount,
						'currency', b.currency,
						'is_paid', b.is_paid,
						'created_at', b.created_at,
						'updated_at', b.updated_at,
						'service_name', sim.service_name,
						'service_type', sim.service_type,
						'service_price', sc.price,
						'service_qty', sc.qty,
						'date_consumed', sc.date_consumed
					) ORDER BY b.created_at DESC
				) as billing_details
			FROM billing b
			LEFT JOIN patients p ON b.patient_id = p.patient_id
			LEFT JOIN communication c ON p.contact_id = c.contact_id
			LEFT JOIN service_consumed sc ON b.service_consumed_id = sc.service_consumed_id
			LEFT JOIN service_item_mapping sim ON sc.service_id = sim.service_id
			LEFT JOIN (
				SELECT 
					patient_id, 
					casesheet_id, 
					SUM(amount) as total_advance_amount
				FROM advance_payments
				WHERE is_clear = false
					AND hospital_id = $${values.length + 1}
				GROUP BY patient_id, casesheet_id
			) ap ON b.patient_id = ap.patient_id AND (b.casesheet_id = ap.casesheet_id OR ap.casesheet_id IS NULL)
			${whereClause}
			GROUP BY b.patient_id, b.casesheet_id, p.first_name, p.last_name, p.patient_id, c.phone_number, c.email_id, b.currency, ap.total_advance_amount
			ORDER BY MAX(b.created_at) DESC
		`;

		values.push(hospital_id);
		const result = await client.query(query, values);

		return res.status(200).json({
			success: true,
			count: result.rowCount,
			data: result.rows
		});

	} catch (error) {
		console.error("Error fetching grouped billing records:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch grouped billing records"
		});
	} finally {
		client.release();
	}
};

//update the service bill amount by service consumed id
export const updateServiceBillAmount = async (req, res) => {
	const client = await pool.connect();
	const { hospital_id } = req.query;
	try {
		const { service_consumed_id } = req.params;
		const { total_amount, updated_by } = req.body;

		// console.log("Update billing amount - Params:", { service_consumed_id });
		// console.log("Update billing amount - Body:", { total_amount, updated_by });

		// Validate required fields
		if (!total_amount || total_amount <= 0) {
			console.log("Validation failed: Invalid total_amount");
			return res.status(400).json({
				success: false,
				message: "Valid total_amount is required"
			});
		}

		// Check if billing record exists for the given service_consumed_id
		const checkQuery = `SELECT * FROM billing WHERE service_consumed_id = $1 AND hospital_id = $2`;
		const checkResult = await client.query(checkQuery, [service_consumed_id, hospital_id]);
		
		// console.log("Billing record check - Found:", checkResult.rowCount);
		
		if (checkResult.rowCount === 0) {
			return res.status(404).json({
				success: false,
				message: "Billing record not found for the given service_consumed_id"
			});
		}	
		
		const billingRecord = checkResult.rows[0];
		// console.log("Current billing record:", {
		// 	billing_id: billingRecord.billing_id,
		// 	old_amount: billingRecord.total_amount,
		// 	new_amount: total_amount
		// });
		
		// Update logs
		const currentLogs = billingRecord.logs || [];
		const newLogEntry = {
			action: "service_amount_updated",
			notes: `Amount updated from ${billingRecord.total_amount} to ${total_amount}`,
			timestamp: new Date(),
			updated_by: updated_by
		};
		const updatedLogs = [...currentLogs, newLogEntry];
		
		const updateQuery = `
			UPDATE billing
			SET total_amount = $1, logs = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP
			WHERE service_consumed_id = $4
				 AND hospital_id = $5
			RETURNING *
		`;
		
		const result = await client.query(updateQuery, [
			total_amount,
			JSON.stringify(updatedLogs), 
			updated_by, 
			service_consumed_id,
			hospital_id
		]);
		
		// console.log("Update result:", {
		// 	billing_id: result.rows[0].billing_id,
		// 	updated_amount: result.rows[0].total_amount
		// });
		
		return res.status(200).json({
			success: true,
			message: "Service amount updated successfully",
			data: result.rows[0]
		});
	}
	catch (error) {
		console.error("Error updating service amount:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to update service amount",
			error: error.message
		});
	}
	finally {
		client.release();
	}
};
