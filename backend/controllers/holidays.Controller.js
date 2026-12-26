import fetch from 'node-fetch';
import pool from '../config/database.js';

// Calendarific key, set in the server's .env. Unset = the free Nager.Date fallback is used.
const HOLIDAY_API_KEY = process.env.HOLIDAY_API_KEY || ''; // database.js (imported above) loads .env

export const populateNextYearOfHolidays = async (req, res) => {
  try {
    console.log('=== START: populateNextYearOfHolidays ===');
    
    const country = 'IN';
    const today = new Date();
    const oneYearFromNow = new Date();
    oneYearFromNow.setFullYear(today.getFullYear() + 1);
    const currentYear = today.getFullYear();
    const nextYear = currentYear + 1;

    console.log('Fetching holidays for:', currentYear, 'and', nextYear);

    let allHolidays = [];

    // Method 1: Try Calendarific API (with API key)
    try {
      console.log('Trying Calendarific API...');
      const [currentRes, nextRes] = await Promise.all([
        fetch(`https://calendarific.com/api/v2/holidays?api_key=${HOLIDAY_API_KEY}&country=${country}&year=${currentYear}`),
        fetch(`https://calendarific.com/api/v2/holidays?api_key=${HOLIDAY_API_KEY}&country=${country}&year=${nextYear}`)
      ]);

      if (currentRes.ok && nextRes.ok) {
        const currentData = await currentRes.json();
        const nextData = await nextRes.json();
        
        if (currentData.response.holidays && nextData.response.holidays) {
          allHolidays = [...currentData.response.holidays, ...nextData.response.holidays];
          console.log('Calendarific success:', allHolidays.length, 'holidays');
        }
      }
    } catch (error) {
      console.log('Calendarific failed, trying Nager.Date...');
    }

    // Method 2: Fallback to Nager.Date (no API key needed)
    if (allHolidays.length === 0) {
      try {
        console.log('Trying Nager.Date API...');
        const response = await fetch(`https://date.nager.at/api/v3/NextPublicHolidays/${country}`);
        if (response.ok) {
          allHolidays = await response.json();
          console.log('Nager.Date success:', allHolidays.length, 'holidays');
        }
      } catch (error) {
        console.log('Nager.Date failed');
      }
    }

    if (allHolidays.length === 0) {
      return res.status(400).json({ 
        error: 'No holidays found. Please check your API key or try again later.' 
      });
    }

    // Process and filter holidays
    const upcomingHolidays = allHolidays
      .map(holiday => {
        const date = holiday.date.iso || holiday.date;
        const holidayDate = new Date(date);
        return holidayDate >= today && holidayDate <= oneYearFromNow ? {
          date: date.split('T')[0],
          name: holiday.name
        } : null;
      })
      .filter(Boolean);

    // Insert into database
    if (upcomingHolidays.length > 0) {
      const values = [];
      const placeholders = upcomingHolidays.map((_, index) => {
        values.push(upcomingHolidays[index].date, upcomingHolidays[index].name);
        return `($${index * 2 + 1}, $${index * 2 + 2})`;
      }).join(',');

      const query = `
        INSERT INTO holidays (holiday_date, name) 
        VALUES ${placeholders} 
        ON CONFLICT ((COALESCE(hospital_id, 0)), holiday_date) DO NOTHING 
        RETURNING *`;
      
      const result = await pool.query(query, values);
      console.log('Inserted:', result.rows.length, 'holidays');
    }

    res.status(201).json({
      message: `Added ${upcomingHolidays.length} holidays successfully`,
      holidays: upcomingHolidays
    });

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: populateNextYearOfHolidays ===');
  }
};

