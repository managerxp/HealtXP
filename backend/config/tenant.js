// Hospital isolation, enforced by PostgreSQL row level security.
// While a hospital user's request runs, its queries use the role `hxp_tenant`, which can only see and
// change that hospital's rows. Super admin, public and startup queries run as the app's own database user.
import { AsyncLocalStorage } from 'node:async_hooks';
import { watchQueries } from '../middleware/dbErrors.js';

export const tenant = new AsyncLocalStorage(); // holds the hospital_id of the current request

// Some handlers send BEGIN, their queries and COMMIT through pool.query, which would take any free connection
// for each one. From BEGIN to COMMIT/ROLLBACK the request is held on a single connection instead.
const held = new AsyncLocalStorage(); // one box per request
export const holdTransaction = (req, res, next) => {
  const box = {};
  res.on('close', () => { // a handler that left without finishing: undo, never leave it open
    const client = box.client;
    box.client = null;
    client?.query('ROLLBACK').then(() => client.release(), (error) => client.release(error));
  });
  held.run(box, next);
};

function keepTransactions(pool) {
  const query = pool.query.bind(pool);
  pool.query = (...args) => {
    const box = held.getStore();
    const sql = typeof args[0] === 'string' ? args[0].trim().replace(/;$/, '').toUpperCase() : '';
    if (!box || (sql !== 'BEGIN' && !box.client)) return query(...args);
    return (async () => {
      if (sql === 'BEGIN' && !box.client) { box.client = await pool.connect(); box.hospital = tenant.getStore(); }
      // a look-up that deliberately steps outside this hospital keeps its own connection
      else if (box.hospital !== tenant.getStore()) return query(...args);
      const client = box.client;
      try {
        return await client.query(...args);
      } finally {
        if ((sql === 'COMMIT' || sql === 'ROLLBACK') && box.client === client) { box.client = null; client.release(); }
      }
    })();
  };
}

export function scopePool(pool) {
  keepTransactions(pool);
  const connect = pool.connect.bind(pool);
  const scoped = async () => {
    const hospitalId = tenant.getStore();
    const client = await connect();
    watchQueries(client);
    if (hospitalId === undefined) return client;
    try {
      await client.query("SELECT set_config('app.hospital_id', $1, false), set_config('role', 'hxp_tenant', false)", [String(hospitalId)]);
    } catch (error) {
      client.release(error); // never fall back to unrestricted access
      throw error;
    }
    const release = client.release.bind(client);
    client.release = (error) => (error
      ? release(error)
      : client.query('RESET ROLE; RESET app.hospital_id').then(() => release(), (e) => release(e)));
    return client;
  };
  // pg's own pool.query() goes through connect(callback), so this covers both
  pool.connect = (callback) => (callback
    ? void scoped().then((client) => callback(undefined, client, client.release), (error) => callback(error))
    : scoped());
}

