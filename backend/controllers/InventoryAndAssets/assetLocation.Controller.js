import pool from '../../config/database.js';

/**
 * Controller for Managing Asset Locations (Floor Level, Ward Level, Room Level) & Bed Master Integration
 * 
 * Tables:
 *  - asset_location (id, asset_id, building_id, floor_id, ward_id, room_id, location_level, is_bed, is_active, created_at, updated_at)
 *  - beds (bed_id, hospital_id, asset_id, asset_location_id, is_occupied, is_active, created_at, updated_at, ...)
 *  - assets (asset_id, status, hospital_id, ...)
 */

/**
 * 1. Assign Location to Asset(s)
 * Supports hierarchical assignment:
 *  - 'FLOOR': Assigned to building and floor (ward_id and room_id are null)
 *  - 'WARD':  Assigned to building, floor, and ward (room_id is null)
 *  - 'ROOM':  Assigned to building, floor, room, and optional ward
 * Also supports single asset (asset_id) or multiple assets (asset_ids: [...]) at once.
 * If is_bed is true, automatically registers a record in the beds table!
 */
export const assignAssetLocation = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      asset_id,
      asset_ids,
      location_level = 'ROOM',
      building_id,
      floor_id,
      ward_id,
      room_id,
      is_bed = false,
      hospital_id: bodyHospitalId,
      is_occupied = false,
      bed_type,
      notes,
    } = req.body;

    // Normalize asset IDs to an array of integers
    let targetAssetIds = [];
    if (Array.isArray(asset_ids) && asset_ids.length > 0) {
      targetAssetIds = asset_ids.map((id) => parseInt(id, 10)).filter((id) => !isNaN(id) && id > 0);
    } else if (asset_id) {
      const parsedId = parseInt(asset_id, 10);
      if (!isNaN(parsedId) && parsedId > 0) {
        targetAssetIds = [parsedId];
      }
    }

    if (targetAssetIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one valid Asset ID is required for location assignment.',
      });
    }

    // Determine normalized location level
    let normalizedLevel = String(location_level || 'ROOM').toUpperCase();
    if (!['FLOOR', 'WARD', 'ROOM'].includes(normalizedLevel)) {
      if (room_id) normalizedLevel = 'ROOM';
      else if (ward_id) normalizedLevel = 'WARD';
      else normalizedLevel = 'FLOOR';
    }

    // Building and Floor are mandatory for all levels
    if (!building_id || !floor_id) {
      return res.status(400).json({
        success: false,
        message: 'Building and Floor are required for assigning an asset location.',
      });
    }

    const bId = parseInt(building_id, 10);
    const fId = parseInt(floor_id, 10);
    let finalWardId = null;
    let finalRoomId = null;

    if (normalizedLevel === 'WARD') {
      if (!ward_id) {
        return res.status(400).json({
          success: false,
          message: 'Ward is required when assigning location at Ward level.',
        });
      }
      finalWardId = parseInt(ward_id, 10);
      finalRoomId = null;
    } else if (normalizedLevel === 'ROOM') {
      if (!room_id) {
        return res.status(400).json({
          success: false,
          message: 'Room is required when assigning location at Room level.',
        });
      }
      finalRoomId = parseInt(room_id, 10);
      finalWardId = ward_id ? parseInt(ward_id, 10) : null;
    } else {
      // FLOOR level: both ward_id and room_id are null/empty
      finalWardId = null;
      finalRoomId = null;
    }

    const isBedBool = Boolean(is_bed === true || is_bed === 'true' || is_bed === 1);

    await client.query('BEGIN');

    // 1. Verify Building exists
    const bldRes = await client.query(
      'SELECT building_id, building_name, building_code, hospital_id FROM buildings WHERE building_id = $1',
      [bId]
    );
    if (bldRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: `Building with ID ${bId} not found.` });
    }
    const building = bldRes.rows[0];

    // 2. Verify Floor exists
    const flrRes = await client.query(
      'SELECT floor_id, building_id, floor_name, floor_code FROM floors WHERE floor_id = $1',
      [fId]
    );
    if (flrRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: `Floor with ID ${fId} not found.` });
    }
    const floor = flrRes.rows[0];

    // 3. Verify Ward if specified
    let ward = null;
    if (finalWardId) {
      const wardRes = await client.query(
        'SELECT ward_id, ward_name, ward_code, floor_id FROM wards WHERE ward_id = $1',
        [finalWardId]
      );
      if (wardRes.rows.length > 0) {
        ward = wardRes.rows[0];
      }
    }

    // 4. Verify Room if specified
    let room = null;
    if (finalRoomId) {
      const rmRes = await client.query(
        'SELECT room_id, room_name, room_code, ward_code, floor_code, room_type FROM rooms WHERE room_id = $1',
        [finalRoomId]
      );
      if (rmRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ success: false, message: `Room with ID ${finalRoomId} not found.` });
      }
      room = rmRes.rows[0];

      // If room is linked to a ward and finalWardId was not set, attempt to populate ward
      if (!ward && room.ward_code) {
        const linkedWardRes = await client.query(
          'SELECT ward_id, ward_name, ward_code FROM wards WHERE ward_code = $1',
          [room.ward_code]
        );
        if (linkedWardRes.rows.length > 0) {
          ward = linkedWardRes.rows[0];
          finalWardId = ward.ward_id;
        }
      }
    }

    // Process each asset
    const assignedResults = [];
    const createdBeds = [];

    for (const aId of targetAssetIds) {
      // Fetch asset details
      const assetRes = await client.query(
        'SELECT asset_id, asset_code, serial_number, hospital_id, status FROM assets WHERE asset_id = $1',
        [aId]
      );

      if (assetRes.rows.length === 0) {
        throw new Error(`Asset ID ${aId} does not exist in the assets database.`);
      }

      const asset = assetRes.rows[0];
      const effectiveHospitalId =
        bodyHospitalId ||
        (req.user && req.user.hospital_id) ||
        asset.hospital_id ||
        building.hospital_id ||
        1;

      // 5. Check if asset already has an active location & bed
      const prevLocRes = await client.query(
        `SELECT * FROM asset_location WHERE asset_id = $1 AND is_active = TRUE ORDER BY id DESC LIMIT 1`,
        [aId]
      );
      const prevLocation = prevLocRes.rows[0] || null;

      const prevBedRes = await client.query(
        `SELECT * FROM beds WHERE asset_id = $1 AND is_active = TRUE ORDER BY bed_id DESC LIMIT 1`,
        [aId]
      );
      const prevBed = prevBedRes.rows[0] || null;

      // RULE: If asset is already a bed, do NOT allow is_bed to become false!
      const isAlreadyBed = Boolean(prevBed || prevLocation?.is_bed);
      const effectiveIsBed = isAlreadyBed ? true : isBedBool;

      // Deactivate previous active location for this asset
      if (prevLocation) {
        await client.query(
          `UPDATE asset_location 
           SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP 
           WHERE id = $1`,
          [prevLocation.id]
        );
      }

      // 6. Insert into asset_location table with hierarchical level
      const insertLocationQuery = `
        INSERT INTO asset_location (
          asset_id,
          building_id,
          floor_id,
          ward_id,
          room_id,
          location_level,
          is_bed,
          is_active,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *;
      `;
      const locationRes = await client.query(insertLocationQuery, [
        aId,
        bId,
        fId,
        finalWardId,
        finalRoomId,
        normalizedLevel,
        effectiveIsBed,
      ]);
      const newLocation = locationRes.rows[0];

      let newBed = null;

      // 7. If effectiveIsBed is true, update existing bed or insert into beds table
      if (effectiveIsBed) {
        const bedNumber = prevBed?.bed_number || asset.asset_code || `BED-${aId}`;
        const finalBedType = bed_type || prevBed?.bed_type || room?.room_type || 'Standard';
        const finalIsOccupied =
          is_occupied !== undefined
            ? Boolean(is_occupied)
            : prevBed
            ? prevBed.is_occupied
            : false;

        const descLocation = [
          building.building_name,
          floor.floor_name,
          ward?.ward_name ? `Ward: ${ward.ward_name}` : null,
          room?.room_name ? `Room: ${room.room_name}` : null,
        ].filter(Boolean).join(', ');

        if (prevBed) {
          // Update the existing active bed record with the new location and details
          const updateBedQuery = `
            UPDATE beds 
            SET 
              asset_location_id = $1,
              room_code = $2,
              ward_code = $3,
              bed_type = $4,
              is_occupied = $5,
              status = $6,
              description = $7,
              updated_at = CURRENT_TIMESTAMP,
              updated_on = CURRENT_TIMESTAMP
            WHERE bed_id = $8
            RETURNING *;
          `;
          const bedUpdateRes = await client.query(updateBedQuery, [
            newLocation.id,
            room?.room_code || null,
            ward?.ward_code || room?.ward_code || null,
            finalBedType,
            finalIsOccupied,
            finalIsOccupied ? 'Occupied' : 'Available',
            notes || `Relocated to ${descLocation}`,
            prevBed.bed_id,
          ]);
          newBed = bedUpdateRes.rows[0];
        } else {
          // Insert new bed record
          const insertBedQuery = `
            INSERT INTO beds (
              hospital_id,
              asset_id,
              asset_location_id,
              is_occupied,
              is_active,
              bed_number,
              room_code,
              ward_code,
              bed_type,
              status,
              description,
              created_at,
              updated_at,
              created_on,
              updated_on
            ) VALUES ($1, $2, $3, $4, TRUE, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING *;
          `;
          const bedInsertRes = await client.query(insertBedQuery, [
            effectiveHospitalId,
            aId,
            newLocation.id,
            finalIsOccupied,
            bedNumber,
            room?.room_code || null,
            ward?.ward_code || room?.ward_code || null,
            finalBedType,
            finalIsOccupied ? 'Occupied' : 'Available',
            notes || `Asset bed assigned to ${descLocation}`,
          ]);
          newBed = bedInsertRes.rows[0];
        }
        createdBeds.push(newBed);
      }

      // 8. Record movement in asset_movement history table
      const movementType = prevLocation ? 'UPDATE_LOCATION' : 'INITIAL_ASSIGNMENT';
      const moverId = req.user?.employee_id || req.user?.id || null;
      const insertMovementQuery = `
        INSERT INTO asset_movement (
          hospital_id,
          asset_id,
          from_location_id,
          to_location_id,
          from_building_id,
          from_floor_id,
          from_ward_id,
          from_room_id,
          from_location_level,
          to_building_id,
          to_floor_id,
          to_ward_id,
          to_room_id,
          to_location_level,
          is_bed,
          movement_type,
          reason,
          moved_by,
          created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, CURRENT_TIMESTAMP
        );
      `;
      await client.query(insertMovementQuery, [
        effectiveHospitalId,
        aId,
        prevLocation?.id || null,
        newLocation.id,
        prevLocation?.building_id || null,
        prevLocation?.floor_id || null,
        prevLocation?.ward_id || null,
        prevLocation?.room_id || null,
        prevLocation?.location_level || null,
        bId,
        fId,
        finalWardId,
        finalRoomId,
        normalizedLevel,
        effectiveIsBed,
        movementType,
        notes || (prevLocation ? 'Location updated / relocated' : 'Initial location assignment'),
        moverId,
      ]);

      // 9. Update Asset status to 'ASSIGNED'
      await client.query(
        `UPDATE assets 
         SET status = 'ASSIGNED', updated_at = CURRENT_TIMESTAMP 
         WHERE asset_id = $1`,
        [aId]
      );

      assignedResults.push({
        asset_id: aId,
        asset_code: asset.asset_code,
        is_already_bed: isAlreadyBed,
        is_bed: effectiveIsBed,
        movement_type: movementType,
        location: newLocation,
        bed: newBed,
      });
    }

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: `Successfully assigned location (${normalizedLevel} level) to ${assignedResults.length} item(s).${
        createdBeds.length > 0 ? ` Registered ${createdBeds.length} bed(s) in Beds table.` : ''
      }`,
      data: {
        assignedCount: assignedResults.length,
        bedsCount: createdBeds.length,
        location_level: normalizedLevel,
        building: { id: building.building_id, name: building.building_name, code: building.building_code },
        floor: { id: floor.floor_id, name: floor.floor_name, code: floor.floor_code },
        ward: ward ? { id: ward.ward_id, name: ward.ward_name, code: ward.ward_code } : null,
        room: room ? { id: room.room_id, name: room.room_name, code: room.room_code } : null,
        is_bed: isBedBool,
        details: assignedResults,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in assignAssetLocation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign location to asset(s).',
      error: error.message,
    });
  } finally {
    client.release();
  }
};

