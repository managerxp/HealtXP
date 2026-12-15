import pool from "../../config/database.js";

// Helper to generate unique numbers for orders, sessions, bills etc.
const genNo = (prefix) => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const r = String(Math.floor(Math.random() * 9000) + 1000);
  return `${prefix}-${d}-${r}`;
};

export const getPatientsWithoutCasesheet = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*
      FROM patients p
      WHERE NOT EXISTS (
        SELECT 1
        FROM casesheets c
        WHERE c.patient_id = p.patient_id
      )
      ORDER BY p.first_name`
    );

    res.json({ success: true, data: rows });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
};



// Master data management
// procedure_master
export const getProcedureMaster = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT pm.* ,d.department, sim.price as cost
      FROM procedure_master pm
      JOIN departments d ON d.dept_id = pm.department_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = pm.id AND sim.service_type = 'procedure'
      WHERE pm.is_active = TRUE ORDER BY name`,
    );
    res.json({ success: true, data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
};

export const createProcedureMaster = async (req, res) => {
  try {
    const { name, duration, department_id, description } = req.body;
    if (!name) return res.status(400).json({ error: "Name is required" });
    const {
      rows: [p],
    } = await pool.query(
      `INSERT INTO procedure_master (name, duration, department_id, description)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [name, duration || 60, department_id || null, description || null],
    );
    res.status(201).json({ success: true, data: p });
  } catch (e) {
    if (e.code === "23505")
      return res.status(400).json({ error: "Procedure name already exists" });
    res.status(500).json({ success: false, error: e.message });
  }
};

export const updateProcedureMaster = async (req, res) => {
  try {
    const { name, duration, department_id, description, is_active } = req.body;
    const {
      rows: [p],
    } = await pool.query(
      `UPDATE procedure_master SET name=$1,duration=$2,department_id=$3,
       description=$4,is_active=$5 WHERE id=$6 RETURNING *`,
      [
        name,
        duration,
        department_id || null,
        description,
        is_active ?? true,
        req.params.id,
      ],
    );
    if (!p) return res.status(404).json({ error: "Not found" });
    res.json({ success: true, data: p });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
};

//Get equipments that can be used for procedures (is_procedure_asset = true)
export const getProcedureEquipments = async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT a.*,

         -- Location details (if exists)
        al.asset_location_id,
        al.location_level,
        al.assigned_date,

        b.building_id,
        b.building_name,

        f.floor_id,
        f.floor_name,
        f.floor_code,

        w.ward_id,
        w.ward_name,
        w.ward_code,

        r.room_id,
        r.room_name

      FROM asset_master a

      JOIN items_master im 
        ON im.item_id = a.asset_item_id

        LEFT JOIN asset_location al 
          ON a.asset_id = al.asset_id
         AND al.is_active = TRUE

        LEFT JOIN buildings b 
          ON b.building_id = al.building_id

        LEFT JOIN floors f 
          ON f.floor_id = al.floor_id

        LEFT JOIN wards w 
          ON w.ward_id = al.ward_id

        LEFT JOIN rooms r 
          ON r.room_id = al.room_id

      WHERE im.is_procedure_asset = TRUE
        AND a.asset_status = 'Active'
      ORDER BY a.asset_name;
    `);

    res.json({ success: true, data: rows });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
};

// Step 1: Create Order
export const createOrder = async (req, res) => {
  try {
    await pool.query("BEGIN");
    const {
      patient_id,
      doctor_id,
      procedure_id,
      total_sessions,
      priority,
      notes,
      casesheet_id,
      from,
    } = req.body;

    if (!patient_id || !doctor_id || !procedure_id)
      return res
        .status(400)
        .json({ error: "patient_id, doctor_id, procedure_id are required" });

    const order_no = genNo("PROC-ORD");

    //1. Creating Procedure Order for patient
    const {
      rows: [order],
    } = await pool.query(
      `INSERT INTO procedure_orders
         (order_no,patient_id,doctor_id,procedure_id,total_sessions,priority,notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        order_no,
        patient_id,
        doctor_id,
        procedure_id,
        total_sessions || 1,
        priority || "Routine",
        notes || null,
      ],
    );

    //IF patient is IP or OP, insert into services consumed table for billing
    if (from === "IP" || from === "OP") {
      //1. get service_id, price, currency from service_item_mapping table
      const serviceItemMapQuery = `
      SELECT service_id, price, currency 
      FROM service_item_mapping
      WHERE service_type = 'procedure' AND service_ref_id = $1`;

      const getProcedureService = await pool.query(serviceItemMapQuery, [
        procedure_id,
      ]);

      const { service_id, price, currency } = getProcedureService.rows[0];

      await pool.query(
        `
        INSERT INTO service_consumed (
          service_id,
          patient_id,
          casesheet_id,
          price,
          currency
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [service_id, patient_id, casesheet_id, price * total_sessions, currency],
      );
    }

    await pool.query("COMMIT");
    res.status(201).json({ success: true, data: order });
  } catch (e) {
    console.error(e);
    await pool.query("ROLLBACK");
    res.status(500).json({ success: false, error: e.message });
  }
};
export const getOrders = async (req, res) => {
  try {
    const { status, patient_id } = req.query;

    let where = "WHERE 1=1";
    const params = [];

    if (status) {
      params.push(status);
      where += ` AND po.status = $${params.length}`;
    }

    if (patient_id) {
      params.push(patient_id);
      where += ` AND po.patient_id = $${params.length}`;
    }

    const query = `
      SELECT 
          po.id,
          po.order_no,
          po.patient_id,
          po.total_sessions,
          po.status,
          po.prescribed_at,

          pm.name AS procedure_name,
          pm.duration,
          d.department,

          sim.price AS unit_cost,

          p.first_name || ' ' || p.last_name AS patient_name,

          COALESCE(ps.actual_completed, 0) AS completed_sessions,
          COALESCE(ps.scheduled_count, 0) AS scheduled_sessions,
          COALESCE(ps.total_session_records, 0) AS total_session_records

      FROM procedure_orders po

      JOIN procedure_master pm 
           ON pm.id = po.procedure_id

      LEFT JOIN service_item_mapping sim 
           ON sim.service_ref_id = pm.id 
          AND sim.service_type = 'procedure'

      JOIN departments d 
           ON d.dept_id = pm.department_id

      JOIN patients p 
           ON p.patient_id = po.patient_id

      -- Session Aggregation
      LEFT JOIN (
          SELECT 
              order_id,
              COUNT(CASE WHEN status = 'Completed' THEN 1 END) AS actual_completed,
              COUNT(CASE WHEN status = 'Scheduled' THEN 1 END) AS scheduled_count,
              COUNT(id) AS total_session_records
          FROM procedure_sessions
          GROUP BY order_id
      ) ps ON ps.order_id = po.id

      ${where}

      ORDER BY po.prescribed_at DESC
      LIMIT 200
    `;

    const { rows } = await pool.query(query, params);

    res.json({
      success: true,
      count: rows.length,
      data: rows,
    });

  } catch (e) {
    console.error("getOrders error:", e);
    res.status(500).json({
      success: false,
      error: e.message,
    });
  }
};
// export const getOrders = async (req, res) => {
//   try {
//     const { status, patient_id } = req.query;
//     let where = "WHERE 1=1";
//     const params = [];
//     if (status) {
//       params.push(status);
//       where += ` AND po.status=$${params.length}`;
//     }
//     if (patient_id) {
//       params.push(patient_id);
//       where += ` AND po.patient_id=$${params.length}`;
//     }

//     const { rows } = await pool.query(
//       `
//       SELECT po.*,
//              pm.name   AS procedure_name, sim.price AS unit_cost,
//              pm.duration,
//              d.department,
//              p.first_name || ' ' || p.last_name AS patient_name,
//              -- Session progress
//              COUNT(CASE WHEN ps.status='Completed' THEN 1 END) AS actual_completed,
//              COUNT(CASE WHEN ps.status='Scheduled' THEN 1 END) AS scheduled_count,
//              COUNT(ps.id) AS total_session_records
//       FROM procedure_orders po
//       JOIN procedure_master pm ON pm.id = po.procedure_id
//       LEFT JOIN procedure_sessions ps ON ps.order_id = po.id
//       LEFT JOIN service_item_mapping sim ON sim.service_ref_id = pm.id AND sim.service_type = 'procedure'
//       JOIN departments d ON d.dept_id = pm.department_id
//       JOIN patients p ON p.patient_id = po.patient_id
//       ${where}
//       GROUP BY po.id, pm.name, pm.duration, d.department, sim.price
//       ORDER BY po.prescribed_at DESC
//       LIMIT 200`,
//       params,
//     );
//     res.json({ success: true, data: rows });
//   } catch (e) {
//     console.error(e);
//     res.status(500).json({ success: false, error: e.message });
//   }
// };

//get order by order id
export const getOrderById = async (req, res) => {
  try {
    const {
      rows: [order],
    } = await pool.query(
      `
      SELECT po.*, pm.name AS procedure_name, sim.price AS unit_cost,
             pm.duration, d.department
      FROM procedure_orders po
      JOIN procedure_master pm ON pm.id = po.procedure_id
      JOIN departments d ON d.dept_id = pm.department_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = pm.id AND sim.service_type = 'procedure'
      WHERE po.id=$1`,
      [req.params.id],
    );
    if (!order) return res.status(404).json({ error: "Order not found" });

    const { rows: sessions } = await pool.query(
      `
      SELECT ps.*
      FROM procedure_sessions ps
      WHERE ps.order_id=$1 ORDER BY ps.session_number ASC`,
      [req.params.id],
    );

    res.json({ success: true, data: { ...order, sessions } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
};

export const updateOrder = async (req, res) => {
  try {
    const { total_sessions, priority, notes, status } = req.body;
    const {
      rows: [order],
    } = await pool.query(
      `UPDATE procedure_orders SET total_sessions=$1,priority=$2,notes=$3,status=$4
       WHERE id=$5 RETURNING *`,
      [total_sessions, priority, notes, status, req.params.id],
    );
    if (!order) return res.status(404).json({ success: false, error: "Procedure order not found" });
    res.json({ success: true, data: order });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
};

// STEP 2: Schedule Sessions
export const scheduleSessions = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { order_id, sessions } = req.body;

    const {
      rows: [order],
    } = await client.query(`SELECT * FROM procedure_orders WHERE id=$1`, [
      order_id,
    ]);
    if (!order) return res.status(404).json({ error: "Order not found" });

    // Check existing sessions count for this order
    const { rows: existingSessions } = await client.query(
      `SELECT COUNT(*) as count FROM procedure_sessions WHERE order_id=$1`,
      [order_id]
    );
    const existingCount = parseInt(existingSessions[0].count);
    const maxSessions = order.total_sessions || 0;
    const newSessionsCount = sessions.length;
    const totalAfterSchedule = existingCount + newSessionsCount;

    if (totalAfterSchedule > maxSessions) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: `Cannot schedule ${newSessionsCount} more sessions. Order allows maximum ${maxSessions} sessions. Currently has ${existingCount} scheduled.`
      });
    }

    const created = [];
    for (const s of sessions) {
      const session_no = genNo("SES");
      const {
        rows: [sess],
      } = await client.query(
        `INSERT INTO procedure_sessions
           (session_no,order_id,session_number,scheduled_time,staff_id,equipment_id,status)
         VALUES ($1,$2,$3,$4,$5,$6,'Scheduled') RETURNING *`,
        [
          session_no,
          order_id,
          s.session_number,
          s.scheduled_time,
          s.staff_id || null,
          s.equipment_id || null,
        ],
      );
      created.push(sess);
    }
    await client.query("COMMIT");
    res.status(201).json({ success: true, data: created });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(500).json({ success: false, error: e.message });
  } finally {
    client.release();
  }
};
export const getSessions = async (req, res) => {
  try {
    const { order_id, status, date } = req.query;
    let where = "WHERE 1=1";
    const params = [];

    if (order_id) {
      params.push(order_id);
      where += ` AND ps.order_id=$${params.length}`;
    }

    if (status) {
      params.push(status);
      where += ` AND ps.status=$${params.length}`;
    }

    if (date) {
      params.push(date);
      where += ` AND ps.scheduled_time::date=$${params.length}`;
    }

    const { rows } = await pool.query(
      `
      SELECT 
        ps.*,
        po.order_no, 
        po.patient_id, 
        po.total_sessions,
        pm.name   AS procedure_name,
        sim.price   AS unit_cost,
        a.asset_name AS equipment_name,

        -- Patient Details
        p.first_name || ' ' || p.last_name AS patient_name,


        -- Asset Location Details
        al.asset_location_id,
        al.location_level,
        al.assigned_date,

        b.building_id,
        b.building_name,

        f.floor_id,
        f.floor_name,
        f.floor_code,

        w.ward_id,
        w.ward_name,
        w.ward_code,

        r.room_id,
        r.room_name,

        -- Full Location Name
        CONCAT(
          b.building_name, ' / ',
          f.floor_name, ' / ',
          w.ward_name, ' / ',
          r.room_name
        ) AS equipment_location

      FROM procedure_sessions ps
      JOIN procedure_orders po  ON po.id = ps.order_id
      JOIN procedure_master pm  ON pm.id = po.procedure_id
      JOIN patients p ON p.patient_id = po.patient_id
      LEFT JOIN asset_master a ON a.asset_id = ps.equipment_id

      LEFT JOIN asset_location al 
        ON a.asset_id = al.asset_id
       AND al.is_active = TRUE

      LEFT JOIN buildings b ON b.building_id = al.building_id
      LEFT JOIN floors f ON f.floor_id = al.floor_id
      LEFT JOIN wards w ON w.ward_id = al.ward_id
      LEFT JOIN rooms r ON r.room_id = al.room_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = pm.id AND sim.service_type = 'procedure'

      ${where}
      ORDER BY ps.scheduled_time ASC
      LIMIT 500
      `,
      params
    );

    res.json({ success: true, data: rows });
  } catch (e) {
    console.error(e);

    res.status(500).json({ success: false, error: e.message });
  }
};

export const updateSession = async (req, res) => {
  try {
    const { scheduled_time, staff_id, equipment_id, notes, status } = req.body;
    //console.log("Updating session with:", { scheduled_time, staff_id, equipment_id, notes, status });
    const {
      rows: [sess],
    } = await pool.query(
      `UPDATE procedure_sessions
       SET scheduled_time=$1, staff_id=$2, equipment_id=$3, status=$4, notes=$5, updated_at=NOW()
       WHERE id=$6 RETURNING *`,
      [
        scheduled_time,
        staff_id || null,
        equipment_id || null,
        status,
        notes || null,
        req.params.id,
      ],
    );
    if (!sess) return res.status(404).json({ error: "Session not found" });
    res.json({ success: true, data: sess });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
};

// ─── STEP 4: Execute — Start / Complete ───────────────────────────────────────
export const startSession = async (req, res) => {
  try {
    const {
      rows: [sess],
    } = await pool.query(
      `UPDATE procedure_sessions
       SET status='In Progress', start_time=NOW()
       WHERE id=$1 AND status='Scheduled'
       RETURNING *`,
      [req.params.id],
    );
    if (!sess)
      return res
        .status(400)
        .json({ error: "Session not found or not in Scheduled state" });

    // // Mark equipment as In Use
    // if (sess.equipment_id) {
    //   await pool.query(
    //     `UPDATE procedure_equipment SET status='In Use' WHERE id=$1`,
    //     [sess.equipment_id],
    //   );
    // }
    res.json({ success: true, data: sess });
  } catch (e) {
    console.error(e);
    res.status(500).json({ success: false, error: e.message });
  }
};

export const completeSession = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { notes } = req.body;
    let report_url = null;
    if (req.file) {
      report_url = `uploads/procedure-reports/${req.file.filename}`;
      console.log("Setting report_url to:", report_url);
    } else {
      console.log("No file received, report_url remains null");
    }

    // Check if vitals have been recorded for this session
    const {
      rows: [existingResult],
    } = await client.query(
      `SELECT id FROM procedure_session_results WHERE session_id=$1`,
      [req.params.id],
    );

    if (!existingResult) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Please record vitals first before completing the session"
      });
    }

    const {
      rows: [sess],
    } = await client.query(
      `UPDATE procedure_sessions
       SET status='Completed', end_time=NOW(), notes=COALESCE($1,notes), report_url=COALESCE($2,report_url)
       WHERE id=$3 AND status='In Progress'
       RETURNING *`,
      [notes || null, report_url, req.params.id],
    );
    console.log("Updated session report_url:", sess.report_url);
    if (!sess)
      return res.status(400).json({ error: "Session not in progress" });

    // Increment completed_sessions on order
    await client.query(
      `UPDATE procedure_orders
       SET completed_sessions = completed_sessions + 1,
           status = CASE
             WHEN completed_sessions + 1 >= total_sessions THEN 'Completed'
             ELSE status
           END
       WHERE id=$1`,
      [sess.order_id],
    );



    await client.query("COMMIT");
    res.json({ success: true, data: sess });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(500).json({ success: false, error: e.message });
  } finally {
    client.release();
  }
};