// Run after the tables exist, on every start, so new tables are covered too.
const POLICIES = `
DO $$
DECLARE
  t record;
  rule text;
  added int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hxp_tenant') THEN
    CREATE ROLE hxp_tenant NOLOGIN;
  END IF;
  IF NOT pg_has_role(current_user, 'hxp_tenant', 'MEMBER') THEN
    EXECUTE format('GRANT hxp_tenant TO %I', current_user);
  ELSIF current_setting('server_version_num')::int >= 160000 THEN
    -- PostgreSQL 16+: the role's creator can administer it but may not switch to it until granted
    IF NOT pg_has_role(current_user, 'hxp_tenant', 'SET') THEN
      EXECUTE format('GRANT hxp_tenant TO %I WITH SET TRUE', current_user);
    END IF;
  END IF;
  GRANT USAGE, CREATE ON SCHEMA public TO hxp_tenant;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hxp_tenant;
  GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO hxp_tenant;

  CREATE TEMP TABLE covered (oid oid PRIMARY KEY) ON COMMIT DROP;

  -- tables that say which hospital a row belongs to (NULL = shared by all)
  FOR t IN SELECT c.oid, c.relname FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
           WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND a.attname = 'hospital_id' AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.relname);
    EXECUTE format('DROP POLICY IF EXISTS hxp_hospital ON %I', t.relname);
    EXECUTE format('CREATE POLICY hxp_hospital ON %I TO hxp_tenant USING (hospital_id IS NULL OR hospital_id::text = current_setting(''app.hospital_id''))', t.relname);
    INSERT INTO covered VALUES (t.oid);
  END LOOP;

  -- child tables: visible only if every covered parent row they point to is visible
  LOOP
    added := 0;
    FOR t IN SELECT c.oid, c.relname FROM pg_class c
             WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND c.oid NOT IN (SELECT oid FROM covered)
    LOOP
      SELECT string_agg(format('(%1$I.%2$I IS NULL OR EXISTS (SELECT 1 FROM %3$s p WHERE p.%4$I = %1$I.%2$I))',
                               t.relname, a.attname, k.confrelid::regclass, pa.attname), ' AND ')
        INTO rule
        FROM pg_constraint k
        JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
        JOIN pg_attribute pa ON pa.attrelid = k.confrelid AND pa.attnum = k.confkey[1]
       WHERE k.conrelid = t.oid AND k.contype = 'f' AND cardinality(k.conkey) = 1 AND k.confrelid IN (SELECT oid FROM covered);
      IF rule IS NOT NULL THEN
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.relname);
        EXECUTE format('DROP POLICY IF EXISTS hxp_hospital ON %I', t.relname);
        EXECUTE format('CREATE POLICY hxp_hospital ON %I TO hxp_tenant USING (%s)', t.relname, rule);
        INSERT INTO covered VALUES (t.oid);
        added := added + 1;
      END IF;
    END LOOP;
    EXIT WHEN added = 0;
  END LOOP;

  -- the list of screens is one catalogue for every hospital (its rows carry hospital 1): all may read it, not change it
  IF to_regclass('public.tab_master') IS NOT NULL THEN
    DROP POLICY IF EXISTS hxp_shared_read ON tab_master;
    CREATE POLICY hxp_shared_read ON tab_master FOR SELECT TO hxp_tenant USING (true);
  END IF;
    -- Hospital 1's role menus are the standard ones every clinic falls back on.
    IF to_regclass('public.role_tab_access') IS NOT NULL THEN
      DROP POLICY IF EXISTS hxp_shared_read ON role_tab_access;
      CREATE POLICY hxp_shared_read ON role_tab_access FOR SELECT TO hxp_tenant USING (hospital_id = 1);
    END IF;

  -- views must apply the caller's rules, not their owner's
  FOR t IN SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'v'
  LOOP
    EXECUTE format('ALTER VIEW %I SET (security_invoker = true)', t.relname);
    EXECUTE format('GRANT SELECT ON %I TO hxp_tenant', t.relname);
  END LOOP;
END $$;
`;

// Names, codes and document numbers that were unique across the whole database; each hospital keeps its own.
const PER_HOSPITAL = [
  'qualifications(qualification_name)', 'specializations(name)', 'holidays(holiday_date)', 'buildings(building_code)',
  'store_master(store_name)', 'store_master(store_code)', 'items_category_master(category_name)',
  'stock_category_master(category_name)', 'service_category(category_name)', 'item_master(item_code)',
  'vendor_master(vendor_code)', 'tax_master(tax_code)', 'service_master(service_code)',
  'service_package_master(package_code)', 'discount_master(discount_code)', 'scheme_master(schemme_code)',
  'insurance_company_master(company_name)', 'insurance_company_master(email)', 'procedure_master(name)',
  'procedure_orders(order_no)', 'procedure_sessions(session_no)', 'appointments(booking_number)',
  'billing_invoice(invoice_number)', 'billing_quotation(quotation_number)', 'blood_collection(bag_number)',
  'blood_billing_master(bill_number)', 'purchase_requisition(pr_no)', 'purchase_order(po_no)',
  'indent_register(indent_no)', 'stock_issue_register(issue_no)', 'non_asset_transfers(transfer_number)',
  'pharmacy_invoices(invoice_number)', 'pharmacy_requests(request_number)',
  'pharmacy_dispenses(dispense_number)', 'pharmacy_returns(return_number)',
];
// beds had their own indexes under other names (recreated per hospital in database.js)
const OLD_INDEXES = ['unique_bed_per_ward', 'unique_bed_per_room'];

