import toLocalDateStringUTC from "../../frontend/src/utils/helpers/toLocalDateStringUTC.js";
import pool from "../config/database.js";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";

//1️ Insert into schedules table
async function createSchedule(
  client,
  schedulePayload,
  work_location_id,
  hospital_id,
  createdBy = "Admin",
) {
  // console.log("createSchedule exectes");
  const {
    employeeId,
    role,
    startDate,
    endDate,
    recurrence,
    days,
    shiftTemplate,
    customStart,
    customEnd,
    createdAt,
  } = schedulePayload;

  // Check if shift already exists for this employee in the given date range
  const conflictQuery = `
  SELECT 1
  FROM schedules
  WHERE employee_id = $1
    AND start_date <= $3
    AND end_date >= $2
    AND hospital_id = $4
  LIMIT 1;
`;

  const conflict = await client.query(conflictQuery, [
    employeeId,
    startDate,
    endDate,
    hospital_id
  ]);

  // console.log(conflict.rows);

  if (conflict.rows.length > 0) {
    throw new Error(
      `There a shift assigned between ${startDate} and ${endDate}`,
    );
  }

  const query = `
    INSERT INTO schedules (
      employee_id, template_id, start_date, end_date, 
      recurrence_pattern, days_of_week, custom_start_time, 
      custom_end_time, created_by, created_at,role, default_work_location_id, hospital_id
    ) VALUES (
      $1, $2, $3, $4, 
      $5, $6, $7, 
      $8, $9, $10,$11, $12, $13
    )
    RETURNING schedule_id;
  `;

  const values = [
    employeeId,
    shiftTemplate?.id || null,
    startDate,
    endDate,
    recurrence,
    days.join(","), // store as comma separated
    customStart,
    customEnd,
    createdBy,
    createdAt,
    role,
    work_location_id,
    hospital_id
  ];

  const result = await client.query(query, values);
  return result.rows[0].schedule_id;
}

//2 Expand into schedule_details
async function expandScheduleDetails(
  client,
  scheduleId,
  schedulePayload,
  work_location_id,
) {
  // console.log("expandScheduleDetails has executed", scheduleId);

  const {
    employeeId,
    startDate,
    endDate,
    recurrence,
    role,
    shiftTemplate,
    days,
    customStart,
    customEnd,
  } = schedulePayload;

  const insertQuery = `
    INSERT INTO schedule_details (
      schedule_id, employee_id, date, shift_start, shift_end, status, shift_type_id, work_location_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
  `;

  const start = new Date(startDate);
  const end = new Date(endDate);

  const dayMap = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  // iterate between startDate and endDate
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dayName = Object.keys(dayMap).find(
      (key) => dayMap[key] === d.getDay(),
    );

    if (days.includes(dayName)) {
      const dateStr = d.toISOString().split("T")[0];

      let shiftStart, shiftEnd;

      if (role === "Doctor") {
        // doctor → use custom times directly
        shiftStart = customStart; // e.g. "09:00"
        shiftEnd = customEnd; // e.g. "17:00"
      } else {
        // non-doctor → use template times directly (already TIME strings)
        shiftStart = shiftTemplate.startTime;
        shiftEnd = shiftTemplate.endTime;
      }

      // console.log(scheduleId, employeeId, dateStr, shiftStart, shiftEnd, "Scheduled");

      await client.query(insertQuery, [
        scheduleId,
        employeeId,
        dateStr,
        shiftStart,
        shiftEnd,
        "Scheduled",
        shiftTemplate?.id || null,
        work_location_id,
      ]);
    }
  }
}

