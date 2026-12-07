import pool from "../../config/database.js";

// Calculate tax and scheme amount for service consumed
export const calculateTaxAndScheme = async (req, res) => {
    const client = await pool.connect();
    
    try {
        const { patient_id, casesheet_id } = req.body;
        
        if (!patient_id || !casesheet_id) {
            return res.status(400).json({
                success: false,
                message: "Patient ID and Casesheet ID are required"
            });
        }

        // Get all unpaid service consumed records for the patient
        const serviceConsumedQuery = `
            SELECT 
                sc.service_consumed_id,
                sc.service_id,
                sc.patient_id,
                sc.casesheet_id,
                sc.price as amount_before_tax,
                sim.tax_id
            FROM service_consumed sc
            LEFT JOIN service_item_mapping sim ON sc.service_id = sim.service_id
            WHERE sc.patient_id = $1 AND sc.casesheet_id = $2 AND sc.is_paid = false
        `;
        
        const serviceConsumedResult = await client.query(serviceConsumedQuery, [patient_id, casesheet_id]);
        
        if (serviceConsumedResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No unpaid services found for this patient"
            });
        }

        const calculationResults = [];

        for (const service of serviceConsumedResult.rows) {
            let taxAmount = 0;
            let amountAfterTax = service.amount_before_tax;
            let amountAfterScheme = service.amount_before_tax;

            // Check if service has tax
            if (service.tax_id) {
                const taxQuery = `
                    SELECT tax_percent 
                    FROM tax_master 
                    WHERE tax_id = $1 AND is_active = true
                `;
                const taxResult = await client.query(taxQuery, [service.tax_id]);
                
                if (taxResult.rows.length > 0) {
                    const taxPercent = taxResult.rows[0].tax_percent;
                    taxAmount = (service.amount_before_tax * taxPercent) / 100;
                    amountAfterTax = service.amount_before_tax + taxAmount;
                }
            }

            // Check if patient has any active scheme
            const schemeQuery = `
                SELECT 
                    psm.scheme_id,
                    sm.scheme_type,
                    st.tariff_price,
                    spd.discount_percentage
                FROM patients_scheme_mapping psm
                LEFT JOIN scheme_master sm ON psm.scheme_id = sm.scheme_id
                LEFT JOIN scheme_tariff st ON sm.scheme_id = st.scheme_id AND st.service_id = $3
                LEFT JOIN scheme_percentage_discount spd ON sm.scheme_id = spd.scheme_id
                WHERE psm.patient_id = $1 
                AND psm.is_active = true
                AND (psm.valid_to IS NULL OR psm.valid_to >= CURRENT_DATE)
                AND psm.valid_from <= CURRENT_DATE
            `;
            
            const schemeResult = await client.query(schemeQuery, [patient_id, casesheet_id, service.service_id]);
            
            // Apply scheme if patient has traffic type scheme
            if (schemeResult.rows.length > 0) {
                const scheme = schemeResult.rows[0];
                
                if (scheme.scheme_type && scheme.scheme_type.toLowerCase() === 'traffic') {
                    // If scheme has specific tariff price, use that
                    if (scheme.tariff_price) {
                        amountAfterScheme = scheme.tariff_price;
                        // Add tax to scheme amount
                        if (taxAmount > 0) {
                            amountAfterScheme += taxAmount;
                        }
                    }
                    // If scheme has percentage discount, apply it
                    else if (scheme.discount_percentage) {
                        const discountAmount = (amountAfterTax * scheme.discount_percentage) / 100;
                        amountAfterScheme = amountAfterTax - discountAmount;
                    }
                    // If it's traffic scheme but no specific pricing, add tax to original amount
                    else {
                        amountAfterScheme = amountAfterTax;
                    }
                }
            }

            // Insert or update service_consumed_tax table
            const insertTaxQuery = `
                INSERT INTO service_consumed_tax (
                    patient_id, 
                    casesheet_id, 
                    service_consumed_id, 
                    service_id,
                    amount_before_tax, 
                    tax_amount, 
                    amount_after_tax, 
                    amount_after_scheme,
                    remark
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *
            `;

            const remark = schemeResult.rows.length > 0 ? 
                `Applied ${schemeResult.rows[0].scheme_type} scheme` : 
                'No scheme applied';

            const insertResult = await client.query(insertTaxQuery, [
                patient_id,
                casesheet_id,
                service.service_consumed_id,
                service.service_id,
                service.amount_before_tax,
                taxAmount,
                amountAfterTax,
                amountAfterScheme,
                remark
            ]);

            calculationResults.push(insertResult.rows[0]);
        }

        return res.status(200).json({
            success: true,
            message: "Tax and scheme calculations completed successfully",
            data: calculationResults
        });

    } catch (error) {
        console.error("Error calculating tax and scheme:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to calculate tax and scheme amounts"
        });
    } finally {
        client.release();
    }
};

// Display calculated tax and scheme amounts
export const getCalculatedAmounts = async (req, res) => {
    const client = await pool.connect();
    
    try {
        const { patient_id, casesheet_id } = req.query;
        
        const conditions = [];
        const values = [];
        
        if (patient_id) {
            values.push(patient_id);
            conditions.push(`sct.patient_id = $${values.length}`);
        }
        
        if (casesheet_id) {
            values.push(casesheet_id);
            conditions.push(`sct.casesheet_id = $${values.length}`);
        }
        
        const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
        
        const query = `
            SELECT 
                sct.tax_id,
                sct.patient_id,
                sct.casesheet_id,
                sct.service_consumed_id,
                sct.service_id,
                sim.service_name,
                sim.service_type,
                sct.amount_before_tax,
                sct.tax_amount,
                sct.amount_after_tax,
                sct.amount_after_scheme,
                sct.currency,
                sct.remark,
                sct.created_at,
                p.first_name || ' ' || p.last_name as patient_name,
                tm.tax_name,
                tm.tax_percent
            FROM service_consumed_tax sct
            LEFT JOIN service_item_mapping sim ON sct.service_id = sim.service_id
            LEFT JOIN patients p ON sct.patient_id = p.patient_id
            LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
            ${whereClause}
            ORDER BY sct.created_at DESC
        `;
        
        const result = await client.query(query, values);
        
        // Calculate totals
        const totals = {
            total_amount_before_tax: 0,
            total_tax_amount: 0,
            total_amount_after_tax: 0,
            total_amount_after_scheme: 0,
            total_records: result.rows.length
        };
        
        result.rows.forEach(row => {
            totals.total_amount_before_tax += parseFloat(row.amount_before_tax || 0);
            totals.total_tax_amount += parseFloat(row.tax_amount || 0);
            totals.total_amount_after_tax += parseFloat(row.amount_after_tax || 0);
            totals.total_amount_after_scheme += parseFloat(row.amount_after_scheme || 0);
        });
        
        return res.status(200).json({
            success: true,
            count: result.rowCount,
            totals: totals,
            data: result.rows
        });
        
    } catch (error) {
        console.error("Error fetching calculated amounts:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch calculated amounts"
        });
    } finally {
        client.release();
    }
};