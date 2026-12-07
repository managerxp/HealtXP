import pool from "../../config/database.js";

// 1. Create Task
export const createTask = async (req, res) => {
  try {
    const { task_name, role, status, hospital_id } = req.body;

    // Validations
    if (!task_name || !role) {
      return res
        .status(400)
        .json({ message: "task_name and role are required" });
    }

    if (typeof task_name !== "string" || task_name.trim().length < 3) {
      return res
        .status(400)
        .json({ message: "task_name must be at least 3 characters" });
    }

    if (typeof role !== "string" || role.trim().length < 2) {
      return res.status(400).json({ message: "role must be valid" });
    }

    // Duplicate check (same task_name + role)
    const duplicateCheck = await pool.query(
      `SELECT task_id FROM task_master 
       WHERE LOWER(task_name) = LOWER($1) 
       AND LOWER(role) = LOWER($2) AND hospital_id = $3`,
      [task_name.trim(), role.trim(), hospital_id],
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({
        message: "Task already exists for this role",
      });
    }

    const result = await pool.query(
      `INSERT INTO task_master (task_name, role, status, hospital_id) 
       VALUES ($1, $2, $3, $4) 
       RETURNING *`,
      [task_name.trim(), role.trim(), status ?? true, hospital_id],
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

// 2. Get All Tasks
export const getAllTasks = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const result = await pool.query(
      `SELECT * FROM task_master 
       WHERE hospital_id = $1
       ORDER BY created_at DESC`,
       [hospital_id]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

// 3. Update Task
export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const { task_name, role, status, hospital_id } = req.body;

    if (!id) {
      return res.status(400).json({ message: "Task id is required" });
    }

    const existing = await pool.query(
      `SELECT * FROM task_master WHERE task_id = $1`,
      [id],
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (!task_name || !role) {
      return res
        .status(400)
        .json({ message: "task_name and role are required" });
    }

    if (task_name.trim().length < 3) {
      return res
        .status(400)
        .json({ message: "task_name must be at least 3 characters" });
    }

    // Duplicate check excluding current id
    const duplicateCheck = await pool.query(
      `SELECT task_id FROM task_master 
       WHERE LOWER(task_name) = LOWER($1) 
       AND LOWER(role) = LOWER($2)
       AND hospital_id = $3
       AND task_id <> $4`,
      [task_name.trim(), role.trim(), hospital_id, id],
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({
        message: "Task already exists for this role",
      });
    }

    const result = await pool.query(
      `UPDATE task_master 
       SET task_name = $1,
           role = $2,
           status = $3
       WHERE task_id = $4
       RETURNING *`,
      [task_name.trim(), role.trim(), status ?? existing.rows[0].status, id],
    );

    return res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Internal server error", error: error });
  }
};

// 4. Delete Task
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({ message: "Task id is required" });
    }

    const existing = await pool.query(
      `SELECT task_id FROM task_master WHERE task_id = $1`,
      [id],
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({ message: "Task not found" });
    }

    await pool.query(`DELETE FROM task_master WHERE task_id = $1`, [id]);

    return res.status(200).json({ message: "Task deleted successfully" });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

//5. get tasks  by qr code value
export const getTasksByQrCode = async (req, res) => {
  const { qr_code_value, role, employee_id } = req.body;

  try {
    // 1 Get Work Location
    const locationResult = await pool.query(
      "SELECT * FROM work_locations WHERE qr_code_value = $1",
      [qr_code_value],
    );

    if (locationResult.rows.length === 0) {
      return res.status(404).json({ message: "Invalid QR Code" });
    }

    const location = locationResult.rows[0];

    // 2 Get Tasks + Today's Activity
    const taskResult = await pool.query(
      ` 
      SELECT 
          tm.task_id,
          tm.task_name,
          ta.activity_id,
          ta.status
      FROM task_master tm
      LEFT JOIN task_activity ta 
          ON ta.task_master_id = tm.task_id
          AND ta.work_location_id = $1
          AND ta.task_date = CURRENT_DATE
      WHERE lower(tm.role) = lower($2)
      AND tm.status = true
      `,
      [location.location_id, role],
    );

    res.json({
      location,
      tasks: taskResult.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};

//6. Start Task (move to in-progress)
export const startTask = async (req, res) => {
  const {
    task_id: task_master_id,
    location_id: work_location_id,
    qr_code_value,
    employee_id: user_id,
  } = req.body;

  try {
    const check = await pool.query(
      `
  SELECT activity_id FROM task_activity
  WHERE task_master_id = $1
  AND employee_id = $2
  AND work_location_id = $3
  AND task_date = CURRENT_DATE
  `,
      [task_master_id, user_id, work_location_id],
    );

    if (check.rows.length > 0) {
      return res.status(400).json({
        message: "Task already started for today",
      });
    }

    const result = await pool.query(
      `INSERT INTO task_activity
       (task_master_id, work_location_id, employee_id, qr_code_value, status, assigned_at, started_at)
       VALUES ($1, $2, $3, $4, 'In Progress', NOW(), NOW())
       RETURNING *`,
      [task_master_id, work_location_id, user_id, qr_code_value],
    );

    res.json({
      message: "Task Started",
      activity: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error starting task" });
  }
};

//7.Complete Task And Upload Image
export const completeTaskAndUploadImage = async (req, res) => {
  const { activity_id } = req.body;
  const file = req.file;

  if (!activity_id || !file) {
    return res
      .status(400)
      .json({ message: "activity_id and image are required" });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // 1 Update task status
    const updateTask = await client.query(
      `
      UPDATE task_activity
      SET status = 'Completed',
          completed_at = NOW()
      WHERE activity_id = $1
      RETURNING *
      `,
      [activity_id],
    );

    if (updateTask.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Task activity not found" });
    }

    // 2 Store image URL
    const imageUrl = file.path.replace(/\\/g, "/");

    const imageInsert = await client.query(
      `
      INSERT INTO task_activity_images (task_activity_id, image_url)
      VALUES ($1, $2)
      RETURNING *
      `,
      [activity_id, imageUrl],
    );

    await client.query("COMMIT");

    res.json({
      message: "Task completed and image uploaded",
      task: updateTask.rows[0],
      image: imageInsert.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
};

//Task Information for dashboard
export const getTasksForDashboard = async (req, res) => {
  try {
    //     const overallSummary = await pool.query(`
    //     SELECT
    //         COUNT(*) AS total_tasks,
    //         COUNT(*) FILTER (WHERE status = 'Completed') AS completed_tasks,
    //         COUNT(*) FILTER (WHERE status != 'Completed') AS remaining_tasks
    //     FROM task_activity
    //     WHERE task_date = CURRENT_DATE
    // `);

    //     const roleSummary = await pool.query(`
    //     SELECT
    //         tm.role,
    //         COUNT(ta.activity_id) AS total_tasks,
    //         COUNT(*) FILTER (WHERE ta.status = 'Completed') AS completed_tasks,
    //         COUNT(*) FILTER (WHERE ta.status != 'Completed') AS remaining_tasks
    //     FROM task_activity ta
    //     JOIN task_master tm
    //         ON tm.task_id = ta.task_master_id
    //     WHERE ta.task_date = CURRENT_DATE
    //     GROUP BY tm.role
    //     ORDER BY tm.role
    // `);

    // const result = await pool.query(`
    // SELECT
    //       ta.activity_id,
    //       ta.status,
    //       ta.assigned_at,
    //       ta.started_at,
    //       ta.completed_at,
    //       ta.remarks,
    //       ta.created_at,

    //       tm.task_id,
    //       tm.task_name,
    //       tm.role,

    //       wl.location_id,
    //       wl.location_text,
    //       wl.qr_code_value,

    //       e.employee_id,
    //       CONCAT(e.first_name, ' ', e.last_name) AS full_name,

    //       COALESCE(
    //         json_agg(
    //           json_build_object(
    //             'image_id', tai.id,
    //             'image_url', tai.image_url,
    //             'uploaded_at', tai.uploaded_at
    //           )
    //         ) FILTER (WHERE tai.id IS NOT NULL),
    //         '[]'
    //       ) AS images

    //   FROM task_activity ta
    //   JOIN task_master tm
    //       ON ta.task_master_id = tm.task_id

    //   JOIN work_locations wl
    //       ON ta.work_location_id = wl.location_id

    //   JOIN employees e
    //       ON ta.employee_id = e.employee_id

    //   LEFT JOIN task_activity_images tai
    //       ON ta.activity_id = tai.task_activity_id

    //     WHERE ta.task_date = CURRENT_DATE

    //   GROUP BY
    //       ta.activity_id,
    //       tm.task_id,
    //       wl.location_id,
    //       e.employee_id

    //   ORDER BY ta.created_at DESC
    // `);

    const result = await pool.query(`
                WITH today_tasks AS (
    SELECT 
        ta.activity_id,
        ta.task_master_id,
        ta.status,
        ta.assigned_at,
        ta.started_at,
        ta.completed_at,
        ta.remarks,
        ta.work_location_id,
        ta.employee_id
    FROM task_activity ta
    WHERE ta.task_date = CURRENT_DATE
),

task_list AS (
    SELECT 
        tm.task_id,
        tm.task_name,
        tm.role,

        tt.activity_id,
        tt.status,
        tt.assigned_at,
        tt.started_at,
        tt.completed_at,
        tt.remarks,

        wl.location_id,
        wl.location_text,
        wl.qr_code_value,

        e.employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS full_name,

        COALESCE(
            json_agg(
                json_build_object(
                    'image_id', tai.id,
                    'image_url', tai.image_url,
                    'uploaded_at', tai.uploaded_at
                )
            ) FILTER (WHERE tai.id IS NOT NULL),
            '[]'
        ) AS images

    FROM task_master tm

    LEFT JOIN today_tasks tt
        ON tt.task_master_id = tm.task_id

    LEFT JOIN work_locations wl
        ON wl.location_id = tt.work_location_id

    LEFT JOIN employees e
        ON e.employee_id = tt.employee_id

    LEFT JOIN task_activity_images tai
        ON tai.task_activity_id = tt.activity_id

    WHERE tm.status = true

    GROUP BY 
        tm.task_id,
        tm.task_name,
        tm.role,
        tt.activity_id,
        tt.status,
        tt.assigned_at,
        tt.started_at,
        tt.completed_at,
        tt.remarks,
        wl.location_id,
        wl.location_text,
        wl.qr_code_value,
        e.employee_id,
        e.first_name,
        e.last_name
),

today_summary AS (
    SELECT 
        COUNT(*) AS total_tasks,
        COUNT(*) FILTER (WHERE status = 'Completed') AS completed_tasks,
        COUNT(*) FILTER (WHERE status != 'Completed') AS remaining_tasks
    FROM today_tasks
),

role_summary AS (
    SELECT 
        tm.role,
        COUNT(tt.activity_id) AS total_tasks,
        SUM(CASE WHEN tt.status = 'Completed' THEN 1 ELSE 0 END) AS completed_tasks,
        SUM(CASE WHEN tt.status IS NULL OR tt.status != 'Completed' THEN 1 ELSE 0 END) AS remaining_tasks
    FROM task_master tm
    LEFT JOIN today_tasks tt
        ON tt.task_master_id = tm.task_id
    WHERE tm.status = true
    GROUP BY tm.role
)

SELECT json_build_object(
    'summary', (SELECT row_to_json(today_summary) FROM today_summary),
    'role_summary', (SELECT json_agg(role_summary) FROM role_summary),
    'tasks', (SELECT json_agg(task_list) FROM task_list)
) AS dashboard_data;
        `);

    res.json({
      //   summary: overallSummary.rows[0],
      //   role_summary: roleSummary.rows,
      //   tasks: result.rows,
      data: result.rows[0].dashboard_data,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};

//controller functions for tasks dashboard data
export const getDashboardKpi = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        COUNT(DISTINCT work_location_id) FILTER (WHERE status = 'Completed') AS locations_cleaned_today,
        COUNT(*) FILTER (WHERE status = 'Completed') AS tasks_completed_today,
        COUNT(*) FILTER (WHERE status = 'In Progress') AS tasks_in_progress_today
      FROM task_activity
      WHERE task_date = CURRENT_DATE
    `);

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};

//function to get tasks completed by role
export const getRoleTaskCompletionStats = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        tm.role,
        COUNT(*) FILTER (WHERE ta.status = 'Completed') AS completed_tasks
      FROM task_master tm
      LEFT JOIN task_activity ta
        ON ta.task_master_id = tm.task_id
        AND ta.task_date = CURRENT_DATE
      WHERE tm.status = true
      GROUP BY tm.role
      ORDER BY tm.role
    `);

    res.json({
      roles: result.rows.map((r) => r.role),
      completed_tasks: result.rows.map((r) => Number(r.completed_tasks)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};

//function to get Today Task Activity Table
export const getTodayTaskActivityTable = async (req, res) => {
  const { date } = req.query;
  const selectedDate = date || new Date().toISOString().split("T")[0];
  try {
    const result = await pool.query(
      `
      SELECT 
        ta.activity_id,
        tm.task_name,
        tm.role,

        wl.location_id,
        wl.location_text,

        e.employee_id,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,

        ta.status,
        ta.started_at,
        ta.completed_at,
        ta.assigned_at,

        COALESCE(
          json_agg(
            json_build_object(
              'image_id', tai.id,
              'image_url', tai.image_url,
              'uploaded_at', tai.uploaded_at
            )
          ) FILTER (WHERE tai.id IS NOT NULL),
          '[]'
        ) AS images

      FROM task_activity ta

      JOIN task_master tm
        ON ta.task_master_id = tm.task_id

      JOIN work_locations wl
        ON ta.work_location_id = wl.location_id

      JOIN employees e
        ON ta.employee_id = e.employee_id

      LEFT JOIN task_activity_images tai
        ON ta.activity_id = tai.task_activity_id

      WHERE ta.task_date = $1

      GROUP BY 
        ta.activity_id,
        tm.task_name,
        tm.role,
        wl.location_id,
        wl.location_text,
        e.employee_id,
        e.first_name,
        e.last_name,
        ta.status,
        ta.started_at,
        ta.completed_at
      ORDER BY ta.started_at DESC NULLS LAST
    `,
      [selectedDate],
    );

    res.json({
      tasks: result.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server Error" });
  }
};
