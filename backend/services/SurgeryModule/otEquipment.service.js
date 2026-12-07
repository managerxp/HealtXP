/**
 * OT Equipment & Availability Service
 * Bridges existing Store Assets (assets + asset_location + asset_movement)
 * and Biomedical Equipment (asset_master + asset_location_history + breakdown_register + calibration_log)
 * with OT rooms and surgery scheduling—without duplicating assets or transfers.
 */

const UNDER_MAINTENANCE_STATUSES = [
  "IN_MAINTENANCE",
  "UNDER MAINTENANCE",
  "OUT OF SERVICE",
  "BREAKDOWN",
  "MAINTENANCE",
];

const DISPOSED_STATUSES = [
  "DISPOSED",
  "CONDEMNED",
  "INACTIVE",
  "LOST",
  "RETIRED",
  "WRITTEN_OFF",
];

const formatLocationText = (row) => {
  if (row.room_name) {
    const parts = [row.building_name, row.floor_name, row.ward_name, `${row.room_name} (${row.room_code || row.room_id})`];
    return parts.filter(Boolean).join(" / ");
  }
  if (row.ward_name) {
    return [row.building_name, row.floor_name, row.ward_name].filter(Boolean).join(" / ");
  }
  if (row.floor_name) {
    return [row.building_name, row.floor_name].filter(Boolean).join(" / ");
  }
  if (row.store_name) {
    return `Store: ${row.store_name}`;
  }
  return "Unassigned";
};

/**
 * Fetch all real Store + Biomedical assets in a hospital with current location,
 * last transfer metadata, operational status, and maintenance/calibration status.
 */
