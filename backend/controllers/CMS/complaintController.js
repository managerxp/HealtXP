import pool from "../../config/database.js";
import fs from "fs";

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

// const logAction = async (
//   client,
//   hospitalId,
//   complaintId,
//   action,
//   oldStatus,
//   newStatus,
//   performedBy,
//   notes = null
// ) => {
//   try {
//     await client.query(
//       `
//       INSERT INTO complaint_logs
//       (
//         hospital_id,
//         complaint_id,
//         action,
//         old_status,
//         new_status,
//         performed_by,
//         notes
//       )
//       VALUES ($1,$2,$3,$4,$5,$6,$7)
//       `,
//       [
//         hospitalId,
//         complaintId,
//         action,
//         oldStatus,
//         newStatus,
//         performedBy,
//         notes
//       ]
//     );
//   } catch (err) {
//     console.error("logAction failed:", err);
//     throw err;
//   }
// };  
const logAction = async (...args) => {
  let db;
  let hospitalId;
  let complaintId;
  let action;
  let oldStatus;
  let newStatus;
  let performedBy;
  let notes;

  // If first arg is client/pool object having query()
  if (args[0] && typeof args[0].query === "function") {
    db = args[0];

    [
      ,
      hospitalId,
      complaintId,
      action,
      oldStatus,
      newStatus,
      performedBy,
      notes = null
    ] = args;
  } else {
    db = pool;

    [
      hospitalId,
      complaintId,
      action,
      oldStatus,
      newStatus,
      performedBy,
      notes = null
    ] = args;
  }

  await db.query(
    `
    INSERT INTO complaint_logs
    (
      hospital_id,
      complaint_id,
      action,
      old_status,
      new_status,
      performed_by,
      notes
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7)
    `,
    [
      hospitalId,
      complaintId,
      action,
      oldStatus,
      newStatus,
      performedBy,
      notes
    ]
  );
};
export const createComplaint = async (req, res) => {
  const client = await pool.connect();

  try {
    console.log("1. createComplaint entered");

    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const { title, description, category, priority, department_id } = req.body;

    let housekeeping = null;
    if (req.body.housekeeping) {
      try {
        housekeeping = JSON.parse(req.body.housekeeping);
      } catch (err) {
        console.log("Housekeeping parse failed");
      }
    }

    const raised_by = req.user.id;
    let finalPriority = priority || "LOW";

    if (housekeeping?.severity === "Infection Risk") {
      finalPriority = "CRITICAL";
    }

    await client.query("BEGIN");
    console.log("2. Transaction started");

    const hospitalRes = await client.query(
      `
      SELECT hospital_code
      FROM hospital_info
      WHERE hospital_id = $1
      `,
      [hospital_id]
    );

    if (hospitalRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Invalid hospital"
      });
    }

    const hospital_code = (hospitalRes.rows[0].hospital_code || `H${hospital_id}`)
      .replace(/\s+/g, "_")
      .toUpperCase();

    await client.query(`LOCK TABLE complaints IN EXCLUSIVE MODE`);

    const seqRes = await client.query(
      `
      SELECT COALESCE(
        MAX(CAST(RIGHT(complaint_number, 5) AS INTEGER)),
        0
      ) + 1 AS next_number
      FROM complaints
      WHERE hospital_id = $1
      `,
      [hospital_id]
    );

    const next_number = seqRes.rows[0].next_number;
    const year = new Date().getFullYear();

    const complaint_number =
      `${hospital_code}-CMS-${year}-${String(next_number).padStart(5, "0")}`;

    console.log("3. Complaint number:", complaint_number);

    const result = await client.query(
      `
      INSERT INTO complaints
      (
        hospital_id,
        title,
        description,
        category,
        priority,
        status,
        raised_by,
        department_id,
        complaint_number
      )
      VALUES
      ($1,$2,$3,$4,$5,'OPEN',$6,$7,$8)
      RETURNING *
      `,
      [
        hospital_id,
        title,
        description,
        category || "GENERAL",
        finalPriority,
        raised_by,
        department_id || null,
        complaint_number
      ]
    );

    console.log("4. Complaint inserted");

    const complaint = result.rows[0];

    // Housekeeping
    if (category === "HOUSEKEEPING" && housekeeping) {
      await client.query(
        `
        INSERT INTO housekeeping_details
        (
          hospital_id,
          complaint_id,
          area_type,
          issue_type,
          severity,
          location_description
        )
        VALUES ($1,$2,$3,$4,$5,$6)
        `,
        [
          hospital_id,
          complaint.complaint_id,
          housekeeping.area_type,
          housekeeping.issue_type,
          housekeeping.severity,
          housekeeping.location_description
        ]
      );

      console.log("5. Housekeeping inserted");
    }

    // Attachments
    if (req.files?.length > 0) {
      for (const file of req.files) {
        await client.query(
          `
          INSERT INTO complaint_attachments
          (
            hospital_id,
            complaint_id,
            file_name,
            file_path,
            file_type,
            uploaded_by
          )
          VALUES ($1,$2,$3,$4,$5,$6)
          `,
          [
            hospital_id,
            complaint.complaint_id,
            file.originalname,
            `/uploads/complaints/${hospital_code}/${file.filename}`,
            file.mimetype,
            raised_by
          ]
        );
      }

      console.log("6. Attachments inserted");
    }

    await logAction(
      client,
      hospital_id,
      complaint.complaint_id,
      "CREATED",
      null,
      "OPEN",
      raised_by
    );

    console.log("7. Log inserted");

    await client.query("COMMIT");
    console.log("8. Commit done");

    return res.status(201).json({
      success: true,
      message: "Complaint raised successfully",
      data: complaint
    });

  } catch (error) {
    try {
      await client.query("ROLLBACK");
      console.log("Transaction rolled back");
    } catch (rollbackErr) {
      console.error("Rollback failed:", rollbackErr);
    }

    // Delete uploaded files if DB failed
    if (req.files?.length) {
      for (const file of req.files) {
        try {
          if (file.path && fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
            console.log("Deleted uploaded file:", file.path);
          }
        } catch (cleanupErr) {
          console.error("File cleanup failed:", cleanupErr);
        }
      }
    }

    console.error("FULL ERROR:", error);
    console.error("STACK:", error.stack);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create complaint"
    });

  } finally {
    client.release();
  }
};