/**
 * 2. Get Asset Locations
 * Retrieves all assigned asset locations with rich joins (building, floor, ward, room, bed).
 */
export const getAssetLocations = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);
    const {
      building_id,
      floor_id,
      ward_id,
      room_id,
      location_level,
      is_bed,
      is_active,
      search,
      page = 1,
      limit = 50,
    } = req.query;

    const whereConditions = [];
    const queryParams = [];
    let paramCounter = 1;

    if (hospital_id) {
      whereConditions.push(`a.hospital_id = $${paramCounter}`);
      queryParams.push(parseInt(hospital_id, 10));
      paramCounter++;
    }

    if (location_level && location_level !== 'all') {
      whereConditions.push(`UPPER(al.location_level) = UPPER($${paramCounter})`);
      queryParams.push(location_level.trim());
      paramCounter++;
    }

    if (building_id && building_id !== 'all') {
      whereConditions.push(`al.building_id = $${paramCounter}`);
      queryParams.push(parseInt(building_id, 10));
      paramCounter++;
    }

    if (floor_id && floor_id !== 'all') {
      whereConditions.push(`al.floor_id = $${paramCounter}`);
      queryParams.push(parseInt(floor_id, 10));
      paramCounter++;
    }

    if (ward_id && ward_id !== 'all') {
      whereConditions.push(`al.ward_id = $${paramCounter}`);
      queryParams.push(parseInt(ward_id, 10));
      paramCounter++;
    }

    if (room_id && room_id !== 'all') {
      whereConditions.push(`al.room_id = $${paramCounter}`);
      queryParams.push(parseInt(room_id, 10));
      paramCounter++;
    }

    if (is_bed !== undefined && is_bed !== 'all') {
      const isBedBool = is_bed === true || is_bed === 'true';
      whereConditions.push(`al.is_bed = $${paramCounter}`);
      queryParams.push(isBedBool);
      paramCounter++;
    }

    if (is_active !== undefined && is_active !== 'all') {
      const isActiveBool = is_active === true || is_active === 'true';
      whereConditions.push(`al.is_active = $${paramCounter}`);
      queryParams.push(isActiveBool);
      paramCounter++;
    } else {
      whereConditions.push(`al.is_active = TRUE`);
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      whereConditions.push(`(
        a.asset_code ILIKE $${paramCounter} OR
        a.serial_number ILIKE $${paramCounter} OR
        im.item_name ILIKE $${paramCounter} OR
        b.building_name ILIKE $${paramCounter} OR
        f.floor_name ILIKE $${paramCounter} OR
        w.ward_name ILIKE $${paramCounter} OR
        r.room_name ILIKE $${paramCounter} OR
        bd.bed_number ILIKE $${paramCounter}
      )`);
      queryParams.push(searchTerm);
      paramCounter++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const query = `
      SELECT 
        al.id,
        al.asset_id,
        al.building_id,
        al.floor_id,
        al.ward_id,
        al.room_id,
        COALESCE(al.location_level, CASE 
          WHEN al.room_id IS NOT NULL THEN 'ROOM' 
          WHEN al.ward_id IS NOT NULL THEN 'WARD' 
          ELSE 'FLOOR' 
        END) AS location_level,
        al.is_bed,
        al.is_active,
        al.created_at,
        al.updated_at,
        -- Asset info
        a.asset_code,
        a.serial_number,
        a.batch_no,
        a.status AS asset_status,
        a.hospital_id,
        im.item_name,
        im.item_code,
        -- Building info
        b.building_name,
        b.building_code,
        -- Floor info
        f.floor_name,
        f.floor_code,
        -- Ward info
        w.ward_name,
        w.ward_code,
        -- Room info
        r.room_name,
        r.room_code,
        r.room_type,
        -- Bed info (if registered)
        bd.bed_id,
        bd.bed_number,
        bd.is_occupied AS bed_occupied,
        bd.status AS bed_status,
        bd.bed_type
      FROM asset_location al
      JOIN assets a ON a.asset_id = al.asset_id
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN buildings b ON b.building_id = al.building_id
      LEFT JOIN floors f ON f.floor_id = al.floor_id
      LEFT JOIN rooms r ON r.room_id = al.room_id
      LEFT JOIN wards w ON w.ward_id = al.ward_id OR (w.ward_code = r.ward_code AND r.ward_code IS NOT NULL)
      LEFT JOIN beds bd ON bd.asset_location_id = al.id AND bd.is_active = TRUE
      ${whereClause}
      ORDER BY al.created_at DESC
    `;

    const result = await pool.query(query, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Asset locations retrieved successfully',
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getAssetLocations:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset locations',
      error: error.message,
    });
  }
};

