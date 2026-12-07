import pool from './config/database.js';
async function run() {
  try {
    const beds = await pool.query("SELECT bed_id, bed_number, bed_type, ward_code, status FROM beds LIMIT 10");
    console.log("BEDS:", beds.rows);
    const types = await pool.query("SELECT DISTINCT bed_type FROM beds");
    console.log("BED TYPES:", types.rows);
  } catch (e) {
    console.error(e);
  } finally {
    process.exit(0);
  }
}
run();
