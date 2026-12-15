import pool from "../../config/database.js";

export const getKitchenDashboard = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required",
      });
    }

    const { date } = req.params;
    const scheduledDate = date || new Date().toISOString().split("T")[0];

    // Get meals count by meal type
    const mealsCountQuery = `
      SELECT 
        meal_type,
        COUNT(*) as total_meals,
        COUNT(CASE WHEN status = 'Prepared' THEN 1 END) as prepared_meals,
        COUNT(CASE WHEN status = 'Pending' THEN 1 END) as pending_meals
      FROM daily_meal_schedule 
      WHERE scheduled_date = $1
        AND hospital_id = $2
      GROUP BY meal_type
      ORDER BY 
        CASE meal_type 
          WHEN 'Breakfast' THEN 1
          WHEN 'Lunch' THEN 2
          WHEN 'Dinner' THEN 3
          WHEN 'Snacks' THEN 4
          ELSE 5
        END
    `;

    // Get aggregated ingredients
    const ingredientsQuery = `
  SELECT 
    dmi.id,
    fi.food_item_id,
    fi.item_name,
    fi.category,
    dmi.unit,
    dmi.quantity,
    COUNT(DISTINCT dms.meal_schedule_id) as total_meals_using,
    dmi.status
  FROM daily_meal_items dmi
  JOIN daily_meal_schedule dms ON dmi.meal_schedule_id = dms.meal_schedule_id
  JOIN food_item_master fi ON dmi.food_item_id = fi.food_item_id
  WHERE dms.scheduled_date = $1
    AND dmi.hospital_id = $2
  GROUP BY dmi.id, fi.food_item_id, fi.item_name, fi.category, dmi.unit, dmi.quantity, dmi.status
  ORDER BY fi.category, fi.item_name
`;

    // Get today's meal schedule with patient details
    const mealScheduleQuery = `
            SELECT 
        dms.*,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        dt.diet_name,
        COUNT(dmi.id) AS total_items,
        COUNT(CASE WHEN dmi.status = 'Prepared' THEN 1 END) AS prepared_items,
        c.casesheet_id,

        -- patient location
        b.bed_number,
        r.room_name,
        r.room_code,
        w.ward_name,
        w.ward_code,
        f.floor_name,
        f.floor_code,
        bl.building_name,

        -- final location string
        CONCAT(
            COALESCE(bl.building_name, ''),
            CASE WHEN f.floor_name IS NOT NULL THEN CONCAT(' > ', f.floor_name) ELSE '' END,
            CASE WHEN w.ward_name IS NOT NULL THEN CONCAT(' > ', w.ward_name) ELSE '' END,
            CASE WHEN r.room_name IS NOT NULL THEN CONCAT(' > ', r.room_name) ELSE '' END
        ) AS location

        FROM daily_meal_schedule dms
        JOIN patients p 
        ON dms.patient_id = p.patient_id

        JOIN casesheets c 
        ON c.patient_id = p.patient_id

        -- bed allocation
        LEFT JOIN bed_allocations ba 
        ON ba.patient_id = p.patient_id

        LEFT JOIN beds b 
        ON b.bed_id = ba.bed_id

        -- room or ward depending on bed
        LEFT JOIN rooms r 
        ON r.room_code = b.room_code

        LEFT JOIN wards w 
        ON w.ward_code = COALESCE(b.ward_code, r.ward_code)

        LEFT JOIN floors f
            ON f.floor_id = w.floor_id      -- ward-level bed
                OR f.floor_code = r.floor_code   -- room-level bed


        LEFT JOIN buildings bl 
        ON bl.building_id = f.building_id

        JOIN diet_type_master dt 
        ON dms.diet_type_id = dt.diet_type_id

        LEFT JOIN daily_meal_items dmi 
        ON dms.meal_schedule_id = dmi.meal_schedule_id

        WHERE dms.scheduled_date = $1
          AND dms.hospital_id = $2

        GROUP BY 
        dms.meal_schedule_id,
        p.first_name, p.last_name,
        dt.diet_name,
        b.bed_number,
        r.room_name, r.room_code,
        w.ward_name, w.ward_code,
        f.floor_name, f.floor_code,
        bl.building_name,
        c.casesheet_id

        ORDER BY dms.scheduled_time, dms.meal_type;
`;

    //Get individual meal items for each meal schedule
    const mealItemsQuery = `
      SELECT 
        dmi.*,
        fi.item_name,
        fi.category,
        dms.meal_schedule_id,
        dms.meal_type
      FROM daily_meal_items dmi
      JOIN daily_meal_schedule dms ON dmi.meal_schedule_id = dms.meal_schedule_id
      JOIN food_item_master fi ON dmi.food_item_id = fi.food_item_id
      WHERE dms.scheduled_date = $1
        AND dmi.hospital_id = $2
      ORDER BY dms.meal_schedule_id, dmi.id
    `;

    // Get aggregated ingredients for summary view
    const aggregatedIngredientsQuery = `
  SELECT 
    fi.food_item_id,
    fi.item_name,
    fi.category,
    dmi.unit,
    SUM(dmi.quantity) as total_quantity,
    COUNT(DISTINCT dms.meal_schedule_id) as total_meals_using,
    COUNT(*) as total_instances,
    COUNT(CASE WHEN dmi.status IN ('Prepared','Delivered') THEN 1 END) as prepared_instances,
    CASE 
      WHEN COUNT(*) = COUNT(CASE WHEN dmi.status IN ('Prepared','Delivered') THEN 1 END)
      THEN 'Prepared' 
      ELSE 'Pending' 
    END as overall_status
  FROM daily_meal_items dmi
  JOIN daily_meal_schedule dms ON dmi.meal_schedule_id = dms.meal_schedule_id
  JOIN food_item_master fi ON dmi.food_item_id = fi.food_item_id
  WHERE dms.scheduled_date = $1
    AND dmi.hospital_id = $2
  GROUP BY fi.food_item_id, fi.item_name, fi.category, dmi.unit
  ORDER BY fi.category, fi.item_name
`;

    const [
      mealsCountResult,
      ingredientsResult,
      aggregatedIngredientsResult,
      mealScheduleResult,
      mealItemsResult,
    ] = await Promise.all([
      pool.query(mealsCountQuery, [scheduledDate, hospital_id]),
      pool.query(ingredientsQuery, [scheduledDate, hospital_id]),
      pool.query(aggregatedIngredientsQuery, [scheduledDate, hospital_id]),
      pool.query(mealScheduleQuery, [scheduledDate, hospital_id]),
      pool.query(mealItemsQuery, [scheduledDate, hospital_id]),
    ]);

    // Group meal items by meal_schedule_id for easy access
    const mealItemsBySchedule = {};
    mealItemsResult.rows.forEach((item) => {
      if (!mealItemsBySchedule[item.meal_schedule_id]) {
        mealItemsBySchedule[item.meal_schedule_id] = [];
      }
      mealItemsBySchedule[item.meal_schedule_id].push(item);
    });

    //Add meal items to each meal schedule
    const mealScheduleWithItems = mealScheduleResult.rows.map((meal) => ({
      ...meal,
      meal_items: mealItemsBySchedule[meal.meal_schedule_id] || [],
    }));

    res.status(200).json({
      success: true,
      data: {
        date: scheduledDate,
        mealsSummary: mealsCountResult.rows,
        ingredients: ingredientsResult.rows,
        aggregatedIngredients: aggregatedIngredientsResult.rows,
        mealSchedule: mealScheduleWithItems,
      },
    });
  } catch (error) {
    console.error("Error fetching kitchen dashboard:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching kitchen dashboard",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const markMealAsPrepared = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const { meal_schedule_id } = req.body;

    await pool.query("BEGIN");

    // Update meal schedule status
    const updateScheduleQuery = `
      UPDATE daily_meal_schedule 
      SET status = 'Prepared', updated_at = CURRENT_TIMESTAMP
      WHERE meal_schedule_id = $1
        AND hospital_id = $2
      RETURNING *
    `;

    // Update all meal items status
    const updateItemsQuery = `
      UPDATE daily_meal_items 
      SET status = 'Prepared'
      WHERE meal_schedule_id = $1
         AND hospital_id = $2
    `;

    const scheduleResult = await pool.query(updateScheduleQuery, [
      meal_schedule_id, hospital_id
    ]);

    if (scheduleResult.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Meal schedule not found",
      });
    }

    await pool.query(updateItemsQuery, [meal_schedule_id, hospital_id]);
    await pool.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Meal marked as prepared successfully",
      data: scheduleResult.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error marking meal as prepared:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while updating meal status",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const markItemAsPrepared = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required",
      });
    }

    const { food_item_id, date } = req.body;
    // console.log(req.body);

    // Update ALL daily_meal_items with this food_item_id for today
    const updateItemQuery = `
      UPDATE daily_meal_items 
      SET status = 'Prepared'
      WHERE food_item_id = $1
        AND hospital_id = $2
      AND meal_schedule_id IN (
        SELECT meal_schedule_id 
        FROM daily_meal_schedule 
        WHERE scheduled_date = $3
           AND hospital_id = $2
      )
      AND status = 'Pending'
      RETURNING *
    `;

    const result = await pool.query(updateItemQuery, [
      food_item_id,
      hospital_id,
      date,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No pending meal items found for this ingredient",
      });
    }

    // Check and update meal schedule status for all affected meals
    const affectedMealIds = [
      ...new Set(result.rows.map((row) => row.meal_schedule_id)),
    ];

    for (const meal_schedule_id of affectedMealIds) {
      const checkMealQuery = `
        SELECT 
          COUNT(dmi.id) as total_items,
          COUNT(CASE WHEN dmi.status = 'Prepared' THEN 1 END) as prepared_items
        FROM daily_meal_items dmi
        WHERE dmi.meal_schedule_id = $1
          AND dmi.hospital_id = $2
        GROUP BY dmi.meal_schedule_id
      `;

      const mealResult = await pool.query(checkMealQuery, [
        meal_schedule_id,
        hospital_id,
      ]);

      if (mealResult.rows.length > 0) {
        const { total_items, prepared_items } = mealResult.rows[0];

        // If all items are prepared, update the meal schedule status
        if (total_items === prepared_items) {
          await pool.query(
            "UPDATE daily_meal_schedule SET status = 'Prepared', updated_at = CURRENT_TIMESTAMP WHERE meal_schedule_id = $1 AND hospital_id = $2",
            [meal_schedule_id, hospital_id],
          );
        }
      }
    }

    res.status(200).json({
      success: true,
      message: "All items marked as prepared successfully",
      data: result.rows,
    });
  } catch (error) {
    console.error("Error marking item as prepared:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while updating item status",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const markMealAsDelivered = async (req, res) => {
  if (!Array.isArray(req.body?.meal_items)) return res.status(400).json({ success: false, message: 'meal_items is required' });
  try {
    const {
      mealScheduleId,
      patient_id,
      casesheet_id,
      meal_items,
      hospital_id,
    } = req.body;

    await pool.query("BEGIN");

    const missingPriceItems = [];

    for (const item of meal_items) {
      const serviceRes = await pool.query(
        `
    SELECT service_id, price, currency
    FROM service_item_mapping
    WHERE service_type = 'meal'
      AND service_ref_id = $1
      AND hospital_id = $2
      AND is_active = TRUE
    `,
        [item.food_item_id, hospital_id],
      );

      if (serviceRes.rowCount === 0 || serviceRes.rows[0].price == null) {
        missingPriceItems.push(item.item_name);
      }
    }

    if (missingPriceItems.length > 0) {
      await pool.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message:
          "Cannot deliver meal. Prices are not configured for all food items.",
        missing_items: missingPriceItems,
      });
    }

    // Update meal schedule status
    const updateScheduleQuery = `
      UPDATE daily_meal_schedule 
      SET status = 'Delivered', updated_at = CURRENT_TIMESTAMP
      WHERE meal_schedule_id = $1
        AND hospital_id = $2
      RETURNING *
    `;

    // Update all meal items status
    const updateItemsQuery = `
      UPDATE daily_meal_items 
      SET status = 'Delivered'
      WHERE meal_schedule_id = $1
         AND hospital_id = $2
    `;

    const scheduleResult = await pool.query(updateScheduleQuery, [
      mealScheduleId,
      hospital_id,
    ]);

    if (scheduleResult.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Meal schedule not found",
      });
    }

    await pool.query(updateItemsQuery, [mealScheduleId, hospital_id]);

    // Record services consumed for billing
    for (const item of meal_items) {
      //1. Get service mapping
      const serviceRes = await pool.query(
        `
        SELECT service_id, price, currency
        FROM service_item_mapping
        WHERE service_type = 'meal'
          AND service_ref_id = $1
          AND hospital_id = $2
          AND is_active = TRUE
        `,
        [item.food_item_id, hospital_id],
      );

      const { service_id, price, currency } = serviceRes.rows[0];

      //2. Insert into service_consumed
      await pool.query(
        `
        INSERT INTO service_consumed (
          service_id,
          patient_id,
          casesheet_id,
          price,
          currency,
          hospital_id
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [service_id, patient_id, casesheet_id, price, currency, hospital_id],
      );
    }

    await pool.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Meal marked as Delivered successfully",
      consumed: true,
      data: scheduleResult.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ message: error });
  }
};
