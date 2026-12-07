import express from "express";
import { authenticateToken } from "../../middleware/authMiddleware.js";
import {
  getAccountingDashboard,
  getChartOfAccounts,
  createCOAGroup,
  createLedger,
  getBankAccounts,
  createBankAccount,
  getOpeningBalances,
  saveOpeningBalances,
  createVoucherHandler,
  getVouchersDayBook,
  getVoucherById,
  reverseVoucherHandler,
  getLedgerStatement,
  getCashBook,
  reconcileBankEntry,
  getSupplierPayables,
  createSupplierPayment,
  getSupplierPayments,
  getPatientReceivables,
  getTrialBalance,
  getProfitAndLoss,
  getBalanceSheet,
  getCashFlowStatement,
  getPeriods,
  createPeriod,
  togglePeriodLock,
  syncExistingHimsTransactions,
} from "../../controllers/accounting/accounting.Controller.js";

const accountingRouter = express.Router();

// Protect all accounting routes with authentication
accountingRouter.use(authenticateToken);

// Dashboard
accountingRouter.get("/dashboard", getAccountingDashboard);

// Chart of Accounts & Ledgers
accountingRouter.get("/chart-of-accounts", getChartOfAccounts);
accountingRouter.post("/coa-groups", createCOAGroup);
accountingRouter.post("/ledgers", createLedger);
accountingRouter.get("/ledgers/:ledgerId/statement", getLedgerStatement);

// Multiple Bank Accounts
accountingRouter.get("/bank-accounts", getBankAccounts);
accountingRouter.post("/bank-accounts", createBankAccount);

// Opening Balances
accountingRouter.get("/opening-balances", getOpeningBalances);
accountingRouter.post("/opening-balances", saveOpeningBalances);

// Vouchers & Day Book
accountingRouter.post("/vouchers", createVoucherHandler);
accountingRouter.get("/vouchers", getVouchersDayBook);
accountingRouter.get("/vouchers/:id", getVoucherById);
accountingRouter.post("/vouchers/:id/reverse", reverseVoucherHandler);

// Cash & Bank Books & Reconciliation
accountingRouter.get("/cash-book", getCashBook);
accountingRouter.post("/bank-reconciliation/reconcile", reconcileBankEntry);

// Payables & Receivables
accountingRouter.get("/supplier-payables", getSupplierPayables);
accountingRouter.get("/supplier-payments", getSupplierPayments);
accountingRouter.post("/supplier-payments", createSupplierPayment);
accountingRouter.get("/patient-receivables", getPatientReceivables);

// Financial Reports
accountingRouter.get("/reports/trial-balance", getTrialBalance);
accountingRouter.get("/reports/profit-and-loss", getProfitAndLoss);
accountingRouter.get("/reports/balance-sheet", getBalanceSheet);
accountingRouter.get("/reports/cash-flow", getCashFlowStatement);

// Financial Periods
accountingRouter.get("/periods", getPeriods);
accountingRouter.post("/periods", createPeriod);
accountingRouter.patch("/periods/:id/lock", togglePeriodLock);

// Real HIMS Transactions Sync
accountingRouter.post("/sync-existing", syncExistingHimsTransactions);

export default accountingRouter;
