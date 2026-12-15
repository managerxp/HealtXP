import pool from "../../config/database.js";
import {
  ensureHospitalChartOfAccounts,
  getOrCreateVendorLedger,
  getSystemLedgerId,
  postGRNPurchaseVoucher,
  postPatientInvoiceVoucher,
  postPatientPaymentVoucher,
  postVoucher,
  resolvePaymentCollectionLedger,
  reverseVoucher,
  round2,
} from "../../services/accounting/accountingEngine.service.js";

/**
 * Helper to resolve hospital_id safely from query, body, or authenticated user
 */
const resolveHospitalId = (req) => {
  return parseInt(req.query.hospital_id || req.body.hospital_id || req.user?.hospital_id || 1, 10);
};

const resolveEmployeeId = (req) => {
  return parseInt(req.body.created_by || req.user?.employee_id || req.user?.id || 1, 10) || null;
};

/**
 * 1. Initialize / Fetch Accounting Dashboard KPIs
 */
export const getAccountingDashboard = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    await ensureHospitalChartOfAccounts(hospitalId);

    // Compute live balances grouped by category & specific party types
    const balRes = await pool.query(
      `SELECT 
         l.ledger_id, l.ledger_name, l.ledger_code, l.category, l.party_type,
         l.opening_debit, l.opening_credit,
         COALESCE(SUM(CASE WHEN e.entry_type = 'DEBIT' THEN e.amount ELSE 0 END), 0) AS total_debit,
         COALESCE(SUM(CASE WHEN e.entry_type = 'CREDIT' THEN e.amount ELSE 0 END), 0) AS total_credit
       FROM accounting_ledgers l
       LEFT JOIN accounting_voucher_entries e ON l.ledger_id = e.ledger_id
       LEFT JOIN accounting_vouchers v ON e.voucher_id = v.voucher_id AND v.status = 'POSTED'
       WHERE l.hospital_id = $1 AND l.is_active = true
       GROUP BY l.ledger_id`,
      [hospitalId]
    );

    let cashInHand = 0;
    let totalBankBalance = 0;
    let totalReceivables = 0;
    let totalPayables = 0;
    let totalIncome = 0;
    let totalExpense = 0;

    for (const row of balRes.rows) {
      const dr = Number(row.opening_debit || 0) + Number(row.total_debit || 0);
      const cr = Number(row.opening_credit || 0) + Number(row.total_credit || 0);
      const netDr = round2(dr - cr);
      const netCr = round2(cr - dr);

      if (row.ledger_code === "CASH_IN_HAND") cashInHand = netDr;
      else if (row.party_type === "BANK") totalBankBalance = round2(totalBankBalance + netDr);
      else if (row.ledger_code === "PATIENT_RECEIVABLES") totalReceivables = netDr;
      else if (row.party_type === "VENDOR") totalPayables = round2(totalPayables + netCr);

      if (row.category === "INCOME") totalIncome = round2(totalIncome + netCr);
      if (row.category === "EXPENSE") totalExpense = round2(totalExpense + netDr);
    }

    // Recent vouchers
    const recentRes = await pool.query(
      `SELECT v.*, e.first_name || ' ' || e.last_name AS created_by_name
       FROM accounting_vouchers v
       LEFT JOIN employees e ON v.created_by = e.employee_id
       WHERE v.hospital_id = $1
       ORDER BY v.voucher_date DESC, v.voucher_id DESC
       LIMIT 10`,
      [hospitalId]
    );

    // Count summary by voucher type for current month
    const statsRes = await pool.query(
      `SELECT voucher_type, COUNT(*)::int AS count, COALESCE(SUM(total_debit), 0) AS total_amount
       FROM accounting_vouchers
       WHERE hospital_id = $1 AND status = 'POSTED'
         AND DATE_TRUNC('month', voucher_date) = DATE_TRUNC('month', CURRENT_DATE)
       GROUP BY voucher_type`,
      [hospitalId]
    );

    // Bank accounts summary
    const banksRes = await pool.query(
      `SELECT ba.*, 
         COALESCE(l.opening_debit, 0) - COALESCE(l.opening_credit, 0) +
         COALESCE(SUM(CASE WHEN e.entry_type = 'DEBIT' AND v.status = 'POSTED' THEN e.amount
                           WHEN e.entry_type = 'CREDIT' AND v.status = 'POSTED' THEN -e.amount ELSE 0 END), 0) AS current_balance
       FROM accounting_bank_accounts ba
       JOIN accounting_ledgers l ON ba.ledger_id = l.ledger_id
       LEFT JOIN accounting_voucher_entries e ON l.ledger_id = e.ledger_id
       LEFT JOIN accounting_vouchers v ON e.voucher_id = v.voucher_id
       WHERE ba.hospital_id = $1 AND ba.is_active = true
       GROUP BY ba.bank_account_id, l.opening_debit, l.opening_credit
       ORDER BY ba.is_default DESC, ba.bank_name ASC`,
      [hospitalId]
    );

    return res.status(200).json({
      success: true,
      data: {
        kpis: {
          cash_in_hand: cashInHand,
          total_bank_balance: totalBankBalance,
          total_liquidity: round2(cashInHand + totalBankBalance),
          total_receivables: totalReceivables,
          total_payables: totalPayables,
          total_income: totalIncome,
          total_expense: totalExpense,
          net_profit: round2(totalIncome - totalExpense),
        },
        bank_accounts: banksRes.rows,
        recent_vouchers: recentRes.rows,
        monthly_voucher_stats: statsRes.rows,
      },
    });
  } catch (error) {
    console.error("Error in getAccountingDashboard:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 2. Chart of Accounts & Ledgers
 */
export const getChartOfAccounts = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    await ensureHospitalChartOfAccounts(hospitalId);

    const groupsRes = await pool.query(
      `SELECT * FROM accounting_chart_of_accounts WHERE hospital_id = $1 ORDER BY category, group_id`,
      [hospitalId]
    );

    const ledgersRes = await pool.query(
      `SELECT 
         l.*,
         g.group_name, g.group_code,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' AND e.entry_type = 'DEBIT' THEN e.amount ELSE 0 END), 0) AS period_debit,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' AND e.entry_type = 'CREDIT' THEN e.amount ELSE 0 END), 0) AS period_credit
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       LEFT JOIN accounting_voucher_entries e ON l.ledger_id = e.ledger_id
       LEFT JOIN accounting_vouchers v ON e.voucher_id = v.voucher_id
       WHERE l.hospital_id = $1
       GROUP BY l.ledger_id, g.group_name, g.group_code
       ORDER BY l.category, l.ledger_name`,
      [hospitalId]
    );

    const ledgers = ledgersRes.rows.map((l) => {
      const totalDr = round2(Number(l.opening_debit || 0) + Number(l.period_debit || 0));
      const totalCr = round2(Number(l.opening_credit || 0) + Number(l.period_credit || 0));
      const net = round2(totalDr - totalCr);
      return {
        ...l,
        total_debit: totalDr,
        total_credit: totalCr,
        closing_balance: Math.abs(net),
        closing_balance_type: net >= 0 ? "DEBIT" : "CREDIT",
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        groups: groupsRes.rows,
        ledgers,
      },
    });
  } catch (error) {
    console.error("Error fetching Chart of Accounts:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createCOAGroup = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { group_name, group_code, parent_group_id, category, nature } = req.body;
    if (!group_name || !group_code || !category) {
      return res.status(400).json({ success: false, message: "group_name, group_code, and category are required" });
    }
    const resolvedNature = nature || (["ASSET", "EXPENSE"].includes(category) ? "DEBIT" : "CREDIT");

    const result = await pool.query(
      `INSERT INTO accounting_chart_of_accounts (hospital_id, parent_group_id, group_name, group_code, category, nature, is_system)
       VALUES ($1, $2, $3, $4, $5, $6, false) RETURNING *`,
      [hospitalId, parent_group_id || null, group_name.trim(), group_code.trim().toUpperCase(), category, resolvedNature]
    );
    return res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("Error creating COA group:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createLedger = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const createdBy = resolveEmployeeId(req);
    const { group_id, ledger_name, ledger_code, party_type = "NONE", party_id = null } = req.body;

    if (!group_id || !ledger_name) {
      return res.status(400).json({ success: false, message: "group_id and ledger_name are required" });
    }

    const groupRes = await pool.query(
      `SELECT category FROM accounting_chart_of_accounts WHERE group_id = $1 AND hospital_id = $2`,
      [group_id, hospitalId]
    );
    if (groupRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Account group not found" });
    }
    const category = groupRes.rows[0].category;
    const code = ledger_code
      ? ledger_code.trim().toUpperCase()
      : `LDG_${Date.now().toString().slice(-6)}`;

    const result = await pool.query(
      `INSERT INTO accounting_ledgers (hospital_id, group_id, ledger_name, ledger_code, category, party_type, party_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [hospitalId, group_id, ledger_name.trim(), code, category, party_type, party_id || null, createdBy]
    );

    return res.status(201).json({ success: true, message: "Ledger created", data: result.rows[0] });
  } catch (error) {
    console.error("Error creating ledger:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 3. Multiple Bank Account Management
 */
export const getBankAccounts = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    await ensureHospitalChartOfAccounts(hospitalId);

    const result = await pool.query(
      `SELECT 
         ba.*,
         l.ledger_name, l.ledger_code, l.opening_debit, l.opening_credit,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' AND e.entry_type = 'DEBIT' THEN e.amount ELSE 0 END), 0) AS total_deposits,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' AND e.entry_type = 'CREDIT' THEN e.amount ELSE 0 END), 0) AS total_withdrawals
       FROM accounting_bank_accounts ba
       JOIN accounting_ledgers l ON ba.ledger_id = l.ledger_id
       LEFT JOIN accounting_voucher_entries e ON l.ledger_id = e.ledger_id
       LEFT JOIN accounting_vouchers v ON e.voucher_id = v.voucher_id
       WHERE ba.hospital_id = $1
       GROUP BY ba.bank_account_id, l.ledger_name, l.ledger_code, l.opening_debit, l.opening_credit
       ORDER BY ba.is_default DESC, ba.bank_name ASC`,
      [hospitalId]
    );

    const rows = result.rows.map((r) => {
      const opening = round2(Number(r.opening_debit || 0) - Number(r.opening_credit || 0));
      const deposits = Number(r.total_deposits || 0);
      const withdrawals = Number(r.total_withdrawals || 0);
      return {
        ...r,
        opening_balance: opening,
        current_balance: round2(opening + deposits - withdrawals),
      };
    });

    return res.status(200).json({ success: true, data: rows });
  } catch (error) {
    console.error("Error fetching bank accounts:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createBankAccount = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospitalId = resolveHospitalId(req);
    const createdBy = resolveEmployeeId(req);
    const {
      bank_name,
      account_holder_name,
      account_number,
      ifsc_code,
      branch_name,
      account_type = "CURRENT",
      is_default = false,
    } = req.body;

    if (!bank_name || !account_holder_name || !account_number) {
      return res.status(400).json({
        success: false,
        message: "bank_name, account_holder_name, and account_number are required",
      });
    }

    await client.query("BEGIN");
    const groupMap = await ensureHospitalChartOfAccounts(hospitalId, client);

    const ledgerName = `${bank_name.trim()} - ${account_number.slice(-4)}`;
    const ledgerCode = `BANK_${account_number.trim().replace(/\s+/g, "")}`;

    const ledgerRes = await client.query(
      `INSERT INTO accounting_ledgers (hospital_id, group_id, ledger_name, ledger_code, category, party_type, is_system, created_by)
       VALUES ($1, $2, $3, $4, 'ASSET', 'BANK', false, $5) RETURNING *`,
      [hospitalId, groupMap["AST_BANK"], ledgerName, ledgerCode, createdBy]
    );
    const ledgerId = ledgerRes.rows[0].ledger_id;

    if (is_default) {
      await client.query(`UPDATE accounting_bank_accounts SET is_default = false WHERE hospital_id = $1`, [hospitalId]);
    }

    const bankRes = await client.query(
      `INSERT INTO accounting_bank_accounts (
         hospital_id, ledger_id, bank_name, account_holder_name, account_number,
         ifsc_code, branch_name, account_type, is_default, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [
        hospitalId,
        ledgerId,
        bank_name.trim(),
        account_holder_name.trim(),
        account_number.trim(),
        ifsc_code ? ifsc_code.trim().toUpperCase() : null,
        branch_name ? branch_name.trim() : null,
        account_type,
        Boolean(is_default),
        createdBy,
      ]
    );

    await client.query(
      `UPDATE accounting_ledgers SET party_id = $1 WHERE ledger_id = $2`,
      [bankRes.rows[0].bank_account_id, ledgerId]
    );

    await client.query("COMMIT");
    return res.status(201).json({
      success: true,
      message: "Bank account and linked ledger created successfully",
      data: { ...bankRes.rows[0], ledger_name: ledgerName, ledger_code: ledgerCode },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating bank account:", error);
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};

/**
 * 4. Opening Balance Management (Strictly authorized, balanced, audit-logged, zero fake auto-values)
 */
export const getOpeningBalances = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    await ensureHospitalChartOfAccounts(hospitalId);

    const batchesRes = await pool.query(
      `SELECT b.*, 
         e1.first_name || ' ' || e1.last_name AS entered_by_name,
         e2.first_name || ' ' || e2.last_name AS approved_by_name
       FROM accounting_opening_balance_batches b
       LEFT JOIN employees e1 ON b.entered_by = e1.employee_id
       LEFT JOIN employees e2 ON b.approved_by = e2.employee_id
       WHERE b.hospital_id = $1
       ORDER BY b.created_at DESC`,
      [hospitalId]
    );

    const ledgersRes = await pool.query(
      `SELECT l.ledger_id, l.ledger_name, l.ledger_code, l.category, l.party_type,
              l.opening_debit, l.opening_credit, l.opening_balance_approved,
              g.group_name
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       WHERE l.hospital_id = $1 AND l.is_active = true
       ORDER BY l.category, g.group_name, l.ledger_name`,
      [hospitalId]
    );

    return res.status(200).json({
      success: true,
      data: {
        batches: batchesRes.rows,
        ledgers: ledgersRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching opening balances:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const saveOpeningBalances = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospitalId = resolveHospitalId(req);
    const employeeId = resolveEmployeeId(req);
    const { as_of_date, items = [], notes = "", approve_and_post = false } = req.body;

    if (!as_of_date || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: "as_of_date and opening balance items are required" });
    }

    let totalDebit = 0;
    let totalCredit = 0;
    const validItems = [];

    for (const item of items) {
      const dr = round2(item.debit_amount || 0);
      const cr = round2(item.credit_amount || 0);
      if (dr < 0 || cr < 0) {
        return res.status(400).json({ success: false, message: "Opening balances cannot be negative" });
      }
      if (dr > 0 && cr > 0) {
        return res.status(400).json({ success: false, message: "A single ledger cannot have both Debit and Credit opening balance" });
      }
      if (dr > 0 || cr > 0) {
        totalDebit = round2(totalDebit + dr);
        totalCredit = round2(totalCredit + cr);
        validItems.push({ ...item, debit_amount: dr, credit_amount: cr });
      }
    }

    if (validItems.length === 0) {
      return res.status(400).json({ success: false, message: "Enter at least one non-zero opening balance" });
    }

    if (approve_and_post && Math.abs(totalDebit - totalCredit) > 0.01) {
      return res.status(400).json({
        success: false,
        message: `Opening balances must be balanced to approve/post. Debit: ${totalDebit.toFixed(2)}, Credit: ${totalCredit.toFixed(2)}, Difference: ${Math.abs(totalDebit - totalCredit).toFixed(2)}`,
      });
    }

    await client.query("BEGIN");

    // Prevent duplicate posting of opening balances if already approved for a ledger unless editing draft
    if (approve_and_post) {
      const alreadyApproved = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM accounting_opening_balance_batches WHERE hospital_id = $1 AND status = 'POSTED'`,
        [hospitalId]
      );
      if (alreadyApproved.rows[0].cnt > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Opening balances have already been approved and posted for this hospital. Use Journal adjustments for subsequent corrections.",
        });
      }
    }

    const batchStatus = approve_and_post ? "POSTED" : "DRAFT";
    const batchRes = await client.query(
      `INSERT INTO accounting_opening_balance_batches (
         hospital_id, as_of_date, total_debit, total_credit, status, notes, entered_by, approved_by, approved_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [
        hospitalId,
        as_of_date,
        totalDebit,
        totalCredit,
        batchStatus,
        notes,
        employeeId,
        approve_and_post ? employeeId : null,
        approve_and_post ? new Date() : null,
      ]
    );
    const batchId = batchRes.rows[0].batch_id;

    for (const item of validItems) {
      await client.query(
        `INSERT INTO accounting_opening_balance_items (
           batch_id, ledger_id, debit_amount, credit_amount, party_type, party_id, reference_no, remarks
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          batchId,
          item.ledger_id,
          item.debit_amount,
          item.credit_amount,
          item.party_type || null,
          item.party_id || null,
          item.reference_no || null,
          item.remarks || null,
        ]
      );

      if (approve_and_post) {
        await client.query(
          `UPDATE accounting_ledgers
           SET opening_debit = $1, opening_credit = $2, opening_balance_approved = true,
               opening_approved_by = $3, opening_approved_at = NOW(), updated_at = NOW()
           WHERE ledger_id = $4 AND hospital_id = $5`,
          [item.debit_amount, item.credit_amount, employeeId, item.ledger_id, hospitalId]
        );
      }
    }

    await client.query(
      `INSERT INTO accounting_audit_log (hospital_id, entity_type, entity_id, action, new_values, performed_by)
       VALUES ($1, 'OPENING_BALANCE_BATCH', $2, $3, $4, $5)`,
      [hospitalId, String(batchId), batchStatus, JSON.stringify({ totalDebit, totalCredit, items: validItems }), employeeId]
    );

    await client.query("COMMIT");
    return res.status(201).json({
      success: true,
      message: approve_and_post ? "Opening balances approved and applied to ledgers" : "Opening balances saved as draft",
      data: batchRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error saving opening balances:", error);
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};

/**
 * 5. Voucher Management & Day Book
 */
export const createVoucherHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const createdBy = resolveEmployeeId(req);
    const {
      voucher_type,
      voucher_date,
      reference_number,
      reference_date,
      narration,
      entries,
      status = "POSTED",
    } = req.body;

    const voucher = await postVoucher({
      hospitalId,
      voucherType: voucher_type,
      voucherDate: voucher_date,
      referenceNumber: reference_number,
      referenceDate: reference_date,
      narration,
      sourceModule: "MANUAL",
      entries,
      status,
      createdBy,
    });

    return res.status(201).json({
      success: true,
      message: `${voucher_type} voucher ${voucher.voucher_number} ${status.toLowerCase()} successfully`,
      data: voucher,
    });
  } catch (error) {
    console.error("Error creating voucher:", error);
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getVouchersDayBook = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { start_date, end_date, voucher_type, ledger_id, status, search } = req.query;

    const conditions = ["v.hospital_id = $1"];
    const params = [hospitalId];
    let idx = 2;

    if (start_date) {
      conditions.push(`v.voucher_date >= $${idx++}`);
      params.push(start_date);
    }
    if (end_date) {
      conditions.push(`v.voucher_date <= $${idx++}`);
      params.push(end_date);
    }
    if (voucher_type && voucher_type !== "ALL") {
      conditions.push(`v.voucher_type = $${idx++}`);
      params.push(voucher_type);
    }
    if (status && status !== "ALL") {
      conditions.push(`v.status = $${idx++}`);
      params.push(status);
    }
    if (ledger_id) {
      conditions.push(`EXISTS (SELECT 1 FROM accounting_voucher_entries ave WHERE ave.voucher_id = v.voucher_id AND ave.ledger_id = $${idx++})`);
      params.push(ledger_id);
    }
    if (search) {
      conditions.push(`(v.voucher_number ILIKE $${idx} OR v.reference_number ILIKE $${idx} OR v.narration ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const query = `
      SELECT 
        v.*,
        e.first_name || ' ' || e.last_name AS created_by_name,
        COALESCE(
          json_agg(
            json_build_object(
              'entry_id', ve.entry_id,
              'ledger_id', ve.ledger_id,
              'ledger_name', l.ledger_name,
              'ledger_code', l.ledger_code,
              'entry_type', ve.entry_type,
              'amount', ve.amount,
              'line_narration', ve.line_narration
            ) ORDER BY ve.entry_type DESC, ve.entry_id ASC
          ) FILTER (WHERE ve.entry_id IS NOT NULL),
          '[]'
        ) AS entries
      FROM accounting_vouchers v
      LEFT JOIN employees e ON v.created_by = e.employee_id
      LEFT JOIN accounting_voucher_entries ve ON v.voucher_id = ve.voucher_id
      LEFT JOIN accounting_ledgers l ON ve.ledger_id = l.ledger_id
      WHERE ${conditions.join(" AND ")}
      GROUP BY v.voucher_id, e.first_name, e.last_name
      ORDER BY v.voucher_date DESC, v.voucher_id DESC
      LIMIT 500
    `;

    const result = await pool.query(query, params);
    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching Day Book:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getVoucherById = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { id } = req.params;

    const vRes = await pool.query(
      `SELECT v.*, e.first_name || ' ' || e.last_name AS created_by_name
       FROM accounting_vouchers v
       LEFT JOIN employees e ON v.created_by = e.employee_id
       WHERE v.voucher_id = $1 AND v.hospital_id = $2`,
      [id, hospitalId]
    );
    if (vRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Voucher not found" });
    }

    const entriesRes = await pool.query(
      `SELECT ve.*, l.ledger_name, l.ledger_code, l.category
       FROM accounting_voucher_entries ve
       JOIN accounting_ledgers l ON ve.ledger_id = l.ledger_id
       WHERE ve.voucher_id = $1
       ORDER BY ve.entry_type DESC, ve.entry_id ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...vRes.rows[0],
        entries: entriesRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching voucher details:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const reverseVoucherHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const reversedBy = resolveEmployeeId(req);
    const { id } = req.params;
    const { reversal_date, reason } = req.body;

    const revVoucher = await reverseVoucher({
      hospitalId,
      voucherId: id,
      reversalDate: reversal_date,
      reason,
      reversedBy,
    });

    return res.status(200).json({
      success: true,
      message: `Voucher reversed via ${revVoucher.voucher_number}`,
      data: revVoucher,
    });
  } catch (error) {
    console.error("Error reversing voucher:", error);
    return res.status(400).json({ success: false, message: error.message });
  }
};

/**
 * 6. Complete Ledger, Cash Book & Bank Book Statements
 */
export const getLedgerStatement = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { ledgerId } = req.params;
    const { start_date, end_date } = req.query;

    const ledgerRes = await pool.query(
      `SELECT l.*, g.group_name, g.nature
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       WHERE l.ledger_id = $1 AND l.hospital_id = $2`,
      [ledgerId, hospitalId]
    );
    if (ledgerRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Ledger not found" });
    }
    const ledger = ledgerRes.rows[0];

    // Base opening balance on the ledger
    let openingNet = round2(Number(ledger.opening_debit || 0) - Number(ledger.opening_credit || 0));

    // Add pre-start_date posted entries if start_date is filtered
    if (start_date) {
      const priorRes = await pool.query(
        `SELECT 
           COALESCE(SUM(CASE WHEN ve.entry_type = 'DEBIT' THEN ve.amount ELSE -ve.amount END), 0) AS prior_net
         FROM accounting_voucher_entries ve
         JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
         WHERE ve.ledger_id = $1 AND v.hospital_id = $2 AND v.status = 'POSTED' AND v.voucher_date < $3`,
        [ledgerId, hospitalId, start_date]
      );
      openingNet = round2(openingNet + Number(priorRes.rows[0].prior_net || 0));
    }

    const conditions = ["ve.ledger_id = $1", "v.hospital_id = $2", "v.status = 'POSTED'"];
    const params = [ledgerId, hospitalId];
    let idx = 3;
    if (start_date) {
      conditions.push(`v.voucher_date >= $${idx++}`);
      params.push(start_date);
    }
    if (end_date) {
      conditions.push(`v.voucher_date <= $${idx++}`);
      params.push(end_date);
    }

    // Fetch entries along with the contra/particulars ledger names
    const txRes = await pool.query(
      `SELECT 
         ve.entry_id, ve.entry_type, ve.amount, ve.line_narration,
         ve.is_reconciled, ve.reconciled_date, ve.bank_statement_ref,
         v.voucher_id, v.voucher_number, v.voucher_type, v.voucher_date,
         v.reference_number, v.narration, v.source_module, v.source_table, v.source_id,
         (
           SELECT STRING_AGG(ol.ledger_name, ', ')
           FROM accounting_voucher_entries ove
           JOIN accounting_ledgers ol ON ove.ledger_id = ol.ledger_id
           WHERE ove.voucher_id = v.voucher_id AND ove.ledger_id != ve.ledger_id
         ) AS particulars
       FROM accounting_voucher_entries ve
       JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY v.voucher_date ASC, v.voucher_id ASC, ve.entry_id ASC`,
      params
    );

    let runningNet = openingNet;
    let totalDebit = 0;
    let totalCredit = 0;

    const transactions = txRes.rows.map((tx) => {
      const dr = tx.entry_type === "DEBIT" ? Number(tx.amount) : 0;
      const cr = tx.entry_type === "CREDIT" ? Number(tx.amount) : 0;
      totalDebit = round2(totalDebit + dr);
      totalCredit = round2(totalCredit + cr);
      runningNet = round2(runningNet + dr - cr);
      return {
        ...tx,
        debit: dr,
        credit: cr,
        running_balance: Math.abs(runningNet),
        running_balance_type: runningNet >= 0 ? "Dr" : "Cr",
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        ledger,
        opening_balance: Math.abs(openingNet),
        opening_balance_type: openingNet >= 0 ? "Dr" : "Cr",
        total_debit: totalDebit,
        total_credit: totalCredit,
        closing_balance: Math.abs(runningNet),
        closing_balance_type: runningNet >= 0 ? "Dr" : "Cr",
        transactions,
      },
    });
  } catch (error) {
    console.error("Error fetching ledger statement:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getCashBook = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const cashLedgerId = await getSystemLedgerId(hospitalId, "CASH_IN_HAND");
    req.params.ledgerId = cashLedgerId;
    return getLedgerStatement(req, res);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const reconcileBankEntry = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { entry_id, is_reconciled, reconciled_date, bank_statement_ref } = req.body;
    if (!entry_id) return res.status(400).json({ success: false, message: "entry_id is required" });

    const resUpd = await pool.query(
      `UPDATE accounting_voucher_entries
       SET is_reconciled = $1, reconciled_date = $2, bank_statement_ref = $3
       WHERE entry_id = $4 AND hospital_id = $5
       RETURNING *`,
      [Boolean(is_reconciled), reconciled_date || new Date(), bank_statement_ref || null, entry_id, hospitalId]
    );
    return res.status(200).json({ success: true, data: resUpd.rows[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 7. Supplier Payables & Supplier Payments
 */
export const getSupplierPayables = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);

    // 1. Fetch all GRNs with calculated totals from grn_items and paid amounts from accounting_supplier_payments
    const grnRes = await pool.query(
      `SELECT 
         g.id AS grn_id, g.vendor_id, g.invoice_number, g.invoice_date, g.grn_date,
         g.voucher_id,
         v.vendor_name, v.company_name, v.vendor_code, v.tax_no,
         COALESCE(
           NULLIF(g.net_amount, 0),
           (SELECT COALESCE(SUM(gi.quantity * gi.unit_price), 0) FROM grn_items gi WHERE gi.grn_id = g.id)
         ) AS bill_amount,
         COALESCE(
           (SELECT COALESCE(SUM(sp.amount), 0) FROM accounting_supplier_payments sp WHERE sp.grn_id = g.id AND sp.status = 'POSTED'),
           0
         ) AS paid_amount
       FROM grn g
       JOIN vendor_master v ON g.vendor_id = v.vendor_id
       WHERE g.hospital_id = $1
       ORDER BY g.grn_date DESC`,
      [hospitalId]
    );

    const bills = grnRes.rows.map((r) => {
      const billAmt = round2(r.bill_amount);
      const paidAmt = round2(r.paid_amount);
      const outstanding = round2(Math.max(0, billAmt - paidAmt));
      const days = Math.floor((Date.now() - new Date(r.invoice_date || r.grn_date).getTime()) / (1000 * 60 * 60 * 24));
      return {
        ...r,
        bill_amount: billAmt,
        paid_amount: paidAmt,
        outstanding_amount: outstanding,
        age_days: Math.max(0, days),
        computed_status: outstanding === 0 && billAmt > 0 ? "PAID" : paidAmt > 0 ? "PARTIAL" : "UNPAID",
      };
    });

    // 2. Vendor-wise ledger & summary
    const vendorMap = {};
    for (const b of bills) {
      if (!vendorMap[b.vendor_id]) {
        vendorMap[b.vendor_id] = {
          vendor_id: b.vendor_id,
          vendor_name: b.vendor_name,
          company_name: b.company_name,
          total_billed: 0,
          total_paid: 0,
          total_outstanding: 0,
          bill_count: 0,
        };
      }
      vendorMap[b.vendor_id].total_billed = round2(vendorMap[b.vendor_id].total_billed + b.bill_amount);
      vendorMap[b.vendor_id].total_paid = round2(vendorMap[b.vendor_id].total_paid + b.paid_amount);
      vendorMap[b.vendor_id].total_outstanding = round2(vendorMap[b.vendor_id].total_outstanding + b.outstanding_amount);
      vendorMap[b.vendor_id].bill_count += 1;
    }

    return res.status(200).json({
      success: true,
      data: {
        bills,
        vendors_summary: Object.values(vendorMap),
      },
    });
  } catch (error) {
    console.error("Error fetching supplier payables:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createSupplierPayment = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospitalId = resolveHospitalId(req);
    const createdBy = resolveEmployeeId(req);
    const {
      vendor_id,
      grn_id = null,
      payment_date,
      payment_mode, // 'CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT', 'RTGS'
      bank_account_id = null,
      payment_reference = null,
      amount,
      is_advance = false,
      remarks = "",
    } = req.body;

    const payAmount = round2(amount);
    if (!vendor_id || !payment_mode || payAmount <= 0) {
      return res.status(400).json({ success: false, message: "vendor_id, payment_mode, and positive amount are required" });
    }

    if (payment_mode !== "CASH" && !bank_account_id) {
      return res.status(400).json({ success: false, message: "Please select a Bank Account for non-cash supplier payments" });
    }

    await client.query("BEGIN");
    await ensureHospitalChartOfAccounts(hospitalId, client);

    // Ensure GRN purchase voucher exists if paying against a specific GRN
    if (grn_id) {
      const grnCheck = await client.query(
        `SELECT g.*,
           COALESCE(NULLIF(g.net_amount, 0), (SELECT COALESCE(SUM(gi.quantity * gi.unit_price), 0) FROM grn_items gi WHERE gi.grn_id = g.id)) AS calc_net
         FROM grn g WHERE g.id = $1 AND g.hospital_id = $2`,
        [grn_id, hospitalId]
      );
      if (grnCheck.rows.length > 0 && !grnCheck.rows[0].voucher_id) {
        const g = grnCheck.rows[0];
        if (Number(g.calc_net) > 0) {
          await postGRNPurchaseVoucher(client, {
            hospitalId,
            grnId: g.id,
            vendorId: g.vendor_id,
            invoiceNumber: g.invoice_number,
            invoiceDate: g.invoice_date,
            grnDate: g.grn_date,
            totalAmount: g.calc_net,
            createdBy,
          });
        }
      }
    }

    const vendorLedger = await getOrCreateVendorLedger(hospitalId, vendor_id, client);
    const debitLedgerId = is_advance
      ? await getSystemLedgerId(hospitalId, "SUPPLIER_ADVANCES", client)
      : vendorLedger.ledger_id;
    const creditLedgerId = await resolvePaymentCollectionLedger(hospitalId, payment_mode, bank_account_id, client);

    const pmtNumber = `SPMT-${Date.now()}`;
    const pmtRes = await client.query(
      `INSERT INTO accounting_supplier_payments (
         hospital_id, vendor_id, grn_id, payment_number, payment_date,
         payment_mode, bank_account_id, payment_reference, amount, is_advance, remarks, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [
        hospitalId,
        vendor_id,
        grn_id || null,
        pmtNumber,
        payment_date || new Date().toISOString().split("T")[0],
        payment_mode,
        bank_account_id || null,
        payment_reference || null,
        payAmount,
        Boolean(is_advance),
        remarks,
        createdBy,
      ]
    );
    const sp = pmtRes.rows[0];

    const voucher = await postVoucher(
      {
        hospitalId,
        voucherType: "PAYMENT",
        voucherDate: payment_date || new Date().toISOString().split("T")[0],
        referenceNumber: payment_reference || pmtNumber,
        narration: `Supplier payment to ${vendorLedger.ledger_name} via ${payment_mode}${grn_id ? ` against ${grn_id}` : ""}`,
        sourceModule: "SUPPLIER_PAYMENT",
        sourceTable: "accounting_supplier_payments",
        sourceId: sp.supplier_payment_id,
        entries: [
          {
            ledger_id: debitLedgerId,
            entry_type: "DEBIT",
            amount: payAmount,
            party_type: "VENDOR",
            party_id: vendor_id,
            line_narration: `Payment to ${vendorLedger.ledger_name}`,
          },
          {
            ledger_id: creditLedgerId,
            entry_type: "CREDIT",
            amount: payAmount,
            line_narration: `Disbursed via ${payment_mode} ${payment_reference ? `(${payment_reference})` : ""}`,
          },
        ],
        status: "POSTED",
        createdBy,
      },
      client
    );

    await client.query(
      `UPDATE accounting_supplier_payments SET voucher_id = $1 WHERE supplier_payment_id = $2`,
      [voucher.voucher_id, sp.supplier_payment_id]
    );

    if (grn_id) {
      await client.query(
        `UPDATE grn
         SET paid_amount = COALESCE(paid_amount, 0) + $1,
             payment_status = CASE WHEN COALESCE(paid_amount, 0) + $1 >= COALESCE(NULLIF(net_amount, 0), 0) THEN 'PAID' ELSE 'PARTIAL' END
         WHERE id = $2`,
        [payAmount, grn_id]
      );
    }

    await client.query("COMMIT");
    return res.status(201).json({
      success: true,
      message: `Supplier payment ${pmtNumber} recorded & voucher ${voucher.voucher_number} posted`,
      data: { payment: sp, voucher },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating supplier payment:", error);
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};

export const getSupplierPayments = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const resList = await pool.query(
      `SELECT sp.*, v.vendor_name, ba.bank_name, ba.account_number, av.voucher_number
       FROM accounting_supplier_payments sp
       JOIN vendor_master v ON sp.vendor_id = v.vendor_id
       LEFT JOIN accounting_bank_accounts ba ON sp.bank_account_id = ba.bank_account_id
       LEFT JOIN accounting_vouchers av ON sp.voucher_id = av.voucher_id
       WHERE sp.hospital_id = $1
       ORDER BY sp.payment_date DESC, sp.supplier_payment_id DESC`,
      [hospitalId]
    );
    return res.status(200).json({ success: true, data: resList.rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 8. Patient Receivables (Derived from actual billing_invoice & billing_payments)
 */
export const getPatientReceivables = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const resInv = await pool.query(
      `SELECT 
         bi.id AS invoice_id, bi.patient_id, bi.invoice_number, bi.invoice_date,
         bi.total_amount, COALESCE(bi.final_amount, bi.total_amount) AS net_amount, bi.is_paid,
         p.first_name || ' ' || p.last_name AS patient_name, p.umr_no,
         COALESCE((SELECT SUM(bp.amount) FROM billing_payments bp WHERE bp.invoice_id = bi.id), 0) AS collected_amount
       FROM billing_invoice bi
       JOIN patients p ON bi.patient_id = p.patient_id
       WHERE bi.hospital_id = $1
       ORDER BY bi.invoice_date DESC`,
      [hospitalId]
    );

    const receivables = resInv.rows.map((r) => {
      const net = round2(r.net_amount);
      const collected = r.is_paid && Number(r.collected_amount) === 0 ? net : round2(r.collected_amount);
      const outstanding = round2(Math.max(0, net - collected));
      const days = Math.floor((Date.now() - new Date(r.invoice_date).getTime()) / (1000 * 60 * 60 * 24));
      return {
        ...r,
        net_amount: net,
        collected_amount: collected,
        outstanding_amount: outstanding,
        age_days: Math.max(0, days),
      };
    });

    return res.status(200).json({ success: true, data: receivables });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 9. Financial Reports: Trial Balance, Profit & Loss, Balance Sheet, Cash Flow
 */
export const getTrialBalance = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { start_date, end_date } = req.query;
    await ensureHospitalChartOfAccounts(hospitalId);

    const dateFilter = [];
    const params = [hospitalId];
    let idx = 2;
    if (start_date) {
      dateFilter.push(`v.voucher_date >= $${idx++}`);
      params.push(start_date);
    }
    if (end_date) {
      dateFilter.push(`v.voucher_date <= $${idx++}`);
      params.push(end_date);
    }
    const vCondition = dateFilter.length > 0 ? `AND ${dateFilter.join(" AND ")}` : "";

    const rowsRes = await pool.query(
      `SELECT 
         l.ledger_id, l.ledger_name, l.ledger_code, l.category,
         g.group_name, g.group_code,
         l.opening_debit, l.opening_credit,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'DEBIT' THEN ve.amount ELSE 0 END), 0) AS tx_debit,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'CREDIT' THEN ve.amount ELSE 0 END), 0) AS tx_credit
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       LEFT JOIN accounting_voucher_entries ve ON l.ledger_id = ve.ledger_id
       LEFT JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
       WHERE l.hospital_id = $1 AND l.is_active = true
       GROUP BY l.ledger_id, g.group_name, g.group_code
       ORDER BY l.category, g.group_name, l.ledger_name`,
      params
    );

    let totalOpeningDr = 0;
    let totalOpeningCr = 0;
    let totalTxDr = 0;
    let totalTxCr = 0;
    let totalClosingDr = 0;
    let totalClosingCr = 0;

    const lines = rowsRes.rows
      .map((r) => {
        const opDr = Number(r.opening_debit || 0);
        const opCr = Number(r.opening_credit || 0);
        const txDr = Number(r.tx_debit || 0);
        const txCr = Number(r.tx_credit || 0);
        const net = round2(opDr + txDr - (opCr + txCr));
        const clDr = net > 0 ? net : 0;
        const clCr = net < 0 ? Math.abs(net) : 0;

        totalOpeningDr = round2(totalOpeningDr + opDr);
        totalOpeningCr = round2(totalOpeningCr + opCr);
        totalTxDr = round2(totalTxDr + txDr);
        totalTxCr = round2(totalTxCr + txCr);
        totalClosingDr = round2(totalClosingDr + clDr);
        totalClosingCr = round2(totalClosingCr + clCr);

        return {
          ...r,
          opening_debit: opDr,
          opening_credit: opCr,
          tx_debit: txDr,
          tx_credit: txCr,
          closing_debit: clDr,
          closing_credit: clCr,
        };
      })
      .filter((l) => l.opening_debit > 0 || l.opening_credit > 0 || l.tx_debit > 0 || l.tx_credit > 0);

    return res.status(200).json({
      success: true,
      data: {
        lines,
        totals: {
          opening_debit: totalOpeningDr,
          opening_credit: totalOpeningCr,
          tx_debit: totalTxDr,
          tx_credit: totalTxCr,
          closing_debit: totalClosingDr,
          closing_credit: totalClosingCr,
          is_balanced: Math.abs(totalClosingDr - totalClosingCr) < 0.01,
        },
      },
    });
  } catch (error) {
    console.error("Error generating Trial Balance:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getProfitAndLoss = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { start_date, end_date } = req.query;

    const dateFilter = [];
    const params = [hospitalId];
    let idx = 2;
    if (start_date) {
      dateFilter.push(`v.voucher_date >= $${idx++}`);
      params.push(start_date);
    }
    if (end_date) {
      dateFilter.push(`v.voucher_date <= $${idx++}`);
      params.push(end_date);
    }
    const vCondition = dateFilter.length > 0 ? `AND ${dateFilter.join(" AND ")}` : "";

    const rowsRes = await pool.query(
      `SELECT 
         l.ledger_id, l.ledger_name, l.ledger_code, l.category,
         g.group_name, g.group_code,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'DEBIT' THEN ve.amount ELSE 0 END), 0) AS dr,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'CREDIT' THEN ve.amount ELSE 0 END), 0) AS cr
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       LEFT JOIN accounting_voucher_entries ve ON l.ledger_id = ve.ledger_id
       LEFT JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
       WHERE l.hospital_id = $1 AND l.category IN ('INCOME', 'EXPENSE')
       GROUP BY l.ledger_id, g.group_name, g.group_code
       ORDER BY l.category DESC, g.group_name, l.ledger_name`,
      params
    );

    const income = [];
    const directExpenses = [];
    const operatingExpenses = [];
    let totalIncome = 0;
    let totalDirectExpenses = 0;
    let totalOperatingExpenses = 0;

    for (const r of rowsRes.rows) {
      if (r.category === "INCOME") {
        const amt = round2(Number(r.cr) - Number(r.dr));
        if (amt !== 0) {
          income.push({ ...r, amount: amt });
          totalIncome = round2(totalIncome + amt);
        }
      } else {
        const amt = round2(Number(r.dr) - Number(r.cr));
        if (amt !== 0) {
          if (r.group_code === "EXP_DIR") {
            directExpenses.push({ ...r, amount: amt });
            totalDirectExpenses = round2(totalDirectExpenses + amt);
          } else {
            operatingExpenses.push({ ...r, amount: amt });
            totalOperatingExpenses = round2(totalOperatingExpenses + amt);
          }
        }
      }
    }

    const grossProfit = round2(totalIncome - totalDirectExpenses);
    const netProfit = round2(grossProfit - totalOperatingExpenses);

    return res.status(200).json({
      success: true,
      data: {
        income,
        direct_expenses: directExpenses,
        operating_expenses: operatingExpenses,
        summary: {
          total_income: totalIncome,
          total_direct_expenses: totalDirectExpenses,
          gross_profit: grossProfit,
          total_operating_expenses: totalOperatingExpenses,
          total_expenses: round2(totalDirectExpenses + totalOperatingExpenses),
          net_profit: netProfit,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getBalanceSheet = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { as_of_date } = req.query;

    const params = [hospitalId];
    let vCondition = "";
    if (as_of_date) {
      vCondition = `AND v.voucher_date <= $2`;
      params.push(as_of_date);
    }

    const rowsRes = await pool.query(
      `SELECT 
         l.ledger_id, l.ledger_name, l.ledger_code, l.category,
         g.group_name, l.opening_debit, l.opening_credit,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'DEBIT' THEN ve.amount ELSE 0 END), 0) AS dr,
         COALESCE(SUM(CASE WHEN v.status = 'POSTED' ${vCondition} AND ve.entry_type = 'CREDIT' THEN ve.amount ELSE 0 END), 0) AS cr
       FROM accounting_ledgers l
       JOIN accounting_chart_of_accounts g ON l.group_id = g.group_id
       LEFT JOIN accounting_voucher_entries ve ON l.ledger_id = ve.ledger_id
       LEFT JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
       WHERE l.hospital_id = $1
       GROUP BY l.ledger_id, g.group_name
       ORDER BY g.group_name, l.ledger_name`,
      params
    );

    const assets = [];
    const liabilities = [];
    const equity = [];
    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;
    let netProfitLoss = 0;

    for (const r of rowsRes.rows) {
      const dr = round2(Number(r.opening_debit || 0) + Number(r.dr || 0));
      const cr = round2(Number(r.opening_credit || 0) + Number(r.cr || 0));

      if (r.category === "ASSET") {
        const amt = round2(dr - cr);
        if (amt !== 0) {
          assets.push({ ...r, amount: amt });
          totalAssets = round2(totalAssets + amt);
        }
      } else if (r.category === "LIABILITY") {
        const amt = round2(cr - dr);
        if (amt !== 0) {
          liabilities.push({ ...r, amount: amt });
          totalLiabilities = round2(totalLiabilities + amt);
        }
      } else if (r.category === "EQUITY") {
        const amt = round2(cr - dr);
        if (amt !== 0) {
          equity.push({ ...r, amount: amt });
          totalEquity = round2(totalEquity + amt);
        }
      } else if (r.category === "INCOME") {
        netProfitLoss = round2(netProfitLoss + (cr - dr));
      } else if (r.category === "EXPENSE") {
        netProfitLoss = round2(netProfitLoss - (dr - cr));
      }
    }

    const totalLiabilitiesAndEquity = round2(totalLiabilities + totalEquity + netProfitLoss);

    return res.status(200).json({
      success: true,
      data: {
        assets,
        liabilities,
        equity,
        current_period_profit_loss: netProfitLoss,
        totals: {
          total_assets: totalAssets,
          total_liabilities: totalLiabilities,
          total_equity: round2(totalEquity + netProfitLoss),
          total_liabilities_and_equity: totalLiabilitiesAndEquity,
          is_balanced: Math.abs(totalAssets - totalLiabilitiesAndEquity) < 0.01,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getCashFlowStatement = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { start_date, end_date } = req.query;

    const params = [hospitalId];
    let idx = 2;
    const dateConds = [];
    if (start_date) {
      dateConds.push(`v.voucher_date >= $${idx++}`);
      params.push(start_date);
    }
    if (end_date) {
      dateConds.push(`v.voucher_date <= $${idx++}`);
      params.push(end_date);
    }
    const dWhere = dateConds.length ? `AND ${dateConds.join(" AND ")}` : "";

    // Cash & Bank movement breakdown by voucher type & source module
    const flowRes = await pool.query(
      `SELECT 
         v.voucher_type, v.source_module,
         COALESCE(SUM(CASE WHEN ve.entry_type = 'DEBIT' THEN ve.amount ELSE 0 END), 0) AS cash_inflow,
         COALESCE(SUM(CASE WHEN ve.entry_type = 'CREDIT' THEN ve.amount ELSE 0 END), 0) AS cash_outflow
       FROM accounting_voucher_entries ve
       JOIN accounting_vouchers v ON ve.voucher_id = v.voucher_id
       JOIN accounting_ledgers l ON ve.ledger_id = l.ledger_id
       WHERE v.hospital_id = $1 AND v.status = 'POSTED'
         AND l.party_type IN ('CASH', 'BANK')
         ${dWhere}
       GROUP BY v.voucher_type, v.source_module`,
      params
    );

    let operatingInflow = 0;
    let operatingOutflow = 0;
    let investingOutflow = 0;
    let financingInflow = 0;

    for (const r of flowRes.rows) {
      const inf = Number(r.cash_inflow || 0);
      const outf = Number(r.cash_outflow || 0);
      if (r.voucher_type === "CONTRA") continue; // Internal cash/bank transfers cancel out
      operatingInflow = round2(operatingInflow + inf);
      operatingOutflow = round2(operatingOutflow + outf);
    }

    // Opening Cash & Bank
    const opRes = await pool.query(
      `SELECT COALESCE(SUM(opening_debit - opening_credit), 0) AS op
       FROM accounting_ledgers
       WHERE hospital_id = $1 AND party_type IN ('CASH', 'BANK')`,
      [hospitalId]
    );
    const openingCashEquiv = round2(opRes.rows[0].op);
    const netCashChange = round2(operatingInflow - operatingOutflow);

    return res.status(200).json({
      success: true,
      data: {
        operating_activities: {
          inflow: operatingInflow,
          outflow: operatingOutflow,
          net_operating_cash: netCashChange,
          breakdown: flowRes.rows,
        },
        investing_activities: { net_investing_cash: round2(-investingOutflow) },
        financing_activities: { net_financing_cash: financingInflow },
        opening_cash_and_equivalents: openingCashEquiv,
        closing_cash_and_equivalents: round2(openingCashEquiv + netCashChange),
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 10. Financial Periods Management
 */
export const getPeriods = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    await ensureHospitalChartOfAccounts(hospitalId);
    const resP = await pool.query(
      `SELECT p.*, e.first_name || ' ' || e.last_name AS closed_by_name
       FROM accounting_periods p
       LEFT JOIN employees e ON p.closed_by = e.employee_id
       WHERE p.hospital_id = $1 ORDER BY p.start_date DESC`,
      [hospitalId]
    );
    return res.status(200).json({ success: true, data: resP.rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const createPeriod = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const { period_name, start_date, end_date } = req.body;
    const resP = await pool.query(
      `INSERT INTO accounting_periods (hospital_id, period_name, start_date, end_date)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [hospitalId, period_name, start_date, end_date]
    );
    return res.status(201).json({ success: true, data: resP.rows[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const togglePeriodLock = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const empId = resolveEmployeeId(req);
    const { id } = req.params;
    const { is_locked, is_closed } = req.body;
    if (is_locked === undefined && is_closed === undefined) {
      return res.status(400).json({ success: false, message: "is_locked or is_closed is required" });
    }
    const resP = await pool.query(
      `UPDATE accounting_periods
       SET is_locked = COALESCE($1, is_locked),
           is_closed = COALESCE($2, is_closed),
           closed_by = CASE WHEN $2 = true THEN $3 ELSE closed_by END,
           closed_at = CASE WHEN $2 = true THEN NOW() ELSE closed_at END
       WHERE period_id = $4 AND hospital_id = $5 RETURNING *`,
      [is_locked, is_closed, empId, id, hospitalId]
    );
    if (!resP.rowCount) return res.status(404).json({ success: false, message: "Accounting period not found" });
    return res.status(200).json({ success: true, data: resP.rows[0] });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * 11. Authorized Real-Data Sync Utility
 * Syncs existing real HIMS billing_invoice, billing_payments, and grn records
 * that were created prior to the Accounting module activation. Strictly idempotent, zero dummy data.
 */
export const syncExistingHimsTransactions = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospitalId = resolveHospitalId(req);
    const empId = resolveEmployeeId(req);

    await client.query("BEGIN");
    await ensureHospitalChartOfAccounts(hospitalId, client);

    let syncedInvoices = 0;
    let syncedPayments = 0;
    let syncedGrns = 0;

    // 1. Sync existing billing_invoices without voucher_id
    const invRes = await client.query(
      `SELECT bi.*,
         COALESCE(
           json_agg(
             json_build_object(
               'service_name', bii.service_name,
               'quantity', bii.quantity,
               'unit_price', bii.unit_price,
               'total_price', bii.total_price,
               'service_type', sim.service_type
             )
           ) FILTER (WHERE bii.id IS NOT NULL),
           '[]'
         ) AS items
       FROM billing_invoice bi
       LEFT JOIN billing_invoice_items bii ON bi.id = bii.invoice_id
       LEFT JOIN service_item_mapping sim ON bii.service_id = sim.service_id
       WHERE bi.hospital_id = $1 AND bi.voucher_id IS NULL
       GROUP BY bi.id
       ORDER BY bi.id ASC`,
      [hospitalId]
    );

    for (const inv of invRes.rows) {
      await postPatientInvoiceVoucher(client, {
        hospitalId,
        invoiceId: inv.id,
        invoiceNumber: inv.invoice_number,
        invoiceDate: inv.invoice_date,
        patientId: inv.patient_id,
        totalAmount: inv.total_amount,
        finalAmount: inv.final_amount,
        items: inv.items,
        createdBy: empId,
      });
      syncedInvoices++;
    }

    // 2. Sync existing billing_payments without voucher_id
    const pmtRes = await client.query(
      `SELECT bp.*, bi.invoice_number
       FROM billing_payments bp
       LEFT JOIN billing_invoice bi ON bp.invoice_id = bi.id
       WHERE bp.hospital_id = $1 AND bp.voucher_id IS NULL
       ORDER BY bp.id ASC`,
      [hospitalId]
    );

    for (const pmt of pmtRes.rows) {
      await postPatientPaymentVoucher(client, {
        hospitalId,
        paymentId: pmt.id,
        invoiceNumber: pmt.invoice_number,
        patientId: pmt.patient_id,
        amount: pmt.amount,
        paymentMode: pmt.payment_mode,
        bankAccountId: pmt.bank_account_id,
        paymentReference: pmt.payment_reference,
        paymentDate: pmt.received_at,
        createdBy: empId,
      });
      syncedPayments++;
    }

    // 3. Sync existing GRNs without voucher_id
    const grnRes = await client.query(
      `SELECT g.*,
         (SELECT COALESCE(SUM(gi.quantity * gi.unit_price), 0) FROM grn_items gi WHERE gi.grn_id = g.id) AS calc_total
       FROM grn g
       WHERE g.hospital_id = $1 AND g.voucher_id IS NULL
       ORDER BY g.created_at ASC`,
      [hospitalId]
    );

    for (const g of grnRes.rows) {
      if (Number(g.calc_total) > 0) {
        await postGRNPurchaseVoucher(client, {
          hospitalId,
          grnId: g.id,
          vendorId: g.vendor_id,
          invoiceNumber: g.invoice_number,
          invoiceDate: g.invoice_date,
          grnDate: g.grn_date,
          totalAmount: g.calc_total,
          createdBy: empId,
        });
        syncedGrns++;
      }
    }

    await client.query("COMMIT");
    return res.status(200).json({
      success: true,
      message: `Synchronized existing hospital records into double-entry vouchers`,
      data: {
        synced_invoices: syncedInvoices,
        synced_payments: syncedPayments,
        synced_grns: syncedGrns,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error syncing existing HIMS transactions:", error);
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};
