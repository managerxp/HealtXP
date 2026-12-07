import pool from "../config/database.js";

// Get all dashboard statistics
export const getDashboardStats = async (req, res) => {
  const client = await pool.connect();

  try {
    // 1. Total Patients
    const patientsQuery = `SELECT COUNT(*) as total FROM patients`;
    const patientsResult = await client.query(patientsQuery);
    const totalPatients = parseInt(patientsResult.rows[0].total);

    // 2. Total Employees
    const employeesQuery = `SELECT COUNT(*) as total FROM employees`;
    const employeesResult = await client.query(employeesQuery);
    const totalEmployees = parseInt(employeesResult.rows[0].total);

    // 3. Total Admissions
    const admissionsQuery = `SELECT COUNT(*) as total FROM admissions`;
    const admissionsResult = await client.query(admissionsQuery);
    const totalAdmissions = parseInt(admissionsResult.rows[0].total);

    // 4. Today's Admissions
    const todayAdmissionsQuery = `
      SELECT COUNT(*) as total FROM admissions 
      WHERE DATE(admission_time) = CURRENT_DATE
    `;
    const todayAdmissionsResult = await client.query(todayAdmissionsQuery);
    const todayAdmissions = parseInt(todayAdmissionsResult.rows[0].total);

    // 5. Total OPD Visits
    const opdVisitsQuery = `SELECT COUNT(*) as total FROM opd_visits`;
    const opdVisitsResult = await client.query(opdVisitsQuery);
    const totalOpdVisits = parseInt(opdVisitsResult.rows[0].total);

    // 6. Today's OPD Visits
    const todayOpdVisitsQuery = `
      SELECT COUNT(*) as total FROM opd_visits 
      WHERE DATE(visit_date) = CURRENT_DATE
    `;
    const todayOpdVisitsResult = await client.query(todayOpdVisitsQuery);
    const todayOpdVisits = parseInt(todayOpdVisitsResult.rows[0].total);

    // 7. Total Beds
    const bedsQuery = `SELECT COUNT(*) as total FROM beds`;
    const bedsResult = await client.query(bedsQuery);
    const totalBeds = parseInt(bedsResult.rows[0].total);

    // 8. Total Occupied Beds
    const occupiedBedsQuery = `
      SELECT COUNT(*) as total FROM beds 
      WHERE status = 'Occupied'
    `;
    const occupiedBedsResult = await client.query(occupiedBedsQuery);
    const occupiedBeds = parseInt(occupiedBedsResult.rows[0].total);

    // 9. Total Accounts/Transactions
    const accountsQuery = `SELECT COUNT(*) as total FROM accounts`;
    const accountsResult = await client.query(accountsQuery);
    const totalAccounts = parseInt(accountsResult.rows[0].total);

    // 10. Total Transactions Amount
    const transactionsAmountQuery = `
      SELECT COALESCE(SUM(amount), 0) as total FROM accounts
    `;
    const transactionsAmountResult = await client.query(transactionsAmountQuery);
    const totalTransactionsAmount = parseFloat(transactionsAmountResult.rows[0].total);

    // 11. Pending Bills (unpaid bills)
    const pendingBillsQuery = `
      SELECT COUNT(*) as total FROM billing 
      WHERE is_paid = false
    `;
    const pendingBillsResult = await client.query(pendingBillsQuery);
    const pendingBills = parseInt(pendingBillsResult.rows[0].total);

    // 12. Pending Bills Amount
    const pendingBillsAmountQuery = `
      SELECT COALESCE(SUM(total_amount), 0) as total FROM billing 
      WHERE is_paid = false
    `;
    const pendingBillsAmountResult = await client.query(pendingBillsAmountQuery);
    const pendingBillsAmount = parseFloat(pendingBillsAmountResult.rows[0].total);

    // Return all statistics
    res.status(200).json({
      success: true,
      message: "Dashboard statistics retrieved successfully",
      data: {
        totalPatients,
        totalEmployees,
        admissions: {
          total: totalAdmissions,
          today: todayAdmissions,
        },
        opdVisits: {
          total: totalOpdVisits,
          today: todayOpdVisits,
        },
        beds: {
          total: totalBeds,
          occupied: occupiedBeds,
          available: totalBeds - occupiedBeds,
          occupancyRate: totalBeds > 0 ? ((occupiedBeds / totalBeds) * 100).toFixed(2) : 0,
        },
        accounts: {
          totalTransactions: totalAccounts,
          totalAmount: totalTransactionsAmount,
        },
        billing: {
          pendingBills,
          pendingAmount: pendingBillsAmount,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching dashboard statistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Get total patients count
export const getTotalPatients = async (req, res) => {
  try {
    const result = await pool.query(`SELECT COUNT(*) as total FROM patients`);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching total patients:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch total patients",
      error: error.message,
    });
  }
};

// Get total employees count
export const getTotalEmployees = async (req, res) => {
  try {
    const result = await pool.query(`SELECT COUNT(*) as total FROM employees`);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching total employees:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch total employees",
      error: error.message,
    });
  }
};

// Get total admissions count
export const getTotalAdmissions = async (req, res) => {
  try {
    const result = await pool.query(`SELECT COUNT(*) as total FROM admissions`);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching total admissions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch total admissions",
      error: error.message,
    });
  }
};