// New route to fetch holidays from the database
export const getHolidays = async (req, res) => {
  try {
    console.log('=== START: getHolidays ===');
    
    // Optional query parameters for filtering
    const { start_date, end_date, limit } = req.query;
    
    // Use TO_CHAR to format the date as YYYY-MM-DD without timezone
    let query = `
      SELECT
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        holiday_type,
        is_mandatory_coverage
      FROM holidays
    `;
    
    let queryParams = [];
    let conditions = [];
    
    // Add date range filter if provided
    if (start_date) {
      conditions.push(`holiday_date >= $${conditions.length + 1}`);
      queryParams.push(start_date);
    }
    
    if (end_date) {
      conditions.push(`holiday_date <= $${conditions.length + 1}`);
      queryParams.push(end_date);
    }
    
    // Add WHERE clause if there are conditions
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    
    // Add ORDER BY to sort by date
    query += ' ORDER BY holiday_date ASC';
    
    // Add LIMIT if provided
    if (limit) {
      query += ` LIMIT $${queryParams.length + 1}`;
      queryParams.push(parseInt(limit));
    }
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    console.log('Found:', result.rows.length, 'holidays');
    
    res.status(200).json({
      holidays: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching holidays:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: getHolidays ===');
  }
};

// New route to get holidays for a specific month and year
export const getHolidaysByMonth = async (req, res) => {
  try {
    console.log('=== START: getHolidaysByMonth ===');
    
    const { year, month } = req.params;
    
    // Validate parameters
    if (!year || !month) {
      return res.status(400).json({ error: 'Year and month parameters are required' });
    }
    
    // Create date range for the requested month
    const startDate = `${year}-${month.padStart(2, '0')}-01`;
    const nextMonth = parseInt(month) + 1;
    const nextYear = nextMonth > 12 ? parseInt(year) + 1 : year;
    const adjustedNextMonth = nextMonth > 12 ? '01' : nextMonth.toString().padStart(2, '0');
    const endDate = `${nextYear}-${adjustedNextMonth}-01`;
    
    const query = `
      SELECT 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage 
      FROM holidays 
      WHERE holiday_date >= $1 AND holiday_date < $2
      ORDER BY holiday_date ASC
    `;
    
    const queryParams = [startDate, endDate];
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    console.log('Found:', result.rows.length, 'holidays for', year, month);
    
    res.status(200).json({
      year,
      month,
      holidays: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching holidays by month:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: getHolidaysByMonth ===');
  }
};

// Update is_mandatory_coverage for a specific holiday
export const updateHolidayCoverage = async (req, res) => {
  try {
    console.log('=== START: updateHolidayCoverage ===');
    
    const { holiday_id } = req.params;
    const { is_mandatory_coverage } = req.body;
    
    // Validate parameters
    if (!holiday_id) {
      return res.status(400).json({ error: 'Holiday ID is required' });
    }
    
    if (typeof is_mandatory_coverage !== 'boolean') {
      return res.status(400).json({ error: 'is_mandatory_coverage must be a boolean value' });
    }
    
    const query = `
      UPDATE holidays 
      SET is_mandatory_coverage = $1 
      WHERE holiday_id = $2 
      RETURNING 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage
    `;
    
    const queryParams = [is_mandatory_coverage, holiday_id];
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }
    
    console.log('Updated holiday:', result.rows[0]);
    
    res.status(200).json({
      message: 'Holiday coverage updated successfully',
      holiday: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error updating holiday coverage:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: updateHolidayCoverage ===');
  }
};

// Bulk update is_mandatory_coverage for multiple holidays
export const bulkUpdateHolidayCoverage = async (req, res) => {
  try {
    console.log('=== START: bulkUpdateHolidayCoverage ===');
    
    const { updates } = req.body;
    
    // Validate parameters
    if (!Array.isArray(updates) || updates.length === 0) {
      return res.status(400).json({ error: 'Updates array is required' });
    }
    
    // Build the query for bulk update
    let query = `
      UPDATE holidays 
      SET is_mandatory_coverage = tmp.is_mandatory_coverage
      FROM (VALUES
    `;
    
    const queryParams = [];
    const valuePlaceholders = [];
    
    updates.forEach((update, index) => {
      if (!update.holiday_id || typeof update.is_mandatory_coverage !== 'boolean') {
        throw new Error(`Invalid update at index ${index}`);
      }
      
      const valueIndex = index * 2;
      valuePlaceholders.push(`($${valueIndex + 1}, $${valueIndex + 2})`);
      queryParams.push(update.holiday_id, update.is_mandatory_coverage);
    });
    
    query += valuePlaceholders.join(', ');
    query += `) AS tmp(holiday_id, is_mandatory_coverage)
      WHERE holidays.holiday_id = tmp.holiday_id::integer
      RETURNING 
        holidays.holiday_id,
        TO_CHAR(holidays.holiday_date, 'YYYY-MM-DD') as holiday_date,
        holidays.name,
        holidays.is_mandatory_coverage
    `;
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    console.log('Updated', result.rows.length, 'holidays');
    
    res.status(200).json({
      message: `Bulk update completed successfully. Updated ${result.rows.length} holidays.`,
      holidays: result.rows
    });
    
  } catch (error) {
    console.error('Error in bulk update holiday coverage:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: bulkUpdateHolidayCoverage ===');
  }
};

// Toggle is_mandatory_coverage for a specific holiday
export const toggleHolidayCoverage = async (req, res) => {
  try {
    console.log('=== START: toggleHolidayCoverage ===');
    
    const { holiday_id } = req.params;
    
    // Validate parameters
    if (!holiday_id) {
      return res.status(400).json({ error: 'Holiday ID is required' });
    }
    
    const query = `
      UPDATE holidays 
      SET is_mandatory_coverage = NOT is_mandatory_coverage
      WHERE holiday_id = $1 
      RETURNING 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage
    `;
    
    const queryParams = [holiday_id];
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Holiday not found' });
    }
    
    console.log('Toggled holiday coverage:', result.rows[0]);
    
    res.status(200).json({
      message: 'Holiday coverage toggled successfully',
      holiday: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error toggling holiday coverage:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: toggleHolidayCoverage ===');
  }
};

// New route to fetch holidays with mandatory coverage
export const getMandatoryCoverageHolidays = async (req, res) => {
  try {
    console.log('=== START: getMandatoryCoverageHolidays ===');
    
    // Optional query parameters for filtering
    const { start_date, end_date, limit } = req.query;
    
    // Use TO_CHAR to format the date as YYYY-MM-DD without timezone
    let query = `
      SELECT 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage 
      FROM holidays
      WHERE is_mandatory_coverage = true
    `;
    
    let queryParams = [];
    let conditions = [];
    
    // Add date range filter if provided
    if (start_date) {
      conditions.push(`holiday_date >= $${conditions.length + 1}`);
      queryParams.push(start_date);
    }
    
    if (end_date) {
      conditions.push(`holiday_date <= $${conditions.length + 1}`);
      queryParams.push(end_date);
    }
    
    // Add additional WHERE conditions if provided
    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }
    
    // Add ORDER BY to sort by date
    query += ' ORDER BY holiday_date ASC';
    
    // Add LIMIT if provided
    if (limit) {
      query += ` LIMIT $${queryParams.length + 1}`;
      queryParams.push(parseInt(limit));
    }
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    console.log('Found:', result.rows.length, 'mandatory coverage holidays');
    
    res.status(200).json({
      holidays: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching mandatory coverage holidays:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: getMandatoryCoverageHolidays ===');
  }
};

// New route to fetch holidays with optional coverage (is_mandatory_coverage = false)
export const getOptionalCoverageHolidays = async (req, res) => {
  try {
    console.log('=== START: getOptionalCoverageHolidays ===');
    
    // Optional query parameters for filtering
    const { start_date, end_date, limit } = req.query;
    
    // Use TO_CHAR to format the date as YYYY-MM-DD without timezone
    let query = `
      SELECT 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage 
      FROM holidays
      WHERE is_mandatory_coverage = false
    `;
    
    let queryParams = [];
    let conditions = [];
    
    // Add date range filter if provided
    if (start_date) {
      conditions.push(`holiday_date >= $${conditions.length + 1}`);
      queryParams.push(start_date);
    }
    
    if (end_date) {
      conditions.push(`holiday_date <= $${conditions.length + 1}`);
      queryParams.push(end_date);
    }
    
    // Add additional WHERE conditions if provided
    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }
    
    // Add ORDER BY to sort by date
    query += ' ORDER BY holiday_date ASC';
    
    // Add LIMIT if provided
    if (limit) {
      query += ` LIMIT $${queryParams.length + 1}`;
      queryParams.push(parseInt(limit));
    }
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    console.log('Found:', result.rows.length, 'optional coverage holidays');
    
    res.status(200).json({
      holidays: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching optional coverage holidays:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: getOptionalCoverageHolidays ===');
  }
};

// New route to get holidays by coverage status
export const getHolidaysByCoverage = async (req, res) => {
  try {
    console.log('=== START: getHolidaysByCoverage ===');
    
    const { coverage_status } = req.params;
    
    // Validate parameters
    if (!coverage_status) {
      return res.status(400).json({ error: 'Coverage status parameter is required' });
    }
    
    // Convert coverage_status to boolean
    let isMandatory;
    if (coverage_status === 'true' || coverage_status === 'mandatory') {
      isMandatory = true;
    } else if (coverage_status === 'false' || coverage_status === 'optional') {
      isMandatory = false;
    } else {
      return res.status(400).json({ error: 'Invalid coverage status. Use "true"/"mandatory" or "false"/"optional"' });
    }
    
    // Optional query parameters for filtering
    const { start_date, end_date, limit } = req.query;
    
    let query = `
      SELECT 
        holiday_id,
        TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date,
        name,
        is_mandatory_coverage 
      FROM holidays
      WHERE is_mandatory_coverage = $1
    `;
    
    let queryParams = [isMandatory];
    let conditions = [];
    
    // Add date range filter if provided
    if (start_date) {
      conditions.push(`holiday_date >= $${conditions.length + 2}`);
      queryParams.push(start_date);
    }
    
    if (end_date) {
      conditions.push(`holiday_date <= $${conditions.length + 2}`);
      queryParams.push(end_date);
    }
    
    // Add additional WHERE conditions if provided
    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }
    
    // Add ORDER BY to sort by date
    query += ' ORDER BY holiday_date ASC';
    
    // Add LIMIT if provided
    if (limit) {
      query += ` LIMIT $${queryParams.length + 1}`;
      queryParams.push(parseInt(limit));
    }
    
    console.log('Executing query:', query);
    console.log('With parameters:', queryParams);
    
    const result = await pool.query(query, queryParams);
    
    const coverageType = isMandatory ? 'mandatory' : 'optional';
    console.log('Found:', result.rows.length, `${coverageType} coverage holidays`);
    
    res.status(200).json({
      coverage_status: coverageType,
      holidays: result.rows,
      count: result.rows.length
    });
    
  } catch (error) {
    console.error('Error fetching holidays by coverage:', error);
    res.status(500).json({ error: error.message });
  } finally {
    console.log('=== END: getHolidaysByCoverage ===');
  }
};

//create holidays
export const createHoliday = async (req, res) => {
  try {
    const { holiday_date, name, holiday_type } = req.body;
    if (!holiday_date || !name) {
      return res.status(400).json({ error: 'Holiday date and name are required' });
    }
    const type = holiday_type === 'optional' ? 'optional' : 'declared';
    const result = await pool.query(
      `INSERT INTO holidays (holiday_date, name, holiday_type)
       VALUES ($1, $2, $3)
       ON CONFLICT ((COALESCE(hospital_id, 0)), holiday_date) DO UPDATE SET name = $2, holiday_type = $3
       RETURNING holiday_id, TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date, name, holiday_type`,
      [holiday_date, name, type]
    );
    res.status(201).json({ message: 'Holiday created successfully', holiday: result.rows[0] });
  } catch (error) {
    console.error('Error creating holiday:', error);
    res.status(500).json({ error: error.message });
  }
};

// update holiday name / date / type
export const updateHoliday = async (req, res) => {
  try {
    const { holiday_id } = req.params;
    const { name, holiday_date, holiday_type } = req.body;
    if (!holiday_id) return res.status(400).json({ error: 'Holiday ID is required' });

    const fields = [];
    const params = [];
    if (name)         { params.push(name);         fields.push(`name = $${params.length}`); }
    if (holiday_date) { params.push(holiday_date);  fields.push(`holiday_date = $${params.length}`); }
    if (holiday_type) { params.push(holiday_type === 'optional' ? 'optional' : 'declared'); fields.push(`holiday_type = $${params.length}`); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    params.push(holiday_id);
    const result = await pool.query(
      `UPDATE holidays SET ${fields.join(', ')} WHERE holiday_id = $${params.length}
       RETURNING holiday_id, TO_CHAR(holiday_date, 'YYYY-MM-DD') as holiday_date, name, holiday_type`,
      params
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Holiday not found' });
    res.status(200).json({ message: 'Holiday updated successfully', holiday: result.rows[0] });
  } catch (error) {
    console.error('Error updating holiday:', error);
    res.status(500).json({ error: error.message });
  }
};

// delete a holiday
export const deleteHoliday = async (req, res) => {
  try {
    const { holiday_id } = req.params;
    const result = await pool.query('DELETE FROM holidays WHERE holiday_id = $1 RETURNING holiday_id', [holiday_id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Holiday not found' });
    res.status(200).json({ message: 'Holiday deleted successfully' });
  } catch (error) {
    console.error('Error deleting holiday:', error);
    res.status(500).json({ error: error.message });
  }
};
