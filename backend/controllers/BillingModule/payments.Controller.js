import pool from '../../config/database.js';

//Get all payments
export const getAllPayments = async (req, res) => {
    const client = await pool.connect();
    const {hospital_id} = req.query;
    try {
        const query = `
            SELECT 
                p.*,
                pt.first_name || ' ' || pt.last_name as patient_name,
                e.first_name || ' ' || e.last_name as received_by_name
            FROM payments p
            LEFT JOIN patients pt ON p.patient_id = pt.patient_id
            LEFT JOIN employees e ON p.received_by = e.employee_id
            WHERE p.hospital_id = $1
            ORDER BY p.received_at DESC
        `;
        const result = await client.query(query, [hospital_id]); 
        return res.status(200).json({
            success: true,
            count: result.rowCount,
            data: result.rows,
        });
    }
    catch (error) {
        console.error('Error fetching payments:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch payments',
        });
    }
    finally {
        client.release();
    }
};


//Get payment by ID
export const getPaymentById = async (req, res) => {
    const client = await pool.connect();
    const {hospital_id} = req.query;
    try {
        const { payment_id } = req.params;
        const query = `
            SELECT 
                p.*,
                pt.first_name || ' ' || pt.last_name as patient_name,
                e.first_name || ' ' || e.last_name as received_by_name
            FROM payments p
            LEFT JOIN patients pt ON p.patient_id = pt.patient_id
            LEFT JOIN employees e ON p.received_by = e.employee_id
            WHERE p.payment_id = $1
                AND p.hospital_id = $2
        `;
        const result = await client.query(query, [payment_id, hospital_id]);
        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found',
            });
        }
        return res.status(200).json({
            success: true,
            data: result.rows[0],
        });
    }
    catch (error) {
        console.error('Error fetching payment by ID:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch payment',
        });
    }
    finally {
        client.release();
    }
};

//create payments
export const createPayment = async (req, res) => {
    const client = await pool.connect();
    const {hospital_id} = req.query;
    try {
        await client.query('BEGIN');

        const { 
            patient_id, 
            casesheet_id, 
            amount, 
            currency = 'INR',
            payment_mode, 
            payment_reference,
            received_by,
            remarks,
            logs
        } = req.body;

        // Step 1: Insert payment record
        const paymentQuery = `
            INSERT INTO payments (
                patient_id, 
                casesheet_id, 
                amount, 
                currency,
                payment_mode, 
                payment_reference,
                received_by, 
                received_at,
                remarks,
                logs,
                hospital_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), $8, $9, $10)
            RETURNING *
        `;
        const paymentValues = [
            patient_id, 
            casesheet_id, 
            amount, 
            currency,
            payment_mode, 
            payment_reference,
            received_by,
            remarks,
            logs,
            hospital_id
        ];
        const paymentResult = await client.query(paymentQuery, paymentValues);
        const payment = paymentResult.rows[0];

        // Step 2: Fetch all unpaid billing records for this patient and casesheet
        const billingQuery = `
            SELECT billing_id, service_consumed_id, total_amount, currency
            FROM billing
            WHERE patient_id = $1 
                AND casesheet_id = $2 
                AND hospital_id = $3
                AND is_paid = false
            ORDER BY created_at ASC
        `;
        const billingResult = await client.query(billingQuery, [patient_id, casesheet_id, hospital_id]);
        const billingRecords = billingResult.rows;

        // Step 3: Settle billing records with the payment amount
        let remainingAmount = parseFloat(amount);

        for (const billing of billingRecords) {
            if (remainingAmount <= 0) break;

            const billingTotal = parseFloat(billing.total_amount);
            const difference = remainingAmount - billingTotal;

            if (difference >= 0) {
                // Payment covers this bill completely
                await client.query(`
                    UPDATE billing 
                    SET is_paid = true, updated_at = NOW(), updated_by = $1
                    WHERE billing_id = $2
                        AND hospital_id = $3
                `, [received_by, billing.billing_id, hospital_id]);

                // Update service_consumed to mark as paid
                await client.query(`
                    UPDATE service_consumed 
                    SET is_paid = true
                    WHERE service_consumed_id = $1
                        AND hospital_id = $2
                `, [billing.service_consumed_id, hospital_id]);

                remainingAmount = difference;
            } else {
                // Payment partially covers this bill
                const newTotal = Math.abs(difference);
                await client.query(`
                    UPDATE billing 
                    SET total_amount = $1, updated_at = NOW(), updated_by = $2
                    WHERE billing_id = $3
                        AND hospital_id = $4
                `, [newTotal, received_by, billing.billing_id, hospital_id]);

                remainingAmount = 0;
                break;
            }
        }

        // Step 4: Mark advance payments as cleared
        await client.query(`
            UPDATE advance_payments
            SET is_clear = true
            WHERE patient_id = $1 AND casesheet_id = $2 AND hospital_id = $3
        `, [patient_id, casesheet_id, hospital_id]);

        // Step 5: Insert into accounts table
        const accountQuery = `
            INSERT INTO accounts (
                payment_id,
                transaction_type,
                amount,
                currency,
                transaction_date,
                description,
                created_at,
                created_by,
                hospital_id
            )
            VALUES ($1, 'CREDIT', $2, $3, NOW(), $4, NOW(), $5, $6)
            RETURNING *
        `;
        const accountValues = [
            payment.payment_id,
            amount,
            currency,
            remarks || 'Payment received',
            received_by,
            hospital_id
        ];
        await client.query(accountQuery, accountValues);

        await client.query('COMMIT');

        return res.status(201).json({
            success: true,
            message: 'Payment processed successfully',
            data: payment,
        });
    }
    catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating payment:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to create payment',
            error: error.message,
        });
    }
    finally {
        client.release();
    }
};