export async function fetchHospitalUnifiedAssets(db, hospitalId) {
  const storeRes = await db.query(
    `SELECT
       'store' AS source,
       a.asset_id,
       a.hospital_id,
       a.asset_code,
       a.serial_number,
       a.batch_no,
       a.status AS raw_status,
       a.unit_price,
       a.item_id,
       im.item_name,
       im.item_code,
       im.category_id,
       icm.category_name,
       sm.store_id,
       sm.store_name,
       al.id AS asset_location_id,
       al.building_id,
       al.floor_id,
       al.ward_id,
       al.room_id AS current_room_id,
       al.location_level,
       al.is_active AS location_is_active,
       al.assigned_date,
       b.building_name,
       f.floor_name,
       w.ward_name,
       r.room_name,
       r.room_code,
       r.room_type,
       mv.movement_id AS last_movement_id,
       mv.movement_type AS last_movement_type,
       mv.reason AS last_movement_reason,
       mv.from_room_id AS last_from_room_id,
       mv.to_room_id AS last_to_room_id,
       COALESCE(mv.moved_on, mv.created_at) AS last_moved_on,
       rf.room_name AS last_from_room_name,
       rt.room_name AS last_to_room_name
     FROM assets a
     LEFT JOIN item_master im ON im.item_id = a.item_id
     LEFT JOIN items_category_master icm ON icm.category_id = im.category_id
     LEFT JOIN store_master sm ON sm.store_id = a.store_id
     LEFT JOIN asset_location al ON al.asset_id = a.asset_id AND COALESCE(al.is_active, TRUE) = TRUE
     LEFT JOIN buildings b ON b.building_id = al.building_id
     LEFT JOIN floors f ON f.floor_id = al.floor_id
     LEFT JOIN wards w ON w.ward_id = al.ward_id
     LEFT JOIN rooms r ON r.room_id = al.room_id
     LEFT JOIN LATERAL (
       SELECT *
       FROM asset_movement amv
       WHERE amv.asset_id = a.asset_id
       ORDER BY COALESCE(amv.moved_on, amv.created_at) DESC, amv.movement_id DESC
       LIMIT 1
     ) mv ON TRUE
     LEFT JOIN rooms rf ON rf.room_id = mv.from_room_id
     LEFT JOIN rooms rt ON rt.room_id = mv.to_room_id
     WHERE a.hospital_id = $1
     ORDER BY a.asset_code ASC`,
    [hospitalId]
  );

  const bioRes = await db.query(
    `SELECT
       'biomedical' AS source,
       am.asset_id,
       am.hospital_id,
       am.asset_code,
       am.asset_name,
       am.brand,
       am.model,
       am.serial_number,
       am.asset_item_id AS item_id,
       COALESCE(am.current_status, am.asset_status, 'Active') AS raw_status,
       am.asset_status,
       am.current_status,
       im.item_name,
       im.item_code,
       im.category_id,
       icm.category_name,
       alh.history_id,
       alh.building_id,
       alh.floor_id,
       alh.ward_id,
       alh.room_id AS current_room_id,
       alh.location_level,
       alh.from_date AS assigned_date,
       b.building_name,
       f.floor_name,
       w.ward_name,
       r.room_name,
       r.room_code,
       r.room_type,
       mv.movement_id AS last_movement_id,
       mv.movement_type AS last_movement_type,
       mv.reason AS last_movement_reason,
       mv.from_room_id AS last_from_room_id,
       mv.to_room_id AS last_to_room_id,
       COALESCE(mv.moved_on, mv.created_at) AS last_moved_on,
       rf.room_name AS last_from_room_name,
       rt.room_name AS last_to_room_name,
       bd.open_breakdowns,
       bd.latest_complaint_no,
       bd.latest_breakdown_status,
       dt.active_downtimes,
       cal.calibration_result,
       cal.next_calibration_date
     FROM asset_master am
     LEFT JOIN item_master im ON im.item_id = am.asset_item_id
     LEFT JOIN items_category_master icm ON icm.category_id = im.category_id
     LEFT JOIN asset_location_history alh ON alh.asset_id = am.asset_id AND alh.to_date IS NULL
     LEFT JOIN buildings b ON b.building_id = alh.building_id
     LEFT JOIN floors f ON f.floor_id = alh.floor_id
     LEFT JOIN wards w ON w.ward_id = alh.ward_id
     LEFT JOIN rooms r ON r.room_id = alh.room_id
     LEFT JOIN asset_movement mv ON mv.movement_id = alh.movement_id
     LEFT JOIN rooms rf ON rf.room_id = mv.from_room_id
     LEFT JOIN rooms rt ON rt.room_id = mv.to_room_id
     LEFT JOIN LATERAL (
       SELECT
         COUNT(*) FILTER (WHERE status IN ('Open', 'Assigned', 'In Progress'))::int AS open_breakdowns,
         MAX(complaint_no) FILTER (WHERE status IN ('Open', 'Assigned', 'In Progress')) AS latest_complaint_no,
         MAX(status) FILTER (WHERE status IN ('Open', 'Assigned', 'In Progress')) AS latest_breakdown_status
       FROM breakdown_register br
       WHERE br.asset_id = am.asset_id AND br.hospital_id = am.hospital_id
     ) bd ON TRUE
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS active_downtimes
       FROM asset_downtime_log adl
       WHERE adl.asset_id = am.asset_id AND adl.hospital_id = am.hospital_id AND adl.downtime_end IS NULL
     ) dt ON TRUE
     LEFT JOIN LATERAL (
       SELECT calibration_result, next_calibration_date
       FROM calibration_log cl
       WHERE cl.asset_id = am.asset_id AND cl.hospital_id = am.hospital_id
       ORDER BY cl.calibration_date DESC, cl.calibration_id DESC
       LIMIT 1
     ) cal ON TRUE
     WHERE am.hospital_id = $1
     ORDER BY am.asset_code ASC`,
    [hospitalId]
  );

  const normalizeRow = (row) => {
    const rawUpper = String(row.raw_status || "").trim().toUpperCase();
    const isDisposed =
      DISPOSED_STATUSES.includes(rawUpper) ||
      DISPOSED_STATUSES.includes(String(row.asset_status || "").trim().toUpperCase());
    const hasOpenBreakdown = Number(row.open_breakdowns || 0) > 0;
    const hasActiveDowntime = Number(row.active_downtimes || 0) > 0;
    const isUnderMaintStatus = UNDER_MAINTENANCE_STATUSES.includes(rawUpper);
    const calFailed = String(row.calibration_result || "").toLowerCase() === "failed";
    const calOverdue =
      row.next_calibration_date && new Date(row.next_calibration_date) < new Date(new Date().toDateString());

    let maintenanceStatus = "Healthy";
    if (hasOpenBreakdown) {
      maintenanceStatus = `Breakdown (${row.latest_complaint_no || row.latest_breakdown_status})`;
    } else if (hasActiveDowntime) {
      maintenanceStatus = "Active Downtime";
    } else if (isUnderMaintStatus) {
      maintenanceStatus = "Under Maintenance";
    } else if (calFailed) {
      maintenanceStatus = "Calibration Failed";
    } else if (calOverdue) {
      maintenanceStatus = "Calibration Overdue";
    }

    let operationalStatus = "Operational";
    if (isDisposed) {
      operationalStatus = "Disposed";
    } else if (isUnderMaintStatus || hasOpenBreakdown || hasActiveDowntime) {
      operationalStatus = "Out of Service";
    } else if (row.raw_status) {
      operationalStatus = row.raw_status;
    }

    let allocationStatus = "Unassigned";
    if (row.current_room_id) {
      allocationStatus = `Allocated (${row.room_name || `Room #${row.current_room_id}`})`;
    } else if (row.ward_name) {
      allocationStatus = `Allocated (${row.ward_name})`;
    } else if (row.floor_name) {
      allocationStatus = `Allocated (${row.floor_name})`;
    } else if (rawUpper === "IN_STORE" || row.store_id) {
      allocationStatus = "In Store";
    }

    const wasTransferred =
      row.last_movement_type &&
      ["UPDATE_LOCATION", "RELOCATION", "TEMPORARY", "PERMANENT", "UNASSIGNMENT"].includes(
        String(row.last_movement_type).toUpperCase()
      );

    return {
      source: row.source,
      asset_id: row.asset_id,
      asset_code: row.asset_code,
      asset_name: row.asset_name || row.item_name || row.asset_code,
      category_id: row.category_id || null,
      category_name: row.category_name || "Uncategorized",
      item_id: row.item_id || null,
      item_name: row.item_name || null,
      brand: row.brand || null,
      model: row.model || null,
      serial_number: row.serial_number || null,
      batch_no: row.batch_no || null,
      current_room_id: row.current_room_id || null,
      current_room_name: row.room_name || null,
      current_room_code: row.room_code || null,
      current_room_type: row.room_type || null,
      current_location_display: formatLocationText(row),
      allocation_status: allocationStatus,
      operational_status: operationalStatus,
      maintenance_status: maintenanceStatus,
      assigned_date: row.assigned_date || null,
      is_healthy_for_ot: !isDisposed && !isUnderMaintStatus && !hasOpenBreakdown && !hasActiveDowntime && !calFailed,
      is_disposed: isDisposed,
      is_under_maintenance: isUnderMaintStatus || hasOpenBreakdown || hasActiveDowntime || calFailed || calOverdue,
      was_transferred: Boolean(wasTransferred),
      last_transfer: row.last_movement_id
        ? {
            movement_id: row.last_movement_id,
            movement_type: row.last_movement_type,
            reason: row.last_movement_reason,
            from_room_id: row.last_from_room_id,
            to_room_id: row.last_to_room_id,
            from_room_name: row.last_from_room_name,
            to_room_name: row.last_to_room_name,
            moved_on: row.last_moved_on,
          }
        : null,
    };
  };

  return [...bioRes.rows.map(normalizeRow), ...storeRes.rows.map(normalizeRow)];
}

