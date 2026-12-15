import pool from "../../config/database.js";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";

const generateSlots = async ({
  client,
  shiftId,
  employeeId,
  shiftDate,
  fromTime,
  toTime,
  slotDuration,
}) => {
  let start = new Date(`${shiftDate}T${fromTime}:00`);
  const endLimit = new Date(`${shiftDate}T${toTime}:00`);
  
  // Get the maximum slot number for this employee on this date
  const maxSlotResult = await client.query(
    `
    SELECT COALESCE(MAX(slot_no), 0) as max_slot_no
    FROM doctor_slots
    WHERE employee_id = $1 AND slot_date = $2
    `,
    [employeeId, shiftDate]
  );
  
  // Start from next available slot number (continues from previous shifts)
  let slotNumber = maxSlotResult.rows[0].max_slot_no + 1;
  
  // If no slots exist for this employee on this date, start from 1
  if (slotNumber === 1) {
    slotNumber = 1;
  }

  while (start < endLimit) {
    const end = new Date(start.getTime() + slotDuration * 60000);
    const startTimeStr = start.toTimeString().slice(0, 5);
    const endTimeStr = end.toTimeString().slice(0, 5);

    // Check if this time slot already exists for this employee on this date
    const existingSlot = await client.query(
      `
      SELECT slot_no FROM doctor_slots
      WHERE employee_id = $1 
        AND slot_date = $2 
        AND slot_start_time = $3
      `,
      [employeeId, shiftDate, startTimeStr]
    );

    // If slot doesn't exist, create it with the next available slot number
    if (existingSlot.rows.length === 0) {
      await client.query(
        `
        INSERT INTO doctor_slots
        (shift_id, employee_id, slot_date, slot_start_time, slot_end_time, slot_no)
        VALUES ($1, $2, $3, $4, $5, $6)
        `,
        [
          shiftId,
          employeeId,
          shiftDate,
          startTimeStr,
          endTimeStr,
          slotNumber
        ],
      );
      slotNumber++;
    } else {
      // Slot already exists, skip it but keep the slot number counter
      console.log(`Slot at ${startTimeStr} already exists with slot_no ${existingSlot.rows[0].slot_no}`);
    }

    start = end;
  }
};

export const createDoctorShifts = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  try {
    const {
      shifts = [],
      selectedPrevLocationId,
      created_by = null,
      created_at = null,
    } = req.body; // array from frontend

    if (!Array.isArray(shifts) || shifts.length === 0) {
      return res.status(400).json({ message: "Invalid shift data" });
    }

    await client.query("BEGIN");

    // Work location handling logic
    let work_location_id;

    // 1 Check if user selected an existing work location
    if (selectedPrevLocationId && selectedPrevLocationId.location_id) {
      // Use the existing location directly
      work_location_id = selectedPrevLocationId.location_id;
    }
    //If not provided
    else {
      throw new Error("No valid location provided for shift assignment.");
    }

    const skippedShifts = [];
    const createdShifts = [];
    //docotr shift master insert + slot generation
    for (const shift of shifts) {
      const { employeeId, shiftDate, fromTime, toTime, slotDuration } = shift;

      const existingShift = await client.query(
        `
      SELECT shift_id
      FROM doctor_shift_master
      WHERE hospital_id = $1
        AND employee_id = $2
        AND shift_date = $3
        AND from_time < $5
        AND to_time > $4
        AND is_active = TRUE
      `,
        [hospital_id, employeeId, shiftDate, fromTime, toTime],
      );

      if (existingShift.rowCount > 0) {
        skippedShifts.push({
          employeeId,
          shiftDate,
          fromTime,
          toTime,
        });
        continue;
      }

      // 1 Insert shift master
      const shiftResult = await client.query(
        `
        INSERT INTO doctor_shift_master
        (employee_id, work_location_id, shift_date, from_time, to_time, slot_duration, created_by, created_at, hospital_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING shift_id
        `,
        [
          employeeId,
          work_location_id,
          shiftDate,
          fromTime,
          toTime,
          slotDuration,
          created_by,
          created_at,
          hospital_id,
        ],
      );

      const shiftId = shiftResult.rows[0].shift_id;

      createdShifts.push({
        employeeId,
        shiftDate,
        fromTime,
        toTime,
      });

      // 2 Generate slots automatically
      await generateSlots({
        client,
        shiftId,
        employeeId,
        shiftDate,
        fromTime,
        toTime,
        slotDuration,
      });
    }

    await client.query("COMMIT");

    let responseMessage = "Shifts created successfully.";
    if (skippedShifts.length > 0) {
      if (createdShifts.length > 0) {
        responseMessage = `${createdShifts.length} shift(s) created successfully. ${skippedShifts.length} overlapping shift(s) were skipped.`;
      } else {
        responseMessage = "All shifts were skipped because they overlap with existing shifts.";
      }
    }

    res.status(201).json({
      success: true,
      message: responseMessage,
      data: {
        created: createdShifts,
        skipped: skippedShifts,
        createdCount: createdShifts.length,
        skippedCount: skippedShifts.length,
      },
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: "Error creating shifts" });
  } finally {
    client.release();
  }
};