async function makeUniquePerHospital(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // these two point at an invoice by number, so the link has to include the hospital
    const links = [['investigation_orders', 'invoice_id'], ['lab_queue', 'invoice_id']];
    const { rows: oldLinks } = await client.query(
      `SELECT conrelid::regclass::text AS tbl, conname FROM pg_constraint
        WHERE contype = 'f' AND confrelid = 'billing_invoice'::regclass AND cardinality(conkey) = 1
          AND conrelid::regclass::text = ANY($1)
          AND confkey[1] = (SELECT attnum FROM pg_attribute WHERE attrelid = 'billing_invoice'::regclass AND attname = 'invoice_number')`,
      [links.map(([tbl]) => tbl)],
    );
    for (const { tbl, conname } of oldLinks) await client.query(`ALTER TABLE ${tbl} DROP CONSTRAINT "${conname}"`);

    for (const entry of PER_HOSPITAL) {
      const [, table, column] = entry.match(/^(\w+)\((\w+)\)$/);
      // expression index: rows without a hospital share one series, and empty codes stay allowed
      const key = table === 'billing_invoice' ? 'hospital_id' : '(COALESCE(hospital_id, 0))'; // a foreign key needs the plain column
      const { rows } = await client.query(
        `SELECT i.indexrelid::regclass::text AS index, k.conname
           FROM pg_index i
           JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
           LEFT JOIN pg_constraint k ON k.conindid = i.indexrelid AND k.contype = 'u'
          WHERE i.indrelid = $1::regclass AND i.indisunique AND NOT i.indisprimary AND i.indnatts = 1 AND a.attname = $2`,
        [table, column],
      );
      for (const old of rows) {
        await client.query(old.conname ? `ALTER TABLE ${table} DROP CONSTRAINT "${old.conname}"` : `DROP INDEX ${old.index}`);
      }
      await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS hxp_${table}_${column} ON ${table} (${key}, ${column})`);
    }
    for (const index of OLD_INDEXES) await client.query(`DROP INDEX IF EXISTS ${index}`);

    for (const [table, column] of links) {
      const name = `${table}_hospital_invoice_fkey`;
      const { rowCount } = await client.query('SELECT 1 FROM pg_constraint WHERE conname = $1', [name]);
      if (!rowCount) {
        await client.query(`ALTER TABLE ${table} ADD CONSTRAINT ${name} FOREIGN KEY (hospital_id, ${column}) REFERENCES billing_invoice (hospital_id, invoice_number)`);
      }
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// A row inserted during a hospital's request belongs to that hospital unless the query says otherwise.
const DEFAULTS = `
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
            WHERE table_schema = 'public' AND column_name = 'hospital_id' AND data_type = 'integer' AND column_default IS NULL
  LOOP
    EXECUTE format('ALTER TABLE %I ALTER COLUMN hospital_id SET DEFAULT NULLIF(current_setting(''app.hospital_id'', true), '''')::int', t.table_name);
  END LOOP;
END $$;
`;

export async function applyHospitalIsolation(pool) {
  await pool.query('ALTER TABLE casesheets ADD COLUMN IF NOT EXISTS preferred_departments JSONB');
  await pool.query(POLICIES);
  await pool.query(DEFAULTS);
  await makeUniquePerHospital(pool);
}