/**
 * Retrieve all assets currently allocated to a specific OT room + transfer history involving that room.
 */
export async function getOtRoomAssetsAndTransfers(db, hospitalId, roomId) {
  const allAssets = await fetchHospitalUnifiedAssets(db, hospitalId);
  const roomAssets = allAssets
    .filter((a) => Number(a.current_room_id) === Number(roomId))
    .map((a) => ({
      ...a,
      allocation_status: a.was_transferred ? "Allocated (Transferred In)" : "Allocated to OT",
    }));

  const transfersRes = await db.query(
    `SELECT
       m.movement_id,
       m.asset_id,
       m.movement_type,
       m.reason,
       m.remarks,
       COALESCE(m.moved_on, m.created_at) AS moved_on,
       m.from_room_id,
       m.to_room_id,
       COALESCE(am.asset_code, a.asset_code) AS asset_code,
       COALESCE(am.asset_name, im.item_name, a.asset_code) AS asset_name,
       rf.room_name AS from_room_name,
       rf.room_code AS from_room_code,
       rt.room_name AS to_room_name,
       rt.room_code AS to_room_code,
       CONCAT(e.first_name, ' ', e.last_name) AS moved_by_name
     FROM asset_movement m
     LEFT JOIN asset_location_history alh ON alh.movement_id = m.movement_id
     LEFT JOIN asset_master am ON am.asset_id = alh.asset_id
     LEFT JOIN assets a ON a.asset_id = m.asset_id
     LEFT JOIN item_master im ON im.item_id = a.item_id
     LEFT JOIN rooms rf ON rf.room_id = m.from_room_id
     LEFT JOIN rooms rt ON rt.room_id = m.to_room_id
     LEFT JOIN employees e ON e.employee_id = m.moved_by
     WHERE (m.from_room_id = $1 OR m.to_room_id = $1)
       AND (m.hospital_id = $2 OR m.hospital_id IS NULL)
     ORDER BY COALESCE(m.moved_on, m.created_at) DESC, m.movement_id DESC
     LIMIT 30`,
    [roomId, hospitalId]
  );

  return {
    assigned_assets: roomAssets,
    transfer_history: transfersRes.rows,
  };
}