/**
 * 3. Get Active Location for a Specific Asset
 */
export const getAssetLocationByAssetId = async (req, res) => {
  try {
    const rawId = req.params.asset_id || req.params.id;
    const aId = parseInt(rawId, 10);

    if (isNaN(aId) || aId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid Asset ID provided.' });
    }

    const query = `
      SELECT 
        al.id,
        al.asset_id,
        al.building_id,
        al.floor_id,
        al.ward_id,
        al.room_id,
        COALESCE(al.location_level, CASE 
          WHEN al.room_id IS NOT NULL THEN 'ROOM' 
          WHEN al.ward_id IS NOT NULL THEN 'WARD' 
          ELSE 'FLOOR' 
        END) AS location_level,
        al.is_bed,
        al.is_active,
        al.created_at,
        al.updated_at,
        -- Asset info
        a.asset_code,
        a.serial_number,
        a.status AS asset_status,
        im.item_name,
        im.item_code,
        -- Location labels
        b.building_name,
        b.building_code,
        f.floor_name,
        f.floor_code,
        w.ward_name,
        w.ward_code,
        r.room_name,
        r.room_code,
        r.room_type,
        -- Bed details
        bd.bed_id,
        bd.bed_number,
        bd.is_occupied AS bed_occupied,
        bd.status AS bed_status,
        bd.bed_type
      FROM asset_location al
      JOIN assets a ON a.asset_id = al.asset_id
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN buildings b ON b.building_id = al.building_id
      LEFT JOIN floors f ON f.floor_id = al.floor_id
      LEFT JOIN rooms r ON r.room_id = al.room_id
      LEFT JOIN wards w ON w.ward_id = al.ward_id OR (w.ward_code = r.ward_code AND r.ward_code IS NOT NULL)
      LEFT JOIN beds bd ON bd.asset_location_id = al.id AND bd.is_active = TRUE
      WHERE al.asset_id = $1 AND al.is_active = TRUE
      ORDER BY al.id DESC
      LIMIT 1;
    `;

    const result = await pool.query(query, [aId]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        assigned: false,
        message: 'No active location assigned for this asset.',
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      assigned: true,
      message: 'Active asset location retrieved successfully.',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error in getAssetLocationByAssetId:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset location.',
      error: error.message,
    });
  }
};