// ─── STEP 5: Results / Vitals ─────────────────────────────────────────────────
export const addSessionResult = async (req, res) => {
  try {
    const {
      session_id,
      blood_pressure,
      pulse_rate,
      temperature,
      spo2,
      weight,
      observations,
      complications,
      follow_up_needed,
      recorded_by,
    } = req.body;

    // Check if result already exists for this session
    const {
      rows: [existing],
    } = await pool.query(
      `SELECT id FROM procedure_session_results WHERE session_id=$1`,
      [session_id],
    );

    let result;
    if (existing) {
      // Update existing
      const {
        rows: [r],
      } = await pool.query(
        `UPDATE procedure_session_results
         SET blood_pressure=$1,pulse_rate=$2,temperature=$3,spo2=$4,weight=$5,
             observations=$6,complications=$7,follow_up_needed=$8,recorded_by=$9
         WHERE session_id=$10 RETURNING *`,
        [
          blood_pressure || null,
          pulse_rate || null,
          temperature || null,
          spo2 || null,
          weight || null,
          observations || null,
          complications || null,
          follow_up_needed || false,
          recorded_by || null,
          session_id,
        ],
      );
      result = r;
    } else {
      const {
        rows: [r],
      } = await pool.query(
        `INSERT INTO procedure_session_results
           (session_id,blood_pressure,pulse_rate,temperature,spo2,weight,
            observations,complications,follow_up_needed,recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [
          session_id,
          blood_pressure || null,
          pulse_rate || null,
          temperature || null,
          spo2 || null,
          weight || null,
          observations || null,
          complications || null,
          follow_up_needed || false,
          recorded_by || null,
        ],
      );
      result = r;
    }
    res.status(201).json({ success: true, data: result });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
};

export const getSessionResult = async (req, res) => {
  try {
    const {
      rows: [result],
    } = await pool.query(
      `SELECT * FROM procedure_session_results WHERE session_id=$1`,
      [req.params.session_id],
    );
    res.json({ success: true, data: result || null });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
};

//get all sessions for an order and their results
export const getProcedureOrderReport = async (req, res) => {
  try {
    const { orderId } = req.params;

    const { rows } = await pool.query(
      `
      SELECT
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        CONCAT(e.first_name, ' ', e.last_name) AS staff_name,
        pm.name AS procedure_name,
        am.asset_name AS equipment_name,

        po.id AS order_id,
        po.order_no,
        po.patient_id,
        po.doctor_id,
        po.procedure_id,
        po.total_sessions,
        po.completed_sessions,
        po.status AS order_status,
        po.prescribed_at,

        ps.id AS session_id,
        ps.session_no,
        ps.session_number,
        ps.scheduled_time,
        ps.start_time,
        ps.end_time,
        ps.status AS session_status,
        ps.staff_id,
        ps.equipment_id,
        ps.notes AS session_notes,
        ps.report_url,

        pr.id AS result_id,
        pr.blood_pressure,
        pr.pulse_rate,
        pr.temperature,
        pr.spo2,
        pr.weight,
        pr.observations,
        pr.complications,
        pr.follow_up_needed,
        pr.recorded_at

      FROM procedure_orders po

      LEFT JOIN procedure_sessions ps 
        ON ps.order_id = po.id

      -- Only attach results if session exists
      LEFT JOIN procedure_session_results pr
        ON pr.session_id = ps.id

      LEFT JOIN patients p
        ON p.patient_id = po.patient_id

      LEFT JOIN employees e
        ON e.employee_id = po.doctor_id

      LEFT JOIN procedure_master pm
        ON pm.id = po.procedure_id

      LEFT JOIN asset_master am
        ON am.asset_id = ps.equipment_id

      WHERE po.id = $1

      ORDER BY ps.session_number;
      `,
      [orderId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "No data found" });
    }

    // 🔥 Transform into structured JSON
    const order = {
      order_id: rows[0].order_id,
      order_no: rows[0].order_no,
      patient_id: rows[0].patient_id,
      doctor_id: rows[0].doctor_id,
      procedure_id: rows[0].procedure_id,
      total_sessions: rows[0].total_sessions,
      completed_sessions: rows[0].completed_sessions,
      status: rows[0].order_status,
      prescribed_at: rows[0].prescribed_at,
      sessions: [],
      patient_name: rows[0].patient_name,
      procedure_name: rows[0].procedure_name,
    };

    rows.forEach((row) => {
      if (!row.session_id) return;

      order.sessions.push({
        session_id: row.session_id,
        session_no: row.session_no,
        session_number: row.session_number,
        scheduled_time: row.scheduled_time,
        start_time: row.start_time,
        end_time: row.end_time,
        status: row.session_status,
        staff_id: row.staff_id,
        staff_name: rows[0].staff_name,
        equipment_id: row.equipment_id,
        notes: row.session_notes,
        report_url: row.report_url,
        equipment_name: row.equipment_name,

        // ✅ Only include results if exist
        result: row.result_id
          ? {
              blood_pressure: row.blood_pressure,
              pulse_rate: row.pulse_rate,
              temperature: row.temperature,
              spo2: row.spo2,
              weight: row.weight,
              observations: row.observations,
              complications: row.complications,
              follow_up_needed: row.follow_up_needed,
              recorded_at: row.recorded_at,
            }
          : null,
      });
    });

    return res.json(order);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
};


