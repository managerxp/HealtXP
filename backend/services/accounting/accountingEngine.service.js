import pool from "../../config/database.js";

const VOUCHER_PREFIX_MAP = {
  RECEIPT: "REC",
  PAYMENT: "PMT",
  CONTRA: "CNT",
  JOURNAL: "JRN",
  PURCHASE: "PUR",
  SALES: "SAL",
  DEBIT_NOTE: "DRN",
  CREDIT_NOTE: "CRN",
};

/**
 * Helper: Safely round currency amounts to 2 decimal places
 */
export const round2 = (num) => {
  const n = Number(num || 0);
  return Math.round((n + Number.EPSILON) * 100) / 100;
};

/**
 * Ensures structural Chart of Accounts groups and system ledgers (with 0.00 balance)
 * exist for a hospital. Does NOT insert any dummy financial balances or fake business data.
 */
export const ensureHospitalChartOfAccounts = async (hospitalId, client = pool) => {
  const hospId = parseInt(hospitalId, 10);
  if (!hospId) throw new Error("Valid hospital_id is required for Chart of Accounts");

  // 1. Ensure default structural period (current fiscal year) exists if none created yet
  const periodCheck = await client.query(
    `SELECT period_id FROM accounting_periods WHERE hospital_id = $1 LIMIT 1`,
    [hospId]
  );
  if (periodCheck.rows.length === 0) {
    const now = new Date();
    const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const fyName = `FY ${year}-${String(year + 1).slice(-2)}`;
    await client.query(
      `INSERT INTO accounting_periods (hospital_id, period_name, start_date, end_date, is_closed, is_locked)
       VALUES ($1, $2, $3, $4, false, false)
       ON CONFLICT (hospital_id, period_name) DO NOTHING`,
      [hospId, fyName, `${year}-04-01`, `${year + 1}-03-31`]
    );
  }

  // 2. Define structural COA groups
  const topGroups = [
    { code: "AST_CURR", name: "Current Assets", category: "ASSET", nature: "DEBIT" },
    { code: "AST_FIXED", name: "Fixed Assets", category: "ASSET", nature: "DEBIT" },
    { code: "LIAB_CURR", name: "Current Liabilities", category: "LIABILITY", nature: "CREDIT" },
    { code: "LIAB_LOAN", name: "Loans & Borrowings", category: "LIABILITY", nature: "CREDIT" },
    { code: "EQ_CAP", name: "Capital & Equity", category: "EQUITY", nature: "CREDIT" },
    { code: "INC_HOSP", name: "Hospital Operating Revenue", category: "INCOME", nature: "CREDIT" },
    { code: "EXP_DIR", name: "Direct Medical Expenses", category: "EXPENSE", nature: "DEBIT" },
    { code: "EXP_OP", name: "Indirect & Operating Expenses", category: "EXPENSE", nature: "DEBIT" },
  ];

  const groupMap = {};
  for (const g of topGroups) {
    const res = await client.query(
      `INSERT INTO accounting_chart_of_accounts (hospital_id, group_name, group_code, category, nature, is_system)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (hospital_id, group_code) DO UPDATE SET group_name = EXCLUDED.group_name
       RETURNING group_id`,
      [hospId, g.name, g.code, g.category, g.nature]
    );
    groupMap[g.code] = res.rows[0].group_id;
  }

  const subGroups = [
    { code: "AST_CASH", name: "Cash-in-Hand", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },
    { code: "AST_BANK", name: "Bank Accounts", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },
    { code: "AST_RECV", name: "Patient Receivables (Debtors)", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },
    { code: "AST_INV", name: "Inventory & Stock", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },
    { code: "AST_ADV_SUP", name: "Supplier Advances", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },
    { code: "AST_GST_IN", name: "GST Input Tax Credit", parent: "AST_CURR", category: "ASSET", nature: "DEBIT" },

    { code: "LIAB_PAY", name: "Supplier Payables (Creditors)", parent: "LIAB_CURR", category: "LIABILITY", nature: "CREDIT" },
    { code: "LIAB_ADV_PAT", name: "Patient Advances", parent: "LIAB_CURR", category: "LIABILITY", nature: "CREDIT" },
    { code: "LIAB_GST_OUT", name: "GST Output Payable", parent: "LIAB_CURR", category: "LIABILITY", nature: "CREDIT" },
    { code: "LIAB_TDS", name: "TDS & Statutory Payables", parent: "LIAB_CURR", category: "LIABILITY", nature: "CREDIT" },
    { code: "LIAB_EXP_OUT", name: "Outstanding Expenses & Salaries", parent: "LIAB_CURR", category: "LIABILITY", nature: "CREDIT" },

    { code: "EQ_RET", name: "Retained Earnings & Reserves", parent: "EQ_CAP", category: "EQUITY", nature: "CREDIT" },
    { code: "EQ_OPEN", name: "Opening Balance Equity", parent: "EQ_CAP", category: "EQUITY", nature: "CREDIT" },

    { code: "INC_CONS", name: "Consultation Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },
    { code: "INC_LAB", name: "Laboratory Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },
    { code: "INC_PHARM", name: "Pharmacy Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },
    { code: "INC_PROC", name: "Procedure & Surgery Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },
    { code: "INC_IPD", name: "IPD & Accommodation Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },
    { code: "INC_OTHER", name: "Other Hospital Income", parent: "INC_HOSP", category: "INCOME", nature: "CREDIT" },

    { code: "EXP_SAL", name: "Salary & Staff Expenses", parent: "EXP_OP", category: "EXPENSE", nature: "DEBIT" },
    { code: "EXP_UTIL", name: "Rent, Electricity & Utilities", parent: "EXP_OP", category: "EXPENSE", nature: "DEBIT" },
    { code: "EXP_DISC", name: "Discounts & Concessions Allowed", parent: "EXP_OP", category: "EXPENSE", nature: "DEBIT" },
    { code: "EXP_ADMIN", name: "Administrative & Maintenance", parent: "EXP_OP", category: "EXPENSE", nature: "DEBIT" },
  ];

  for (const sg of subGroups) {
    const res = await client.query(
      `INSERT INTO accounting_chart_of_accounts (hospital_id, parent_group_id, group_name, group_code, category, nature, is_system)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       ON CONFLICT (hospital_id, group_code) DO UPDATE SET group_name = EXCLUDED.group_name, parent_group_id = EXCLUDED.parent_group_id
       RETURNING group_id`,
      [hospId, groupMap[sg.parent], sg.name, sg.code, sg.category, sg.nature]
    );
    groupMap[sg.code] = res.rows[0].group_id;
  }

  // 3. Structural system ledgers (zero balance until actual transactions or user opening balances)
  const systemLedgers = [
    { code: "CASH_IN_HAND", name: "Cash in Hand", group: "AST_CASH", category: "ASSET", partyType: "CASH" },
    { code: "PATIENT_RECEIVABLES", name: "Patient Receivables", group: "AST_RECV", category: "ASSET", partyType: "PATIENT" },
    { code: "INVENTORY_ASSET", name: "Hospital Inventory & Stock", group: "AST_INV", category: "ASSET", partyType: "SYSTEM" },
    { code: "SUPPLIER_ADVANCES", name: "Supplier Advances", group: "AST_ADV_SUP", category: "ASSET", partyType: "SYSTEM" },
    { code: "GST_INPUT", name: "GST Input Tax Credit", group: "AST_GST_IN", category: "ASSET", partyType: "TAX" },

    { code: "PATIENT_ADVANCES", name: "Patient Advance Deposits", group: "LIAB_ADV_PAT", category: "LIABILITY", partyType: "SYSTEM" },
    { code: "GST_OUTPUT", name: "GST Output Payable", group: "LIAB_GST_OUT", category: "LIABILITY", partyType: "TAX" },
    { code: "TDS_PAYABLE", name: "TDS Payable", group: "LIAB_TDS", category: "LIABILITY", partyType: "TAX" },
    { code: "OUTSTANDING_EXPENSES", name: "Outstanding Expenses", group: "LIAB_EXP_OUT", category: "LIABILITY", partyType: "SYSTEM" },

    { code: "CAPITAL_ACCOUNT", name: "Hospital Capital Account", group: "EQ_CAP", category: "EQUITY", partyType: "SYSTEM" },
    { code: "RETAINED_EARNINGS", name: "Retained Earnings", group: "EQ_RET", category: "EQUITY", partyType: "SYSTEM" },
    { code: "OPENING_BAL_EQUITY", name: "Opening Balance Equity", group: "EQ_OPEN", category: "EQUITY", partyType: "SYSTEM" },

    { code: "INCOME_CONSULTATION", name: "Consultation Revenue", group: "INC_CONS", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_LAB", name: "Laboratory Revenue", group: "INC_LAB", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_PHARMACY", name: "Pharmacy Sales Revenue", group: "INC_PHARM", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_PROCEDURE", name: "Procedure & Surgery Revenue", group: "INC_PROC", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_IPD", name: "IPD & Bed Revenue", group: "INC_IPD", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_OTHER", name: "Other Hospital Revenue", group: "INC_OTHER", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_AMBULANCE", name: "Ambulance Revenue", group: "INC_OTHER", category: "INCOME", partyType: "SYSTEM" },
    { code: "INCOME_CANTEEN", name: "Canteen Sales", group: "INC_OTHER", category: "INCOME", partyType: "SYSTEM" },

    { code: "EXP_CONSUMABLES", name: "Medical Consumables & Purchases", group: "EXP_DIR", category: "EXPENSE", partyType: "SYSTEM" },
    { code: "EXP_DISCOUNT", name: "Discounts & Concessions Allowed", group: "EXP_DISC", category: "EXPENSE", partyType: "SYSTEM" },
    { code: "EXP_SALARIES", name: "Salary & Wages Expense", group: "EXP_SAL", category: "EXPENSE", partyType: "SYSTEM" },
    { code: "EXP_RENT", name: "Rent & Facilities Expense", group: "EXP_UTIL", category: "EXPENSE", partyType: "SYSTEM" },
    { code: "EXP_ELECTRICITY", name: "Electricity & Utilities Expense", group: "EXP_UTIL", category: "EXPENSE", partyType: "SYSTEM" },
    { code: "EXP_ADMIN", name: "Administrative & Maintenance Expense", group: "EXP_ADMIN", category: "EXPENSE", partyType: "SYSTEM" },
  ];

  for (const sl of systemLedgers) {
    await client.query(
      `INSERT INTO accounting_ledgers (hospital_id, group_id, ledger_name, ledger_code, category, party_type, is_system, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true, true)
       ON CONFLICT (hospital_id, ledger_code) DO NOTHING`,
      [hospId, groupMap[sl.group], sl.name, sl.code, sl.category, sl.partyType]
    );
  }

  return groupMap;
};

/**
 * Gets a system ledger ID by its code, auto-initializing COA if missing.
 */
export const getSystemLedgerId = async (hospitalId, ledgerCode, client = pool) => {
  let res = await client.query(
    `SELECT ledger_id FROM accounting_ledgers WHERE hospital_id = $1 AND ledger_code = $2`,
    [hospitalId, ledgerCode]
  );
  if (res.rows.length === 0) {
    await ensureHospitalChartOfAccounts(hospitalId, client);
    res = await client.query(
      `SELECT ledger_id FROM accounting_ledgers WHERE hospital_id = $1 AND ledger_code = $2`,
      [hospitalId, ledgerCode]
    );
  }
  if (res.rows.length === 0) {
    throw new Error(`Accounting system ledger ${ledgerCode} not found for hospital ${hospitalId}`);
  }
  return res.rows[0].ledger_id;
};

/**
 * Gets or creates an individual Vendor Payable ledger tied to vendor_master.
 */
export const getOrCreateVendorLedger = async (hospitalId, vendorId, client = pool) => {
  const existing = await client.query(
    `SELECT ledger_id, ledger_name, ledger_code FROM accounting_ledgers
     WHERE hospital_id = $1 AND party_type = 'VENDOR' AND party_id = $2`,
    [hospitalId, vendorId]
  );
  if (existing.rows.length > 0) return existing.rows[0];

  const groupMap = await ensureHospitalChartOfAccounts(hospitalId, client);
  const vendorRes = await client.query(
    `SELECT vendor_id, vendor_name, company_name, vendor_code FROM vendor_master WHERE vendor_id = $1`,
    [vendorId]
  );
  if (vendorRes.rows.length === 0) {
    throw new Error(`Vendor #${vendorId} not found`);
  }
  const v = vendorRes.rows[0];
  const ledgerName = `${v.vendor_name || v.company_name} (Payable)`;
  const ledgerCode = `VENDOR_${v.vendor_id}`;

  const created = await client.query(
    `INSERT INTO accounting_ledgers (hospital_id, group_id, ledger_name, ledger_code, category, party_type, party_id, is_system, is_active)
     VALUES ($1, $2, $3, $4, 'LIABILITY', 'VENDOR', $5, false, true)
     ON CONFLICT (hospital_id, ledger_code) DO UPDATE SET ledger_name = EXCLUDED.ledger_name
     RETURNING ledger_id, ledger_name, ledger_code`,
    [hospitalId, groupMap["LIAB_PAY"], ledgerName, ledgerCode, vendorId]
  );
  return created.rows[0];
};

/**
 * Resolves the Bank Account Ledger ID when a bank account is selected,
 * or falls back to Cash in Hand / default Bank if payment_mode is non-cash.
 */
export const resolvePaymentCollectionLedger = async (hospitalId, paymentMode, bankAccountId, client = pool) => {
  const mode = String(paymentMode || "").trim().toUpperCase();
  if (mode === "CASH") {
    return await getSystemLedgerId(hospitalId, "CASH_IN_HAND", client);
  }

  if (bankAccountId) {
    const bankRes = await client.query(
      `SELECT ledger_id FROM accounting_bank_accounts WHERE bank_account_id = $1 AND hospital_id = $2 AND is_active = true`,
      [bankAccountId, hospitalId]
    );
    if (bankRes.rows.length > 0) return bankRes.rows[0].ledger_id;
  }

  // Fallback to default bank account if configured
  const defaultBank = await client.query(
    `SELECT ledger_id FROM accounting_bank_accounts
     WHERE hospital_id = $1 AND is_active = true
     ORDER BY is_default DESC, bank_account_id ASC LIMIT 1`,
    [hospitalId]
  );
  if (defaultBank.rows.length > 0) return defaultBank.rows[0].ledger_id;

  // If no bank account master has been created yet, create a suspense/undeposited bank clearing ledger or fail safely
  const groupMap = await ensureHospitalChartOfAccounts(hospitalId, client);
  const clearing = await client.query(
    `INSERT INTO accounting_ledgers (hospital_id, group_id, ledger_name, ledger_code, category, party_type, is_system, is_active)
     VALUES ($1, $2, 'Bank Clearing / Unassigned Bank', 'BANK_CLEARING', 'ASSET', 'BANK', true, true)
     ON CONFLICT (hospital_id, ledger_code) DO UPDATE SET ledger_name = EXCLUDED.ledger_name
     RETURNING ledger_id`,
    [hospitalId, groupMap["AST_BANK"]]
  );
  return clearing.rows[0].ledger_id;
};

/**
 * Generates concurrency-safe sequential voucher numbers.
 */
export const generateVoucherNumber = async (hospitalId, voucherType, voucherDate, client = pool) => {
  const prefixBase = VOUCHER_PREFIX_MAP[voucherType] || "VCH";
  const d = voucherDate ? new Date(voucherDate) : new Date();
  const yyyymm = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;

  await client.query(
    `INSERT INTO accounting_voucher_sequences (hospital_id, voucher_type, prefix, current_seq, padding)
     VALUES ($1, $2, $3, 0, 4)
     ON CONFLICT (hospital_id, voucher_type) DO NOTHING`,
    [hospitalId, voucherType, prefixBase]
  );

  const seqRes = await client.query(
    `UPDATE accounting_voucher_sequences
     SET current_seq = current_seq + 1
     WHERE hospital_id = $1 AND voucher_type = $2
     RETURNING prefix, current_seq, padding`,
    [hospitalId, voucherType]
  );

  const { prefix, current_seq, padding } = seqRes.rows[0];
  return `${prefix}-${yyyymm}-${String(current_seq).padStart(padding, "0")}`;
};

/**
 * Validates that voucher_date is not inside a closed/locked financial period.
 */
export const validateAccountingPeriod = async (hospitalId, voucherDate, client = pool) => {
  const res = await client.query(
    `SELECT period_id, period_name, is_closed, is_locked
     FROM accounting_periods
     WHERE hospital_id = $1 AND $2::date BETWEEN start_date AND end_date
     LIMIT 1`,
    [hospitalId, voucherDate]
  );
  if (res.rows.length > 0) {
    const p = res.rows[0];
    if (p.is_closed || p.is_locked) {
      throw new Error(`Financial period "${p.period_name}" is closed/locked. Entries cannot be posted for ${voucherDate}.`);
    }
    return p.period_id;
  }
  return null;
};

/**
 * Core Double-Entry Posting Engine.
 * Enforces:
 * - Total Debits === Total Credits
 * - Idempotent source tracking
 * - Financial period validation
 * - Complete audit logging
 */
export const postVoucher = async (
  {
    hospitalId,
    voucherType,
    voucherDate,
    referenceNumber = null,
    referenceDate = null,
    narration = "",
    sourceModule = "MANUAL",
    sourceTable = null,
    sourceId = null,
    entries = [],
    status = "POSTED",
    createdBy = null,
  },
  externalClient = null
) => {
  const ownClient = !externalClient;
  const client = externalClient || (await pool.connect());

  try {
    if (ownClient) await client.query("BEGIN");

    const hospId = parseInt(hospitalId, 10);
    if (!hospId) throw new Error("hospitalId is required");
    if (!entries || entries.length < 2) {
      throw new Error("Double-entry voucher requires at least 2 entries (Debit and Credit)");
    }

    // Check idempotency for automated source vouchers
    if (sourceModule !== "MANUAL" && sourceTable && sourceId !== null && sourceId !== undefined) {
      const existing = await client.query(
        `SELECT * FROM accounting_vouchers
         WHERE hospital_id = $1 AND source_module = $2 AND source_table = $3 AND source_id = $4 AND status != 'CANCELLED'`,
        [hospId, sourceModule, sourceTable, String(sourceId)]
      );
      if (existing.rows.length > 0) {
        if (ownClient) await client.query("COMMIT");
        return existing.rows[0];
      }
    }

    let totalDebit = 0;
    let totalCredit = 0;

    for (const e of entries) {
      const amt = round2(e.amount);
      if (amt <= 0) throw new Error("Voucher entry amount must be strictly positive");
      if (!e.ledger_id) throw new Error("Every voucher line must specify a valid ledger_id");
      if (e.entry_type === "DEBIT") totalDebit = round2(totalDebit + amt);
      else if (e.entry_type === "CREDIT") totalCredit = round2(totalCredit + amt);
      else throw new Error(`Invalid entry_type: ${e.entry_type}`);
    }

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new Error(
        `Unbalanced voucher: Total Debit (${totalDebit.toFixed(2)}) does not equal Total Credit (${totalCredit.toFixed(2)})`
      );
    }

    const vDate = voucherDate || new Date().toISOString().split("T")[0];
    const periodId = await validateAccountingPeriod(hospId, vDate, client);
    const voucherNumber = await generateVoucherNumber(hospId, voucherType, vDate, client);

    const voucherRes = await client.query(
      `INSERT INTO accounting_vouchers (
         hospital_id, period_id, voucher_number, voucher_type, voucher_date,
         reference_number, reference_date, narration, source_module, source_table, source_id,
         total_debit, total_credit, status, created_by, approved_by, approved_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
       RETURNING *`,
      [
        hospId,
        periodId,
        voucherNumber,
        voucherType,
        vDate,
        referenceNumber,
        referenceDate,
        narration,
        sourceModule,
        sourceTable,
        sourceId !== null && sourceId !== undefined ? String(sourceId) : null,
        totalDebit,
        totalCredit,
        status,
        createdBy,
        status === "POSTED" ? createdBy : null,
        status === "POSTED" ? new Date() : null,
      ]
    );
    const voucher = voucherRes.rows[0];

    for (const e of entries) {
      await client.query(
        `INSERT INTO accounting_voucher_entries (
           hospital_id, voucher_id, ledger_id, entry_type, amount, party_type, party_id, line_narration
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          hospId,
          voucher.voucher_id,
          e.ledger_id,
          e.entry_type,
          round2(e.amount),
          e.party_type || null,
          e.party_id || null,
          e.line_narration || narration,
        ]
      );
    }

    await client.query(
      `INSERT INTO accounting_audit_log (hospital_id, entity_type, entity_id, action, new_values, performed_by)
       VALUES ($1, 'VOUCHER', $2, $3, $4, $5)`,
      [hospId, String(voucher.voucher_id), status === "POSTED" ? "POST" : "DRAFT", JSON.stringify(voucher), createdBy]
    );

    if (ownClient) await client.query("COMMIT");
    return voucher;
  } catch (err) {
    if (ownClient) await client.query("ROLLBACK");
    throw err;
  } finally {
    if (ownClient) client.release();
  }
};

/**
 * Reverses a posted voucher by creating an inverse reversal voucher (Audit-safe, never deletes posted records).
 */
export const reverseVoucher = async ({ hospitalId, voucherId, reversalDate, reason, reversedBy }, externalClient = null) => {
  const ownClient = !externalClient;
  const client = externalClient || (await pool.connect());

  try {
    if (ownClient) await client.query("BEGIN");

    const origRes = await client.query(
      `SELECT * FROM accounting_vouchers WHERE voucher_id = $1 AND hospital_id = $2`,
      [voucherId, hospitalId]
    );
    if (origRes.rows.length === 0) throw new Error("Voucher not found");
    const orig = origRes.rows[0];

    if (orig.status !== "POSTED") {
      throw new Error(`Only POSTED vouchers can be reversed (current status: ${orig.status})`);
    }

    const entriesRes = await client.query(
      `SELECT * FROM accounting_voucher_entries WHERE voucher_id = $1`,
      [voucherId]
    );

    const reversedEntries = entriesRes.rows.map((e) => ({
      ledger_id: e.ledger_id,
      entry_type: e.entry_type === "DEBIT" ? "CREDIT" : "DEBIT",
      amount: e.amount,
      party_type: e.party_type,
      party_id: e.party_id,
      line_narration: `Reversal of ${orig.voucher_number}: ${reason || "Audit Reversal"}`,
    }));

    const reversalVoucherType =
      orig.voucher_type === "SALES"
        ? "CREDIT_NOTE"
        : orig.voucher_type === "PURCHASE"
        ? "DEBIT_NOTE"
        : "JOURNAL";

    const revVoucher = await postVoucher(
      {
        hospitalId,
        voucherType: reversalVoucherType,
        voucherDate: reversalDate || new Date().toISOString().split("T")[0],
        referenceNumber: orig.voucher_number,
        narration: `Reversal of ${orig.voucher_number} (${orig.voucher_type}). Reason: ${reason || "Manual Reversal"}`,
        sourceModule: "MANUAL",
        entries: reversedEntries,
        status: "POSTED",
        createdBy: reversedBy,
      },
      client
    );

    await client.query(
      `UPDATE accounting_vouchers SET status = 'REVERSED', reversed_voucher_id = $1, updated_at = NOW() WHERE voucher_id = $2`,
      [revVoucher.voucher_id, voucherId]
    );

    await client.query(
      `INSERT INTO accounting_audit_log (hospital_id, entity_type, entity_id, action, old_values, new_values, performed_by)
       VALUES ($1, 'VOUCHER', $2, 'REVERSE', $3, $4, $5)`,
      [hospitalId, String(voucherId), JSON.stringify(orig), JSON.stringify(revVoucher), reversedBy]
    );

    if (ownClient) await client.query("COMMIT");
    return revVoucher;
  } catch (err) {
    if (ownClient) await client.query("ROLLBACK");
    throw err;
  } finally {
    if (ownClient) client.release();
  }
};

/**
 * Maps an HIMS service_type string to the appropriate Hospital Income Ledger Code.
 */
const mapServiceTypeToIncomeCode = (serviceType) => {
  const st = String(serviceType || "").toLowerCase();
  if (st.includes("consult")) return "INCOME_CONSULTATION";
  if (st.includes("lab") || st.includes("investigat")) return "INCOME_LAB";
  if (st.includes("pharm") || st.includes("med") || st.includes("drug")) return "INCOME_PHARMACY";
  if (st.includes("proc") || st.includes("surg")) return "INCOME_PROCEDURE";
  if (st.includes("bed") || st.includes("ipd") || st.includes("room") || st.includes("accom")) return "INCOME_IPD";
  if (st.includes("ambulance")) return "INCOME_AMBULANCE";
  return "INCOME_OTHER";
};

/**
 * HIMS Integration Hook #1:
 * Posts Sales Voucher when a patient invoice is created in NewBill or Pharmacy.
 * Dr Patient Receivable (final_amount)
 * Dr Discount Allowed (discount_amount, if > 0)
 * Cr Relevant Department Income Ledgers (item totals)
 */
export const postPatientInvoiceVoucher = async (
  client,
  {
    hospitalId,
    invoiceId,
    invoiceNumber,
    invoiceDate,
    patientId,
    totalAmount,
    finalAmount,
    items = [],
    sourceModule = "PATIENT_BILLING",
    sourceTable = "billing_invoice",
    createdBy = null,
  }
) => {
  const gross = round2(totalAmount);
  const net = round2(finalAmount !== undefined && finalAmount !== null ? finalAmount : totalAmount);
  const discount = round2(Math.max(0, gross - net));

  if (net <= 0 && gross <= 0) return null;

  await ensureHospitalChartOfAccounts(hospitalId, client);
  const receivableLedgerId = await getSystemLedgerId(hospitalId, "PATIENT_RECEIVABLES", client);

  const entries = [];
  if (net > 0) {
    entries.push({
      ledger_id: receivableLedgerId,
      entry_type: "DEBIT",
      amount: net,
      party_type: "PATIENT",
      party_id: patientId,
      line_narration: `Patient Billing Receivable - ${invoiceNumber}`,
    });
  }

  if (discount > 0) {
    const discountLedgerId = await getSystemLedgerId(hospitalId, "EXP_DISCOUNT", client);
    entries.push({
      ledger_id: discountLedgerId,
      entry_type: "DEBIT",
      amount: discount,
      line_narration: `Discount allowed on Invoice ${invoiceNumber}`,
    });
  }

  // Group revenue by service type
  const incomeBuckets = {};
  let allocatedRevenue = 0;

  for (const item of items) {
    const amt = round2(item.total_price || item.total_amount || Number(item.quantity || 1) * Number(item.unit_price || 0));
    if (amt <= 0) continue;
    const code = mapServiceTypeToIncomeCode(item.service_type || item.service_name);
    incomeBuckets[code] = round2((incomeBuckets[code] || 0) + amt);
    allocatedRevenue = round2(allocatedRevenue + amt);
  }

  // Handle bed charges or difference between gross and itemized revenue
  const unallocated = round2(gross - allocatedRevenue);
  if (unallocated > 0.01) {
    incomeBuckets["INCOME_OTHER"] = round2((incomeBuckets["INCOME_OTHER"] || 0) + unallocated);
  } else if (unallocated < -0.01 && Object.keys(incomeBuckets).length > 0) {
    // Adjust if gross was smaller than item sum (safety balance)
    const firstKey = Object.keys(incomeBuckets)[0];
    incomeBuckets[firstKey] = round2(Math.max(0, incomeBuckets[firstKey] + unallocated));
  }

  if (Object.keys(incomeBuckets).length === 0 && gross > 0) {
    incomeBuckets["INCOME_OTHER"] = gross;
  }

  for (const [code, amt] of Object.entries(incomeBuckets)) {
    if (amt > 0) {
      const incLedgerId = await getSystemLedgerId(hospitalId, code, client);
      entries.push({
        ledger_id: incLedgerId,
        entry_type: "CREDIT",
        amount: amt,
        line_narration: `Revenue recognition - ${invoiceNumber}`,
      });
    }
  }

  // Exact balance adjustment for rounding edge-cases
  const sumDr = round2(entries.filter((e) => e.entry_type === "DEBIT").reduce((s, e) => s + e.amount, 0));
  const sumCr = round2(entries.filter((e) => e.entry_type === "CREDIT").reduce((s, e) => s + e.amount, 0));
  if (Math.abs(sumDr - sumCr) > 0 && Math.abs(sumDr - sumCr) <= 1.0) {
    const firstCr = entries.find((e) => e.entry_type === "CREDIT");
    if (firstCr) firstCr.amount = round2(firstCr.amount + (sumDr - sumCr));
  }

  const voucher = await postVoucher(
    {
      hospitalId,
      voucherType: "SALES",
      voucherDate: invoiceDate ? new Date(invoiceDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      referenceNumber: invoiceNumber,
      narration: `Sales Voucher generated for Patient Invoice ${invoiceNumber}`,
      sourceModule,
      sourceTable,
      sourceId: invoiceId,
      entries,
      status: "POSTED",
      createdBy,
    },
    client
  );

  if (sourceTable === "billing_invoice" && voucher?.voucher_id) {
    await client.query(`UPDATE billing_invoice SET voucher_id = $1 WHERE id = $2`, [voucher.voucher_id, invoiceId]);
  }

  return voucher;
};

/**
 * HIMS Integration Hook #2:
 * Posts Receipt Voucher when patient payment is collected.
 * Dr Cash in Hand OR Selected Bank Ledger
 * Cr Patient Receivable (or Patient Advance if advance payment)
 */
export const postPatientPaymentVoucher = async (
  client,
  {
    hospitalId,
    paymentId,
    invoiceNumber = null,
    patientId,
    amount,
    paymentMode,
    bankAccountId = null,
    paymentReference = null,
    paymentDate = null,
    isAdvance = false,
    sourceModule = "PATIENT_PAYMENT",
    sourceTable = "billing_payments",
    createdBy = null,
  }
) => {
  const amt = round2(amount);
  if (amt <= 0) return null;

  await ensureHospitalChartOfAccounts(hospitalId, client);
  const debitLedgerId = await resolvePaymentCollectionLedger(hospitalId, paymentMode, bankAccountId, client);
  const creditLedgerId = await getSystemLedgerId(
    hospitalId,
    isAdvance ? "PATIENT_ADVANCES" : "PATIENT_RECEIVABLES",
    client
  );

  const voucher = await postVoucher(
    {
      hospitalId,
      voucherType: "RECEIPT",
      voucherDate: paymentDate ? new Date(paymentDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      referenceNumber: paymentReference || invoiceNumber || `PMT-${paymentId}`,
      narration: isAdvance
        ? `Advance receipt from Patient #${patientId} via ${paymentMode}`
        : `Payment received via ${paymentMode}${invoiceNumber ? ` for Invoice ${invoiceNumber}` : ""}`,
      sourceModule,
      sourceTable,
      sourceId: paymentId,
      entries: [
        {
          ledger_id: debitLedgerId,
          entry_type: "DEBIT",
          amount: amt,
          line_narration: `Collection (${paymentMode}) ${paymentReference ? `Ref: ${paymentReference}` : ""}`,
        },
        {
          ledger_id: creditLedgerId,
          entry_type: "CREDIT",
          amount: amt,
          party_type: "PATIENT",
          party_id: patientId,
          line_narration: isAdvance ? `Patient Advance Deposit` : `Settled Patient Receivable ${invoiceNumber || ""}`,
        },
      ],
      status: "POSTED",
      createdBy,
    },
    client
  );

  if (sourceTable === "billing_payments" && voucher?.voucher_id) {
    await client.query(`UPDATE billing_payments SET voucher_id = $1 WHERE id = $2`, [voucher.voucher_id, paymentId]);
  }

  return voucher;
};

/**
 * HIMS Integration Hook #3:
 * Posts Purchase Voucher when a GRN is created (credit purchase recognition).
 * Dr Hospital Inventory & Stock
 * Cr Vendor Payable Ledger
 */
export const postGRNPurchaseVoucher = async (
  client,
  { hospitalId, grnId, vendorId, invoiceNumber, invoiceDate, grnDate, totalAmount, taxAmount = 0, createdBy = null }
) => {
  const gross = round2(totalAmount);
  const tax = round2(taxAmount);
  const net = round2(gross + tax);
  if (net <= 0) return null;

  await ensureHospitalChartOfAccounts(hospitalId, client);
  const inventoryLedgerId = await getSystemLedgerId(hospitalId, "INVENTORY_ASSET", client);
  const vendorLedger = await getOrCreateVendorLedger(hospitalId, vendorId, client);

  const entries = [
    {
      ledger_id: inventoryLedgerId,
      entry_type: "DEBIT",
      amount: gross,
      line_narration: `Inventory received under ${grnId} (Inv: ${invoiceNumber})`,
    },
  ];

  if (tax > 0) {
    const gstInputLedgerId = await getSystemLedgerId(hospitalId, "GST_INPUT", client);
    entries.push({
      ledger_id: gstInputLedgerId,
      entry_type: "DEBIT",
      amount: tax,
      line_narration: `Input GST on GRN ${grnId} (Inv: ${invoiceNumber})`,
    });
  }

  entries.push({
    ledger_id: vendorLedger.ledger_id,
    entry_type: "CREDIT",
    amount: net,
    party_type: "VENDOR",
    party_id: vendorId,
    line_narration: `Payable to ${vendorLedger.ledger_name} for Inv: ${invoiceNumber}`,
  });

  const voucher = await postVoucher(
    {
      hospitalId,
      voucherType: "PURCHASE",
      voucherDate: grnDate ? new Date(grnDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      referenceNumber: invoiceNumber,
      referenceDate: invoiceDate ? new Date(invoiceDate).toISOString().split("T")[0] : null,
      narration: `Purchase Voucher for ${grnId} | Vendor Invoice: ${invoiceNumber}`,
      sourceModule: "GRN",
      sourceTable: "grn",
      sourceId: grnId,
      entries,
      status: "POSTED",
      createdBy,
    },
    client
  );

  if (voucher?.voucher_id) {
    await client.query(
      `UPDATE grn SET voucher_id = $1, total_amount = $2, tax_amount = $3, net_amount = $4, payment_status = 'UNPAID' WHERE id = $5`,
      [voucher.voucher_id, gross, tax, net, grnId]
    );
  }

  return voucher;
};

// Money taken on the spot with no patient account (canteen counter, ambulance trip paid at the desk).
export const postCounterReceipt = async (client, { hospitalId, incomeCode, amount, tax = 0, paymentMode, sourceModule, sourceTable, sourceId, narration, createdBy = null }) => {
  const total = round2(amount), gst = round2(tax);
  if (total <= 0) return null;
  await ensureHospitalChartOfAccounts(hospitalId, client);
  const entries = [
    { ledger_id: await resolvePaymentCollectionLedger(hospitalId, paymentMode, null, client), entry_type: "DEBIT", amount: total, line_narration: narration },
    { ledger_id: await getSystemLedgerId(hospitalId, incomeCode, client), entry_type: "CREDIT", amount: round2(total - gst), line_narration: narration },
  ];
  if (gst > 0) entries.push({ ledger_id: await getSystemLedgerId(hospitalId, "GST_OUTPUT", client), entry_type: "CREDIT", amount: gst, line_narration: narration });
  return postVoucher({ hospitalId, voucherType: "RECEIPT", voucherDate: new Date().toLocaleDateString("en-CA"), narration, sourceModule, sourceTable, sourceId, entries, createdBy }, client);
};