/**
 * Evaluate equipment availability prior to scheduling a surgery.
 * Categorizes matched equipment into:
 * - available_equipment
 * - already_allocated_equipment
 * - transferred_equipment
 * - unavailable_equipment
 * - under_maintenance_equipment
 */
export async function checkEquipmentAvailabilityForSchedule(
  db,
  { hospitalId, surgeryId = null, otRoomId = null, startTime = null, endTime = null }
) {
  const reqConds = [`r.hospital_id = $1`, `r.is_active = TRUE`];
  const reqParams = [hospitalId];

  const scopeMatches = [];
  if (surgeryId) {
    reqParams.push(parseInt(surgeryId, 10));
    scopeMatches.push(`(r.scope_type = 'SURGERY' AND r.surgery_id = $${reqParams.length})`);
  }
  if (otRoomId) {
    reqParams.push(parseInt(otRoomId, 10));
    scopeMatches.push(`(r.scope_type = 'OT_ROOM' AND r.room_id = $${reqParams.length})`);
  }
  if (scopeMatches.length > 0) {
    reqConds.push(`(${scopeMatches.join(" OR ")})`);
  }

  const reqRes = await db.query(
    `SELECT
       r.*,
       icm.category_name,
       im.item_name,
       im.item_code,
       sm.surgery_name,
       rm.room_name,
       rm.room_code,
       a.asset_code AS store_asset_code,
       am.asset_code AS biomedical_asset_code,
       am.asset_name AS biomedical_asset_name
     FROM ot_equipment_requirements r
     LEFT JOIN items_category_master icm ON icm.category_id = r.category_id
     LEFT JOIN item_master im ON im.item_id = r.item_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = r.surgery_id
     LEFT JOIN rooms rm ON rm.room_id = r.room_id
     LEFT JOIN assets a ON a.asset_id = r.store_asset_id
     LEFT JOIN asset_master am ON am.asset_id = r.biomedical_asset_id
     WHERE ${reqConds.join(" AND ")}
     ORDER BY r.is_mandatory DESC, r.requirement_id ASC`,
    reqParams
  );

  // Check overlapping OT surgery bookings in the target time window
  let overlappingOtBookings = [];
  if (otRoomId && startTime && endTime) {
    const overlapRes = await db.query(
      `SELECT ss.schedule_id, ss.room_id, ss.scheduled_start_time, ss.scheduled_end_time, ss.schedule_status,
              sm.surgery_name
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1
         AND ss.room_id = $2
         AND COALESCE(ss.schedule_status, '') NOT IN ('Cancelled', 'Completed', 'Rescheduled')
         AND ss.scheduled_start_time < $4::timestamp
         AND ss.scheduled_end_time > $3::timestamp`,
      [hospitalId, parseInt(otRoomId, 10), startTime, endTime]
    );
    overlappingOtBookings = overlapRes.rows;
  }

  const allAssets = await fetchHospitalUnifiedAssets(db, hospitalId);
  const otOccupied = overlappingOtBookings.length > 0;

  const available_equipment = [];
  const already_allocated_equipment = [];
  const transferred_equipment = [];
  const unavailable_equipment = [];
  const under_maintenance_equipment = [];
  const requirement_evaluations = [];

  for (const reqRow of reqRes.rows) {
    const candidates = allAssets.filter((asset) => {
      if (reqRow.biomedical_asset_id) {
        return asset.source === "biomedical" && asset.asset_id === reqRow.biomedical_asset_id;
      }
      if (reqRow.store_asset_id) {
        return asset.source === "store" && asset.asset_id === reqRow.store_asset_id;
      }
      if (reqRow.item_id) {
        return Number(asset.item_id) === Number(reqRow.item_id);
      }
      if (reqRow.category_id) {
        return Number(asset.category_id) === Number(reqRow.category_id);
      }
      return false;
    });

    const inOtReady = [];
    const inStoreReady = [];
    const allocatedElsewhere = [];
    const transferredAway = [];
    const maintenanceList = [];
    const disposedList = [];

    for (const asset of candidates) {
      const enriched = {
        ...asset,
        requirement_id: reqRow.requirement_id,
        requirement_label:
          reqRow.equipment_label || reqRow.biomedical_asset_name || reqRow.item_name || reqRow.category_name,
      };

      if (asset.is_under_maintenance) {
        maintenanceList.push(enriched);
        under_maintenance_equipment.push({
          ...enriched,
          reason: asset.maintenance_status,
        });
        continue;
      }

      if (asset.is_disposed) {
        disposedList.push(enriched);
        unavailable_equipment.push({
          ...enriched,
          reason: "Disposed / Retired",
        });
        continue;
      }

      if (otRoomId && Number(asset.current_room_id) === Number(otRoomId)) {
        if (otOccupied) {
          allocatedElsewhere.push(enriched);
          already_allocated_equipment.push({
            ...enriched,
            reason: `Target OT is already booked (${overlappingOtBookings[0]?.surgery_name || "Scheduled Surgery"})`,
          });
        } else {
          inOtReady.push(enriched);
          available_equipment.push({
            ...enriched,
            availability_note: "Allocated & Ready in Target OT",
          });
        }
        continue;
      }

      // Check if transferred out of the target OT or recently transferred between rooms
      const movedFromTargetOt =
        otRoomId &&
        asset.last_transfer &&
        Number(asset.last_transfer.from_room_id) === Number(otRoomId) &&
        Number(asset.last_transfer.to_room_id) !== Number(otRoomId);

      if (movedFromTargetOt || (asset.was_transferred && asset.current_room_id && Number(asset.current_room_id) !== Number(otRoomId))) {
        transferredAway.push(enriched);
        transferred_equipment.push({
          ...enriched,
          reason: movedFromTargetOt
            ? `Transferred out to ${asset.current_location_display}`
            : `Transferred (${asset.last_transfer?.movement_type || "RELOCATION"}) to ${asset.current_location_display}`,
        });
      }

      if (asset.current_room_id) {
        allocatedElsewhere.push(enriched);
        already_allocated_equipment.push({
          ...enriched,
          reason: `Currently allocated to ${asset.current_location_display}`,
        });
      } else {
        // Healthy asset sitting in Store / Unassigned -> available to transfer into OT
        inStoreReady.push(enriched);
        available_equipment.push({
          ...enriched,
          availability_note: "Available in Store (transfer to OT required before surgery)",
          requires_transfer: true,
        });
      }
    }

    const totalReadyInOt = inOtReady.length;
    const totalAvailableHospitalWide = inOtReady.length + inStoreReady.length;
    let status = "AVAILABLE";

    if (candidates.length === 0 || totalAvailableHospitalWide < reqRow.required_qty) {
      if (maintenanceList.length > 0 && totalAvailableHospitalWide === 0) {
        status = "UNDER_MAINTENANCE";
      } else if (transferredAway.length > 0 && totalReadyInOt < reqRow.required_qty) {
        status = "TRANSFERRED";
      } else if (allocatedElsewhere.length > 0 && totalReadyInOt < reqRow.required_qty) {
        status = "ALLOCATED_ELSEWHERE";
      } else {
        status = "UNAVAILABLE";
      }
    } else if (otRoomId && totalReadyInOt < reqRow.required_qty) {
      status = inStoreReady.length > 0 ? "TRANSFER_REQUIRED" : "ALLOCATED_ELSEWHERE";
    }

    if (candidates.length === 0) {
      unavailable_equipment.push({
        source: "requirement",
        asset_id: null,
        asset_code: reqRow.store_asset_code || reqRow.biomedical_asset_code || "NONE",
        asset_name:
          reqRow.equipment_label || reqRow.item_name || reqRow.category_name || "Unmatched Equipment",
        category_name: reqRow.category_name || "Uncategorized",
        current_location_display: "None in Hospital Inventory",
        allocation_status: "Missing",
        operational_status: "Unavailable",
        maintenance_status: "N/A",
        requirement_id: reqRow.requirement_id,
        reason: "No matching asset record exists in hospital",
      });
    }

    requirement_evaluations.push({
      requirement_id: reqRow.requirement_id,
      scope_type: reqRow.scope_type,
      equipment_label:
        reqRow.equipment_label || reqRow.biomedical_asset_name || reqRow.item_name || reqRow.category_name,
      category_name: reqRow.category_name,
      item_name: reqRow.item_name,
      required_qty: reqRow.required_qty,
      is_mandatory: reqRow.is_mandatory,
      status,
      ready_in_ot_count: totalReadyInOt,
      in_store_available_count: inStoreReady.length,
      allocated_elsewhere_count: allocatedElsewhere.length,
      transferred_count: transferredAway.length,
      maintenance_count: maintenanceList.length,
      disposed_count: disposedList.length,
    });
  }

  const blockedMandatory = requirement_evaluations.filter(
    (e) =>
      e.is_mandatory &&
      ["UNAVAILABLE", "UNDER_MAINTENANCE", "ALLOCATED_ELSEWHERE", "TRANSFERRED"].includes(e.status)
  );
  const transferNeeded = requirement_evaluations.filter((e) => e.status === "TRANSFER_REQUIRED");

  let overall_status = "READY";
  if (blockedMandatory.length > 0 || otOccupied) {
    overall_status = "BLOCKED";
  } else if (transferNeeded.length > 0) {
    overall_status = "TRANSFER_REQUIRED";
  }

  return {
    overall_status,
    ot_time_conflict: otOccupied,
    overlapping_bookings: overlappingOtBookings,
    requirements_count: reqRes.rows.length,
    requirement_evaluations,
    categories: {
      available_equipment,
      already_allocated_equipment,
      transferred_equipment,
      unavailable_equipment,
      under_maintenance_equipment,
    },
  };
}
