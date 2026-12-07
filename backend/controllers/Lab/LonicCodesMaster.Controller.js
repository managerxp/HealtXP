import pool from "../../config/database.js";

// GET ALL LOINC Codes with Pagination and Search
export const getAllLonicCodes = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      search = "",
      class: className,
    } = req.query;

    const offset = (page - 1) * limit;
    let queryParams = [];
    let whereConditions = [];

    // Build search conditions
    if (search) {
      queryParams.push(`%${search}%`);
      whereConditions.push(`(
        code ILIKE $${queryParams.length} OR 
        componets ILIKE $${queryParams.length} OR 
        long_name ILIKE $${queryParams.length} OR
        short_name ILIKE $${queryParams.length}
      )`);
    }

    if (className) {
      queryParams.push(className);
      whereConditions.push(`class = $${queryParams.length}`);
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(" AND ")}` : "";

    // Get total count
    const countQuery = `SELECT COUNT(*)::int as total FROM lonic_code_master ${whereClause}`;
    const countResult = await pool.query(countQuery, queryParams);
    const total = countResult.rows[0].total;

    // Get paginated data
    queryParams.push(limit, offset);
    const dataQuery = `
      SELECT * FROM lonic_code_master 
      ${whereClause}
      ORDER BY lonic_id ASC
      LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
    `;
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      total: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limit),
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// GET LOINC Codes BY CLASS with Pagination
export const getLonicCodesByClass = async (req, res) => {
  try {
    const { class: className, page = 1, limit = 50, search = "" } = req.query;

    if (!className) {
      return res.status(400).json({
        success: false,
        error: "Class parameter is required",
      });
    }

    const offset = (page - 1) * limit;
    let queryParams = [className];
    let searchCondition = "";

    // Add search functionality
    if (search) {
      queryParams.push(`%${search}%`);
      searchCondition = `AND (
        code ILIKE $2 OR 
        componets ILIKE $2 OR 
        long_name ILIKE $2 OR
        short_name ILIKE $2
      )`;
    }

    // Get total count
    const countQuery = `
      SELECT COUNT(*)::int as total 
      FROM lonic_code_master 
      WHERE class = $1 ${searchCondition}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const total = countResult.rows[0].total;

    // Get paginated data
    queryParams.push(limit, offset);
    const dataQuery = `
      SELECT * FROM lonic_code_master 
      WHERE class = $1 ${searchCondition}
      ORDER BY lonic_id ASC
      LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
    `;
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      total: total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limit),
      data: result.rows,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