export const getComplaints = async (req, res) => {
  try {
    const { status, category, view } = req.query;
    const userId = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    let query = `
      SELECT
        c.*,
        re.first_name || ' ' || re.last_name AS raised_by_name,
        ae.first_name || ' ' || ae.last_name AS assigned_to_name,
        hd.area_type,
        hd.issue_type,
        hd.severity,

        (
          SELECT COUNT(*)
          FROM complaint_attachments ca
          WHERE ca.complaint_id = c.complaint_id
            AND ca.hospital_id = c.hospital_id
        )::int AS attachment_count

      FROM complaints c

      LEFT JOIN employees re
        ON c.raised_by = re.employee_id

      LEFT JOIN employees ae
        ON c.assigned_to = ae.employee_id

      LEFT JOIN housekeeping_details hd
        ON c.complaint_id = hd.complaint_id
       AND hd.hospital_id = c.hospital_id

      WHERE c.hospital_id = $1
    `;

    const params = [hospital_id];
    let idx = 2;

    if (view === "my") {
      query += ` AND c.raised_by = $${idx}`;
      params.push(userId);
      idx++;
    } else if (view === "assigned") {
      query += ` AND c.assigned_to = $${idx}`;
      params.push(userId);
      idx++;
    }

    if (status) {
      query += ` AND c.status = $${idx}`;
      params.push(status);
      idx++;
    }

    if (category) {
      query += ` AND c.category = $${idx}`;
      params.push(category);
      idx++;
    }

    query += ` ORDER BY c.created_at DESC`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching complaints:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch complaints"
    });
  }
};