/**
 * 4. Unassign Location from Asset(s)
 * Sets asset_location.is_active = FALSE, deactivates associated beds, and updates asset.status = 'IN_STORE'.
 */
export const unassignAssetLocation = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { asset_ids, asset_id } = req.body || {};

    let targetIds = [];
    if (id) {
      targetIds.push({ type: 'location_id', val: parseInt(id, 10) });
    } else if (Array.isArray(asset_ids) && asset_ids.length > 0) {
      targetIds = asset_ids.map((aid) => ({ type: 'asset_id', val: parseInt(aid, 10) }));
    } else if (asset_id) {
      targetIds.push({ type: 'asset_id', val: parseInt(asset_id, 10) });
    }

    if (targetIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Asset Location ID or Asset ID(s) are required for unassigning.',
      });
    }

    await client.query('BEGIN');

    for (const item of targetIds) {
      let locRows = [];
      if (item.type === 'location_id') {
        const resLoc = await client.query('SELECT * FROM asset_location WHERE id = $1', [item.val]);
        locRows = resLoc.rows;
        if (locRows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({ success: false, message: "Asset location not found" });
        }
        if (locRows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(404).json({ success: false, message: "Asset location not found" });
        }
      } else {
        const resLoc = await client.query('SELECT * FROM asset_location WHERE asset_id = $1 AND is_active = TRUE', [item.val]);
        locRows = resLoc.rows;
      }

      for (const loc of locRows) {
        // Deactivate location
        await client.query(
          'UPDATE asset_location SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
          [loc.id]
        );

        // Deactivate any linked bed
        await client.query(
          'UPDATE beds SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP, updated_on = CURRENT_TIMESTAMP WHERE asset_location_id = $1',
          [loc.id]
        );

        // Reset asset status to IN_STORE
        await client.query(
          "UPDATE assets SET status = 'IN_STORE', updated_at = CURRENT_TIMESTAMP WHERE asset_id = $1",
          [loc.asset_id]
        );

        // Record unassignment movement in asset_movement
        const moverId = req.user?.employee_id || req.user?.id || null;
        await client.query(`
          INSERT INTO asset_movement (
            hospital_id,
            asset_id,
            from_location_id,
            to_location_id,
            from_building_id,
            from_floor_id,
            from_ward_id,
            from_room_id,
            from_location_level,
            is_bed,
            movement_type,
            reason,
            moved_by,
            created_at
          ) VALUES ($1, $2, $3, NULL, $4, $5, $6, $7, $8, $9, 'UNASSIGNMENT', 'Returned to In Store', $10, CURRENT_TIMESTAMP)
        `, [
          loc.hospital_id || null,
          loc.asset_id,
          loc.id,
          loc.building_id,
          loc.floor_id,
          loc.ward_id,
          loc.room_id,
          loc.location_level,
          loc.is_bed,
          moverId,
        ]);
      }
    }

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Location unassigned successfully and asset status returned to In Store.',
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in unassignAssetLocation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to unassign asset location.',
      error: error.message,
    });
  } finally {
    client.release();
  }
};

