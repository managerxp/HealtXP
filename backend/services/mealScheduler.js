import pool from "../config/database.js";

export const generateDailyMealSchedules = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const mealTimes = {
      Breakfast: "08:00:00",
      Lunch: "13:00:00",
      Dinner: "19:00:00",
      Snacks: "16:00:00",
    };

    const today = new Date().toISOString().split("T")[0];

    //Fetch Active Prescriptions
    const prescriptionsRes = await client.query(`
      SELECT 
        p.prescription_id,
        p.patient_id,
        p.diet_type_id,
        p.hospital_id
      FROM diet_prescription p
        WHERE p.status = 'Active'
            AND p.start_date <= CURRENT_DATE
    `);

    const prescriptions = prescriptionsRes.rows;

    for (const pres of prescriptions) {
      //Fetch Meal Templates for diet type
      const templatesRes = await client.query(
        `
        SELECT meal_template_id, meal_type
        FROM meal_template_master
        WHERE diet_type_id = $1
          AND hospital_id = $2
          AND is_active = TRUE
      `,
        [pres.diet_type_id, pres.hospital_id],
      );

      const templates = templatesRes.rows;

      for (const template of templates) {
        const scheduledTime = mealTimes[template.meal_type];
        //Insert into daily_meal_schedule
        const scheduleRes = await client.query(
          `
          INSERT INTO daily_meal_schedule (
            patient_id, prescription_id, diet_type_id, meal_template_id,
            meal_type, scheduled_date, scheduled_time, hospital_id, status
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pending')
          ON CONFLICT (prescription_id, meal_type, scheduled_date)
          DO NOTHING
          RETURNING meal_schedule_id
        `,
          [
            pres.patient_id,
            pres.prescription_id,
            pres.diet_type_id,
            template.meal_template_id,
            template.meal_type,
            today,
            scheduledTime,
            pres.hospital_id,
          ],
        );

        //Skip inserting meal items if the schedule already exists
        if (scheduleRes.rows.length === 0) {
          // Schedule already exists for today
          continue;
        }

        const scheduleId = scheduleRes.rows[0].meal_schedule_id;

        //Fetch items inside template
        const itemsRes = await client.query(
          `
          SELECT food_item_id, quantity, unit
          FROM meal_template_items
          WHERE meal_template_id = $1
        `,
          [template.meal_template_id],
        );

        const items = itemsRes.rows;

        //Insert into daily_meal_items
        for (const item of items) {
          await client.query(
            `
            INSERT INTO daily_meal_items (
              meal_schedule_id, food_item_id, quantity, unit, hospital_id, status
            )
            VALUES ($1, $2, $3, $4, $5, 'Pending')
          `,
            [scheduleId, item.food_item_id, item.quantity, item.unit, pres.hospital_id],
          );
        }
      }
    }

    await client.query("COMMIT");
    console.log("Meal scheduling completed.");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Meal scheduling failed:", err);
  } finally {
    client.release();
  }
};

export const runMealScheduler = async (req, res) => {
  try {
    await generateDailyMealSchedules();
    res.status(200).json({ message: "Meal schedule generated." });
  } catch (err) {
    throw err;
    res.status(500).json({ message: "Error", error: err.message });
  }
};