export const getComplaintById = async (req, res) => {
  try {
    const { id } = req.params;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const result = await pool.query(
      `
      SELECT
         c.*,
         re.first_name || ' ' || re.last_name AS raised_by_name,
         ae.first_name || ' ' || ae.last_name AS assigned_to_name,
         hd.area_type,
         hd.issue_type,
         hd.severity,
         hd.location_description
      FROM complaints c

      LEFT JOIN employees re
        ON c.raised_by = re.employee_id

      LEFT JOIN employees ae
        ON c.assigned_to = ae.employee_id

      LEFT JOIN housekeeping_details hd
        ON c.complaint_id = hd.complaint_id
       AND hd.hospital_id = c.hospital_id

      WHERE c.complaint_id = $1
        AND c.hospital_id = $2
      `,
      [id, hospital_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found"
      });
    }

    const comments = await pool.query(
      `
      SELECT
        cc.*,
        e.first_name || ' ' || e.last_name AS commenter_name
      FROM complaint_comments cc

      LEFT JOIN employees e
        ON cc.commented_by = e.employee_id

      WHERE cc.complaint_id = $1
        AND cc.hospital_id = $2

      ORDER BY cc.created_at ASC
      `,
      [id, hospital_id]
    );

    const logs = await pool.query(
      `
      SELECT
        cl.*,
        e.first_name || ' ' || e.last_name AS performed_by_name
      FROM complaint_logs cl

      LEFT JOIN employees e
        ON cl.performed_by = e.employee_id

      WHERE cl.complaint_id = $1
        AND cl.hospital_id = $2

      ORDER BY cl.created_at ASC
      `,
      [id, hospital_id]
    );

    const attachments = await pool.query(
      `
      SELECT *
      FROM complaint_attachments
      WHERE complaint_id = $1
        AND hospital_id = $2
      ORDER BY created_at ASC
      `,
      [id, hospital_id]
    );

    res.json({
      success: true,
      data: {
        ...result.rows[0],
        comments: comments.rows,
        logs: logs.rows,
        attachments: attachments.rows
      }
    });

  } catch (error) {
    console.error("Error fetching complaint:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch complaint"
    });
  }
};

