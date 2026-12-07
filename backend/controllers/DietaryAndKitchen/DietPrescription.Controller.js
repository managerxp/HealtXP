import pool from "../../config/database.js";

export const createDietPrescription = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const {
      hospital_id,
      patient_id,
      admission_id,
      diet_type_id,
      start_date,
      prescribed_by,
      meal_frequency,
      allergies,
      special_instructions,
      status,
      meal_overrides = [],
    } = req.body;

    // Validate required fields
    const requiredFields = [
      "patient_id",
      "diet_type_id",
      "start_date",
      "prescribed_by",
    ];
    const missingFields = requiredFields.filter((field) => !req.body[field]);

    if (missingFields.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(", ")}`,
      });
    }

    // Validate patient exists
    const patientCheck = await client.query(
      "SELECT patient_id FROM patients WHERE patient_id = $1",
      [patient_id],
    );

    if (patientCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    // Validate diet type exists and is active
    const dietTypeCheck = await client.query(
      "SELECT diet_type_id, diet_name, status FROM diet_type_master WHERE diet_type_id = $1",
      [diet_type_id],
    );

    if (dietTypeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Diet type not found",
      });
    }

    const dietType = dietTypeCheck.rows[0];

    if (dietType.status !== "Active") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Cannot prescribe an inactive diet type",
      });
    }

    // Validate doctor exists and get doctor name
    const doctorCheck = await client.query(
      "SELECT employee_id, first_name, last_name FROM employees WHERE employee_id = $1",
      [prescribed_by],
    );

    if (doctorCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Prescribing doctor not found",
      });
    }

    const doctor = doctorCheck.rows[0];

    // Check if admission exists (if provided)
    if (admission_id) {
      const admissionCheck = await client.query(
        "SELECT admission_id FROM admissions WHERE admission_id = $1",
        [admission_id],
      );

      if (admissionCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Admission record not found",
        });
      }
    }

    // Check for existing active prescription for this patient
    const existingPrescriptionCheck = await client.query(
      `SELECT prescription_id FROM diet_prescription 
       WHERE patient_id = $1 AND hospital_id = $2 AND status = 'Active'`,
      [patient_id, hospital_id],
    );

    if (existingPrescriptionCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Patient already has an active diet prescription",
        existing_prescription_id:
          existingPrescriptionCheck.rows[0].prescription_id,
        suggestion:
          "Consider updating the existing prescription or setting it to completed status",
      });
    }

    // Insert into diet_prescription
    const prescriptionQuery = `
      INSERT INTO diet_prescription 
      (patient_id, admission_id, diet_type_id, start_date, prescribed_by, 
       meal_frequency, allergies, special_instructions, status, hospital_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const prescriptionValues = [
      patient_id,
      admission_id || null,
      diet_type_id,
      start_date,
      prescribed_by,
      meal_frequency || null,
      Array.isArray(allergies) ? allergies.join(", ") : allergies,
      special_instructions,
      status || "Active",
      hospital_id,
    ];

    const prescriptionResult = await client.query(
      prescriptionQuery,
      prescriptionValues,
    );
    const prescription_id = prescriptionResult.rows[0].prescription_id;

    // Insert meal overrides if provided
    if (Array.isArray(meal_overrides) && meal_overrides.length > 0) {
      for (const override of meal_overrides) {
        const {
          meal_type,
          action_type,
          new_food_item_id,
          original_food_item_id,
          replacement_food_item_id,
          removed_food_item_id,
          quantity,
          unit,
          remarks,
          meal_template_id,
        } = override;

        // Validate required override fields
        if (!meal_type || !action_type) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Each meal override must have meal type and action type",
          });
        }

        // Validate action type specific requirements
        if (action_type === "Remove" && !removed_food_item_id) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Select Food Item to Remove",
          });
        }

        if (
          action_type === "Add" &&
          (!new_food_item_id || !quantity || !unit)
        ) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message:
              "Adding Food Item requires New Food Item, quantity, and unit",
          });
        }

        if (
          action_type === "Replace" &&
          (!original_food_item_id ||
            !replacement_food_item_id ||
            !quantity ||
            !unit)
        ) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message:
              "To replace a Food Item please select old food item, new food item, quantity, and unit",
          });
        }

        // Validate food items exist based on action type
        if (action_type === "Remove" && removed_food_item_id) {
          const removedFoodCheck = await client.query(
            `SELECT mti.food_item_id 
             FROM meal_template_items mti 
             WHERE mti.food_item_id = $1 AND mti.meal_template_id = $2`,
            [removed_food_item_id, meal_template_id],
          );

          if (removedFoodCheck.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
              success: false,
              message: `Selected food item is not found in the selected meal template`,
            });
          }
        }

        if (action_type === "Add" && new_food_item_id) {
          const newFoodCheck = await client.query(
            "SELECT food_item_id, item_name FROM food_item_master WHERE food_item_id = $1",
            [new_food_item_id],
          );

          if (newFoodCheck.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
              success: false,
              message: `New food item with ID ${new_food_item_id} not found`,
            });
          }
        }

        if (action_type === "Replace") {
          if (original_food_item_id) {
            const originalFoodCheck = await client.query(
              `SELECT mti.food_item_id 
               FROM meal_template_items mti 
               WHERE mti.food_item_id = $1 AND mti.meal_template_id = $2`,
              [original_food_item_id, meal_template_id],
            );

            if (originalFoodCheck.rows.length === 0) {
              await client.query("ROLLBACK");
              return res.status(404).json({
                success: false,
                message: `The Selected food item to replace is not under selected template`,
              });
            }
          }

          if (replacement_food_item_id) {
            const replacementFoodCheck = await client.query(
              "SELECT food_item_id, item_name FROM food_item_master WHERE food_item_id = $1",
              [replacement_food_item_id],
            );

            if (replacementFoodCheck.rows.length === 0) {
              await client.query("ROLLBACK");
              return res.status(404).json({
                success: false,
                message: `Replacement food item with ID ${replacement_food_item_id} not found`,
              });
            }
          }
        }

        // Insert meal override
        const overrideQuery = `
          INSERT INTO patient_meal_overrides 
          (prescription_id, meal_type, action_type, original_food_item_id, 
           replacement_food_item_id, new_food_item_id, removed_food_item_id,
           quantity, unit, remarks)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `;

        const overrideValues = [
          prescription_id,
          meal_type,
          action_type,
          original_food_item_id || null,
          replacement_food_item_id || null,
          new_food_item_id || null,
          removed_food_item_id || null,
          quantity ? parseFloat(quantity) : null,
          unit || null,
          remarks || null,
        ];

        await client.query(overrideQuery, overrideValues);
      }
    }

    // Create patient encounter record for diet prescription
    const encounterQuery = `
      INSERT INTO patient_encounters (
        patient_id,
        encounter_type,
        encounter_details,
        created_by,
        hospital_id
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    // Prepare encounter details for diet prescription
    const encounterDetails = {
      action: "diet_prescription_created",
      prescription_id: prescription_id,
      diet_type: {
        diet_type_id: diet_type_id,
        diet_name: dietType.diet_name,
      },
      prescription_details: {
        start_date: start_date,
        meal_frequency: meal_frequency,
        allergies: Array.isArray(allergies) ? allergies : [allergies],
        special_instructions: special_instructions,
        status: status || "Active",
      },
      doctor_info: {
        doctor_id: prescribed_by,
        doctor_name: `${doctor.first_name} ${doctor.last_name}`,
      },
      meal_overrides_count: meal_overrides.length,
      timestamp: new Date().toISOString(),
    };

    const encounterResult = await client.query(encounterQuery, [
      patient_id,
      "diet_prescription",
      encounterDetails,
      prescribed_by,
      hospital_id,
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Diet prescription created successfully",
      data: {
        prescription: prescriptionResult.rows[0],
        patient_encounter: encounterResult.rows[0],
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating diet prescription:", error);

    // Handle unique constraint violations
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Prescription already exists for this patient",
      });
    }

    res.status(500).json({
      success: false,
      message: "Internal server error while creating diet prescription",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  } finally {
    client.release();
  }
};

//get all diet perscription
export const getAllDietPrescriptions = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = "",
      patient_id,
      status,
      diet_type_id,
      hospital_id,
    } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required",
      });
    }

    const offset = (page - 1) * limit;

    // Build WHERE conditions dynamically
    let whereConditions = ["1=1"];
    let queryParams = [];
    let paramCount = 0;

    if (search) {
      paramCount++;
      whereConditions.push(
        `(pt.first_name ILIKE $${paramCount} OR pt.last_name ILIKE $${paramCount} OR pt.patient_id::text ILIKE $${paramCount} OR dt.diet_name ILIKE $${paramCount})`,
      );
      queryParams.push(`%${search}%`);
    }

    if (patient_id) {
      paramCount++;
      whereConditions.push(`p.patient_id = $${paramCount}`);
      queryParams.push(patient_id);
    }

    if (status) {
      paramCount++;
      whereConditions.push(`p.status = $${paramCount}`);
      queryParams.push(status);
    }

    if (diet_type_id) {
      paramCount++;
      whereConditions.push(`p.diet_type_id = $${paramCount}`);
      queryParams.push(diet_type_id);
    }

    if (hospital_id) {
      paramCount++;
      whereConditions.push(`p.hospital_id = $${paramCount}`);
      queryParams.push(hospital_id);
    }

    const whereClause = whereConditions.join(" AND ");

    // Main query with pagination
    const query = `
      SELECT 
        p.*,
        CONCAT(pt.first_name, ' ', pt.last_name) as patient_name,
        pt.patient_id as patient_unique_id,
        dt.diet_name,
        CONCAT(emp.first_name, ' ', emp.last_name) as doctor_name,
        COALESCE(
          JSON_AGG(
            DISTINCT (
              JSON_BUILD_OBJECT(
                'id', pm.id,
                'meal_type', pm.meal_type,
                'action_type', pm.action_type,
                'original_food_item_id', pm.original_food_item_id,
                'original_food_item_name', orig_fim.item_name,
                'replacement_food_item_id', pm.replacement_food_item_id,
                'replacement_food_item_name', repl_fim.item_name,
                'new_food_item_id', pm.new_food_item_id,
                'new_food_item_name', new_fim.item_name,
                'removed_food_item_id', pm.removed_food_item_id,
                'removed_food_item_name', removed_fim.item_name,
                'quantity', pm.quantity,
                'unit', pm.unit,
                'remarks', pm.remarks
              )::JSONB
            )
          ) FILTER (WHERE pm.id IS NOT NULL),
          '[]' ::JSON
        ) as meal_overrides,
        COUNT(*) OVER() as total_count
      FROM diet_prescription p
      LEFT JOIN patients pt ON p.patient_id = pt.patient_id
      LEFT JOIN diet_type_master dt ON p.diet_type_id = dt.diet_type_id
      LEFT JOIN employees emp ON p.prescribed_by = emp.employee_id
      LEFT JOIN patient_meal_overrides pm ON p.prescription_id = pm.prescription_id
      LEFT JOIN food_item_master orig_fim ON pm.original_food_item_id = orig_fim.food_item_id
      LEFT JOIN food_item_master repl_fim ON pm.replacement_food_item_id = repl_fim.food_item_id
      LEFT JOIN food_item_master new_fim ON pm.new_food_item_id = new_fim.food_item_id
      LEFT JOIN food_item_master removed_fim ON pm.removed_food_item_id = removed_fim.food_item_id
      WHERE ${whereClause}
      GROUP BY 
        p.prescription_id, pt.first_name, pt.last_name, pt.patient_id, dt.diet_name, emp.first_name, emp.last_name
      ORDER BY p.created_at DESC
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `;

    queryParams.push(parseInt(limit), offset);

    const result = await pool.query(query, queryParams);

    // Get diet types for filter dropdown
    const dietTypes = await pool.query(
      "SELECT diet_type_id, diet_name FROM diet_type_master WHERE status = 'Active' AND hospital_id = $1",
      [hospital_id],
    );

    const totalCount =
      result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0;
    const totalPages = Math.ceil(totalCount / limit);

    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      filters: {
        diet_types: dietTypes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching diet prescriptions:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while fetching diet prescriptions",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};