/**
 * 5. Get Location Hierarchy (Buildings, Floors, Wards, Rooms)
 * Provides comprehensive building -> floor -> ward -> room structure in a single request.
 */
export const getLocationHierarchy = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    // Fetch Buildings
    let buildingsQuery = 'SELECT building_id, hospital_id, building_name, building_code, status FROM buildings';
    const bParams = [];
    if (hospital_id) {
      buildingsQuery += ' WHERE hospital_id = $1';
      bParams.push(parseInt(hospital_id, 10));
    }
    buildingsQuery += ' ORDER BY building_name ASC';
    const buildingsRes = await pool.query(buildingsQuery, bParams);

    // Fetch Floors
    const floorsQuery = `
      SELECT floor_id, building_id, floor_name, floor_code, status 
      FROM floors 
      ORDER BY floor_id ASC
    `;
    const floorsRes = await pool.query(floorsQuery);

    // Fetch Wards
    const wardsQuery = `
      SELECT w.ward_id, w.ward_name, w.ward_code, w.floor_id, w.capacity, w.status, f.building_id
      FROM wards w
      LEFT JOIN floors f ON f.floor_id = w.floor_id
      ORDER BY w.ward_name ASC
    `;
    const wardsRes = await pool.query(wardsQuery);

    // Fetch Rooms
    const roomsQuery = `
      SELECT r.room_id, r.room_name, r.room_code, r.floor_code, r.ward_code, r.room_type, r.capacity, r.status, f.floor_id, w.ward_id
      FROM rooms r
      LEFT JOIN floors f ON f.floor_code = r.floor_code
      LEFT JOIN wards w ON w.ward_code = r.ward_code
      ORDER BY r.room_name ASC
    `;
    const roomsRes = await pool.query(roomsQuery);

    return res.status(200).json({
      success: true,
      data: {
        buildings: buildingsRes.rows,
        floors: floorsRes.rows,
        wards: wardsRes.rows,
        rooms: roomsRes.rows,
      },
    });
  } catch (error) {
    console.error('Error in getLocationHierarchy:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load location hierarchy.',
      error: error.message,
    });
  }
};