export const assignComplaint = async (req, res) => {
  try {
    const { complaint_id, assigned_to } = req.body;
    const performedBy = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const existing = await pool.query(
      `
      SELECT *
      FROM complaints
      WHERE complaint_id = $1
        AND hospital_id = $2
      `,
      [complaint_id, hospital_id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found"
      });
    }

    // Optional but recommended: validate assigned employee belongs to same hospital
    const empCheck = await pool.query(
      `
      SELECT employee_id
      FROM employees
      WHERE employee_id = $1
        AND hospital_id = $2
      `,
      [assigned_to, hospital_id]
    );

    if (empCheck.rowCount === 0) {
      return res.status(400).json({
        success: false,
        message: "Assigned employee not found in this hospital"
      });
    }

    const oldStatus = existing.rows[0].status;
    const newStatus = oldStatus === "OPEN" ? "IN_PROGRESS" : oldStatus;

    const result = await pool.query(
      `
      UPDATE complaints
      SET assigned_to = $1,
          status = $2,
          updated_at = NOW()
      WHERE complaint_id = $3
        AND hospital_id = $4
      RETURNING *
      `,
      [assigned_to, newStatus, complaint_id, hospital_id]
    );

    await logAction(
      hospital_id,
      complaint_id,
      "ASSIGNED",
      oldStatus,
      newStatus,
      performedBy,
      `Assigned to employee ${assigned_to}`
    );

    res.json({
      success: true,
      message: "Complaint assigned",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error assigning complaint:", error);

    res.status(500).json({
      success: false,
      message: "Failed to assign complaint"
    });
  }
};

export const updateComplaintStatus = async (req, res) => {
  try {
    const { complaint_id, status, notes } = req.body;
    const performedBy = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const existing = await pool.query(
      `
      SELECT *
      FROM complaints
      WHERE complaint_id = $1
        AND hospital_id = $2
      `,
      [complaint_id, hospital_id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found"
      });
    }

    const oldStatus = existing.rows[0].status;

    const validTransitions = {
      OPEN: ["IN_PROGRESS"],
      IN_PROGRESS: ["RESOLVED"],
      RESOLVED: ["RESOLVED_PENDING_CONFIRMATION"],
      RESOLVED_PENDING_CONFIRMATION: ["CLOSED"],
    };

    if (
      validTransitions[oldStatus] &&
      !validTransitions[oldStatus].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: `Invalid transition: ${oldStatus} → ${status}`,
      });
    }

    let query = `
      UPDATE complaints
      SET status = $1,
          updated_at = NOW()
    `;
    const params = [status];

    if (status === "RESOLVED") query += `, resolved_at = NOW()`;
    if (status === "CLOSED") query += `, closed_at = NOW()`;

    query += `
      WHERE complaint_id = $2
        AND hospital_id = $3
      RETURNING *
    `;

    params.push(complaint_id, hospital_id);

    const result = await pool.query(query, params);

    await logAction(
      hospital_id,
      complaint_id,
      "STATUS_CHANGED",
      oldStatus,
      status,
      performedBy,
      notes || null
    );

    if (status === "RESOLVED") {
      const otp = generateOtp();
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      await pool.query(
        `
        INSERT INTO complaint_otp
        (
          hospital_id,
          complaint_id,
          otp,
          expires_at
        )
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (complaint_id)
        DO UPDATE
        SET otp = $3,
            expires_at = $4,
            attempts = 0
        `,
        [hospital_id, complaint_id, otp, expiresAt]
      );

      await pool.query(
        `
        INSERT INTO complaint_message_logs
        (
          hospital_id,
          complaint_id,
          message_type,
          recipient,
          message_content,
          status
        )
        VALUES ($1, $2, 'OTP', $3, $4, 'SENT')
        `,
        [
          hospital_id,
          complaint_id,
          `employee_${existing.rows[0].raised_by}`,
          `Complaint ${existing.rows[0].complaint_number || `#${complaint_id}`
          } resolved. Closure OTP: ${otp} (valid 30 min)`,
        ]
      );

      console.log(
        `[CMS OTP] Complaint #${complaint_id} | OTP: ${otp} | Reporter: employee_${existing.rows[0].raised_by}`
      );

      return res.json({
        success: true,
        message:
          "Complaint resolved. OTP sent to reporter for closure confirmation.",
        data: result.rows[0],
        otp_sent: true,
      });
    }

    res.json({
      success: true,
      message: "Status updated",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating status:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update status",
    });
  }
};