export const getAllDoctorShifts = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required",
      });
    }

    const query = `
      SELECT
        dsm.shift_id,
        dsm.employee_id,
        dsm.shift_date,
        dsm.from_time,
        dsm.to_time,
        dsm.slot_duration,

        e.first_name,
        e.last_name,
        e.specialization,

        wl.location_text AS work_location,

        COALESCE(
          json_agg(
            json_build_object(
              'slot_id', ds.slot_id,
              'slot_start_time', ds.slot_start_time,
              'slot_end_time', ds.slot_end_time,
              'status', ds.status
            )
            ORDER BY ds.slot_start_time
          ) FILTER (WHERE ds.slot_id IS NOT NULL),
          '[]'
        ) AS slots

      FROM doctor_shift_master dsm

      JOIN employees e
        ON e.employee_id = dsm.employee_id

      LEFT JOIN doctor_slots ds
        ON ds.shift_id = dsm.shift_id

      LEFT JOIN work_locations wl
        ON wl.location_id = dsm.work_location_id

      WHERE dsm.hospital_id = $1

      GROUP BY
        dsm.shift_id,
        e.first_name,
        e.last_name,
        e.specialization,
        wl.location_text

      ORDER BY
        dsm.shift_date DESC,
        dsm.from_time ASC;
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      message: "Doctor shifts fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching doctor shifts:", error);
    res.status(500).json({
      message: "Error fetching doctor shifts",
    });
  }
};

// GET slots of a doctor by employee_id
export const getDoctorSlotsById = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const query = `
  SELECT
    ds.employee_id AS emp_id,
    TO_CHAR(ds.slot_date, 'YYYY-MM-DD') AS date,

    COUNT(ds.slot_id) AS total_slots,

    COUNT(ds.slot_id) FILTER (
      WHERE ds.status = 'Booked'
        OR  (ds.status = 'Reserved' AND ds.reserved_until > NOW())
    ) AS reserved_slots,

    COALESCE(
      json_agg(
        json_build_object(
          'slot_id',   ds.slot_id,
          'slot_no',   ds.slot_no,
          'start_time', ds.slot_start_time,
          'end_time',   ds.slot_end_time,
          'status', CASE
            WHEN ds.status = 'Reserved' AND ds.reserved_until < NOW() THEN 'Available'
            ELSE ds.status
          END,
          'reserved_until', ds.reserved_until
        )
        ORDER BY ds.slot_start_time
      ) FILTER (WHERE ds.slot_id IS NOT NULL),
      '[]'
    ) AS time_slots,

    COUNT(ds.slot_id) FILTER (
      WHERE ds.status = 'Available'
        OR  (ds.status = 'Reserved' AND ds.reserved_until < NOW())
    ) AS available_slots,

    e.first_name || ' ' || e.last_name AS doctor_name,
    e.designation,
    e.specialization

  FROM doctor_slots ds

  JOIN employees e
    ON e.employee_id = ds.employee_id

  WHERE ds.employee_id = $1

  GROUP BY
    ds.employee_id,
    ds.slot_date,
    e.first_name,
    e.last_name,
    e.designation,
    e.specialization

  ORDER BY ds.slot_date DESC;