/**
 * 6. Get Asset Movement History
 * Returns timeline of all location assignments, relocations, and unassignments for an asset.
 */
export const getAssetMovementHistory = async (req, res) => {
  try {
    const rawId = req.params.asset_id || req.params.id;
    const aId = parseInt(rawId, 10);
    if (isNaN(aId) || aId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid Asset ID provided.' });
    }

    const query = `
      SELECT 
        m.movement_id,
        m.asset_id,
        m.movement_type,
        m.reason,
        m.created_at,
        m.is_bed,
        -- From location
        m.from_location_level,
        fb.building_name AS from_building_name,
        fb.building_code AS from_building_code,
        ff.floor_name AS from_floor_name,
        ff.floor_code AS from_floor_code,
        fw.ward_name AS from_ward_name,
        fw.ward_code AS from_ward_code,
        fr.room_name AS from_room_name,
        fr.room_code AS from_room_code,
        -- To location
        m.to_location_level,
        tb.building_name AS to_building_name,
        tb.building_code AS to_building_code,
        tf.floor_name AS to_floor_name,
        tf.floor_code AS to_floor_code,
        tw.ward_name AS to_ward_name,
        tw.ward_code AS to_ward_code,
        tr.room_name AS to_room_name,
        tr.room_code AS to_room_code,
        -- Moved by employee
        e.first_name AS moved_by_first_name,
        e.last_name AS moved_by_last_name
      FROM asset_movement m
      LEFT JOIN buildings fb ON fb.building_id = m.from_building_id
      LEFT JOIN floors ff ON ff.floor_id = m.from_floor_id
      LEFT JOIN wards fw ON fw.ward_id = m.from_ward_id
      LEFT JOIN rooms fr ON fr.room_id = m.from_room_id
      LEFT JOIN buildings tb ON tb.building_id = m.to_building_id
      LEFT JOIN floors tf ON tf.floor_id = m.to_floor_id
      LEFT JOIN wards tw ON tw.ward_id = m.to_ward_id
      LEFT JOIN rooms tr ON tr.room_id = m.to_room_id
      LEFT JOIN employees e ON e.employee_id = m.moved_by
      WHERE m.asset_id = $1
      ORDER BY m.created_at DESC, m.movement_id DESC;
    `;

    const result = await pool.query(query, [aId]);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getAssetMovementHistory:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset movement history.',
      error: error.message,
    });
  }
};

export default {
  assignAssetLocation,
  getAssetLocations,
  getAssetLocationByAssetId,
  unassignAssetLocation,
  getLocationHierarchy,
  getAssetMovementHistory,
};