export const addComment = async (req, res) => {
  try {
    const { complaint_id, comment } = req.body;
    const commented_by = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const complaintCheck = await pool.query(
      `
      SELECT complaint_id
      FROM complaints
      WHERE complaint_id = $1
        AND hospital_id = $2
      `,
      [complaint_id, hospital_id]
    );

    if (complaintCheck.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found"
      });
    }

    const result = await pool.query(
      `
      INSERT INTO complaint_comments
      (
        hospital_id,
        complaint_id,
        commented_by,
        comment
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [hospital_id, complaint_id, commented_by, comment]
    );

    await logAction(
      hospital_id,
      complaint_id,
      "COMMENT_ADDED",
      null,
      null,
      commented_by,
      comment.substring(0, 100)
    );

    res.status(201).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error adding comment:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add comment"
    });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const { complaint_id, otp } = req.body;
    const performedBy = req.user?.id;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const otpRecord = await pool.query(
      `
      SELECT *
      FROM complaint_otp
      WHERE complaint_id = $1
        AND hospital_id = $2
        AND expires_at > NOW()
      `,
      [complaint_id, hospital_id]
    );

    if (otpRecord.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP expired or not found"
      });
    }

    const { otp: storedOtp, attempts } = otpRecord.rows[0];

    if (attempts >= 5) {
      return res.status(400).json({
        success: false,
        message: "Too many failed attempts. Request a new OTP."
      });
    }

    if (storedOtp !== otp) {
      await pool.query(
        `
        UPDATE complaint_otp
        SET attempts = attempts + 1
        WHERE complaint_id = $1
          AND hospital_id = $2
        `,
        [complaint_id, hospital_id]
      );

      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    await pool.query(
      `
      UPDATE complaints
      SET status = 'CLOSED',
          closed_at = NOW(),
          updated_at = NOW()
      WHERE complaint_id = $1
        AND hospital_id = $2
      `,
      [complaint_id, hospital_id]
    );

    await pool.query(
      `
      DELETE FROM complaint_otp
      WHERE complaint_id = $1
        AND hospital_id = $2
      `,
      [complaint_id, hospital_id]
    );

    await logAction(
      hospital_id,
      complaint_id,
      "OTP_VERIFIED",
      "RESOLVED_PENDING_CONFIRMATION",
      "CLOSED",
      performedBy,
      "Closure confirmed via OTP"
    );

    res.json({
      success: true,
      message: "OTP verified. Complaint closed."
    });

  } catch (error) {
    console.error("Error verifying OTP:", error);

    res.status(500).json({
      success: false,
      message: "Failed to verify OTP"
    });
  }
};

export const resendOtp = async (req, res) => {
  try {
    const { complaint_id } = req.body;
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const complaint = await pool.query(
      `
      SELECT *
      FROM complaints
      WHERE complaint_id = $1
        AND hospital_id = $2
        AND status IN ('RESOLVED', 'RESOLVED_PENDING_CONFIRMATION')
      `,
      [complaint_id, hospital_id]
    );

    if (complaint.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Complaint is not in a resolved state"
      });
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    await pool.query(
      `
      INSERT INTO complaint_otp
      (
        hospital_id,
        complaint_id,
        otp,
        expires_at
      )
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (complaint_id)
      DO UPDATE
      SET otp = $3,
          expires_at = $4,
          attempts = 0
      `,
      [hospital_id, complaint_id, otp, expiresAt]
    );

    await pool.query(
      `
      INSERT INTO complaint_message_logs
      (
        hospital_id,
        complaint_id,
        message_type,
        recipient,
        message_content,
        status
      )
      VALUES ($1, $2, 'OTP', $3, $4, 'SENT')
      `,
      [
        hospital_id,
        complaint_id,
        `employee_${complaint.rows[0].raised_by}`,
        `Complaint ${complaint.rows[0].complaint_number || `#${complaint_id}`
        } closure OTP (resent): ${otp} (valid 30 min)`,
      ]
    );

    console.log(
      `[CMS OTP RESEND] Complaint #${complaint_id} | OTP: ${otp}`
    );

    res.json({
      success: true,
      message: "OTP resent successfully."
    });

  } catch (error) {
    console.error("Error resending OTP:", error);

    res.status(500).json({
      success: false,
      message: "Failed to resend OTP"
    });
  }
};


export const getEmployeesForAssignment = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const result = await pool.query(
      `
      SELECT
        employee_id,
        first_name || ' ' || last_name AS name,
        role,
        department
      FROM employees
      WHERE hospital_id = $1
      ORDER BY first_name
      `,
      [hospital_id]
    );

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching employees:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch employees"
    });
  }
};

export const getDepartments = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const result = await pool.query(
      `
      SELECT
        dept_id,
        department
      FROM departments
      WHERE hospital_id = $1
        AND is_active = true
      ORDER BY department
      `,
      [hospital_id]
    );

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching departments:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch departments"
    });
  }
};


