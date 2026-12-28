// Read-only: finds records that point to something that does not exist. A backup of a database with such
// records cannot be restored cleanly. Run from backend/:  node scripts/check-links.js
import "dotenv/config";
import pg from "pg";

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const fks = (await c.query(`SELECT conrelid::regclass::text AS t, confrelid::regclass::text AS r,
    (SELECT attname FROM pg_attribute WHERE attrelid = conrelid AND attnum = conkey[1]) AS col,
    (SELECT attname FROM pg_attribute WHERE attrelid = confrelid AND attnum = confkey[1]) AS rcol
  FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace AND cardinality(conkey) = 1`)).rows;
let broken = 0;
for (const f of fks) {
  const { n } = (await c.query(`SELECT count(*)::int AS n FROM ${f.t} x WHERE x."${f.col}" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ${f.r} y WHERE y."${f.rcol}" = x."${f.col}")`)).rows[0];
  if (n) { broken++; console.log(`${f.t}.${f.col}: ${n} rows point to a missing ${f.r}`); }
}
console.log(broken ? `${broken} broken links. Fix them before relying on backups.` : `All ${fks.length} links are sound.`);
await c.end();
process.exitCode = broken ? 1 : 0;
