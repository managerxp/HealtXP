import pool from "../config/database.js";

// Get all purchases
export const getAllPurchaseEntries = async (req, res) => {
    try {
        const query = `SELECT * FROM purchase_master ORDER BY purchase_id DESC`;
        const result = await pool.query(query);
        console.log(result.rows);
        res.status(200).json({
            message: "Purchase Entries Retrieved Successfully",
            purchase_entries: result.rows,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Get purchase by ID
export const getPurchaseEntryById = async (req, res) => {
    const { id } = req.params;
    try {
        const query = `SELECT * FROM purchase_master WHERE purchase_id = $1`;
        const result = await pool.query(query, [id]);
        res.status(200).json({
            message: "Purchase Entry Retrieved Successfully",
            purchase_entry: result.rows[0],
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Add a purchase
export const addPurchaseEntry = async (req, res) => {
    const {
        invoice_no,
        invoice_date,
        purchase_order_no,
        vendor_id,
        vendor_contact,
        vendor_address, 
        payment_terms,
        payment_status, 
        quantity,
        unit_price, 
        total_amount, 
        tax_amount, 
        discount, 
        grand_total,    
        currency, 
        remarks, 
        created_by
    } = req.body;

    if (!invoice_no) {
        return res.status(400).json({ message: "invoice_no is required" });
    }

    try {
        const query = `
            INSERT INTO purchase_master 
            (invoice_no, invoice_date, purchase_order_no, vendor_id, vendor_contact, vendor_address, payment_terms, payment_status, quantity, unit_price, total_amount, tax_amount, discount, grand_total, currency, remarks, created_by)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
            RETURNING *
        `;
        const values = [
            invoice_no,
            invoice_date,
            purchase_order_no || null,
            vendor_id,
            vendor_contact || null,
            vendor_address || null,
            payment_terms || null,    
            payment_status || "Unpaid",
            Number(quantity) || 0,
            Number(unit_price) || 0,
            Number(total_amount) || 0,
            Number(tax_amount) || 0,
            Number(discount) || 0,
            Number(grand_total) || 0,
            currency || null,
            remarks || null,
            created_by || null
        ];
        const result = await pool.query(query, values);

        res.status(201).json({
            message: "Purchase Entry added successfully",
            purchase_entry: result.rows[0],
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Update a purchase
export const updatePurchaseEntry = async (req, res) => {
    const { id } = req.params;
    const {
        invoice_no,
        invoice_date,
        purchase_order_no,
        vendor_id,
        vendor_contact,
        vendor_address,
        payment_terms,
        payment_status,
        quantity,
        unit_price,
        total_amount,
        tax_amount,
        discount,
        grand_total,
        currency,
        remarks,
        updated_by
    } = req.body;

    try {
        const query = `
            UPDATE purchase_master SET
                invoice_no = $1,
                invoice_date = $2,
                purchase_order_no = $3,
                vendor_id = $4,
                vendor_contact = $5,
                vendor_address = $6,
                payment_terms = $7,
                payment_status = $8,
                quantity = $9,
                unit_price = $10,
                total_amount = $11,
                tax_amount = $12,
                discount = $13,
                grand_total = $14,
                currency = $15,
                remarks = $16,
                updated_by = $17,
                updated_at = NOW()
            WHERE purchase_id = $18
            RETURNING *
        `;

        const values = [
            invoice_no,
            invoice_date,
            purchase_order_no || null,
            vendor_id,
            vendor_contact || null,
            vendor_address || null,
            payment_terms || null,
            payment_status || "Unpaid",
            Number(quantity) || 0,
            Number(unit_price) || 0,
            Number(total_amount) || 0,
            Number(tax_amount) || 0,
            Number(discount) || 0,
            Number(grand_total) || 0,
            currency || null,
            remarks || null,
            updated_by || null,
            id
        ];

        const result = await pool.query(query, values);
        if (!result.rowCount) return res.status(404).json({ message: "Purchase entry not found" });

        res.status(200).json({
            message: "Purchase Entry updated successfully",
            purchase_entry: result.rows[0],
        });
    } catch (error) {
        console.error("Update Purchase Error:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

// Soft delete purchase
export const deletePurchaseEntry = async (req, res) => {
    const { id } = req.params;
    try {
        const query = `
            delete from purchase_master  WHERE purchase_id = $1 RETURNING *
        `;
        const result = await pool.query(query, [id]);
        if (!result.rowCount) return res.status(404).json({ message: "Purchase entry not found" });
        res.status(200).json({
            message: "Purchase Entry deleted successfully",
            purchase_entry: result.rows[0],
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};