//assign shifts
export const assignShifts = async (req, res) => {
  // console.log("assignShifts exectes");
  const {hospital_id} = req.query;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const payloads = req.body; // array of schedules from frontend

    let work_location_id;
    let locationUUID;
    let qrValue;
    let qrImage;
    let insertResult;

    // 1️ Check if user selected an existing work location
    if (
      payloads.selectedPrevLocationId &&
      payloads.selectedPrevLocationId.location_id
    ) {
      // Use the existing location directly
      work_location_id = payloads.selectedPrevLocationId.location_id;
    }
    // 2️ Otherwise, create a new work location entry(not using)
//     else if (payloads.selectedLocation) {
//       // inside assignShifts controller, in the else if (payloads.selectedLocation) block
//       const {
//         location_type,
//         building,
//         floor,
//         ward,
//         room,
//         selectedLocationText,
//       } = payloads.selectedLocation;

//       // normalize codes (strings or null)
//       const buildingCode = building?.building_code ?? null;
//       const floorCode = floor?.floor_code ?? null;
//       const wardCode = ward?.ward_code ?? null;
//       const roomCode = room?.room_code ?? null;

//       // Build a safe "existing" query that compares relevant columns.
//       const existingQuery = `
//   SELECT location_id
//   FROM work_locations
//   WHERE location_type = $1
//     AND COALESCE(ward_code, '')   = COALESCE($2, '')
//     AND COALESCE(room_code, '')   = COALESCE($3, '')
//     AND COALESCE(floor_code, '')  = COALESCE($4, '')
//   LIMIT 1;
// `;

//       const existingValues = [location_type, wardCode, roomCode, floorCode];

//       const existing = await client.query(existingQuery, existingValues);

//       if (existing.rows.length > 0) {
//         // reuse existing
//         work_location_id = existing.rows[0].location_id;
//       } else {
//         // Generate UUID & QR value
//         locationUUID = uuidv4();
//         qrValue = `HMS-${locationUUID}`;

//         // insert new — include floor_code / building_code for clarity
//         const insertQuery = `
//     INSERT INTO work_locations (
//       location_type,
//       floor_code,
//       ward_code,
//       room_code,
//       location_text,
//       location_uuid, 
//       qr_code_value,
//       created_at,
//       updated_at
//     )
//     VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
//     RETURNING location_id, location_uuid, qr_code_value;
//   `;
//         const insertValues = [
//           location_type,
//           floorCode,
//           wardCode,
//           roomCode,
//           selectedLocationText ?? null,
//           locationUUID,
//           qrValue,
//         ];

//         insertResult = await client.query(insertQuery, insertValues);
//         work_location_id = insertResult.rows[0].location_id;

//         // Generate QR as Base64 image
//         qrImage = await QRCode.toDataURL(qrValue);
//       }
//     }
//     // 3️⃣ Safety: If neither provided
//     else {
//       throw new Error("No valid location provided for shift assignment.");
//     }

    //sending schedulePayload to createSchdule and expandScheduleDetails
    for (const schedulePayload of payloads.shiftData) {
      const scheduleId = await createSchedule(
        client,
        schedulePayload,
        work_location_id,
        hospital_id
      );
      await expandScheduleDetails(
        client,
        scheduleId,
        schedulePayload,
        work_location_id,
        hospital_id
      );
    }

    await client.query("COMMIT");

    res.status(201).json({
      message: "Shifts assigned successfully",
      count: payloads.length,
      location_uuid: locationUUID && insertResult.rows[0].location_uuid,
      qr_code_value: qrValue && insertResult.rows[0].qr_code_value,
      qr_image: qrImage && qrImage,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
};

//get all shift_details(schedules)
export const getAllShiftDetails = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `SELECT sd.* FROM schedule_details sd JOIN employees e ON e.employee_id = sd.employee_id WHERE e.hospital_id = $1`;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: "No shift_schedule_details" });
    }

    res.status(200).json({ shift_details_all: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//get shift schedule_details by employee id
export const getShiftDetailsById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `SELECT * from schedule_details
        WHERE employee_id = $1`;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res
        .status(200)
        .json({ message: "No shift_schedule_details for this Doctor" });
    }

    res.status(200).json({ doctor_shift_details: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//get all shift schedules
export const getAllShiftSchedules = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `SELECT * from schedules WHERE hospital_id = $1`;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: "No Schedules" });
    }

    res.status(200).json({ schedules_all: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//get shift schedules by employee id
export const getSchedulesById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `SELECT * from schedules
        WHERE employee_id = $1`;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: "No Schdules Available" });
    }

    res.status(200).json({ schedules: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//delete schedules (deleting schedules will also delete schedule details of that schedule)
// Delete schedule (and its details)
export const deleteSchedule = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { id: scheduleId } = req.params;

    // delete details first
    await client.query("DELETE FROM schedule_details WHERE schedule_id = $1", [
      scheduleId,
    ]);

    // delete main schedule
    const removed = await client.query("DELETE FROM schedules WHERE schedule_id = $1", [
      scheduleId,
    ]);
    if (!removed.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Schedule not found" });
    }

    await client.query("COMMIT");
    res
      .status(200)
      .json({ message: `Schedule ${scheduleId} deleted successfully` });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Delete error:", error);
    res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
};

// Update schedule
export const updateSchedule = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { id: scheduleId } = req.params;
    const schedulePayload = req.body;
    const today = new Date().toISOString().split("T")[0];
    // console.log(schedulePayload);

    // 1.Fetch the existing schedule
    const {
      rows: [previousSchedule],
    } = await client.query("SELECT * FROM schedules WHERE schedule_id = $1", [
      scheduleId,
    ]);
    // console.log("prevSch", previousSchedule);

    if (previousSchedule) {
      // normalize DB dates (convert UTC → local)
      previousSchedule.start_date = toLocalDateStringUTC(
        previousSchedule.start_date,
      );
      previousSchedule.end_date = toLocalDateStringUTC(
        previousSchedule.end_date,
      );
    }

    if (!previousSchedule) {
      throw new Error(`Schedule ${scheduleId} not found`);
    }

    // 2. Prevent editing past/expired schedules
    if (previousSchedule.end_date < today && schedulePayload.endDate < today) {
      throw new Error("Cannot modify a schedule that has already ended.");
    }

    // 3. Prevent start_date changes for already started schedules
    if (
      previousSchedule.start_date < today &&
      schedulePayload.startDate !== previousSchedule.start_date
    ) {
      throw new Error(
        "Cannot modify start date for a schedule that has already started.",
      );
    }

    //4 Update the schedule (excluding default_work_location_id or others not changing)
    const updateQuery = `
      UPDATE schedules
      SET employee_id = $1,
          template_id = $2,
          start_date = $3,
          end_date = $4,
          recurrence_pattern = $5,
          days_of_week = $6,
          custom_start_time = $7,
          custom_end_time = $8,
          created_by = $9
      WHERE schedule_id = $10
      RETURNING *;
    `;

    const values = [
      schedulePayload.employeeId,
      schedulePayload.shiftTemplate?.id || null,
      schedulePayload.startDate,
      schedulePayload.endDate,
      schedulePayload.recurrence,
      schedulePayload.days.join(","),
      schedulePayload.customStart,
      schedulePayload.customEnd,
      schedulePayload.createdBy || "Admin",
      scheduleId,
    ];

    const result = await client.query(updateQuery, values);
    const updatedSchedule = result.rows[0];

    if (result.rows.length === 0) {
      throw new Error(`Schedule ${scheduleId} not found`);
    }

    // 5. Determine what needs regeneration
    const formatDate = (d) =>
      d instanceof Date ? d.toLocaleDateString("en-CA") : d;

    const normalizeDays = (strOrArr) =>
      Array.isArray(strOrArr)
        ? strOrArr
            .map((d) => d.trim())
            .sort()
            .join(",")
        : strOrArr
            .split(",")
            .map((d) => d.trim())
            .sort()
            .join(",");

    const requiresRegeneration =
      formatDate(previousSchedule.start_date) !== schedulePayload.startDate ||
      formatDate(previousSchedule.end_date) !== schedulePayload.endDate ||
      previousSchedule.recurrence_pattern !== schedulePayload.recurrence ||
      normalizeDays(previousSchedule.days_of_week) !==
        normalizeDays(schedulePayload.days);

    //6. Only regenerate if something important changed
    if (requiresRegeneration) {
      const regenStartDate =
        previousSchedule.start_date >= today
          ? previousSchedule.start_date
          : today;

      //Delete only future schedule_details that are still scheduled
      await client.query(
        `
        DELETE FROM schedule_details
        WHERE schedule_id = $1
          AND date >= $2
          AND status = 'Scheduled';
      `,
        [scheduleId, regenStartDate],
      );
      // console.log("regenStartDate", regenStartDate);

      const expandStartDate =
        previousSchedule.start_date >= today
          ? schedulePayload.startDate // full rebuild: use new requested start
          : regenStartDate; // partial rebuild: preserve past, rebuild future

      // console.log("schedulePayload start date", schedulePayload.startDate);
      // console.log("expanded start date", expandStartDate);

      // 🔸 Recreate only future schedule_details
      await expandScheduleDetails(
        client,
        scheduleId,
        {
          ...schedulePayload,
          startDate: expandStartDate,
        },
        previousSchedule.default_work_location_id,
      );
    }

    await client.query("COMMIT");

    res.status(200).json({
      message: `Schedule ${scheduleId} updated successfully`,
      data: updatedSchedule,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update error:", error);
    res.status(400).json({ error: error.message });
  } finally {
    client.release();
  }
};

export const getSchedulesByIdRole = async (req, res) => {
  try {
    const {hospital_id} = req.query;
    const { id, role } = req.params;
    const employeeId = parseInt(id, 10); // Ensure id is an integer

    if (isNaN(employeeId)) {
      return res.status(400).json({ message: "Invalid employee ID" });
    }

    const query = `
      SELECT * 
      FROM schedules
      WHERE employee_id = $1 AND role = $2 AND hospital_id = $3
    `;

    const result = await pool.query(query, [employeeId, role, hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: "No Schedules Available" });
    }

    res.status(200).json({ schedules: result.rows });
  } catch (error) {
    console.error("Error fetching schedules:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAllShiftDetailsById = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
  SELECT 
    sd.detail_id,
    sd.schedule_id,
    sd.employee_id,
    sd.date,
    sd.shift_start,
    sd.shift_end,
    sd.status,
    sd.is_work_location_overridden,
    sd.override_notes,
    wl.location_id,
    wl.location_type,
    wl.ward_code,
    wl.room_code,
    b.building_name,
    f.floor_name,
    w.ward_name,
    r.room_name,
    CASE
      WHEN wl.location_type = 'ward' THEN 
        CONCAT_WS(' → ', b.building_name, f.floor_name, w.ward_name)
      WHEN wl.location_type = 'ward_room' THEN 
        CONCAT_WS(' → ', b.building_name, f.floor_name, w.ward_name, r.room_name)
      WHEN wl.location_type = 'floor_room' THEN 
        CONCAT_WS(' → ', b.building_name, f.floor_name, r.room_name)
      ELSE 'Unknown'
    END AS full_location_text
  FROM schedule_details sd
  LEFT JOIN work_locations wl ON sd.work_location_id = wl.location_id
  LEFT JOIN wards w ON wl.ward_code = w.ward_code
  LEFT JOIN rooms r ON wl.room_code = r.room_code
  LEFT JOIN floors f 
    ON f.floor_id = w.floor_id 
    OR f.floor_code = r.floor_code
  LEFT JOIN buildings b ON f.building_id = b.building_id
  WHERE sd.schedule_id = $1
  ORDER BY sd.date;
`;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(200).json({ message: "No shift_schedule_details" });
    }

    res.status(200).json({ shift_details_all: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Get shift details by employee ID
export const getShiftDetailsByEmployeeId = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
            SELECT * FROM schedule_details 
            WHERE employee_id = $1 
            ORDER BY date DESC, shift_start
        `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        message: "No shift details found for this employee",
        shift_details: [],
      });
    }

    res.status(200).json({
      employee_id: id,
      shift_details: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//get all work_locations
export const getAllWorkLocations = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `SELECT * FROM work_locations WHERE hospital_id = $1`;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        message: "No work locations available",
      });
    }

    res.status(200).json({
      workLocations: result.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

//PUT - update schedule details
export const updateScheduleDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const { start_time, end_time, notes, work_location_id, date } = req.body;

    //logic to restrict user for editing older dates
    if (!date) {
      return res.status(400).json({ message: "Date is required." });
    }

    const [month, day, year] = date.split("/");
    const givenDate = new Date(`${year}-${month}-${day}`);

    if (isNaN(givenDate.getTime())) {
      return res
        .status(400)
        .json({ message: "Invalid date format. Use MM/DD/YYYY." });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (givenDate < today) {
      return res
        .status(400)
        .json({ message: "Cannot perform action on past dates." });
    }

    if (!id) {
      return res.status(400).json({ error: "Missing schedule detail ID." });
    }

    const query = `
      UPDATE schedule_details
      SET
        shift_start = COALESCE($1, shift_start),
        shift_end = COALESCE($2, shift_end),
        override_notes = COALESCE($3, override_notes),
        work_location_id = COALESCE($4, work_location_id),
        is_work_location_overridden = COALESCE($5, is_work_location_overridden)
      WHERE detail_id = $6
      RETURNING *;
    `;

    const values = [start_time, end_time, notes, work_location_id, true, id];
    const result = await pool.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Schedule detail not found." });
    }

    res.json({
      message: "Schedule detail updated successfully.",
      schedule_detail: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating schedule detail:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};