export const getAnalytics = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({
        success: false,
        message: "Hospital authentication required"
      });
    }

    const [
      statusDist,
      priorityDist,
      categoryDist,
      dailyTrend,
      monthlyTrend,
      resolutionTime,
      topAssignees,
      deptBreakdown,
    ] = await Promise.all([

      // Status distribution
      pool.query(
        `
        SELECT status, COUNT(*)::int AS count
        FROM complaints
        WHERE hospital_id = $1
        GROUP BY status
        ORDER BY count DESC
        `,
        [hospital_id]
      ),

      // Priority distribution
      pool.query(
        `
        SELECT priority, COUNT(*)::int AS count
        FROM complaints
        WHERE hospital_id = $1
        GROUP BY priority
        ORDER BY CASE priority
          WHEN 'CRITICAL' THEN 1
          WHEN 'HIGH' THEN 2
          WHEN 'MEDIUM' THEN 3
          WHEN 'LOW' THEN 4
        END
        `,
        [hospital_id]
      ),

      // Category distribution
      pool.query(
        `
        SELECT category, COUNT(*)::int AS count
        FROM complaints
        WHERE hospital_id = $1
        GROUP BY category
        ORDER BY count DESC
        `,
        [hospital_id]
      ),

      // Daily new complaints — last 30 days
      pool.query(
        `
        SELECT
          TO_CHAR(DATE(created_at), 'DD Mon') AS date,
          COUNT(*)::int AS raised
        FROM complaints
        WHERE hospital_id = $1
          AND created_at >= NOW() - INTERVAL '30 days'
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at)
        `,
        [hospital_id]
      ),

      // Monthly raised vs closed — last 6 months
      pool.query(
        `
        SELECT
          TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YYYY') AS month,
          COUNT(*)::int AS raised,
          COUNT(*) FILTER (WHERE status = 'CLOSED')::int AS closed
        FROM complaints
        WHERE hospital_id = $1
          AND created_at >= NOW() - INTERVAL '6 months'
        GROUP BY DATE_TRUNC('month', created_at)
        ORDER BY DATE_TRUNC('month', created_at)
        `,
        [hospital_id]
      ),

      // Avg resolution time in hours
      pool.query(
        `
        SELECT ROUND(
          AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600)::numeric,
          1
        ) AS avg_hours
        FROM complaints
        WHERE hospital_id = $1
          AND resolved_at IS NOT NULL
        `,
        [hospital_id]
      ),

      // Top 5 assignees by complaint count
      pool.query(
        `
        SELECT
          e.first_name || ' ' || e.last_name AS name,
          COUNT(*)::int AS count
        FROM complaints c
        JOIN employees e
          ON c.assigned_to = e.employee_id
        WHERE c.hospital_id = $1
          AND e.hospital_id = $1
          AND c.assigned_to IS NOT NULL
        GROUP BY e.employee_id, e.first_name, e.last_name
        ORDER BY count DESC
        LIMIT 5
        `,
        [hospital_id]
      ),

      // Department breakdown
      pool.query(
        `
        SELECT
          d.department AS name,
          COUNT(*)::int AS count
        FROM complaints c
        JOIN departments d
          ON c.department_id = d.dept_id
        WHERE c.hospital_id = $1
          AND d.hospital_id = $1
          AND c.department_id IS NOT NULL
        GROUP BY d.dept_id, d.department
        ORDER BY count DESC
        `,
        [hospital_id]
      ),
    ]);

    const total = statusDist.rows.reduce((s, r) => s + r.count, 0);

    const open =
      statusDist.rows.find((r) => r.status === "OPEN")?.count || 0;

    const inProg =
      statusDist.rows.find((r) => r.status === "IN_PROGRESS")?.count || 0;

    const resolved =
      statusDist.rows.find((r) => r.status === "RESOLVED")?.count || 0;

    const closed =
      statusDist.rows.find((r) => r.status === "CLOSED")?.count || 0;

    const critical =
      priorityDist.rows.find((r) => r.priority === "CRITICAL")?.count || 0;

    res.json({
      success: true,
      data: {
        summary: {
          total,
          open,
          inProg,
          resolved,
          closed,
          critical
        },
        statusDist: statusDist.rows,
        priorityDist: priorityDist.rows,
        categoryDist: categoryDist.rows,
        dailyTrend: dailyTrend.rows,
        monthlyTrend: monthlyTrend.rows,
        avgResolutionHrs: resolutionTime.rows[0]?.avg_hours || null,
        topAssignees: topAssignees.rows,
        deptBreakdown: deptBreakdown.rows,
      },
    });

  } catch (error) {
    console.error("Error fetching analytics:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch analytics"
    });
  }
};
