import pool from "../../config/database.js";

export const createMealTemplate = async (req, res) => {
  try {
    await pool.query("BEGIN");

    const {
      diet_type_id,
      meal_type,
      meal_name,
      remarks,
      is_active,
      meal_template_items,
      hospital_id,
    } = req.body;

    // Validate required fields
    if (
      !diet_type_id ||
      !meal_type ||
      !meal_name ||
      !meal_template_items ||
      !Array.isArray(meal_template_items)
    ) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: diet_type_id, meal_type, meal_name, and meal_template_items array are required",
      });
    }

    // Validate meal_template_items array
    if (meal_template_items.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "At least one food item must be added to the meal template",
      });
    }

    // Check if diet type exists
    const dietTypeCheck = await pool.query(
      "SELECT diet_type_id FROM diet_type_master WHERE diet_type_id = $1 AND status = $2 AND hospital_id = $3",
      [diet_type_id, "Active", hospital_id]
    );

    if (dietTypeCheck.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Diet type not found or inactive",
      });
    }

    // Insert into meal_template_master
    const mealTemplateQuery = `
      INSERT INTO meal_template_master 
      (diet_type_id, meal_type, meal_name, remarks, is_active, hospital_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING meal_template_id
    `;

    const mealTemplateValues = [
      diet_type_id,
      meal_type,
      meal_name,
      remarks || null,
      is_active !== undefined ? is_active : true,
      hospital_id,
    ];

    const mealTemplateResult = await pool.query(
      mealTemplateQuery,
      mealTemplateValues
    );
    const meal_template_id = mealTemplateResult.rows[0].meal_template_id;

    // Validate and insert meal template items
    for (const item of meal_template_items) {
      const { food_item_id, quantity, unit, remarks } = item;

      // Validate required item fields
      if (
        !food_item_id ||
        quantity === undefined ||
        quantity === null ||
        !unit
      ) {
        await pool.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Each food item must have food_item_id, quantity, and unit",
        });
      }

      // Check if food item exists and is active
      const foodItemCheck = await pool.query(
        "SELECT food_item_id FROM food_item_master WHERE food_item_id = $1 AND is_active = $2 AND hospital_id = $3",
        [food_item_id, true, hospital_id]
      );

      if (foodItemCheck.rows.length === 0) {
        await pool.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: `Food item with ID ${food_item_id} not found or inactive`,
        });
      }

      // Insert into meal_template_items
      const itemQuery = `
        INSERT INTO meal_template_items 
        (meal_template_id, food_item_id, quantity, unit, remarks)
        VALUES ($1, $2, $3, $4, $5)
      `;

      const itemValues = [
        meal_template_id,
        food_item_id,
        parseFloat(quantity),
        unit,
        remarks || null,
      ];

      await pool.query(itemQuery, itemValues);
    }

    await pool.query("COMMIT");

    // Fetch the complete created meal template with items
    const completeTemplateQuery = `
      SELECT 
        mt.meal_template_id,
        mt.diet_type_id,
        dt.diet_name,
        mt.meal_type,
        mt.meal_name,
        mt.remarks,
        mt.is_active,
        mt.created_at,
        mt.updated_at,
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'id', mti.id,
            'food_item_id', mti.food_item_id,
            'food_item_name', fim.item_name,
            'quantity', mti.quantity,
            'unit', mti.unit,
            'remarks', mti.remarks
          )
        ) as meal_items
      FROM meal_template_master mt
      LEFT JOIN diet_type_master dt ON mt.diet_type_id = dt.diet_type_id
      LEFT JOIN meal_template_items mti ON mt.meal_template_id = mti.meal_template_id
      LEFT JOIN food_item_master fim ON mti.food_item_id = fim.food_item_id
      WHERE mt.meal_template_id = $1
      GROUP BY 
        mt.meal_template_id, 
        mt.diet_type_id, 
        dt.diet_name, 
        mt.meal_type, 
        mt.meal_name, 
        mt.remarks, 
        mt.is_active, 
        mt.created_at, 
        mt.updated_at
    `;

    const completeTemplateResult = await pool.query(completeTemplateQuery, [
      meal_template_id,
    ]);

    res.status(201).json({
      success: true,
      message: "Meal template created successfully",
      data: completeTemplateResult.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error creating meal template:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const getAllMealTemplates = async (req, res) => {
    const { hospital_id } = req.query;
  try {
    const query = `
      SELECT 
        mt.meal_template_id,
        mt.diet_type_id,
        dt.diet_name,
        mt.meal_type,
        mt.meal_name,
        mt.remarks,
        mt.is_active,
        mt.created_at,
        mt.updated_at,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', mti.id,
              'food_item_id', mti.food_item_id,
              'food_item_name', fim.item_name,
              'category', fim.category,
              'quantity', mti.quantity,
              'unit', mti.unit,
              'remarks', mti.remarks
            )
          ) FILTER (WHERE mti.id IS NOT NULL),
          '[]'
        ) as meal_items,
        STRING_AGG(
          DISTINCT CONCAT(fim.item_name, ' (', mti.quantity, ' ', mti.unit, ')'),
          ', '
        ) as food_items_summary
      FROM meal_template_master mt
      LEFT JOIN diet_type_master dt ON mt.diet_type_id = dt.diet_type_id
      LEFT JOIN meal_template_items mti ON mt.meal_template_id = mti.meal_template_id
      LEFT JOIN food_item_master fim ON mti.food_item_id = fim.food_item_id
      WHERE mt.hospital_id = $1
      GROUP BY 
        mt.meal_template_id, 
        mt.diet_type_id, 
        dt.diet_name, 
        mt.meal_type, 
        mt.meal_name, 
        mt.remarks, 
        mt.is_active, 
        mt.created_at, 
        mt.updated_at
      ORDER BY mt.created_at DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    // Format the response for better UI consumption
    const formattedTemplates = result.rows.map((template) => ({
      meal_template_id: template.meal_template_id,
      diet_type_id: template.diet_type_id,
      diet_name: template.diet_name,
      meal_type: template.meal_type,
      meal_name: template.meal_name,
      remarks: template.remarks,
      is_active: template.is_active,
      created_at: template.created_at,
      updated_at: template.updated_at,
      meal_items: template.meal_items,
      food_items_summary: template.food_items_summary || "No items",
    }));

    res.status(200).json({
      success: true,
      message: "Meal templates retrieved successfully",
      data: formattedTemplates,
      count: formattedTemplates.length,
    });
  } catch (error) {
    console.error("Error fetching meal templates:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error while fetching meal templates",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const deleteMealTemplate = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    await pool.query("BEGIN");

    const { id } = req.params;

    // Validate meal template ID
    if (!id || isNaN(parseInt(id))) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Valid meal template ID is required",
      });
    }

    const mealTemplateId = parseInt(id);

    // Check if meal template exists
    const templateCheck = await pool.query(
      "SELECT meal_template_id, meal_name FROM meal_template_master WHERE meal_template_id = $1",
      [mealTemplateId]
    );

    if (templateCheck.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Meal template not found",
      });
    }

    const templateName = templateCheck.rows[0].meal_name;

    // Check if meal template is being used in any patient prescriptions or schedules
    const usageCheckQuery = `
      SELECT 
        (
          SELECT COUNT(*) 
          FROM diet_prescription 
          WHERE diet_prescription.hospital_id = $2 
            AND diet_type_id IN (
              SELECT diet_type_id 
              FROM meal_template_master 
              WHERE meal_template_id = $1 
                AND meal_template_master.hospital_id = $2
          )
      ) as prescription_count,
        (
      SELECT COUNT(*) 
      FROM daily_meal_schedule 
      WHERE meal_template_id = $1
      ) as schedule_count
    `;

    const usageCheck = await pool.query(usageCheckQuery, [mealTemplateId, hospital_id]);
    const prescriptionCount = parseInt(usageCheck.rows[0].prescription_count);
    const scheduleCount = parseInt(usageCheck.rows[0].schedule_count);

    if (prescriptionCount > 0 || scheduleCount > 0) {
      await pool.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Cannot delete meal template - it is currently in use",
        details: {
          prescription_count: prescriptionCount,
          schedule_count: scheduleCount,
          suggestion:
            "Consider deactivating the template instead of deleting it",
        },
      });
    }

    // First delete all related meal template items (due to foreign key constraint)
    const deleteItemsQuery = `
      DELETE FROM meal_template_items 
      WHERE meal_template_id = $1
      RETURNING id
    `;

    const deletedItems = await pool.query(deleteItemsQuery, [mealTemplateId]);

    // Then delete the meal template
    const deleteTemplateQuery = `
      DELETE FROM meal_template_master 
      WHERE meal_template_id = $1
      RETURNING meal_template_id, meal_name
    `;

    const deletedTemplate = await pool.query(deleteTemplateQuery, [
      mealTemplateId,
    ]);

    await pool.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Meal template deleted successfully",
      data: {
        meal_template_id: deletedTemplate.rows[0].meal_template_id,
        meal_name: deletedTemplate.rows[0].meal_name,
        deleted_items_count: deletedItems.rows.length,
      },
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error deleting meal template:", error);

    // Handle foreign key constraint violation
    if (error.code === "23503") {
      // foreign_key_violation
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete meal template - it is referenced in other records",
        suggestion: "Consider deactivating the template instead of deleting it",
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error while deleting meal template",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const updateMealTemplate = async (req, res) => {
  try {
    await pool.query("BEGIN");

    const { id } = req.params;
    const {
      diet_type_id,
      meal_type,
      meal_name,
      remarks,
      is_active,
      meal_template_items,
      hospital_id,
    } = req.body;
    

    // Validate meal template ID
    if (!id || isNaN(parseInt(id))) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Valid meal template ID is required",
      });
    }

    const mealTemplateId = parseInt(id);

    // Check if meal template exists
    const templateCheck = await pool.query(
      "SELECT meal_template_id FROM meal_template_master WHERE meal_template_id = $1",
      [mealTemplateId]
    );

    if (templateCheck.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Meal template not found",
      });
    }

    // Validate required fields
    if (!diet_type_id || !meal_type || !meal_name) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message:
          "Missing required fields: diet_type_id, meal_type, and meal_name are required",
      });
    }

    // Validate meal_template_items if provided
    if (
      meal_template_items &&
      (!Array.isArray(meal_template_items) || meal_template_items.length === 0)
    ) {
      await pool.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Meal Items must not be empty",
      });
    }

    // Check if diet type exists
    const dietTypeCheck = await pool.query(
      "SELECT diet_type_id FROM diet_type_master WHERE diet_type_id = $1 AND hospital_id = $2",
      [diet_type_id, hospital_id]
    );

    if (dietTypeCheck.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Diet type not found",
      });
    }

    // Update meal template master
    const updateTemplateQuery = `
      UPDATE meal_template_master 
      SET 
        diet_type_id = $1,
        meal_type = $2,
        meal_name = $3,
        remarks = $4,
        is_active = $5,
        updated_at = CURRENT_TIMESTAMP
      WHERE meal_template_id = $6
      RETURNING *
    `;

    const templateValues = [
      diet_type_id,
      meal_type,
      meal_name,
      remarks || null,
      is_active !== undefined ? is_active : true,
      mealTemplateId,
    ];

    const updatedTemplate = await pool.query(
      updateTemplateQuery,
      templateValues
    );

    // Handle meal template items if provided
    if (meal_template_items) {
      // First, delete existing meal template items
      await pool.query(
        "DELETE FROM meal_template_items WHERE meal_template_id = $1",
        [mealTemplateId]
      );

      // Then insert the new/updated items
      for (const item of meal_template_items) {
        const { food_item_id, quantity, unit, remarks } = item;

        // Validate required item fields
        if (
          !food_item_id ||
          quantity === undefined ||
          quantity === null ||
          !unit
        ) {
          await pool.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message:
              "Each food item must have food_item_id, quantity, and unit",
          });
        }

        // Check if food item exists
        const foodItemCheck = await pool.query(
          "SELECT food_item_id FROM food_item_master WHERE food_item_id = $1 AND hospital_id = $2",
          [food_item_id, hospital_id]
        );

        if (foodItemCheck.rows.length === 0) {
          await pool.query("ROLLBACK");
          return res.status(404).json({
            success: false,
            message: `Food item with ID ${food_item_id} not found`,
          });
        }

        // Insert new meal template item
        const insertItemQuery = `
          INSERT INTO meal_template_items 
          (meal_template_id, food_item_id, quantity, unit, remarks)
          VALUES ($1, $2, $3, $4, $5)
        `;

        const itemValues = [
          mealTemplateId,
          food_item_id,
          parseFloat(quantity),
          unit,
          remarks || null,
        ];

        await pool.query(insertItemQuery, itemValues);
      }
    }

    await pool.query("COMMIT");

    // Fetch the complete updated meal template
    const completeTemplateQuery = `
      SELECT 
        mt.meal_template_id,
        mt.diet_type_id,
        dt.diet_name,
        mt.meal_type,
        mt.meal_name,
        mt.remarks,
        mt.is_active,
        mt.created_at,
        mt.updated_at,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', mti.id,
              'food_item_id', mti.food_item_id,
              'food_item_name', fim.item_name,
              'category', fim.category,
              'quantity', mti.quantity,
              'unit', mti.unit,
              'remarks', mti.remarks
            )
          ) FILTER (WHERE mti.id IS NOT NULL),
          '[]'
        ) as meal_items,
        STRING_AGG(
          DISTINCT CONCAT(fim.item_name, ' (', mti.quantity, ' ', mti.unit, ')'),
          ', '
        ) as food_items_summary
      FROM meal_template_master mt
      LEFT JOIN diet_type_master dt ON mt.diet_type_id = dt.diet_type_id
      LEFT JOIN meal_template_items mti ON mt.meal_template_id = mti.meal_template_id
      LEFT JOIN food_item_master fim ON mti.food_item_id = fim.food_item_id
      WHERE mt.meal_template_id = $1
      GROUP BY 
        mt.meal_template_id, 
        mt.diet_type_id, 
        dt.diet_name, 
        mt.meal_type, 
        mt.meal_name, 
        mt.remarks, 
        mt.is_active, 
        mt.created_at, 
        mt.updated_at
    `;

    const completeTemplateResult = await pool.query(completeTemplateQuery, [
      mealTemplateId,
    ]);

    res.status(200).json({
      success: true,
      message: "Meal template updated successfully",
      data: completeTemplateResult.rows[0],
    });
  } catch (error) {
    await pool.query("ROLLBACK");
    console.error("Error updating meal template:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error while updating meal template",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

export const getMealTemplatesByDietType = async (req, res) => {
  try {
    const { diet_type_id } = req.params;

    // Validate diet type ID
    if (!diet_type_id || isNaN(parseInt(diet_type_id))) {
      return res.status(400).json({
        success: false,
        message: "Valid diet type ID is required",
      });
    }

    const query = `
      SELECT 
        mt.meal_template_id,
        mt.diet_type_id,
        dt.diet_name,
        mt.meal_type,
        mt.meal_name,
        mt.remarks,
        mt.is_active,
        mt.created_at,
        mt.updated_at,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'id', mti.id,
              'food_item_id', mti.food_item_id,
              'food_item_name', fim.item_name,
              'category', fim.category,
              'calories_per_serving', fim.calories_per_serving,
              'unit_of_measure', fim.unit_of_measure,
              'quantity', mti.quantity,
              'unit', mti.unit,
              'remarks', mti.remarks
            )
          ) FILTER (WHERE mti.id IS NOT NULL),
          '[]'
        ) as meal_items
      FROM meal_template_master mt
      LEFT JOIN diet_type_master dt ON mt.diet_type_id = dt.diet_type_id
      LEFT JOIN meal_template_items mti ON mt.meal_template_id = mti.meal_template_id
      LEFT JOIN food_item_master fim ON mti.food_item_id = fim.food_item_id
      WHERE mt.diet_type_id = $1 AND mt.is_active = true
      GROUP BY 
        mt.meal_template_id, 
        mt.diet_type_id, 
        dt.diet_name, 
        mt.meal_type, 
        mt.meal_name, 
        mt.remarks, 
        mt.is_active, 
        mt.created_at, 
        mt.updated_at
      ORDER BY 
        CASE mt.meal_type 
          WHEN 'Breakfast' THEN 1
          WHEN 'Lunch' THEN 2
          WHEN 'Dinner' THEN 3
          WHEN 'Snacks' THEN 4
          ELSE 5
        END,
        mt.meal_name
    `;

    const result = await pool.query(query, [diet_type_id]);

    // Group templates by meal type for better organization
    const templatesByMealType = {
      Breakfast: [],
      Lunch: [],
      Dinner: [],
      Snacks: [],
    };

    result.rows.forEach((template) => {
      if (templatesByMealType[template.meal_type]) {
        templatesByMealType[template.meal_type].push(template);
      }
    });

    res.status(200).json({
      success: true,
      message: "Meal templates retrieved successfully",
      data: {
        diet_type_id: parseInt(diet_type_id),
        diet_name: result.rows[0]?.diet_name || "",
        templates_by_meal_type: templatesByMealType,
        all_templates: result.rows,
        count: result.rows.length,
      },
    });
  } catch (error) {
    console.error("Error fetching meal templates by diet type:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error while fetching meal templates",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