`;

    const result = await pool.query(query, [doctorId]);

    res.status(200).json({
      message: "Doctor slots fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching doctor slots:", error);
    res.status(500).json({
      message: "Error fetching doctor slots",
    });
  }
};

export const getDoctorSlotsByIdToday = async (req, res) => {
  try {
    const { doctorId } = req.params;
    
    // Get today's date
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const query = `
      SELECT
        ds.employee_id AS emp_id,
        TO_CHAR(ds.slot_date, 'YYYY-MM-DD') AS date,

        COUNT(ds.slot_id) AS total_slots,

        COUNT(ds.slot_id) FILTER (
          WHERE ds.status = 'Booked'
            OR  (ds.status = 'Reserved' AND ds.reserved_until > NOW())
        ) AS reserved_slots,

        COALESCE(
          json_agg(
            json_build_object(
              'slot_id',   ds.slot_id,
              'slot_no',   ds.slot_no,
              'start_time', ds.slot_start_time,
              'end_time',   ds.slot_end_time,
              'status', CASE
                WHEN ds.status = 'Reserved' AND ds.reserved_until < NOW() THEN 'Available'
                ELSE ds.status
              END,
              'reserved_until', ds.reserved_until
            )
            ORDER BY ds.slot_start_time
          ) FILTER (WHERE ds.slot_id IS NOT NULL),
          '[]'
        ) AS time_slots,

        COUNT(ds.slot_id) FILTER (
          WHERE ds.status = 'Available'
            OR  (ds.status = 'Reserved' AND ds.reserved_until < NOW())
        ) AS available_slots,

        e.first_name || ' ' || e.last_name AS doctor_name,
        e.designation,
        e.specialization

      FROM doctor_slots ds

      JOIN employees e
        ON e.employee_id = ds.employee_id

      WHERE ds.employee_id = $1
        AND ds.slot_date = $2  -- Filter for today's date only

      GROUP BY
        ds.employee_id,
        ds.slot_date,
        e.first_name,
        e.last_name,
        e.designation,
        e.specialization

      ORDER BY ds.slot_date DESC;
    `;

    const result = await pool.query(query, [doctorId, todayStr]);

    res.status(200).json({
      success: true,
      message: "Doctor's today slots fetched successfully",
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching doctor slots:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching doctor slots",
      error: error.message
    });
  }
};

//get available slots on selected date and specialization
export const getAvailableSlotsByDate = async (req, res) => {
  const { date, specialization, hospital_id } = req.query;

  if (!date) {
    return res.status(400).json({
      success: false,
      message: "Date is required",
    });
  }

  if (!specialization) {
    return res.status(400).json({
      success: false,
      message: "Specialization is required",
    });
  }

  if (!hospital_id) {
    return res.status(400).json({
      success: false,
      message: "hospital_id is required",
    });
  }

  try {
    const query = `
      SELECT 
        ds.employee_id,
        e.first_name,
        e.last_name,
        e.first_name || ' ' || e.last_name AS doctor_name,
        e.designation,
        e.specialization,
        TO_CHAR(ds.slot_date, 'YYYY-MM-DD') AS slot_date,
        
        COUNT(ds.slot_id) AS total_available_slots,
        
        COALESCE(
          json_agg(
            json_build_object(
              'slot_id', ds.slot_id,
              'shift_id', ds.shift_id,
              'start_time', ds.slot_start_time,
              'end_time', ds.slot_end_time,
              'status', ds.status
            )
            ORDER BY ds.slot_start_time
          ) FILTER (WHERE ds.slot_id IS NOT NULL),
          '[]'
        ) AS available_slots
        
      FROM doctor_slots ds
      
      JOIN employees e
        ON e.employee_id = ds.employee_id

      JOIN doctor_shift_master dsm
        ON dsm.shift_id = ds.shift_id
      
      WHERE ds.slot_date = $1
        AND LOWER(e.specialization) = LOWER($2)
        AND ds.status = 'Available'
        AND dsm.hospital_id = $3
      
      GROUP BY
        ds.employee_id,
        e.first_name,
        e.last_name,
        e.designation,
        e.specialization,
        ds.slot_date
      
      ORDER BY 
        e.first_name,
        e.last_name;
    `;

    const { rows } = await pool.query(query, [date, specialization, hospital_id]);

    res.status(200).json({
      success: true,
      message: "Available slots fetched successfully",
      date: date,
      specialization: specialization,
      doctors_count: rows.length,
      data: rows,
    });
  } catch (error) {
    console.error("Error fetching slots:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch slots",
      error: error.message,
    });
  }
};

// Layer 2 — Reserve a slot for 5 minutes (atomic)
export const reserveSlot = async (req, res) => {
  const { slotId } = req.params;
  const { patient_id } = req.body;

  if (!patient_id) {
    return res
      .status(400)
      .json({ success: false, message: "patient_id is required" });
  }

  try {
    const result = await pool.query(
      `UPDATE doctor_slots
       SET status        = 'Reserved',
           reserved_until = NOW() + INTERVAL '5 minutes',
           reserved_by    = $2
       WHERE slot_id = $1
         AND (
           status = 'Available'
           OR (status = 'Reserved' AND reserved_until < NOW())
           OR (status = 'Reserved' AND reserved_by = $2)
         )
       RETURNING slot_id, reserved_until`,
      [slotId, patient_id],
    );

    if (result.rowCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Slot is no longer available. Please select another time.",
      });
    }

    res.json({
      success: true,
      message: "Slot reserved for 5 minutes",
      reserved_until: result.rows[0].reserved_until,
    });
  } catch (error) {
    console.error("Error reserving slot:", error);
    res.status(500).json({ success: false, message: "Failed to reserve slot" });
  }
};

// Layer 2 — Release a reserved slot (on cancel / expiry)
export const releaseSlot = async (req, res) => {
  const { slotId } = req.params;
  const { patient_id } = req.body;

  if (!patient_id) {
    return res.status(400).json({ success: false, message: "patient_id is required" });
  }

  try {
    await pool.query(
      `UPDATE doctor_slots
       SET status = 'Available', reserved_until = NULL, reserved_by = NULL
       WHERE slot_id    = $1
         AND reserved_by = $2
         AND status      = 'Reserved'`,
      [slotId, patient_id],
    );

    res.json({ success: true, message: "Slot released" });
  } catch (error) {
    console.error("Error releasing slot:", error);
    res.status(500).json({ success: false, message: "Failed to release slot" });
  }
};

//get doctor shift details by doctor id
export const getDoctorShiftsById = async (req, res) => {
  try {
    const { doctor_id } = req.params;

    if (!doctor_id) {
      return res.status(400).json({ error: "doctor_id is required" });
    }

    const query = `
      SELECT 
        dsm.shift_id,
        dsm.employee_id,
        dsm.work_location_id,
        wl.location_text,
        dsm.shift_date as date,
        dsm.from_time as shift_start,
        dsm.to_time as shift_end,
        dsm.slot_duration,
        dsm.is_active,
        dsm.created_at
      FROM doctor_shift_master dsm
      LEFT JOIN work_locations wl 
        ON dsm.work_location_id = wl.location_id
      WHERE dsm.employee_id = $1
        AND dsm.is_active = TRUE
      ORDER BY dsm.shift_date, dsm.from_time;
    `;

    const result = await pool.query(query, [doctor_id]);

    return res.status(200).json({
      message: "Shifts fetched successfully",
      shift_details: result.rows,
    });
  } catch (error) {
    console.error("Error fetching doctor shifts:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};