// Get today's admissions count
export const getTodayAdmissions = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*) as total FROM admissions 
      WHERE DATE(admission_time) = CURRENT_DATE
    `);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching today's admissions:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch today's admissions",
      error: error.message,
    });
  }
};

// Get total OPD visits count
export const getTotalOpdVisits = async (req, res) => {
  try {
    const result = await pool.query(`SELECT COUNT(*) as total FROM opd_visits`);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching total OPD visits:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch total OPD visits",
      error: error.message,
    });
  }
};

// Get today's OPD visits count
export const getTodayOpdVisits = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT COUNT(*) as total FROM opd_visits 
      WHERE DATE(visit_date) = CURRENT_DATE
    `);
    res.status(200).json({
      success: true,
      count: parseInt(result.rows[0].total),
    });
  } catch (error) {
    console.error("Error fetching today's OPD visits:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch today's OPD visits",
      error: error.message,
    });
  }
};

// Get beds statistics
export const getBedsStats = async (req, res) => {
  const client = await pool.connect();

  try {
    const totalBedsResult = await client.query(`SELECT COUNT(*) as total FROM beds`);
    const totalBeds = parseInt(totalBedsResult.rows[0].total);

    const occupiedBedsResult = await client.query(`
      SELECT COUNT(*) as total FROM beds WHERE status = 'Occupied'
    `);
    const occupiedBeds = parseInt(occupiedBedsResult.rows[0].total);

    res.status(200).json({
      success: true,
      data: {
        totalBeds,
        occupiedBeds,
        availableBeds: totalBeds - occupiedBeds,
        occupancyRate: totalBeds > 0 ? ((occupiedBeds / totalBeds) * 100).toFixed(2) : 0,
      },
    });
  } catch (error) {
    console.error("Error fetching beds statistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch beds statistics",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Get pending bills statistics
export const getPendingBills = async (req, res) => {
  const client = await pool.connect();

  try {
    const countResult = await client.query(`
      SELECT COUNT(*) as total FROM billing WHERE is_paid = false
    `);
    const pendingBills = parseInt(countResult.rows[0].total);

    const amountResult = await client.query(`
      SELECT COALESCE(SUM(total_amount), 0) as total FROM billing WHERE is_paid = false
    `);
    const pendingAmount = parseFloat(amountResult.rows[0].total);

    res.status(200).json({
      success: true,
      data: {
        pendingBills,
        pendingAmount,
      },
    });
  } catch (error) {
    console.error("Error fetching pending bills:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pending bills",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

// Get accounts/transactions statistics
export const getAccountsStats = async (req, res) => {
  const client = await pool.connect();

  try {
    const countResult = await client.query(`SELECT COUNT(*) as total FROM accounts`);
    const totalTransactions = parseInt(countResult.rows[0].total);

    const amountResult = await client.query(`
      SELECT COALESCE(SUM(amount), 0) as total FROM accounts
    `);
    const totalAmount = parseFloat(amountResult.rows[0].total);

    res.status(200).json({
      success: true,
      data: {
        totalTransactions,
        totalAmount,
      },
    });
  } catch (error) {
    console.error("Error fetching accounts statistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch accounts statistics",
      error: error.message,
    });
  } finally {
    client.release();
  }
};
