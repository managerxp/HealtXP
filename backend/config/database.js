import dotenv from "dotenv";
dotenv.config();
import { Pool } from "pg";
import fs from "fs";
import csv from "csv-parser";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // ssl: { rejectUnauthorized: false },
  ssl: false,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 20,
});

// Create tables if they don't exist
const createTables = async () => {
  try {

    //country and currency table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS country_currency (
    country_id SERIAL PRIMARY KEY,
    country_name VARCHAR(100) NOT NULL UNIQUE,
    country_code VARCHAR(10),
    currency_name VARCHAR(50) NOT NULL,
    currency_code VARCHAR(10),
    is_active BOOLEAN DEFAULT TRUE
);
`);

    //hospital table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS hospital_info (
    hospital_id SERIAL PRIMARY KEY,
    country_id INTEGER REFERENCES country_currency(country_id),
    hospital_name VARCHAR(200) NOT NULL,
    hospital_code VARCHAR(20),
    address TEXT,
    contact_number VARCHAR(20),
    email VARCHAR(100) UNIQUE,
    logo_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    date_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // Address table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS address (
        address_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        address_line1 VARCHAR(255),
        address_line2 VARCHAR(255),
        landmark VARCHAR(255),
        city VARCHAR(100),
        district VARCHAR(100),
        state VARCHAR(100),
        postal_code VARCHAR(20),
        country VARCHAR(100),
        address_type VARCHAR(50) DEFAULT 'home',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Communication table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS communication (
        contact_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        phone_number VARCHAR(20),
        emergency_contact_name VARCHAR(100),
        emergency_contact_no VARCHAR(20),
        email_id VARCHAR(100),
        password VARCHAR(255),
        guardian_name VARCHAR(100),
        guardian_contact_no VARCHAR(20),
        contact_type VARCHAR(50) DEFAULT 'primary',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, phone_number)
      )
    `);


    // Employees table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employees (
        employee_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        first_name VARCHAR(255) NOT NULL,
        last_name VARCHAR(255) NOT NULL,
        gender VARCHAR(20) ,
        dob DATE ,
        designation VARCHAR(100),
        specialization VARCHAR(255),
        experience_years INT,
        qualification VARCHAR(255),
        department VARCHAR(100),
        role VARCHAR(50) NOT NULL,
        photo_url VARCHAR(500),
        signature_url VARCHAR(500),
        address_id INTEGER NOT NULL REFERENCES address(address_id) ON DELETE CASCADE,
        contact_id INTEGER NOT NULL REFERENCES communication(contact_id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT TRUE,
        is_admin BOOLEAN DEFAULT FALSE,
        joining_date DATE,
        employment_type VARCHAR(20) DEFAULT 'full-time'
      )
    `);

    //employee_bank_details
    await pool.query(`
      CREATE TABLE IF NOT EXISTS employee_bank_details (
    bank_detail_id SERIAL PRIMARY KEY,
    employee_id INT NOT NULL UNIQUE REFERENCES employees(employee_id) ON DELETE CASCADE,
    
    account_holder_name VARCHAR(200) NOT NULL,
    bank_name VARCHAR(150) NOT NULL,
    account_number VARCHAR(50) NOT NULL,
    ifsc_code VARCHAR(20) NOT NULL,
    branch_name VARCHAR(150),

    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
  );
  `);

    // Patients table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS patients (
        patient_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        umr_no VARCHAR(20),
        consult_doctor_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        first_name VARCHAR(255) NOT NULL,
        last_name VARCHAR(255) NOT NULL,
        date_of_birth DATE,
        age INTEGER,
        gender VARCHAR(20),
        blood_group VARCHAR(5),
        occupation VARCHAR(100),
        marital_status VARCHAR(20),
        spouse_name VARCHAR(100),
        attender_name VARCHAR(100),
        attender_ph_no VARCHAR(20),
        insurance_id VARCHAR(100),
        government_id VARCHAR(100),
        abha_id VARCHAR(100),
        photo_url VARCHAR(500),
        preferred_language VARCHAR(50),
        allergies TEXT,
        caseheet_created BOOLEAN DEFAULT FALSE,
        address_id INTEGER NOT NULL REFERENCES address(address_id) ON DELETE CASCADE,
        contact_id INTEGER NOT NULL REFERENCES communication(contact_id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_main_profile BOOLEAN DEFAULT TRUE,
        relationship VARCHAR(50) DEFAULT 'self',
        parent_patient_id INTEGER REFERENCES patients(patient_id) ON DELETE SET NULL,

        CONSTRAINT unique_hospital_umr UNIQUE (hospital_id, umr_no)
      )
    `);

    // Ensure columns exist on already created tables
    await pool.query(`
      ALTER TABLE patients ADD COLUMN IF NOT EXISTS is_main_profile BOOLEAN DEFAULT TRUE;
      ALTER TABLE patients ADD COLUMN IF NOT EXISTS relationship VARCHAR(50) DEFAULT 'self';
      ALTER TABLE patients ADD COLUMN IF NOT EXISTS parent_patient_id INTEGER REFERENCES patients(patient_id) ON DELETE SET NULL;
    `);

    // OTP table

    await pool.query(`
      CREATE TABLE IF NOT EXISTS otps (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    phone_number VARCHAR(20) NOT NULL,

    otp VARCHAR(255) NOT NULL,

    attempts INT DEFAULT 0,

    expires_at TIMESTAMP NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (hospital_id, phone_number)
);
  `);



    await pool.query(`
  CREATE TABLE IF NOT EXISTS Qualifications (
    qualification_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    qualification_name VARCHAR(100) NOT NULL UNIQUE
  );
`);



    //designations
    await pool.query(`
  CREATE TABLE IF NOT EXISTS designations (
    did SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    designation VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
  );
`);

    //roles
    await pool.query(`
  CREATE TABLE IF NOT EXISTS roles (
    rid SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    role VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
  );
`);

    // departments
    await pool.query(`
  CREATE TABLE IF NOT EXISTS departments (
    dept_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    department VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
  );
`);

    //shift_templates
    await pool.query(`
  CREATE TABLE IF NOT EXISTS shift_templates (
    template_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL,       -- nurse, technician
    name VARCHAR(50) NOT NULL,       -- morning, evening, night
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    duration_hours INT,
    CONSTRAINT unique_role_name UNIQUE (role, name, hospital_id)
  );
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS doctor_availability (
    availability_id SERIAL PRIMARY KEY,
    doctor_id INT REFERENCES employees(employee_id) ON DELETE CASCADE,
    day_of_week VARCHAR(20) NOT NULL,      -- e.g. Monday, Tuesday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    recurrence VARCHAR(30),                -- e.g. alternate, weekly, daily
    notes TEXT,
    CONSTRAINT unique_doctor_availability UNIQUE (doctor_id, day_of_week, start_time, end_time)
  );
`);

    //holidays
    await pool.query(`
  CREATE TABLE IF NOT EXISTS holidays (
    holiday_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    holiday_date DATE UNIQUE,
    name VARCHAR(100),
    is_mandatory_coverage BOOLEAN DEFAULT FALSE,
    holiday_type VARCHAR(20) DEFAULT 'declared'
  );
`);

    //specializations
    await pool.query(`
  CREATE TABLE IF NOT EXISTS specializations (
    sp_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT TRUE,
    name VARCHAR(100) NOT NULL UNIQUE
  );
`);

    //symtions table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS symptoms (
    symptom_id SERIAL PRIMARY KEY,
    keyword VARCHAR(255) NOT NULL UNIQUE,
    sp_id INTEGER NOT NULL REFERENCES specializations(sp_id) ON DELETE CASCADE,
    weight INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    //building master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS buildings (
    building_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    building_code VARCHAR(20) UNIQUE NOT NULL,
    building_name VARCHAR(255) NOT NULL,
    block_code VARCHAR(50),
    number_of_floors INT,
    status VARCHAR(20) DEFAULT 'active',
    description TEXT,
    created_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_by INT
  );
`);

    //floor master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS floors (
  floor_id SERIAL PRIMARY KEY,
  building_id INT NOT NULL REFERENCES buildings(building_id) ON DELETE CASCADE,
  floor_code VARCHAR(50) UNIQUE NOT NULL,
  floor_name VARCHAR(100) NOT NULL,
  status VARCHAR(20) DEFAULT 'Active',
  description TEXT,
  total_wards INT,
  created_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_by INT,
  UNIQUE(floor_code)
);`);

    //wards master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS wards (
  ward_id SERIAL PRIMARY KEY,
  ward_name VARCHAR(100) NOT NULL,
  ward_code VARCHAR(50) UNIQUE,
  department_id INT REFERENCES departments(dept_id),
  floor_id INT NOT NULL REFERENCES floors(floor_id) ON DELETE CASCADE,
  capacity INT CHECK (capacity >= 0),
  status VARCHAR(20) DEFAULT 'Active',
  description TEXT,
  created_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_by INT
);
`);

    //rooms master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS rooms (
  room_id SERIAL PRIMARY KEY,
  room_name VARCHAR(100) NOT NULL,
  room_code VARCHAR(50) UNIQUE, -- Unique per hospital
  ward_code VARCHAR(50) REFERENCES wards(ward_code) ON UPDATE CASCADE ON DELETE CASCADE,
  floor_code VARCHAR(50) REFERENCES floors(floor_code) ON UPDATE CASCADE ON DELETE CASCADE,
  room_location VARCHAR(20),
  room_type VARCHAR(30) NOT NULL CHECK (room_type IN 
    ('General', 'Private', 'Semi-Private', 'ICU', 'Operation Theater', 'Emergency', 'Consultation', 'Examination', 'Isolation', 'Pediatric', 'Maternity', 'Bathroom','Store')
  ),
  
  capacity INT CHECK (capacity >= 0), -- no. of beds
  status VARCHAR(20) DEFAULT 'Active',
  description TEXT,
  
  created_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_by INT
);
`);

    //work_locations
    await pool.query(`
  CREATE TABLE IF NOT EXISTS work_locations (
    location_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    location_uuid UUID UNIQUE DEFAULT gen_random_uuid(),
    qr_code_value TEXT UNIQUE,
    
    location_type VARCHAR(20) NOT NULL 
        CHECK (location_type IN ('ward', 'ward_room', 'floor_room')),
    
    ward_code VARCHAR(50) REFERENCES wards(ward_code) ON UPDATE CASCADE ON DELETE CASCADE,
    room_code VARCHAR(50) REFERENCES rooms(room_code) ON UPDATE CASCADE ON DELETE CASCADE,
    floor_code VARCHAR(50) REFERENCES floors(floor_code) ON UPDATE CASCADE ON DELETE CASCADE,

    functionary_id INT REFERENCES employees(employee_id) ON DELETE SET NULL,
    from_date DATE,
    to_date DATE,
    from_time TIME,
    to_time TIME,
    
    is_active BOOLEAN DEFAULT TRUE,
    qr_enabled BOOLEAN DEFAULT TRUE,
    location_text TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
`);

    // ---------- NEW Inventory Module And Assets --------------------------


    // store master table 
    await pool.query(`
  CREATE TABLE IF NOT EXISTS store_master (
  store_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  store_name VARCHAR(100) NOT NULL UNIQUE,
  store_code VARCHAR(20) UNIQUE,
  store_type VARCHAR(30) NOT NULL,
  room_id INT REFERENCES rooms(room_id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100)
);
`);

    //store incharge table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS store_incharge (
  incharge_id SERIAL PRIMARY KEY,
  store_id INTEGER NOT NULL REFERENCES store_master(store_id),
  employee_id INTEGER NOT NULL REFERENCES employees(employee_id),
  is_main_incharge BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //items category master table
    await pool.query(`
CREATE TABLE IF NOT EXISTS items_category_master(
  category_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  category_name VARCHAR(150) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //items subcategories
    await pool.query(`
CREATE TABLE IF NOT EXISTS items_subcategory_master (
  subcategory_id SERIAL PRIMARY KEY,
  category_id INT NOT NULL REFERENCES items_category_master(category_id),
  subcategory_name VARCHAR(150) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // UOM Master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS UOM_master (
    uom_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    uom_name VARCHAR(100) NOT NULL,
    unit  VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);


    // Item master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS item_master (
    item_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    item_code VARCHAR(20) UNIQUE NOT NULL,
    item_name VARCHAR(200) NOT NULL,
    category_id INT NOT NULL REFERENCES items_category_master(category_id),
    subcategory_id INT REFERENCES items_subcategory_master(subcategory_id),
    uom_id INT NOT NULL REFERENCES UOM_master(uom_id),
    hsn_code VARCHAR(20) NOT NULL,
    description TEXT,
    is_asset BOOLEAN DEFAULT FALSE,
    is_issueable BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    //item varient table 
    await pool.query(`
    CREATE TABLE IF NOT EXISTS item_varient (
    id SERIAL PRIMARY KEY,
    item_id INTEGER NOT NULL REFERENCES item_master(item_id),
    varient_name VARCHAR(100) NOT NULL,
    varient_code VARCHAR(20) UNIQUE NOT NULL,
    pack_size INT NOT NULL,
    sku_code VARCHAR(50) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);


    // vendor master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS vendor_master (
    vendor_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    company_name  VARCHAR(100) NOT NULL,
    vendor_code VARCHAR(30) UNIQUE,
    vendor_name VARCHAR(200) NOT NULL,
    tax_no VARCHAR(150),
    contact_number VARCHAR(20),
    email VARCHAR(150),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // items specfications parameter table 
    await pool.query(`
    CREATE TABLE IF NOT EXISTS items_specfications_parameter (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    parameter_name VARCHAR(100) NOT NULL,
    parameter_unit VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //item specfications template 
    await pool.query(`
    CREATE TABLE IF NOT EXISTS item_specfication_template (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    template_name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //item specification template fields table 
    await pool.query(`
    CREATE TABLE IF NOT EXISTS item_specfication_template_fields (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    template_id INTEGER NOT NULL REFERENCES item_specfication_template(id),
    parameter_id INTEGER NOT NULL REFERENCES items_specfications_parameter(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //item spefications values table
    await pool.query(`
    CREATE TABLE IF NOT EXISTS item_specfication_values (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    template_id INTEGER NOT NULL REFERENCES item_specfication_template(id),
    parameter_id INTEGER NOT NULL REFERENCES items_specfications_parameter(id),
    item_varient_id INTEGER NOT NULL REFERENCES item_varient(id),
    value VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

//grn table 
await pool.query(`
    CREATE TABLE IF NOT EXISTS grn (
    id VARCHAR(50) PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    vendor_id INTEGER NOT NULL REFERENCES vendor_master(vendor_id),
    invoice_number VARCHAR(100) NOT NULL,
    invoice_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    invoice TEXT,
    grn_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //grn items table
    await pool.query(`
    CREATE TABLE IF NOT EXISTS grn_items (
    id SERIAL PRIMARY KEY,
    grn_id VARCHAR(50) NOT NULL REFERENCES grn(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES item_master(item_id),
    item_varient_id INTEGER NOT NULL REFERENCES item_varient(id),
    unit_price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    batch_no VARCHAR(100) NOT NULL,
    expiry_date VARCHAR(50) ,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);


//stock table 
await pool.query(`
create table if not exists stock(
id SERIAL PRIMARY KEY,
hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
item_id INTEGER NOT NULL REFERENCES item_master(item_id),
item_varient_id INTEGER NOT NULL REFERENCES item_varient(id),
store_id INTEGER NOT NULL REFERENCES store_master(store_id),
grn_id VARCHAR(50) REFERENCES grn(id),
batch_no VARCHAR(100) NOT NULL,
expiry_date VARCHAR(50) ,
selling_price INTEGER ,
quantity INTEGER NOT NULL,
created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

await pool.query(`
  ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS unit_price INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS is_selling_item BOOLEAN DEFAULT false;
  ALTER TABLE grn_items ADD COLUMN IF NOT EXISTS selling_price INTEGER;
  ALTER TABLE stock ADD COLUMN IF NOT EXISTS selling_price INTEGER;
  ALTER TABLE stock ADD COLUMN IF NOT EXISTS is_selling_item BOOLEAN DEFAULT false;
`);

//asset code settings table
await pool.query(`
CREATE TABLE IF NOT EXISTS asset_code_settings (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    prefix VARCHAR(20) DEFAULT 'AST',
    include_item_code BOOLEAN DEFAULT TRUE,
    seq_padding INT DEFAULT 4,
    current_seq INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hospital_id)
);
`);

//assets table
await pool.query(`
CREATE TABLE IF NOT EXISTS assets (
    asset_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    item_id INT NOT NULL REFERENCES item_master(item_id),
    item_varient_id INT REFERENCES item_varient(id),
    variant_id INT REFERENCES item_varient(id),
    grn_id VARCHAR(50) REFERENCES grn(id) ON DELETE SET NULL,
    grn_item_id INT REFERENCES grn_items(id) ON DELETE SET NULL,
    store_id INT REFERENCES store_master(store_id) ON DELETE SET NULL,
    asset_code VARCHAR(50) NOT NULL,
    unit_price NUMERIC(12,2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'IN_STORE',
    created_by INT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_by INT,
    updated_at TIMESTAMP DEFAULT NOW()
);
`);

//assets location table 
await pool.query(`
  CREATE TABLE IF NOT EXISTS asset_location(
    id SERIAL PRIMARY KEY,
    asset_id INT NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    building_id INT NOT NULL REFERENCES buildings(building_id) ON DELETE CASCADE,
    floor_id INT NOT NULL REFERENCES floors(floor_id) ON DELETE CASCADE,
    room_id INT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
    is_bed boolean  DEFAULT FALSE,
    is_active boolean DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  -- Migration/compatibility: ensure 'id' column exists with a UNIQUE constraint if table was created in an older schema
  DO $$
  BEGIN
    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'asset_location' AND column_name = 'id'
    ) THEN
      ALTER TABLE asset_location ADD COLUMN id SERIAL UNIQUE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'asset_location' AND column_name = 'is_bed'
    ) THEN
      ALTER TABLE asset_location ADD COLUMN is_bed BOOLEAN DEFAULT FALSE;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'asset_location' AND column_name = 'asset_location_id'
    ) THEN
      ALTER TABLE asset_location ADD COLUMN asset_location_id INT GENERATED ALWAYS AS (id) STORED;
    END IF;

    IF EXISTS (
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'asset_location' AND column_name = 'hospital_id'
    ) THEN
      ALTER TABLE asset_location ALTER COLUMN hospital_id DROP NOT NULL;
    END IF;
  END $$;

  ALTER TABLE asset_location DROP CONSTRAINT IF EXISTS asset_location_asset_id_fkey;
  ALTER TABLE asset_location ADD CONSTRAINT asset_location_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES assets(asset_id) ON DELETE CASCADE;
  `)

  //beds table 
  await pool.query(`
  CREATE TABLE IF NOT EXISTS beds (
    bed_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id INTEGER NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    asset_location_id INT NOT NULL REFERENCES asset_location(id) ON DELETE CASCADE,
    is_occupied BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `)

await pool.query(`
  ALTER TABLE item_master ADD COLUMN IF NOT EXISTS is_asset BOOLEAN DEFAULT FALSE;
  ALTER TABLE item_master ADD COLUMN IF NOT EXISTS is_issueable BOOLEAN DEFAULT FALSE;
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS item_varient_id INT REFERENCES item_varient(id);
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS variant_id INT REFERENCES item_varient(id);
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS grn_id VARCHAR(50) REFERENCES grn(id) ON DELETE SET NULL;
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS grn_item_id INT REFERENCES grn_items(id) ON DELETE SET NULL;
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS store_id INT REFERENCES store_master(store_id) ON DELETE SET NULL;
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS batch_no VARCHAR(100);
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS serial_number VARCHAR(100);
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS unit_price NUMERIC(12,2) DEFAULT 0;
  ALTER TABLE assets ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'IN_STORE';

  -- Migration for beds table linked with asset_location
  ALTER TABLE beds ADD COLUMN IF NOT EXISTS asset_location_id INT REFERENCES asset_location(id) ON DELETE CASCADE;
  ALTER TABLE beds ADD COLUMN IF NOT EXISTS is_occupied BOOLEAN DEFAULT FALSE;
  ALTER TABLE beds ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
  ALTER TABLE beds ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  ALTER TABLE beds ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  -- Older installations may have only the asset-location or bed-master columns.
  ALTER TABLE beds
    ADD COLUMN IF NOT EXISTS bed_number VARCHAR(50),
    ADD COLUMN IF NOT EXISTS ward_code VARCHAR(50) REFERENCES wards(ward_code) ON UPDATE CASCADE ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS room_code VARCHAR(50) REFERENCES rooms(room_code) ON UPDATE CASCADE ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS asset_code VARCHAR(50),
    ADD COLUMN IF NOT EXISTS bed_type VARCHAR(30),
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'Available' CHECK (status IN ('Available','Occupied','Maintenance','Reserved','Cleaning')),
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS created_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_on TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_by INT;
  ALTER TABLE beds
    ALTER COLUMN bed_number DROP NOT NULL,
    ALTER COLUMN ward_code DROP NOT NULL,
    ALTER COLUMN asset_location_id DROP NOT NULL;
  ALTER TABLE beds DROP CONSTRAINT IF EXISTS beds_asset_id_fkey;

  -- Migration for asset_location hierarchical levels (Floor, Ward, Room)
  ALTER TABLE asset_location ALTER COLUMN room_id DROP NOT NULL;
  ALTER TABLE asset_location ADD COLUMN IF NOT EXISTS ward_id INT REFERENCES wards(ward_id) ON DELETE SET NULL;
  ALTER TABLE asset_location ADD COLUMN IF NOT EXISTS location_level VARCHAR(20) DEFAULT 'ROOM';

  -- Asset Movement History Table
  CREATE TABLE IF NOT EXISTS asset_movement (
    movement_id SERIAL PRIMARY KEY,
    hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id INTEGER NOT NULL REFERENCES assets(asset_id) ON DELETE CASCADE,
    from_location_id INTEGER REFERENCES asset_location(id) ON DELETE SET NULL,
    to_location_id INTEGER REFERENCES asset_location(id) ON DELETE SET NULL,
    from_building_id INTEGER REFERENCES buildings(building_id) ON DELETE SET NULL,
    from_floor_id INTEGER REFERENCES floors(floor_id) ON DELETE SET NULL,
    from_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
    from_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
    from_location_level VARCHAR(20),
    to_building_id INTEGER REFERENCES buildings(building_id) ON DELETE SET NULL,
    to_floor_id INTEGER REFERENCES floors(floor_id) ON DELETE SET NULL,
    to_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
    to_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
    to_location_level VARCHAR(20),
    is_bed BOOLEAN DEFAULT FALSE,
    movement_type VARCHAR(50) DEFAULT 'RELOCATION',
    reason TEXT,
    moved_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_location_id INTEGER REFERENCES asset_location(id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_location_id INTEGER REFERENCES asset_location(id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_building_id INTEGER REFERENCES buildings(building_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_floor_id INTEGER REFERENCES floors(floor_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS from_location_level VARCHAR(20);
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_building_id INTEGER REFERENCES buildings(building_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_floor_id INTEGER REFERENCES floors(floor_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS to_location_level VARCHAR(20);
  ALTER TABLE asset_movement DROP CONSTRAINT IF EXISTS asset_movement_movement_type_check;
  ALTER TABLE asset_movement DROP CONSTRAINT IF EXISTS asset_movement_asset_id_fkey;
  ALTER TABLE asset_movement ADD CONSTRAINT asset_movement_asset_id_fkey FOREIGN KEY (asset_id) REFERENCES assets(asset_id) ON DELETE CASCADE;
  ALTER TABLE asset_movement ALTER COLUMN to_building_id DROP NOT NULL;
  ALTER TABLE asset_movement ALTER COLUMN to_floor_id DROP NOT NULL;
  ALTER TABLE asset_movement ALTER COLUMN to_location_level DROP NOT NULL;
  ALTER TABLE asset_movement ALTER COLUMN to_ward_id DROP NOT NULL;
  ALTER TABLE asset_movement ALTER COLUMN hospital_id DROP NOT NULL;
  ALTER TABLE asset_movement ALTER COLUMN movement_type DROP NOT NULL;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS is_bed BOOLEAN DEFAULT FALSE;
  ALTER TABLE asset_movement ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  CREATE INDEX IF NOT EXISTS idx_asset_movement_is_bed ON asset_movement(is_bed);
  CREATE INDEX IF NOT EXISTS idx_asset_movement_created_at ON asset_movement(created_at);
  CREATE INDEX IF NOT EXISTS idx_asset_movement_asset ON asset_movement(asset_id);
`);

//------------ End of New Inventory And Assets Module  ---------------------------


    //task_master
    await pool.query(`                                                                                                                                        
    CREATE TABLE IF NOT EXISTS task_master (
    task_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    task_name VARCHAR(255) NOT NULL,
    role VARCHAR(100) NOT NULL,
    status BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
  `);

    //task_activity
    await pool.query(`
      CREATE TABLE IF NOT EXISTS task_activity (
    activity_id SERIAL PRIMARY KEY,
    task_master_id INTEGER NOT NULL,
    work_location_id INTEGER NOT NULL,
    employee_id INTEGER NOT NULL,
    qr_code_value VARCHAR(255) NOT NULL,
    task_date DATE DEFAULT CURRENT_DATE,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    status VARCHAR(20) CHECK (status IN ('Assigned','In Progress','Completed','Rejected')) DEFAULT 'Assigned',

    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_activity_task_master
        FOREIGN KEY (task_master_id)
        REFERENCES task_master(task_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_activity_location
        FOREIGN KEY (work_location_id)
        REFERENCES work_locations(location_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_activity_employees
        FOREIGN KEY (employee_id)
        REFERENCES employees(employee_id)
        ON DELETE CASCADE
);
    `);

    //task_activity_images
    await pool.query(`
      CREATE TABLE IF NOT EXISTS task_activity_images (
    id SERIAL PRIMARY KEY,
    task_activity_id INTEGER NOT NULL,
    image_url TEXT NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_activity_image
        FOREIGN KEY (task_activity_id)
        REFERENCES task_activity(activity_id)
        ON DELETE CASCADE
);
      `);

    // schedules
    await pool.query(`
  CREATE TABLE IF NOT EXISTS schedules (
    schedule_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    employee_id INT REFERENCES employees(employee_id) ON DELETE CASCADE,
    template_id INT REFERENCES shift_templates(template_id),
    default_work_location_id INT REFERENCES work_locations(location_id),
    start_date DATE NOT NULL,
    end_date DATE,
    recurrence_pattern VARCHAR(30),  -- daily, weekly, alternate
    days_of_week VARCHAR(50),        -- mon, thu
    alternate_interval INT,
    is_rotational BOOLEAN DEFAULT FALSE,
    rotation_cycle JSONB,
    custom_start_time TIME,
    custom_end_time TIME,
    created_by VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT now(),
    role VARCHAR(100) NOT NULL
  );
`);

    // schedule_details
    await pool.query(`
  CREATE TABLE IF NOT EXISTS schedule_details (
    detail_id SERIAL PRIMARY KEY,
    schedule_id INT REFERENCES schedules(schedule_id) ON DELETE CASCADE,
    employee_id INT REFERENCES employees(employee_id) ON DELETE CASCADE,
    work_location_id INT REFERENCES work_locations(location_id),
    is_work_location_overridden BOOLEAN DEFAULT FALSE,
    shift_type_id INT REFERENCES shift_templates(template_id),
    date DATE NOT NULL,
    shift_start TIME,
    shift_end TIME,
    is_holiday BOOLEAN DEFAULT FALSE,
    override_notes TEXT,
    status VARCHAR(20) DEFAULT 'scheduled'
  );
`);



    await pool.query(`
  CREATE TABLE IF NOT EXISTS  amc_contract (
    amc_contract_id        SERIAL PRIMARY KEY,
    hospital_id             INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    contract_type          VARCHAR(10) NOT NULL
        CHECK (contract_type IN ('AMC', 'CMC')),
    contract_number        VARCHAR(50) NOT NULL,
    vendor_id              INT NOT NULL
        REFERENCES vendor_master(vendor_id),
    contract_start_date    DATE NOT NULL,
    contract_end_date      DATE NOT NULL,
    contract_value         NUMERIC(12,2),
    coverage_pm            BOOLEAN DEFAULT TRUE,
    coverage_breakdown     BOOLEAN DEFAULT TRUE,
    coverage_spares        BOOLEAN DEFAULT FALSE,
    response_time_hours    INT,
    resolution_time_hours  INT,
    status VARCHAR(20) DEFAULT 'Active'
    CHECK (status IN ('Active', 'Expired', 'Renewed', 'Terminated')),
    
    renewed_from_contract_id INT,
    renewal_reason TEXT,
    renewed_on TIMESTAMP,
    
    contract_document      TEXT,
    remarks                TEXT,
    created_by             INT,
    created_on             TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by             INT,
    updated_on             TIMESTAMP
);
`);



    //work_locations
    await pool.query(`
  CREATE TABLE IF NOT EXISTS work_locations (
    location_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    location_type VARCHAR(20) NOT NULL 
        CHECK (location_type IN ('ward', 'ward_room', 'floor_room')),
    
    ward_code VARCHAR(50) REFERENCES wards(ward_code) ON UPDATE CASCADE ON DELETE CASCADE,
    room_code VARCHAR(50) REFERENCES rooms(room_code) ON UPDATE CASCADE ON DELETE CASCADE,
    floor_code VARCHAR(50) REFERENCES floors(floor_code) ON UPDATE CASCADE ON DELETE CASCADE,
    
    is_active BOOLEAN DEFAULT TRUE,
    location_text TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
`);

    await pool.query(`
  CREATE UNIQUE INDEX IF NOT EXISTS unique_bed_per_ward 
  ON beds(ward_code, bed_number) 
  WHERE room_code IS NULL;
`);

    await pool.query(`
  CREATE UNIQUE INDEX IF NOT EXISTS unique_bed_per_room 
  ON beds(room_code, bed_number) 
  WHERE room_code IS NOT NULL;
  `);

    //doctor_shift_master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS doctor_shift_master (
    shift_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    employee_id INT REFERENCES employees(employee_id),
    work_location_id INT REFERENCES work_locations(location_id),
    shift_date DATE NOT NULL,
    from_time TIME NOT NULL,
    to_time TIME NOT NULL,
    slot_duration INT NOT NULL,   -- minutes
    created_by INT,
    created_at TIMESTAMP DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT unique_doctor_shift
    UNIQUE (
        hospital_id,
        employee_id,
        shift_date,
        from_time,
        to_time
    )
);`);

    // Ensure unique_doctor_shift constraint allows multiple non-identical shifts on same date
    try {
      await pool.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM information_schema.table_constraints
            WHERE constraint_name = 'unique_doctor_shift' AND table_name = 'doctor_shift_master'
          ) THEN
            ALTER TABLE doctor_shift_master DROP CONSTRAINT unique_doctor_shift;
          END IF;
          ALTER TABLE doctor_shift_master ADD CONSTRAINT unique_doctor_shift UNIQUE (hospital_id, employee_id, shift_date, from_time, to_time);
        EXCEPTION
          WHEN OTHERS THEN
            NULL;
        END $$;
      `);
    } catch (err) {
      console.warn("⚠️ Warning updating unique_doctor_shift constraint:", err.message);
    }

    //doctor_slots
    await pool.query(`
    CREATE TABLE IF NOT EXISTS doctor_slots (
      slot_id SERIAL PRIMARY KEY,
      shift_id INT REFERENCES doctor_shift_master(shift_id) ON DELETE CASCADE,
      employee_id INT,
      slot_date DATE,
      slot_start_time TIME,
      slot_end_time TIME,
      slot_no INT,
      status VARCHAR(20) DEFAULT 'Available',
      reserved_until TIMESTAMPTZ,
      reserved_by INTEGER
      -- status: Available | Reserved | Booked | Blocked | Cancelled
    );
  `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_doctor_slots_reserved_until
        ON doctor_slots (reserved_until)
        WHERE status = 'Reserved'
    `);

    // Appointments table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS appointments (
    appointment_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    booking_number VARCHAR(20) UNIQUE,
    emp_id INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    slot_id INTEGER NOT NULL REFERENCES doctor_slots(slot_id) ON DELETE CASCADE,
    appointment_date DATE NOT NULL,
    overall_queue_no INTEGER NOT NULL,
    doctor_queue_no INTEGER NOT NULL,
    status VARCHAR(50) DEFAULT 'scheduled',
    notes TEXT,
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hospital_id, appointment_date, overall_queue_no),
    UNIQUE(hospital_id, emp_id, appointment_date, doctor_queue_no)
  )
`);

    // Create indexes
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_emp_id ON appointments(emp_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_patient_id ON appointments(patient_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_slot_id ON appointments(slot_id)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status)`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON appointments(created_at)`,
    );

    // Referral table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS referrals (
    referral_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    appointment_id INTEGER REFERENCES appointments(appointment_id) ON DELETE SET NULL,
    is_same_hospital BOOLEAN DEFAULT FALSE,
    referral_details JSONB,
    referring_hospital_name VARCHAR(255),
    referring_physician_name VARCHAR(255) ,
    physician_phone_number VARCHAR(20),
    physician_email VARCHAR(255),
    reason_for_referral TEXT NOT NULL,
    preferred_department VARCHAR(100),
    additional_notes TEXT,
    priority VARCHAR(20) DEFAULT 'routine', -- routine, urgent, emergency
    
    -- Timestamps
    referral_date DATE DEFAULT CURRENT_DATE,

    
    -- System fields
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

    //casesheet table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS casesheets(
  casesheet_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
  appointment_id INTEGER  REFERENCES appointments(appointment_id) ON DELETE CASCADE,
  chief_complaint TEXT,
  pre_daignosis TEXT,
  daiagnosis TEXT,
  observation JSONB,
  nurse_notes JSONB,
  ESI_Level VARCHAR(100),
  status TEXT DEFAULT 'open',
  casesheet_decsion VARCHAR(50),
  is_emergency BOOLEAN DEFAULT FALSE,
  is_opd BOOLEAN DEFAULT FALSE,
  is_ipd BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
  `);

    await pool.query(`
  DO $$
  BEGIN
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_name = 'casesheets' AND column_name = 'staus'
    ) AND NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_name = 'casesheets' AND column_name = 'status'
    ) THEN
      ALTER TABLE casesheets RENAME COLUMN staus TO status;
    END IF;
  END $$;
  `);

    //opd vist table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS opd_visits(
    visit_id VARCHAR(50) PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    umr_no VARCHAR(20),
    visit_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    visit_type VARCHAR(50) DEFAULT 'new',
    cheif_complaint TEXT,
    pre_diagnosis TEXT,
    diagnosis TEXT,
    icd_code VARCHAR(100),
    icd_codes JSONB,
    nurse_notes JSONB,
    doctor_notes JSONB,
    qr_code_value TEXT,                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 
    valid_date DATE ,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

    // Ensure opd_visits has icd_code and icd_codes columns
    await pool.query(`ALTER TABLE opd_visits ADD COLUMN IF NOT EXISTS icd_code VARCHAR(100)`);
    await pool.query(`ALTER TABLE opd_visits ADD COLUMN IF NOT EXISTS icd_codes JSONB`);


    //opd vitals table 
    await pool.query(`
  CREATE TABLE IF NOT EXISTS opd_vitals(
    vital_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    blood_pressure_systolic INTEGER,
    blood_pressure_diastolic INTEGER,
    heart_rate INTEGER,
    respiratory_rate INTEGER,
    spO2 DECIMAL(5, 2),
    temperature DECIMAL(10, 2),
    weight DECIMAL(10, 2),
    height DECIMAL(10, 2),
    notes TEXT,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `);




    //follow up table
    await pool.query(`
CREATE TABLE IF NOT EXISTS follow_ups(
  follow_up_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
  visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
  employee_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
`);

    await pool.query(`
      ALTER TABLE follow_ups
      ADD COLUMN IF NOT EXISTS employee_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL
    `);


    //preferred departments table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preferred_departments (
    preferred_department_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    umr_no VARCHAR(20),
    department_name VARCHAR(100) NOT NULL,
    employee_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
    `);

    //opd seq no table 

    await pool.query(`
  CREATE TABLE IF NOT EXISTS opd_seq_no (
    seq_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
    follow_up_id INTEGER REFERENCES follow_ups(follow_up_id) ON DELETE SET NULL,
    preferred_department_id INTEGER REFERENCES preferred_departments(preferred_department_id) ON DELETE SET NULL,
    umr_no VARCHAR(20),
    seq_number INTEGER NOT NULL,
    is_follow_up BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP 
  )
`);

    //check in table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS check_ins(
    check_in_id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    appointment_id INTEGER  REFERENCES appointments(appointment_id) ON DELETE CASCADE,
    umr_number VARCHAR(20),
    case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    notes TEXT,
    check_in_type VARCHAR(50) DEFAULT 'OPD',
    check_in_time TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `);



    //Prescription table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS prescriptions(
    prescription_id VARCHAR(50) PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
    prescribed_by INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE SET NULL,
    umr_no VARCHAR(20),
    prescription_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    examinations TEXT,
    investigations JSONB,
    medicine JSONB,
    preferred_diet JSONB,
    preferred_excersise JSONB,
    instructions TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    // Ensure investigations column exists on existing prescriptions table
    await pool.query(`
      ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS investigations JSONB;
    `);

    //admissions table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS admissions(
    admission_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
    admission_reason TEXT,
    admission_type VARCHAR(50) DEFAULT 'INPATIENT',
    admitted_by INTEGER REFERENCES employees(employee_id),
    admission_time TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    discharge_time TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'admitted',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `);

    await pool.query(`
      ALTER TABLE opd_vitals ADD COLUMN IF NOT EXISTS admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL;
      ALTER TABLE opd_vitals ADD COLUMN IF NOT EXISTS source VARCHAR(50) DEFAULT 'OPD';
      ALTER TABLE opd_vitals ADD COLUMN IF NOT EXISTS blood_glucose NUMERIC(5,1);
      ALTER TABLE opd_vitals ADD COLUMN IF NOT EXISTS pain_score INTEGER;
    `);

    // Ensure IPD admission extensions and tables
    await pool.query(`
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS admission_number VARCHAR(50);
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS doctor_id INTEGER REFERENCES employees(employee_id);
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(dept_id);
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS diagnosis TEXT;
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS discharge_reason VARCHAR(100);
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS discharge_condition VARCHAR(100);

      CREATE TABLE IF NOT EXISTS ipd_vitals (
        vital_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL,
        admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
        recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        temperature NUMERIC(4,1),
        blood_pressure_systolic INTEGER,
        blood_pressure_diastolic INTEGER,
        pulse_rate INTEGER,
        respiratory_rate INTEGER,
        spo2 NUMERIC(4,1),
        blood_glucose NUMERIC(5,1),
        pain_score INTEGER,
        height_cm NUMERIC(5,1),
        weight_kg NUMERIC(5,1),
        recorded_by INTEGER REFERENCES employees(employee_id),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ipd_nursing_assessments (
        assessment_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL,
        admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
        assessment_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        condition_on_arrival VARCHAR(100),
        chief_complaints TEXT,
        medical_history TEXT,
        surgical_history TEXT,
        allergies TEXT,
        current_medications TEXT,
        pain_assessment JSONB,
        fall_risk_score INTEGER,
        fall_risk_level VARCHAR(50),
        pressure_injury_risk VARCHAR(50),
        mobility_status VARCHAR(50),
        nutritional_status VARCHAR(50),
        nursing_care_plan TEXT,
        assessed_by INTEGER REFERENCES employees(employee_id),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(admission_id)
      );

      CREATE TABLE IF NOT EXISTS ipd_mar_administrations (
        mar_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL,
        admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
        prescription_item_id VARCHAR(100),
        medicine_name VARCHAR(255) NOT NULL,
        dosage VARCHAR(100),
        route VARCHAR(50),
        scheduled_time TIMESTAMP WITH TIME ZONE,
        administered_time TIMESTAMP WITH TIME ZONE,
        nurse_id INTEGER REFERENCES employees(employee_id),
        status VARCHAR(50) DEFAULT 'GIVEN',
        reason_missed TEXT,
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ipd_department_clearances (
        clearance_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL,
        admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
        department VARCHAR(50) NOT NULL,
        is_cleared BOOLEAN DEFAULT FALSE,
        cleared_by INTEGER REFERENCES employees(employee_id),
        cleared_at TIMESTAMP WITH TIME ZONE,
        remarks TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(admission_id, department)
      );

      CREATE TABLE IF NOT EXISTS ipd_bed_transfers (
        transfer_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL,
        admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
        from_bed_id INTEGER NOT NULL REFERENCES beds(bed_id),
        to_bed_id INTEGER NOT NULL REFERENCES beds(bed_id),
        transfer_reason TEXT,
        requested_by INTEGER REFERENCES employees(employee_id),
        transferred_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        notes TEXT
      );
    `);

    //services modules

    //Tax
    await pool.query(`
  CREATE TABLE IF NOT EXISTS tax_master (
    tax_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    tax_code VARCHAR(30) UNIQUE NOT NULL,     -- GST5, GST12, GST18
    tax_name VARCHAR(100) NOT NULL,           -- GST 5%
    tax_percent NUMERIC(5,2) NOT NULL,        -- 5.00, 12.00
    is_active BOOLEAN DEFAULT TRUE,
    effective_from DATE NOT NULL,
    effective_to DATE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP
);`);

    //Services
    //1. service_category
    await pool.query(`
  CREATE TABLE IF NOT EXISTS service_category (
    category_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //2. service_master
    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_master (
      service_id SERIAL PRIMARY KEY,
      hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
      service_code VARCHAR(30) UNIQUE NOT NULL,
      service_name VARCHAR(150) NOT NULL,
      category_id INT REFERENCES service_category(category_id),
      unit_of_measure VARCHAR(50), -- per test, per day, per session
      is_active BOOLEAN DEFAULT TRUE,
      created_by INT,
      updated_by INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP
);`);

    //3. service_department_mapping
    await pool.query(`
    CREATE TABLE IF NOT EXISTS service_department_mapping (
    mapping_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_master(service_id) ON DELETE CASCADE,
    department_id INT NOT NULL REFERENCES departments(dept_id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (service_id, department_id)
);`);

    //4. service_charge_master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS service_charge_master (
    charge_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_master(service_id),
    tax_id INT NOT NULL REFERENCES tax_master(tax_id),
    patient_type VARCHAR(30) CHECK 
        (patient_type IN ('OPD','IPD','Corporate','Insurance','Scheme')),

    rate NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',

    effective_from DATE NOT NULL,
    effective_to DATE,

    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CHECK (effective_to IS NULL OR effective_to >= effective_from)
);`);

    await pool.query(`
  CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_service_charge
  ON service_charge_master(service_id, patient_type)
  WHERE is_active = TRUE;
`);

    //4. service_charge_revision_log
    await pool.query(`
  CREATE TABLE IF NOT EXISTS service_charge_revision_log (
    revision_id SERIAL PRIMARY KEY,

    charge_id INT NOT NULL REFERENCES service_charge_master(charge_id),
    service_id INT NOT NULL REFERENCES service_master(service_id),

    patient_type VARCHAR(30),
    old_rate NUMERIC(12,2),
    new_rate NUMERIC(12,2),

    changed_by INT,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT
);`);

    //5. service_package_master
    await pool.query(`
      CREATE TABLE IF NOT EXISTS service_package_master (
    package_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    package_code VARCHAR(50) UNIQUE NOT NULL,
    package_name VARCHAR(150) NOT NULL,
    description TEXT,
    total_cost NUMERIC(12,2),
    valid_from DATE,
    valid_to DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);`);

    //6. service_package_items
    await pool.query(`
        CREATE TABLE IF NOT EXISTS service_package_items (
    id SERIAL PRIMARY KEY,
    package_id INT NOT NULL REFERENCES service_package_master(package_id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_master(service_id),
    patient_type VARCHAR(20) NOT NULL,
    quantity INT DEFAULT 1,
    price_override NUMERIC(12,2),
    is_mandatory BOOLEAN DEFAULT TRUE
);`);

    //Discount Master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS discount_master (
    discount_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    discount_code VARCHAR(50) UNIQUE NOT NULL,
    discount_name VARCHAR(150) NOT NULL,

    discount_type VARCHAR(20) NOT NULL
        CHECK (discount_type IN ('PERCENT', 'FLAT')),

    discount_value NUMERIC(10,2) NOT NULL,          -- % or flat amount

    valid_from DATE NOT NULL,
    valid_to DATE,

    is_active BOOLEAN DEFAULT TRUE,

    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP
);`);

    // Service Mapping table
    await pool.query(`
CREATE TABLE IF NOT EXISTS service_item_mapping (
    service_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    tax_id INT REFERENCES tax_master(tax_id),
    service_name VARCHAR(150) NOT NULL,
    service_type VARCHAR(50) NOT NULL,
    service_ref_id INTEGER NOT NULL,
    price NUMERIC(12,2) NOT NULL,
    currency VARCHAR(50) NOT NULL,
    valid_from DATE DEFAULT CURRENT_DATE,
    valid_to DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    await pool.query(`
      ALTER TABLE service_item_mapping 
      ADD COLUMN IF NOT EXISTS valid_from DATE DEFAULT CURRENT_DATE,
      ADD COLUMN IF NOT EXISTS valid_to DATE;
      ALTER TABLE service_item_mapping ALTER COLUMN valid_from SET DEFAULT CURRENT_DATE;
      ALTER TABLE service_item_mapping ALTER COLUMN valid_from DROP NOT NULL;
    `).catch((err) => console.error("Error migrating service_item_mapping columns:", err.message));

    //end of services modules


    //Estimate Module

    // Quotation table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing_quotation (
    id VARCHAR(50) PRIMARY KEY,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    umr_number VARCHAR(50),
    quotation_number VARCHAR(50) UNIQUE NOT NULL,
    quotation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount NUMERIC(12,2) NOT NULL,
    final_amount NUMERIC(12,2),
    is_approved BOOLEAN DEFAULT FALSE,
    created_by INT REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    // quotation items table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing_quotation_items (
    id SERIAL PRIMARY KEY,
    quotation_id VARCHAR(50) NOT NULL REFERENCES billing_quotation(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_item_mapping(service_id),
    service_name VARCHAR(150) NOT NULL,
    quantity INT NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    total_price NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    // End of Estimate Module


    // New Billing table

    // invoice table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing_invoice (
   id SERIAL PRIMARY KEY,
   patient_id INT NOT NULL REFERENCES patients(patient_id),
   hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
   visits_id VARCHAR(50) REFERENCES opd_visits(visit_id),
   umr_number VARCHAR(50),
   invoice_number VARCHAR(50) UNIQUE NOT NULL,
   invoice_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   discount_id INT REFERENCES discount_master(discount_id),
   total_amount NUMERIC(12,2) NOT NULL,
   final_amount NUMERIC(12,2) ,
   is_paid BOOLEAN DEFAULT FALSE,
   created_by INT REFERENCES employees(employee_id),
   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   updated_by INT REFERENCES employees(employee_id),
   updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //invoice items table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing_invoice_items (
    id SERIAL PRIMARY KEY,
    invoice_id INT NOT NULL REFERENCES billing_invoice(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_item_mapping(service_id),
    service_name VARCHAR(150) NOT NULL,
    quantity INT NOT NULL,
    unit_price NUMERIC(12,2) NOT NULL,
    total_price NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // payment table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing_payments (
    id SERIAL PRIMARY KEY,
    invoice_id INT NOT NULL REFERENCES billing_invoice(id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    visits_id VARCHAR(50) REFERENCES opd_visits(visit_id),
    umr_no VARCHAR(50),
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_mode VARCHAR(50),
    payment_reference VARCHAR(100),
    is_clear BOOLEAN DEFAULT FALSE,
    received_by INT REFERENCES employees(employee_id),
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`)


    // End of New Billing table


    //leaves table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS leaves(
    leave_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    employee_id INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    notes VARCHAR(200),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `);


    //insurance table
    //   await pool.query(`
    // CREATE TABLE IF NOT EXISTS insurance(
    //   insurance_id SERIAL PRIMARY KEY,
    //   patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    //   provider_name VARCHAR(255) NOT NULL,
    //   policy_number VARCHAR(100) NOT NULL,
    //   coverage_details TEXT,
    //   valid_from DATE,
    //   valid_to DATE,
    //   created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    //   updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    // )
    // `);

    //bed allocation table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS bed_allocations(
    allocation_id SERIAL PRIMARY KEY,
    bed_id INTEGER NOT NULL REFERENCES beds(bed_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    allocation_start TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    allocation_end TIMESTAMPTZ,
    notes TEXT,
    addtional_details JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
  `);


    //test catergory master table

    await pool.query(`
  CREATE TABLE IF NOT EXISTS test_category_master (
    category_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);


    //Lonic_code_master table

    await pool.query(`
  CREATE TABLE IF NOT EXISTS lonic_code_master (
  lonic_id SERIAL PRIMARY KEY,
  code VARCHAR(25) NOT NULL,
  componets VARCHAR(200),
  property VARCHAR(20),
  method VARCHAR(20),
  class VARCHAR(20),
  long_name VARCHAR(200),
  short_name VARCHAR(100)
  )
  `);


    // lab Tests Master Table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS master_lab_tests(
    test_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES test_category_master(category_id) ON DELETE SET NULL,
    test_name VARCHAR(255) NOT NULL,
    parameters JSONB, 
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    //investgations table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS investigation_orders(
    order_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    test_id INTEGER REFERENCES master_lab_tests(test_id),
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id),
    patient_id INTEGER REFERENCES patients(patient_id),
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id),
    invoice_id VARCHAR(50) REFERENCES billing_invoice(invoice_number),
    umr_no VARCHAR(20),
    test_type VARCHAR(100) NOT NULL, -- 'lab', 'xray', 'ct_scan', 'mri', 'ecg'
    test_name VARCHAR(255) NOT NULL, -- 'CBC', 'X-Ray Chest', 'ECG'
    priority VARCHAR(20) DEFAULT 'routine', -- 'routine', 'urgent', 'stat'
    status VARCHAR(50) DEFAULT 'ordered', -- 'ordered', 'in_progress', 'completed', 'cancelled'
    ordered_by INTEGER REFERENCES employees(employee_id),

    --For tracking
    assigned_to JSONB, --
    completed_at TIMESTAMPTZ,
    notes JSONB,
    result_text JSONB,
    result_file_url VARCHAR(500),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    // medication orders table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS medications(
  medication_id SERIAL PRIMARY KEY,
  casesheet_id INTEGER REFERENCES casesheets(casesheet_id),
  drug_name VARCHAR(100) NOT NULL,
  dosage VARCHAR(50),
  frequency VARCHAR(50),
  route VARCHAR(20), -- 'oral', 'iv', 'im'
  status VARCHAR(20) DEFAULT 'ordered',
  prescribed_by INTEGER REFERENCES employees(employee_id),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)

  `);

    //lab_test reports table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS lab_test_reports(
    report_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    order_id INTEGER NOT NULL REFERENCES investigation_orders(order_id) ON DELETE CASCADE,
    case_sheet_id INTEGER REFERENCES casesheets(casesheet_id),
    notes JSONB,
    report_file_url VARCHAR(500),
    generated_by INTEGER REFERENCES employees(employee_id),
    reported_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    //Treatment Plans Table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS treatment_plans(
    plan_id SERIAL PRIMARY KEY,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    category VARCHAR(100),
    details TEXT,
    start_date DATE,
    end_date DATE,
    assigned_to INTEGER REFERENCES employees(employee_id),
    diagnosis TEXT,
    priority VARCHAR(50) DEFAULT 'normal',
    procedures JSONB,
    medications_notes JSONB,
    status VARCHAR(50) DEFAULT 'active',
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    //scheduled_surgery table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS scheduled_surgeries(
    surgery_id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    procedure_type TEXT,
    procedure_name VARCHAR(255),
    procedure_details TEXT,
    priority VARCHAR(50) DEFAULT 'normal',
    scheduled_date TIMESTAMPTZ NOT NULL,
    scheduled_time TIME NOT NULL,
    duration_minutes INTEGER,
    surgeon_id INTEGER REFERENCES employees(employee_id),
    anesthetist_id INTEGER REFERENCES employees(employee_id),
    room_id INTEGER REFERENCES rooms(room_id),
    status VARCHAR(50) DEFAULT 'scheduled',
    pre_op_notes JSONB,
    post_op_notes JSONB,
    notes TEXT,
    complications TEXT,
    follow_up_instructions TEXT,
    follow_up_date DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES employees(employee_id)
)
`);

    //patient intake table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS patient_intake_forms(
    intake_id SERIAL PRIMARY KEY,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    form_data JSONB,
    submitted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    added_by INTEGER REFERENCES employees(employee_id)
)
`);

    //emergency triage table
    //     await pool.query(`
    //   CREATE TABLE IF NOT EXISTS emergency_triage(
    //     triage_id SERIAL PRIMARY KEY,
    //     patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    //     case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    //     reason_for_visit TEXT,
    //     mode_of_arrival VARCHAR(100),
    //     triage_level VARCHAR(50),
    //     symptoms TEXT,
    //     assessment_notes TEXT,
    //     created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    //     created_by INTEGER REFERENCES employees(employee_id)
    // )
    // `);

    //diet_type_master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS diet_type_master (
    diet_type_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    diet_name VARCHAR(100) NOT NULL,
    description TEXT,
    allowed_foods JSONB DEFAULT '[]',
    restricted_foods JSONB DEFAULT '[]',
    calorie_range VARCHAR(50),
    status VARCHAR(20) DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
  `);

    // food_item_master
    await pool.query(`
    CREATE TABLE IF NOT EXISTS food_item_master (
    food_item_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    item_name VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL,
    calories_per_serving DECIMAL(6,2),
    unit_of_measure VARCHAR(20),
    default_portion_size VARCHAR(50),
    allergens VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
    `);

    //ENUM for meal_type
    await pool.query(`
  DO $$ BEGIN
    CREATE TYPE meal_type_enum AS ENUM ('Breakfast', 'Lunch', 'Dinner', 'Snacks');
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END $$;
`);

    //meal_template_master
    await pool.query(`
      CREATE TABLE IF NOT EXISTS meal_template_master (
    meal_template_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    diet_type_id INT NOT NULL,
    meal_type meal_type_enum NOT NULL,
    meal_name VARCHAR(100) NOT NULL,
    remarks TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign Key Constraint to link to diet_type_master
    CONSTRAINT fk_diet_type
        FOREIGN KEY (diet_type_id)
        REFERENCES diet_type_master (diet_type_id)
        ON DELETE CASCADE -- Prevents deleting a diet type if templates are using it
        ON UPDATE CASCADE  -- Updates the ID here if the ID in the master table changes
);
      `);

    //meal_template_items - mapping table
    await pool.query(`
        CREATE TABLE IF NOT EXISTS meal_template_items (
    id SERIAL PRIMARY KEY,
    meal_template_id INT NOT NULL,
    food_item_id INT NOT NULL,
    quantity DECIMAL(6,2) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    remarks VARCHAR(255),
    
    -- Foreign Key Constraint linking to meal_template_master
    CONSTRAINT fk_template_master
        FOREIGN KEY (meal_template_id)
        REFERENCES meal_template_master (meal_template_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
        
    -- Foreign Key Constraint linking to food_item_master
    CONSTRAINT fk_food_item_master
        FOREIGN KEY (food_item_id)
        REFERENCES food_item_master (food_item_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
);
        `);

    //diet prescription
    await pool.query(`
   DO $$
BEGIN
    CREATE TYPE prescription_status AS ENUM ('Active', 'Completed', 'Cancelled');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
  `);

    await pool.query(`
          CREATE TABLE IF NOT EXISTS diet_prescription (
     prescription_id SERIAL PRIMARY KEY,
     hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    admission_id INT REFERENCES admissions(admission_id) ON DELETE SET NULL,
    diet_type_id INT NOT NULL REFERENCES diet_type_master(diet_type_id) ON DELETE RESTRICT,
    start_date DATE NOT NULL,
    prescribed_by INT NOT NULL REFERENCES employees(employee_id) ON DELETE SET NULL,
    meal_frequency VARCHAR(100),
    allergies VARCHAR(255),
    special_instructions TEXT,
    status prescription_status DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

          `);

    //patient_meal_overrides
    await pool.query(`
  DO $$
BEGIN
    CREATE TYPE meal_type_enum AS ENUM ('Breakfast', 'Lunch', 'Dinner', 'Snacks');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
  `);

    await pool.query(`
  DO $$
BEGIN
    CREATE TYPE action_type_enum AS ENUM ('Add', 'Remove', 'Replace');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;
  `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS patient_meal_overrides (
    id SERIAL PRIMARY KEY,
    prescription_id INT NOT NULL REFERENCES diet_prescription(prescription_id) ON DELETE CASCADE,
    meal_type meal_type_enum NOT NULL,
    action_type action_type_enum NOT NULL,
    new_food_item_id INT REFERENCES food_item_master(food_item_id) ON DELETE SET NULL,
    original_food_item_id INT REFERENCES food_item_master(food_item_id) ON DELETE SET NULL,
    replacement_food_item_id INT REFERENCES food_item_master(food_item_id) ON DELETE SET NULL,
    removed_food_item_id INT REFERENCES food_item_master(food_item_id) ON DELETE SET NULL,
    quantity DECIMAL(6,2),
    unit VARCHAR(20),
    remarks VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

    `);

    await pool.query(`
      -- meal_type_enum
        DO $$
  BEGIN
      CREATE TYPE meal_type_enum AS ENUM ('Breakfast', 'Lunch', 'Dinner', 'Snacks');
  EXCEPTION
      WHEN duplicate_object THEN NULL;
  END $$;
`);

    await pool.query(`
    -- meal_status_enum
  DO $$
  BEGIN
  CREATE TYPE meal_status_enum AS ENUM ('Pending', 'Prepared', 'Delivered', 'Cancelled');
  EXCEPTION
  WHEN duplicate_object THEN NULL;
  END $$;
  `);

    //daily_meal_schedule table
    await pool.query(`
      -- daily_meal_schedule table
  CREATE TABLE IF NOT EXISTS daily_meal_schedule (
      meal_schedule_id SERIAL PRIMARY KEY,
      hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
      patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
      prescription_id INT NOT NULL REFERENCES diet_prescription(prescription_id) ON DELETE CASCADE,
      diet_type_id INT NOT NULL REFERENCES diet_type_master(diet_type_id) ON DELETE RESTRICT,
      meal_template_id INT REFERENCES meal_template_master(meal_template_id) ON DELETE SET NULL,
      meal_type meal_type_enum NOT NULL,
      scheduled_date DATE NOT NULL,
      scheduled_time TIME NOT NULL,
      status meal_status_enum DEFAULT 'Pending',
      delivered_by INT REFERENCES employees(employee_id) ON DELETE SET NULL,
      remarks TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

       CONSTRAINT unique_daily_schedule
    UNIQUE (
        prescription_id,
        meal_type,
        scheduled_date
    )
  );
    `);

    //Child Table: daily_meal_items
    await pool.query(`
        -- meal_item_status_enum
    DO $$
    BEGIN
        CREATE TYPE meal_item_status_enum AS ENUM ('Pending', 'Prepared', 'Delivered', 'Cancelled');
    EXCEPTION
        WHEN duplicate_object THEN NULL;
    END $$;
    `);

    await pool.query(`
        -- daily_meal_items table
  CREATE TABLE IF NOT EXISTS daily_meal_items (
      id SERIAL PRIMARY KEY,
      hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
      meal_schedule_id INT NOT NULL REFERENCES daily_meal_schedule(meal_schedule_id) ON DELETE CASCADE,
      food_item_id INT NOT NULL REFERENCES food_item_master(food_item_id) ON DELETE RESTRICT,
      quantity DECIMAL(6,2),
      unit VARCHAR(20),
      status meal_item_status_enum DEFAULT 'Pending'
  );
  `);



    // start of Inventory, Purchase & Stores Module Tables

    // category_master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_category_master (
    category_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_name VARCHAR(150) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,

    created_by VARCHAR(100),
    updated_by VARCHAR(100),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);


    // store_master table

    await pool.query(`
  CREATE TABLE IF NOT EXISTS store_master (
  store_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  store_name VARCHAR(100) NOT NULL UNIQUE,
  store_code VARCHAR(20) UNIQUE,

  store_type VARCHAR(30) NOT NULL,

  incharge_id INT NOT NULL REFERENCES employees(employee_id),
  incharge_designation VARCHAR(100),
  incharge_mobile VARCHAR(20),

  allows_issue BOOLEAN DEFAULT TRUE,
  allows_purchase BOOLEAN DEFAULT TRUE,
  allows_transfer BOOLEAN DEFAULT TRUE,

  remarks TEXT,
  is_active BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_by VARCHAR(100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100)
);
`);

    // item_master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS item_master (
    item_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    item_code VARCHAR(50) UNIQUE NOT NULL,
    item_name VARCHAR(200) NOT NULL,

    category_id INT NOT NULL REFERENCES stock_category_master(category_id),
    uom_id INT NOT NULL REFERENCES uom_master(uom_id),
    default_store_id INT NOT NULL REFERENCES store_master(store_id),

    min_qty NUMERIC(10,2) DEFAULT 0,
    max_qty NUMERIC(10,2) DEFAULT 0,
    reorder_level NUMERIC(10,2) DEFAULT 0,

    expiry_applicable BOOLEAN DEFAULT false,
    batch_applicable BOOLEAN DEFAULT false,

    location VARCHAR(150),

    description TEXT,

    is_active BOOLEAN DEFAULT true,
    created_by VARCHAR(100),
    updated_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);
    // purchase_requisition table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS purchase_requisition (
  pr_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  pr_no VARCHAR(30) UNIQUE NOT NULL,
  department_id INT REFERENCES departments(dept_id),
  priority VARCHAR(20) NOT NULL,
  justification TEXT,
  status VARCHAR(20) DEFAULT 'Pending', 
  rejection_reason TEXT,   
  created_by VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by VARCHAR(100),
  updated_at TIMESTAMP,
  approved_by VARCHAR(100),
  approved_at TIMESTAMP,
  rejected_by VARCHAR(100),   
  rejected_at TIMESTAMP,
  current_status VARCHAR(50)      
);
`);



    // purchase_requisition_items table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS purchase_requisition_items (
    pri_id SERIAL PRIMARY KEY,

    pr_id INT NOT NULL REFERENCES purchase_requisition(pr_id) ON DELETE CASCADE,

    item_id INT NOT NULL REFERENCES item_master(item_id),

    uom_id INT REFERENCES uom_master(uom_id),              
    pack_size VARCHAR(50),                                 

    requested_qty NUMERIC(10,2) NOT NULL,

    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    // purchase_order table
    await pool.query(`
 CREATE TABLE IF NOT EXISTS purchase_order (
    po_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    po_no VARCHAR(50) NOT NULL UNIQUE,
    pr_id INT NOT NULL references purchase_requisition(pr_id),
    total_amount NUMERIC(12,2) DEFAULT 0,
    status VARCHAR(30) DEFAULT 'Pending',


    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW(),

    updated_by VARCHAR(100),
    updated_at TIMESTAMP,

    approved_by VARCHAR(100),
    approved_at TIMESTAMP,
    rejected_by VARCHAR(100),
    rejected_at TIMESTAMP,
    rejection_remarks TEXT,
    current_status VARCHAR(50)
);

`);



    // purchase_order_items table
    await pool.query(`
 CREATE TABLE IF NOT EXISTS purchase_order_items (
    poi_id SERIAL PRIMARY KEY,

    po_id INT NOT NULL REFERENCES purchase_order(po_id) ON DELETE CASCADE,
    item_id INT NOT NULL REFERENCES item_master(item_id),

    qty NUMERIC(12,2) NOT NULL,
    rate NUMERIC(12,2) NOT NULL,
    discount NUMERIC(12,2) DEFAULT 0,
    tax_percent NUMERIC(5,2) DEFAULT 0,

    total_amount NUMERIC(12,2) GENERATED ALWAYS AS 
    ((qty * rate) - discount + ((qty * rate - discount) * (tax_percent / 100))) STORED,

    pack_size VARCHAR(50) not null,
    ordered_base_qty NUMERIC(12,2) DEFAULT 0,
    received_base_qty NUMERIC(12,2) DEFAULT 0,
    pending_base_qty NUMERIC(12,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'OPEN',


    vendor_id INT NOT NULL REFERENCES vendor_master(vendor_id),

    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);
`);

    // await pool.query(`
    //   alter table purchase_order
    //   add column Current_Status VARCHAR(50);
    //   alter table purchase_requisition
    //   add column Current_Status VARCHAR(50);
    // `);
    //     await pool.query(`
    //   ALTER TABLE purchase_order
    // ADD COLUMN rejected_by VARCHAR(100),
    // ADD COLUMN rejected_at TIMESTAMP,
    // ADD COLUMN rejection_remarks TEXT;
    // `);
    // end of Inventory, Purchase & Stores Module Tables



    // item spefication table
    await pool.query(`
 CREATE TABLE IF NOT EXISTS item_specifications (
    specification_id SERIAL PRIMARY KEY,
    item_id INT NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
    specifications JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
 `);
    //documents_master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS documents_master (
    document_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    document_name VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    document_type VARCHAR(50),
    uploaded_by INT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
  );
`);
    //rate_master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS rates_master (
    rate_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    -- Foreign Keys
    item_id INT NOT NULL REFERENCES item_master(item_id),
    vendor_id INT NOT NULL REFERENCES vendor_master(vendor_id), 
    uom_id INT NOT NULL REFERENCES uom_master(uom_id),
    document_id INT REFERENCES documents_master(document_id),

    -- Pricing
    rate NUMERIC(12,2) NOT NULL,
    mrp NUMERIC(12,2),
    gst_percentage NUMERIC(5,2) DEFAULT 0,
    discount_percentage NUMERIC(5,2) DEFAULT 0,

    pack_size VARCHAR(50),

    -- Effective period
    effective_from DATE NOT NULL,
    effective_to DATE,

    -- Status
    is_active BOOLEAN DEFAULT TRUE,

    -- Audit fields
    remarks TEXT,
    created_by INT NOT NULL,
    updated_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);

    //Blood Bank Management
    //1. donor_master Table

    //ENUM for donor_type
    await pool.query(`
  DO $$ BEGIN
    CREATE TYPE donor_type_type AS ENUM (
        'Voluntary',
        'Replacement',
        'Relative'
    );
  EXCEPTION
    WHEN duplicate_object THEN NULL;
  END $$;
`);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS donor_master (
    donor_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    full_name VARCHAR(200) NOT NULL,
    gender VARCHAR(20),
    date_of_birth DATE,
    age INT,
    blood_group VARCHAR(10),
    mobile_number VARCHAR(20) NOT NULL,
    email VARCHAR(150),
    address VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(20),
    id_proof_type VARCHAR(50),
    id_proof_number VARCHAR(100),
    donor_type donor_type_type NOT NULL,
    last_donation_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //2. donor_screening
    await pool.query(`
      CREATE TABLE IF NOT EXISTS donor_screening (
    screening_id SERIAL PRIMARY KEY,
    donor_id INT NOT NULL REFERENCES donor_master(donor_id),
    screening_date DATE NOT NULL,
    
    weight_kg DECIMAL(5,2),
    hemoglobin_level DECIMAL(4,2),
    
    blood_pressure_systolic INT,
    blood_pressure_diastolic INT,
    pulse_rate INT,
    temperature DECIMAL(4,1),
    
    donation_type VARCHAR(50),
    is_fasting BOOLEAN,
    
    recent_medications TEXT,
    medical_history TEXT,
    recent_infections TEXT,
    
    alcohol_last_24hrs BOOLEAN,
    tattoo_recent BOOLEAN,
    surgery_recent BOOLEAN,
    travel_history_risk BOOLEAN,
    
    female_pregnant_or_lactating BOOLEAN,
    physical_examination_notes TEXT,
    
    eligibility_status VARCHAR(50),
    defer_reason TEXT,
    screened_by INT,

    tests JSONB,
    
    
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //3. blood_collection
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_collection (
    collection_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    donor_id INT NOT NULL REFERENCES donor_master(donor_id),
    screening_id INT NOT NULL REFERENCES donor_screening(screening_id),

    collection_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    donation_type VARCHAR(50),                 -- Whole Blood / Plasma / Platelets
    bag_type VARCHAR(50),                      -- Single / Double / Triple Bag
    bag_number VARCHAR(100) UNIQUE,            -- Unique ID barcode or number
    volume_ml INT,                             -- Amount collected (ex: 350, 450)
    
    collection_method VARCHAR(50),             -- Apheresis / Manual
    phlebotomist_id INT,                       -- Staff who collected
    collection_site VARCHAR(100),              -- Camp / Hospital Blood Bank

    adverse_reaction BOOLEAN DEFAULT FALSE, 
    reaction_details TEXT,

    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //4. component_separation
    await pool.query(`
  CREATE TABLE IF NOT EXISTS component_separation (
    separation_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    collection_id INT NOT NULL REFERENCES blood_collection(collection_id),
    separated_by INT,
    separation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    separation_method VARCHAR(50),
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //5. blood_inventory
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_inventory (
    inventory_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    donor_id INT NOT NULL REFERENCES donor_master(donor_id),
    collection_id INT NOT NULL REFERENCES blood_collection(collection_id),
    component_type VARCHAR(50),                     -- PRBC / PLASMA / PLATELETS / WHOLE
    component_id VARCHAR(100) UNIQUE,              -- Unique ID for each component
    bag_number VARCHAR(100),                       -- Original whole blood bag
    volume_ml INT,
    expiry_date DATE,
    storage_location VARCHAR(100),
    storage_temperature VARCHAR(20),
    status VARCHAR(50) DEFAULT 'Available',        -- Available / Reserved / Issued / Discarded / Expired
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //6. blood requests
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_requests (
    request_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    doctor_id INT REFERENCES employees(employee_id),
    requested_by_staff_id INT REFERENCES employees(employee_id),

    request_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    blood_group_required VARCHAR(10),
    component_type VARCHAR(50),                    -- PRBC / PLASMA / PLATELETS / WHOLE
    units_required INT,
    priority VARCHAR(20),                          -- Routine / Urgent / Emergency
    clinical_reason TEXT,

    status VARCHAR(50) DEFAULT 'Pending',          -- Pending / Crossmatch / Approved / Rejected / Issued / Cancelled
    remarks TEXT,

    test_results JSONB,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //7. blood_customers
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_customers (
  customer_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  full_name VARCHAR(200) NOT NULL,
  gender VARCHAR(20),
  age INT,
  mobile_number VARCHAR(20),
  address TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //8. blood_issue
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_issue (
    issue_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,

    request_id INT REFERENCES blood_requests(request_id),
    inventory_id INT REFERENCES blood_inventory(inventory_id),

    patient_id INT REFERENCES patients(patient_id),
    customer_id INT REFERENCES blood_customers(customer_id),

    issue_source VARCHAR(20) DEFAULT 'INPATIENT',   -- INPATIENT / OUTSIDER

    issued_by_staff_id INT REFERENCES employees(employee_id),

    issue_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_issue_source
  CHECK (
    (issue_source='INPATIENT' AND patient_id IS NOT NULL)
    OR
    (issue_source='OUTSIDER' AND customer_id IS NOT NULL)
  )
);`);

    //9. blood_component_price_master
    await pool.query(`
    CREATE TABLE IF NOT EXISTS blood_component_price_master (
  price_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  component_type VARCHAR(50),     -- PRBC / PLASMA / PLATELETS / WHOLE
  price_per_unit NUMERIC(10,2),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
   UNIQUE (hospital_id, component_type)
);`);

    //10. blood_billing_master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS blood_billing_master (
  bill_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  bill_number VARCHAR(50) UNIQUE NOT NULL,

  customer_id INT REFERENCES blood_customers(customer_id),

  total_amount NUMERIC(10,2),
  final_amount NUMERIC(10,2),

  payment_method VARCHAR(30),     -- Cash / UPI / Card
  payment_status VARCHAR(20) DEFAULT 'Paid',

  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);

    //In patent daily progress NOTES table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS patient_daily_progress_notes (
    progress_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    progress_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    subjective TEXT,
    objective TEXT,
    assessment TEXT,
    plan TEXT,
    treatment_modifications JSONB,
    progress_notes TEXT,
    patient_progress_status VARCHAR(50) DEFAULT 'Ongoing',
    is_mar BOOLEAN DEFAULT FALSE,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    
    // indent_register table
    await pool.query(`
CREATE TABLE IF NOT EXISTS indent_register (
    indent_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    indent_no VARCHAR(50) UNIQUE NOT NULL,

    department_id INTEGER NOT NULL REFERENCES departments(dept_id),
    indent_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    status VARCHAR(20) DEFAULT 'Pending',
    current_status VARCHAR(20) DEFAULT 'Pending',

    remarks TEXT,

    created_by INTEGER NOT NULL REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);
    // indent_items table
    await pool.query(`
CREATE TABLE IF NOT EXISTS indent_items (
    indent_item_id SERIAL PRIMARY KEY,
    indent_id INTEGER NOT NULL REFERENCES indent_register(indent_id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,

    item_id INTEGER NOT NULL REFERENCES item_master(item_id),

    uom_id INTEGER REFERENCES uom_master(uom_id),
    pack_size VARCHAR(50),

    requested_qty NUMERIC(10,2) NOT NULL,
    approved_qty NUMERIC(10,2) DEFAULT 0,
    issued_qty NUMERIC(10,2) DEFAULT 0,

    status VARCHAR(20) DEFAULT 'Pending',
    current_status VARCHAR(20) DEFAULT 'Pending',

    remarks TEXT
);
`);
    await pool.query(`ALTER TABLE indent_items ADD COLUMN IF NOT EXISTS requested_store_id INTEGER REFERENCES store_master(store_id)`);
    // indent_approval_log table
    await pool.query(`
CREATE TABLE IF NOT EXISTS indent_approval_log (
    approval_id SERIAL PRIMARY KEY,
    indent_id INTEGER NOT NULL REFERENCES indent_register(indent_id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,

    action_by INTEGER NOT NULL REFERENCES employees(employee_id),
    action VARCHAR(30) NOT NULL,
    action_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    remarks TEXT
);

`);

    //nursing care notes table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS nursing_care_notes (
    note_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    note_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    observations TEXT,
    medications_administered JSONB,
    vital_signs JSONB,
    remarks TEXT,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    //discharge summary table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS discharge_summaries (
    summary_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
    bed_id INTEGER REFERENCES beds(bed_id),
    discharge_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    discharge_time TIME,
    discharge_type VARCHAR(100),
    length_of_stay_days INTEGER,
    final_diagnosis_text JSONB,
    procedures_done JSONB,
    condition_at_discharge VARCHAR(100),
    treatment_summary TEXT,
    advice_on_discharge TEXT,
    follow_up_required BOOLEAN DEFAULT FALSE,
    follow_up_date DATE,
    procedures_performed JSONB,
    medications_prescribed JSONB,
    follow_up_instructions TEXT,
    admission_time TIMESTAMPTZ,
    length_of_stay_hours INTEGER,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    //ipd discharge cleranace table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS ipd_discharge_clearance (
    clearance_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    admission_id INTEGER NOT NULL REFERENCES admissions(admission_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    disharge_id INTEGER NOT NULL REFERENCES discharge_summaries(summary_id) ON DELETE CASCADE,
    discharge_date DATE,
    discharge_time TIME,
    nursing_notes JSONB,
    remarks TEXT,
    cleared_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);
    // stock_issue_register table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_issue_register (
    issue_id SERIAL PRIMARY KEY,
    issue_no VARCHAR(50) UNIQUE NOT NULL,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,

    indent_id INTEGER NOT NULL REFERENCES indent_register(indent_id),
    store_id INTEGER NOT NULL REFERENCES store_master(store_id),

    issued_by INTEGER NOT NULL REFERENCES employees(employee_id),
    issue_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    remarks TEXT
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_issue_items (
    issue_item_id SERIAL PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES stock_issue_register(issue_id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    indent_item_id INTEGER NOT NULL REFERENCES indent_items(indent_item_id),
    item_id INTEGER NOT NULL REFERENCES item_master(item_id),

    issued_qty NUMERIC(10,2) NOT NULL
);
`);
    // stock_issue_log table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_issue_log (
    log_id SERIAL PRIMARY KEY,
    issue_id INTEGER NOT NULL REFERENCES stock_issue_register(issue_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES item_master(item_id),
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    action VARCHAR(20) NOT NULL, -- Issued
    qty NUMERIC(10,2) NOT NULL,
    action_by INTEGER NOT NULL REFERENCES employees(employee_id),
    action_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);
    await pool.query(`
  CREATE SEQUENCE IF NOT EXISTS stock_issue_seq START 1;
`);
    await pool.query(`
CREATE TABLE IF NOT EXISTS stock_issue_sequence (
    hospital_id INT NOT NULL,
    year INT NOT NULL,
    last_number INT NOT NULL DEFAULT 0,
    PRIMARY KEY (hospital_id, year)
);
`);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS store_department_map (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    store_id INT NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
    department_id INT NOT NULL REFERENCES departments(dept_id) ON DELETE CASCADE,

    UNIQUE (store_id, department_id)

);
`);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_verification (

    sv_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES store_master(store_id),
    verification_date TIMESTAMP NOT NULL DEFAULT NOW(),
    verified_by INTEGER NOT NULL REFERENCES employees(employee_id),
    total_items INTEGER NOT NULL,
    remarks TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
`);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS stock_verification_items (
    svi_id SERIAL PRIMARY KEY,

    sv_id INTEGER NOT NULL REFERENCES stock_verification(sv_id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES item_master(item_id),

    system_qty NUMERIC(10,2) NOT NULL DEFAULT 0,

    physical_qty NUMERIC(10,2) NOT NULL DEFAULT 0,

    variance NUMERIC(10,2) GENERATED ALWAYS AS (physical_qty - system_qty) STORED,

    remarks TEXT
);
`);


    //MAR Table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS medication_administration_record (
    mar_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    progress_id INTEGER REFERENCES patient_daily_progress_notes(progress_id) ON DELETE SET NULL,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INT REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ,
    medication_details JSONB NOT NULL,
    administered_by INT REFERENCES employees(employee_id) ON DELETE SET NULL,
    remarks TEXT,
    is_fullfilled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //prescription fulfillment table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS prescription_fulfillment (
    fulfillment_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    prescription_id VARCHAR(50) REFERENCES prescriptions(prescription_id) ON DELETE CASCADE,
    mar_id INTEGER REFERENCES medication_administration_record(mar_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    medications_dispensed JSONB,
    verification_remarks TEXT,
    fulfilled_by INTEGER REFERENCES employees(employee_id),
    fulfillment_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    // pharmacy invoice table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS pharmacy_invoices (
    invoice_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    fulfillment_id INTEGER NOT NULL REFERENCES prescription_fulfillment(fulfillment_id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    total_amount NUMERIC(12,2) NOT NULL,
    is_paid BOOLEAN DEFAULT FALSE,
    payment_method VARCHAR(50),
    payment_reference VARCHAR(100),
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    // pharmacy invoice items table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS pharmacy_invoice_items (
    invoice_item_id SERIAL PRIMARY KEY,
    invoice_id INTEGER NOT NULL REFERENCES pharmacy_invoices(invoice_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
    uom_id INTEGER REFERENCES uom_master(uom_id),
    pack_size VARCHAR(50),
    quantity NUMERIC(10,2) NOT NULL,
    rate NUMERIC(12,2) NOT NULL,
    total_amount NUMERIC(12,2) ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    // await pool.query(`
    // CREATE TABLE IF NOT EXISTS asset_category (
    //     category_id SERIAL PRIMARY KEY,
    //     hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    //     category_name VARCHAR(150) NOT NULL UNIQUE,
    //     category_code VARCHAR(20) UNIQUE,
    //     description VARCHAR(255),
    //     is_biomedical BOOLEAN DEFAULT TRUE,
    //     is_active BOOLEAN DEFAULT TRUE,
    //     created_by INTEGER,
    //     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    //     updated_by INTEGER,
    //     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    // );
    // `);

    //drug issue table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS drug_issues (
    issue_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    fulfillment_id INTEGER NOT NULL REFERENCES prescription_fulfillment(fulfillment_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    medicines_issued JSONB,
    remarks TEXT,
    issued_by INTEGER REFERENCES employees(employee_id),
    issue_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    // Enterprise Pharmacy Management Tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pharmacy_counters (
        counter_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        counter_name VARCHAR(100) NOT NULL,
        counter_code VARCHAR(50) NOT NULL,
        counter_type VARCHAR(50) DEFAULT 'MAIN',
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(hospital_id, counter_code)
      );

      CREATE TABLE IF NOT EXISTS pharmacy_requests (
        request_id SERIAL PRIMARY KEY,
        request_number VARCHAR(50) UNIQUE NOT NULL,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        requesting_department_id INTEGER REFERENCES departments(dept_id) ON DELETE SET NULL,
        store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        patient_id INTEGER REFERENCES patients(patient_id) ON DELETE SET NULL,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
        priority VARCHAR(20) DEFAULT 'NORMAL',
        status VARCHAR(30) DEFAULT 'PENDING',
        request_notes TEXT,
        rejection_reason TEXT,
        requested_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        approved_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        actioned_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_request_items (
        id SERIAL PRIMARY KEY,
        request_id INTEGER NOT NULL REFERENCES pharmacy_requests(request_id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
        item_varient_id INTEGER REFERENCES item_varient(id) ON DELETE SET NULL,
        requested_quantity INTEGER NOT NULL,
        approved_quantity INTEGER DEFAULT 0,
        dispensed_quantity INTEGER DEFAULT 0,
        status VARCHAR(30) DEFAULT 'PENDING',
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_dispenses (
        dispense_id SERIAL PRIMARY KEY,
        dispense_number VARCHAR(50) UNIQUE NOT NULL,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        counter_id INTEGER REFERENCES pharmacy_counters(counter_id) ON DELETE SET NULL,
        dispense_type VARCHAR(30) NOT NULL DEFAULT 'OPD',
        prescription_id VARCHAR(50) REFERENCES prescriptions(prescription_id) ON DELETE SET NULL,
        request_id INTEGER REFERENCES pharmacy_requests(request_id) ON DELETE SET NULL,
        patient_id INTEGER REFERENCES patients(patient_id) ON DELETE SET NULL,
        visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE SET NULL,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
        invoice_id INTEGER REFERENCES billing_invoice(id) ON DELETE SET NULL,
        status VARCHAR(30) DEFAULT 'COMPLETED',
        subtotal_amount NUMERIC(12,2) DEFAULT 0,
        discount_amount NUMERIC(12,2) DEFAULT 0,
        tax_amount NUMERIC(12,2) DEFAULT 0,
        net_amount NUMERIC(12,2) DEFAULT 0,
        payment_status VARCHAR(30) DEFAULT 'UNPAID',
        notes TEXT,
        dispensed_by INTEGER NOT NULL REFERENCES employees(employee_id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_dispense_items (
        id SERIAL PRIMARY KEY,
        dispense_id INTEGER NOT NULL REFERENCES pharmacy_dispenses(dispense_id) ON DELETE CASCADE,
        stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id),
        item_varient_id INTEGER REFERENCES item_varient(id),
        service_id INTEGER REFERENCES service_item_mapping(service_id) ON DELETE SET NULL,
        batch_no VARCHAR(100) NOT NULL,
        expiry_date VARCHAR(50),
        prescribed_quantity INTEGER DEFAULT 0,
        dispensed_quantity INTEGER NOT NULL,
        unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
        tax_rate NUMERIC(5,2) DEFAULT 0,
        tax_amount NUMERIC(12,2) DEFAULT 0,
        discount_amount NUMERIC(12,2) DEFAULT 0,
        total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
        dosage_instructions TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_returns (
        return_id SERIAL PRIMARY KEY,
        return_number VARCHAR(50) UNIQUE NOT NULL,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        dispense_id INTEGER NOT NULL REFERENCES pharmacy_dispenses(dispense_id) ON DELETE CASCADE,
        patient_id INTEGER REFERENCES patients(patient_id) ON DELETE SET NULL,
        store_id INTEGER NOT NULL REFERENCES store_master(store_id),
        credit_invoice_id INTEGER REFERENCES billing_invoice(id) ON DELETE SET NULL,
        return_reason TEXT NOT NULL,
        product_condition VARCHAR(50) DEFAULT 'GOOD',
        status VARCHAR(30) DEFAULT 'APPROVED',
        total_refund_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
        notes TEXT,
        processed_by INTEGER NOT NULL REFERENCES employees(employee_id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_return_items (
        id SERIAL PRIMARY KEY,
        return_id INTEGER NOT NULL REFERENCES pharmacy_returns(return_id) ON DELETE CASCADE,
        dispense_item_id INTEGER NOT NULL REFERENCES pharmacy_dispense_items(id) ON DELETE CASCADE,
        stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id),
        item_varient_id INTEGER REFERENCES item_varient(id),
        batch_no VARCHAR(100) NOT NULL,
        expiry_date VARCHAR(50),
        return_quantity INTEGER NOT NULL,
        unit_price NUMERIC(12,2) NOT NULL,
        refund_amount NUMERIC(12,2) NOT NULL,
        restocked BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_dispense_cancellations (
        cancellation_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        dispense_id INTEGER NOT NULL REFERENCES pharmacy_dispenses(dispense_id) ON DELETE CASCADE,
        cancellation_reason TEXT NOT NULL,
        stock_reversed BOOLEAN DEFAULT TRUE,
        billing_adjusted BOOLEAN DEFAULT TRUE,
        cancelled_by INTEGER NOT NULL REFERENCES employees(employee_id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS pharmacy_audit_logs (
        log_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER NOT NULL,
        action VARCHAR(50) NOT NULL,
        performed_by INTEGER NOT NULL REFERENCES employees(employee_id),
        performed_by_name VARCHAR(150),
        details JSONB,
        ip_address VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_pharmacy_dispenses_hospital ON pharmacy_dispenses(hospital_id);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_dispenses_prescription ON pharmacy_dispenses(prescription_id);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_dispenses_patient ON pharmacy_dispenses(patient_id);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_dispenses_date ON pharmacy_dispenses(created_at);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_dispense_items_stock ON pharmacy_dispense_items(stock_id);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_requests_status ON pharmacy_requests(status);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_requests_hospital ON pharmacy_requests(hospital_id);
      CREATE INDEX IF NOT EXISTS idx_pharmacy_audit_entity ON pharmacy_audit_logs(entity_type, entity_id);
    `);




    // Ensure patient_daily_progress_notes has all IPD clinical round & pharmacy indent columns
    await pool.query(`
      ALTER TABLE patient_daily_progress_notes ALTER COLUMN casesheet_id DROP NOT NULL;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE CASCADE;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS doctor_id INTEGER REFERENCES employees(employee_id);
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS round_type VARCHAR(50) DEFAULT 'Morning Round';
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS patient_condition VARCHAR(50) DEFAULT 'Stable';
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS vital_signs JSONB;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS systemic_examination JSONB;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS investigations_ordered JSONB;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS investigation_findings TEXT;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS diet_advice VARCHAR(100);
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS nursing_instructions TEXT;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS medications_prescribed JSONB;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS pharmacy_request_id INTEGER REFERENCES pharmacy_requests(request_id) ON DELETE SET NULL;
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS pharmacy_request_number VARCHAR(50);
      ALTER TABLE patient_daily_progress_notes ADD COLUMN IF NOT EXISTS pharmacy_store_id INTEGER REFERENCES store_master(store_id) ON DELETE SET NULL;
    `);

    // Biomedical equipment register used by maintenance and service contracts.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS asset_master (
        asset_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        asset_item_id INTEGER NOT NULL REFERENCES item_master(item_id),
        asset_code TEXT NOT NULL,
        asset_name TEXT NOT NULL,
        vendor_id INTEGER NOT NULL REFERENCES vendor_master(vendor_id),
        brand TEXT,
        model TEXT NOT NULL,
        serial_number TEXT NOT NULL,
        asset_description TEXT,
        purchase_date DATE,
        installation_date DATE,
        purchase_cost NUMERIC(12,2),
        invoice_number TEXT,
        purchase_order_number TEXT,
        warranty_start DATE,
        warranty_end DATE,
        amc_start DATE,
        amc_end DATE,
        cmc_start DATE,
        cmc_end DATE,
        is_under_amc BOOLEAN DEFAULT FALSE,
        current_amc_contract_id INTEGER REFERENCES amc_contract(amc_contract_id) ON DELETE SET NULL,
        asset_status TEXT DEFAULT 'Active',
        current_status TEXT DEFAULT 'Available',
        qr_code_url TEXT,
        created_by INTEGER REFERENCES employees(employee_id),
        updated_by INTEGER REFERENCES employees(employee_id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_asset_code_per_hospital UNIQUE (hospital_id, asset_code),
        CONSTRAINT uq_serial_per_hospital UNIQUE (hospital_id, serial_number)
      );
    `);

    // AMC contract table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS amc_contract_assets (    amc_contract_asset_id  SERIAL PRIMARY KEY,
    amc_contract_id        INT NOT NULL
        REFERENCES amc_contract(amc_contract_id)
        ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id               INT NOT NULL
        REFERENCES asset_master(asset_id),
    created_on             TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (amc_contract_id, asset_id)
);
`);

    //lab lable table
    await pool.query(`
 CREATE TABLE IF NOT EXISTS lab_labels (
    label_id VARCHAR(36) PRIMARY KEY ,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    container_type VARCHAR(100) NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    qr_code_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES employees(employee_id)
);
`);

    //lab test sample collection table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS lab_test_sample_collection (
    collection_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    test_order_id INTEGER NOT NULL REFERENCES investigation_orders(order_id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES master_lab_tests(test_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER  REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    visit_id VARCHAR(50)  REFERENCES opd_visits(visit_id) ON DELETE CASCADE,
    lable_id VARCHAR(36) REFERENCES lab_labels(label_id) ON DELETE SET NULL,
    umr_no VARCHAR(50) NOT NULL,
    sample_type VARCHAR(100),
    container_type VARCHAR(100),
    priority VARCHAR(50) DEFAULT 'Routine',
    status VARCHAR(50) DEFAULT 'Pending',
    rejection_reason TEXT,
    remarks TEXT,
    sample_collected BOOLEAN DEFAULT FALSE,
    collected_by INTEGER REFERENCES employees(employee_id),
    collection_date TIMESTAMPTZ,
    qr_code_url TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);
   
    await pool.query(`
  CREATE TABLE IF NOT EXISTS maintenance_frequency_master (
    frequency_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    frequency_name VARCHAR(50) NOT NULL,
    frequency_interval INT NOT NULL,                     
    description VARCHAR(255),
    status BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT NOW(),
    created_by INT,
    updated_at TIMESTAMP,
    updated_by INT
);
`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS maintenance_schedule (
        schedule_id SERIAL PRIMARY KEY,
        asset_id INT NOT NULL REFERENCES asset_master(asset_id),
        frequency_id INT NOT NULL REFERENCES maintenance_frequency_master(frequency_id),
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        start_date DATE NOT NULL,
        last_pm_date DATE,
        next_pm_date DATE NOT NULL,
        priority varchar(50),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT NOW(),
        created_by INT,
        updated_at TIMESTAMP,
        updated_by INT
    );
      `);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS maintenance_engineer_assignment (
  assignment_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  schedule_id INT NOT NULL
    REFERENCES maintenance_schedule(schedule_id)
    ON DELETE CASCADE,

  engineer_id INT
    REFERENCES employees(employee_id),

  vendor_id INT
    REFERENCES vendor_master(vendor_id),

  assignment_date DATE DEFAULT CURRENT_DATE,
  planned_visit_date DATE NOT NULL,

  remarks VARCHAR(255),

  assignment_status VARCHAR(20)
    DEFAULT 'Assigned'
    CHECK (assignment_status IN ('Assigned', 'Completed', 'Reassigned')),

  is_active BOOLEAN DEFAULT TRUE,

  created_at TIMESTAMP DEFAULT NOW(),
  created_by INT,
  updated_at TIMESTAMP,
  updated_by INT,

  CHECK (
    (engineer_id IS NOT NULL AND vendor_id IS NULL)
    OR
    (engineer_id IS NULL AND vendor_id IS NOT NULL)
  )
);
`);

    //lab test reseult entry table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS lab_test_result_entry (
    result_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    test_order_id INTEGER NOT NULL REFERENCES investigation_orders(order_id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES master_lab_tests(test_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER  REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
    visit_id VARCHAR(50)  REFERENCES opd_visits(visit_id) ON DELETE CASCADE,
    umr_no VARCHAR(50) NOT NULL,
    result_data JSONB,
    ranges_data JSONB,
    result_url TEXT,
    qr_code_url TEXT,
    result_entered_by INTEGER REFERENCES employees(employee_id),
    result_entry_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,
    is_interpretation_done BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);

    // lab result interpretation table
    await pool.query(` 
CREATE TABLE IF NOT EXISTS lab_result_interpretation (
    interpretation_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    result_id INTEGER NOT NULL REFERENCES lab_test_result_entry(result_id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES master_lab_tests(test_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    visit_id VARCHAR(50) REFERENCES opd_visits(visit_id) ON DELETE CASCADE,
    umr_no VARCHAR(50) NOT NULL,
    interpretation_data JSONB,
    interpretation_entered_by INTEGER REFERENCES employees(employee_id),
    interpretation_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT,
    status VARCHAR(20) DEFAULT 'Interpreted',
    rejection_reason TEXT,
    verified_by INTEGER REFERENCES employees(employee_id),
    verification_date TIMESTAMPTZ,
    verification_remarks TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    verfication_authority_signature TEXT,
    verification_authority_signature TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);  `);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS maintenance_log (
  maintenance_log_id SERIAL PRIMARY KEY, 
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  asset_id INT NOT NULL
    REFERENCES asset_master(asset_id),

  schedule_id INT NOT NULL
    REFERENCES maintenance_schedule(schedule_id),

  assignment_id INT
    REFERENCES maintenance_engineer_assignment(assignment_id),

  engineer_id INT NOT NULL
    REFERENCES employees(employee_id),

  pm_date DATE DEFAULT CURRENT_DATE,
  start_time TIMESTAMP DEFAULT NOW(),
  end_time TIMESTAMP,

  pm_status VARCHAR(20)
    CHECK (pm_status IN ('In-Progress','Completed','Partial','Skipped'))
    DEFAULT 'In-Progress',

  remarks TEXT,

  created_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),

  updated_by INT,
  updated_at TIMESTAMP DEFAULT NOW()
);
`);



    //emergency registration table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS emergency_registrations (
    emergency_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    temp_patent_name VARCHAR(200),
    gender VARCHAR(20),
    age INT,
    arrival_datetime TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    arrival_mode VARCHAR(100),
    emergency_type VARCHAR(100),
    brought_by VARCHAR(200),
    status VARCHAR(50) DEFAULT 'Active',
    vitals_status BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by INTEGER REFERENCES employees(employee_id)
);
`);

    //emergency vital signs table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS emergency_vital_signs (
    vital_id SERIAL PRIMARY KEY,
    emergency_id INTEGER NOT NULL REFERENCES emergency_registrations(emergency_id) ON DELETE CASCADE,
    vital_sign JSONB,
    remarks TEXT,
    recorded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    decision_status VARCHAR(50) DEFAULT 'Pending',
    recorded_by INTEGER REFERENCES employees(employee_id)
);
`);

    await pool.query(`
CREATE TABLE IF NOT EXISTS breakdown_register (
    breakdown_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    complaint_no VARCHAR(30)  NOT NULL,
    asset_id INT NOT NULL REFERENCES asset_master(asset_id),
    breakdown_type VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'Medium',
    complaint_description TEXT,
    reported_by INT,
    status VARCHAR(20) NOT NULL DEFAULT 'Open'
        CHECK (status IN ('Open','Assigned','In Progress','Closed','Escalated')),
    reported_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_breakdown_priority
        CHECK (priority IN ('Low','Medium','High','Critical'))
);
`);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS breakdown_actions (
        action_id SERIAL PRIMARY KEY,
        breakdown_id INT NOT NULL
            REFERENCES breakdown_register(breakdown_id)
            ON DELETE CASCADE,
            hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        assignment_type VARCHAR(20) NOT NULL
            CHECK (assignment_type IN ('Internal','Vendor')),
        assigned_to INT,
        assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        diagnosis TEXT,
        action_taken TEXT,
        repair_type VARCHAR(30),
        closure_date TIMESTAMP,
        remarks TEXT,
        created_by INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_by INT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS asset_downtime_log (
        downtime_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        asset_id INT NOT NULL
            REFERENCES asset_master(asset_id),
        breakdown_id INT NOT NULL
            REFERENCES breakdown_register(breakdown_id)
            ON DELETE CASCADE,
        downtime_start TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        downtime_end TIMESTAMP,
        total_downtime_hours NUMERIC(10,2),
        created_by INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_by INT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    `);

    //emergency emergency clinical decision table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS emergency_clinical_decisions (
    decision_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    emergency_id INTEGER NOT NULL REFERENCES emergency_registrations(emergency_id) ON DELETE CASCADE,
    presenting_complaint TEXT,
    clinical_findings TEXT,
    investigations JSONB,
    decision_type VARCHAR(100), -- Admitted / Discharged / Referred
    decision_reason TEXT,
    remarks TEXT,
    is_admitted BOOLEAN DEFAULT FALSE,
    decision_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    decided_by INTEGER REFERENCES employees(employee_id)
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS calibration_log (
    calibration_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id INT NOT NULL
        REFERENCES asset_master(asset_id),

    calibration_date DATE NOT NULL,

    next_calibration_date DATE NOT NULL,

    calibration_type VARCHAR(20) NOT NULL
        CHECK (calibration_type IN ('Internal','External')),

    performed_by_type VARCHAR(20) NOT NULL
        CHECK (performed_by_type IN ('Engineer','Vendor')),

    performed_by_id INT NOT NULL,

    calibration_result VARCHAR(10) NOT NULL
        CHECK (calibration_result IN ('Pass','Fail')),

    remarks TEXT,

    status VARCHAR(20) NOT NULL DEFAULT 'Completed',

    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS calibration_certificate (
    certificate_id SERIAL PRIMARY KEY,

    calibration_id INT NOT NULL
        REFERENCES calibration_log(calibration_id)
        ON DELETE CASCADE,
    Hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_type VARCHAR(20),

    uploaded_by INT NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS asset_status_history (
    history_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id INT NOT NULL
        REFERENCES asset_master(asset_id),

    old_status VARCHAR(30),
    new_status VARCHAR(30),

    reason VARCHAR(100),

    reference_type VARCHAR(30), -- Calibration / Breakdown / AMC
    reference_id INT,

    changed_by INT NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS asset_movement (
    movement_id SERIAL PRIMARY KEY,

    asset_id INT NOT NULL
        REFERENCES asset_master(asset_id)
        ON DELETE CASCADE,
    
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,    

    to_building_id INT NOT NULL
        REFERENCES buildings(building_id),

    to_floor_id INT
        REFERENCES floors(floor_id),

    to_ward_id INT
        REFERENCES wards(ward_id),

    to_room_id INT
        REFERENCES rooms(room_id),

    to_location_level VARCHAR(20) NOT NULL
        CHECK (to_location_level IN ('BUILDING', 'FLOOR', 'WARD', 'ROOM')),

    movement_type VARCHAR(20) NOT NULL
        CHECK (movement_type IN ('TEMPORARY', 'PERMANENT')),

    reason VARCHAR(150),

    moved_on TIMESTAMP DEFAULT NOW(),

    moved_by INT,

    remarks TEXT
);
`);


    await pool.query(`
CREATE TABLE IF NOT EXISTS asset_verification_log(
      verification_id SERIAL PRIMARY KEY,

      asset_id INT NOT NULL
        REFERENCES asset_master(asset_id)
        ON DELETE CASCADE,
      
      hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,

      movement_id INT
        REFERENCES asset_movement(movement_id)
        ON DELETE SET NULL,

      assigned_building_id INT
        REFERENCES buildings(building_id),

      assigned_floor_id INT
        REFERENCES floors(floor_id),

      assigned_ward_id INT
        REFERENCES wards(ward_id),

      assigned_room_id INT
        REFERENCES rooms(room_id),

      assigned_location_level VARCHAR(20)
        CHECK(assigned_location_level IN('BUILDING', 'FLOOR', 'WARD', 'ROOM')),

      scanned_building_id INT
        REFERENCES buildings(building_id),

      scanned_floor_id INT
        REFERENCES floors(floor_id),

      scanned_ward_id INT
        REFERENCES wards(ward_id),

      scanned_room_id INT
        REFERENCES rooms(room_id),

      scanned_location_level VARCHAR(20)
        CHECK(scanned_location_level IN('BUILDING', 'FLOOR', 'WARD', 'ROOM')),

      verification_status VARCHAR(20) NOT NULL
        CHECK(verification_status IN('VERIFIED', 'MISMATCH')),

      mismatch_reason TEXT,

      remarks TEXT,

      verified_by INT
        REFERENCES employees(employee_id),

      verified_at TIMESTAMP DEFAULT NOW()
    );
`);

    //Encounter logs table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS patient_encounters(
    encounter_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    encounter_type VARCHAR(100),
    encounter_details JSONB,
    created_by INTEGER REFERENCES employees(employee_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)
`);

    //asset disposal table

    await pool.query(`
  CREATE TABLE IF NOT EXISTS asset_disposal (
    disposal_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    asset_id INT NOT NULL
        REFERENCES asset_master(asset_id),

    disposal_type VARCHAR(30) NOT NULL
        CHECK (disposal_type IN (
            'SCRAP',
            'WRITE_OFF',
            'AUCTION',
            'RETURN_TO_VENDOR',
            'DONATION'
        )),

    disposal_reason TEXT NOT NULL,

    request_date DATE NOT NULL DEFAULT CURRENT_DATE,

    proposed_disposal_date DATE,

    scrap_value NUMERIC(12,2) DEFAULT 0,

    additional_remarks TEXT,

    approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),

    requested_by INT NOT NULL
        REFERENCES employees(employee_id),

    approved_by INT
        REFERENCES employees(employee_id),

    approval_date DATE,

    approval_remarks TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);



    //therapy master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS therapy_master (
    therapy_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    therapy_code VARCHAR(50) NOT NULL,
    therapy_name VARCHAR(150) NOT NULL,

    duration_minutes INT,            -- default session duration

    is_active BOOLEAN DEFAULT TRUE,

    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP
);
`);

    //consultatation master
    await pool.query(`
        CREATE TABLE IF NOT EXISTS consultation_master (
    consultation_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    emp_id INT NOT NULL REFERENCES employees(employee_id),
    price NUMERIC(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    remark TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //consultation charge master
    await pool.query(`
      CREATE TABLE IF NOT EXISTS consultation_charge_master (
    consultation_charge_id SERIAL PRIMARY KEY,

    consultation_id INT NOT NULL
        REFERENCES consultation_master(consultation_id),

    department_id INT NOT NULL,

    experience_from INT NOT NULL,   -- years
    experience_to INT NOT NULL,     -- years

    patient_type VARCHAR(10) NOT NULL
        CHECK (patient_type IN ('OPD', 'IPD')),

    rate NUMERIC(10,2) NOT NULL,

    created_by INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT,
    updated_at TIMESTAMP
);
`);
    //scheme master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS scheme_master (
    scheme_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    scheme_name VARCHAR(150) NOT NULL,
    schemme_code VARCHAR(50) NOT NULL UNIQUE,
    scheme_type VARCHAR(50) NOT NULL,
    description TEXT,
    is_medicine_included BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);
    //patient scheme mapping table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS Patients_scheme_mapping (
  patient_scheme_id SERIAL PRIMARY KEY,
  patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
  scheme_id INT NOT NULL REFERENCES scheme_master(scheme_id) ON DELETE CASCADE,
  valid_from DATE NOT NULL,
  valid_to DATE,
  document_url TEXT,
  remarks TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by INT REFERENCES employees(employee_id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by INT REFERENCES employees(employee_id),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT unique_patient_scheme UNIQUE (patient_id, scheme_id)
);
`);

    //scheme teriff table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS scheme_tariff (
    tariff_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    scheme_id INT NOT NULL REFERENCES scheme_master(scheme_id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_item_mapping(service_id),
    tariff_price NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    created_by INT REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //scheme perecentage discount table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS scheme_percentage_discount (
  percentage_discount_id SERIAL PRIMARY KEY,
  scheme_id INT NOT NULL REFERENCES scheme_master(scheme_id) ON DELETE CASCADE,
  discount_percentage NUMERIC(5,2) NOT NULL,
  created_by INT REFERENCES employees(employee_id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //scheme group price table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS scheme_group_price (
  group_price_id SERIAL PRIMARY KEY,
  scheme_id INT NOT NULL REFERENCES scheme_master(scheme_id) ON DELETE CASCADE,
  group_name VARCHAR(100) NOT NULL,
  group_price_percentage NUMERIC(12,2) NOT NULL,
  created_by INT REFERENCES employees(employee_id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //service Consumed table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS service_consumed (
    service_consumed_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES service_item_mapping(service_id),
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    price NUMERIC(12,2) NOT NULL,
    currency VARCHAR(50),
    qty INT DEFAULT 1,
    is_paid BOOLEAN DEFAULT FALSE,
    is_billed BOOLEAN DEFAULT FALSE,
    date_consumed TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //BILLING TABLE
    await pool.query(`
  CREATE TABLE IF NOT EXISTS billing (
    billing_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    service_consumed_id INT REFERENCES service_consumed(service_consumed_id),
    total_amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    is_paid BOOLEAN DEFAULT FALSE,
    is_insurance BOOLEAN DEFAULT FALSE,
    logs JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //payments table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS payments (
    payment_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_mode VARCHAR(50),
    payment_type VARCHAR(50),
    payment_reference VARCHAR(100),
    logs JSONB,
    received_by INT REFERENCES employees(employee_id),
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT
);
`);

    //advance payment table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS advance_payments (
    advance_payment_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id),
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    payment_mode VARCHAR(50),
    payment_reference VARCHAR(100),
    is_clear BOOLEAN DEFAULT FALSE,
    received_by INT REFERENCES employees(employee_id),
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    remarks TEXT
);
`);

    await pool.query(`
      ALTER TABLE billing_invoice ADD COLUMN IF NOT EXISTS admission_id INTEGER REFERENCES admissions(admission_id);
      ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS admission_id INTEGER REFERENCES admissions(admission_id);
    `);

    //icd tables
    await pool.query(`
  CREATE TABLE IF NOT EXISTS icd_master (
    icd_id SERIAL PRIMARY KEY,
    icd_category VARCHAR(100),
    icd_code VARCHAR(20) NOT NULL UNIQUE,
    condition_name VARCHAR(255) NOT NULL
);
`);

    // Update existing lonic_code_master table structure if it exists
    await pool.query(`
  DO $$ 
  BEGIN
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'lonic_code_master') THEN
      BEGIN
        ALTER TABLE lonic_code_master ALTER COLUMN componets TYPE VARCHAR(700);
      EXCEPTION
        WHEN OTHERS THEN NULL;
      END;
      BEGIN
        ALTER TABLE lonic_code_master ALTER COLUMN property TYPE VARCHAR(500);
      EXCEPTION
        WHEN OTHERS THEN NULL;
      END;
      BEGIN
        ALTER TABLE lonic_code_master ALTER COLUMN method TYPE VARCHAR(500);
      EXCEPTION
        WHEN OTHERS THEN NULL;
      END;
      BEGIN
        ALTER TABLE lonic_code_master ALTER COLUMN class TYPE VARCHAR(500);
      EXCEPTION
        WHEN OTHERS THEN NULL;
      END;
      BEGIN
        ALTER TABLE lonic_code_master ALTER COLUMN long_name TYPE VARCHAR(1200);
      EXCEPTION
        WHEN OTHERS THEN NULL;
      END;
    END IF;
  END $$;
`);

    // Create indexes for lonic_code_master for better query performance
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_lonic_code ON lonic_code_master(code);
      CREATE INDEX IF NOT EXISTS idx_lonic_class ON lonic_code_master(class);
      CREATE INDEX IF NOT EXISTS idx_lonic_componets ON lonic_code_master USING gin(to_tsvector('english', componets));
      CREATE INDEX IF NOT EXISTS idx_lonic_long_name ON lonic_code_master USING gin(to_tsvector('english', long_name));
    `);

    //sidebar_sections for tab_master(for accordion UI)
    await pool.query(`
        CREATE TABLE IF NOT EXISTS sidebar_sections (
          section_id SERIAL PRIMARY KEY,
          section_name VARCHAR(100) NOT NULL UNIQUE,
          section_code VARCHAR(30) NOT NULL UNIQUE,
          display_order INT NOT NULL
      );
        `);

    //inserting into sidebar_sections(same for all hospitals)
    await pool.query(`
      INSERT INTO sidebar_sections (section_name, section_code, display_order)
    VALUES
    ('Dashboard', 'DASHBOARD', 1),
    ('Patients', 'PATIENTS', 2),
    ('Appointments', 'APPOINTMENTS', 3),
    ('HR Module', 'HR', 4),
    ('OPD Management', 'OPD', 5),
    ('IPD Management', 'IPD', 6),
    ('Inventory, Purchase & Stores', 'INVENTORY', 7),
    ('Biomedical Equipment & Asset Management', 'BIOMEDICAL', 8),
    ('Master Data', 'MASTER', 9),
    ('Hospital Room & Patient Flow', 'ROOMS', 10),
    ('Dietary & Kitchen Management', 'KITCHEN', 11),
    ('Blood Bank Management', 'BLOODBANK', 12),
    ('Pharmacy Management', 'PHARMACY', 13),
    ('Lab Management', 'LAB', 14),
    ('Radiology', 'RADIOLOGY', 15),
    ('Emergency Care', 'EMERGENCY', 16),
    ('EMR', 'EMR', 17),
    ('Items Master', 'ITEMS', 18),
    ('Services', 'SERVICES', 19),
    ('Billing', 'BILLING', 20),
    ('Schemes Management', 'SCHEMES', 21),
    ('Speciality Departments', 'SPECIALITY', 22),
    ('Insurance Management', 'INSURANCE', 23),
    ('Tasks Management', 'TASKS', 24),
    ('CSSD', 'CSSD', 25),
    ('Procedures', 'PROCEDURES', 26),
    ('Waste Management', 'WASTE', 27),
    ('Complaint Management', 'COMPLAINTS', 28),
    ('Feedback', 'FEEDBACK', 29),
    ('Doctor Shifts', 'DOCTOR_SHIFTS', 30)
    ON CONFLICT (section_code)
    DO NOTHING
      `);

    //tab master  table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS tab_master (
    tab_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    section_id INT REFERENCES sidebar_sections(section_id),
    tab_name VARCHAR(100) NOT NULL,
    tab_code VARCHAR(50) UNIQUE NOT NULL,
    tab_routes TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  ALTER TABLE tab_master DROP CONSTRAINT IF EXISTS tab_master_tab_name_key;
    `);

    //tab access table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS tab_access (
    access_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    tab_id INT NOT NULL REFERENCES tab_master(tab_id) ON DELETE CASCADE,
    emp_id INT NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    tab_code VARCHAR(50) NOT NULL,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

  -- Role-based Tab Access table for proper RBAC
  CREATE TABLE IF NOT EXISTS role_tab_access (
    role_access_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    role_name VARCHAR(100) NOT NULL,
    tab_id INT NOT NULL REFERENCES tab_master(tab_id) ON DELETE CASCADE,
    tab_code VARCHAR(50) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (hospital_id, role_name, tab_code)
  );
`);

    // Insurance Master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS insurance_company_master (
    insurance_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    company_name VARCHAR(150) NOT NULL UNIQUE,
    email VARCHAR(100) UNIQUE,
    contact_number VARCHAR(20),
    address TEXT,
    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
    created_by INT,

    updated_at TIMESTAMP,
    updated_by INT
);
`);
    // Insurance Plan Master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS insurance_plan_master (
    plan_id SERIAL PRIMARY KEY,

    insurance_id INT NOT NULL
        REFERENCES insurance_company_master(insurance_id) ON DELETE CASCADE,

    plan_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,

    updated_at TIMESTAMP,
    updated_by INT,

    UNIQUE (insurance_id, plan_name)
);
`);

    await pool.query(`
  CREATE TABLE IF NOT EXISTS insurance_plan_policy_rules (
    rule_id SERIAL PRIMARY KEY,

    plan_id INT NOT NULL
        REFERENCES insurance_plan_master(plan_id) ON DELETE CASCADE,

    co_pay_percent NUMERIC(5,2),       
    room_rent_limit NUMERIC(10,2),     
    icu_limit NUMERIC(10,2),          

    created_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
    created_by INT,

    updated_at TIMESTAMP ,
    updated_by INT,

    UNIQUE (plan_id)
);
`);
    // Insurance Plan Procedure Limits table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS insurance_plan_procedure_limits (
    sublimit_id SERIAL PRIMARY KEY,

    plan_id INT NOT NULL
        REFERENCES insurance_plan_master(plan_id) ON DELETE CASCADE,

    procedure_name VARCHAR(150) NOT NULL,
    max_limit NUMERIC(12,2) NOT NULL,

    created_at TIMESTAMP  DEFAULT CURRENT_TIMESTAMP,
    created_by INT,

    updated_at TIMESTAMP ,
    updated_by INT,

    UNIQUE (plan_id, procedure_name)
);
`);

    // Patient Insurance Policy table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS patient_insurance_policy (
    patient_insurance_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL,

    insurance_id INT NOT NULL,
    plan_id INT NOT NULL,

    policy_number VARCHAR(100) NOT NULL,
    policy_holder_name VARCHAR(150),

    policy_type VARCHAR(20)
        CHECK (policy_type IN ('CASHLESS','REIMBURSEMENT')),

    sum_insured NUMERIC(12,2) NOT NULL,
    declared_balance NUMERIC(12,2),

    policy_start_date DATE NOT NULL,
    policy_end_date DATE NOT NULL,

    tpa_name VARCHAR(150),
    tpa_contact_person VARCHAR(100),
    tpa_email VARCHAR(100),
    tpa_phone_number VARCHAR(20),
    

    verification_status VARCHAR(30)
        CHECK (verification_status IN ('PENDING','VERIFIED','REJECTED'))
        DEFAULT 'PENDING',

    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,

    updated_at TIMESTAMP,
    updated_by INT,

    UNIQUE (patient_id, insurance_id, plan_id)
);
`);

    // Patient Insurance Document table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS patient_insurance_document (
    document_id SERIAL PRIMARY KEY,
    patient_insurance_id INT NOT NULL REFERENCES patient_insurance_policy(patient_insurance_id) ON DELETE CASCADE,

    document_type VARCHAR(255),
    document_path TEXT,

    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // Pre-authorization Master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preauth_master (
    preauth_id              BIGSERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id              BIGINT NOT NULL,
    admission_id            VARCHAR NOT NULL,

    insurance_id            BIGINT NOT NULL,
    plan_id                 BIGINT NOT NULL,

    handled_by_type         VARCHAR(20) NOT NULL,
    -- TPA / INSURANCE / EMAIL

    handler_name            VARCHAR(100),          
    -- TPA name or Insurance name

    diagnosis               TEXT NOT NULL,
    proposed_treatment      TEXT NOT NULL,

    estimated_amount        NUMERIC(12,2) NOT NULL,

    status                  VARCHAR(30) NOT NULL,  
    -- DRAFT / SUBMITTED / QUERY / APPROVED / REJECTED / CANCELLED

    created_by              INT NOT NULL,
    created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP ,
    updated_by              INT NOT NULL
);
`);

    // Pre-authorization Status Log table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preauth_status_log (
    log_id          BIGSERIAL PRIMARY KEY,
    preauth_id      BIGINT REFERENCES preauth_master(preauth_id) ON DELETE CASCADE,

    old_status      VARCHAR(30),
    new_status      VARCHAR(30),
    remarks         TEXT,

    changed_by      BIGINT,
    changed_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // Pre-authorization Documents table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preauth_documents (
    document_id     BIGSERIAL PRIMARY KEY,
    preauth_id      BIGINT REFERENCES preauth_master(preauth_id) ON DELETE CASCADE,

    document_type   VARCHAR(50),
    document_path   TEXT NOT NULL,

    uploaded_by     BIGINT,
    uploaded_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // Pre-authorization Query table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preauth_query (
    query_id        BIGSERIAL PRIMARY KEY,
    preauth_id      BIGINT REFERENCES preauth_master(preauth_id) ON DELETE CASCADE,

    query_text      TEXT NOT NULL,
    response_text   TEXT,

    status          VARCHAR(20) NOT NULL,
    -- OPEN / CLOSED

    created_at      TIMESTAMP DEFAULT NOW(),
    responded_at    TIMESTAMP
);
`);

    // Pre-authorization Approval table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS preauth_approval (
    approval_id             BIGSERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    preauth_id              BIGINT REFERENCES preauth_master(preauth_id) ON DELETE CASCADE,

    approved_amount         NUMERIC(12,2) NOT NULL,
    approval_reference_no   VARCHAR(100) NOT NULL,

    approval_date           DATE NOT NULL,
    validity_end_date       DATE,

    remarks                 TEXT,
    created_at              TIMESTAMP DEFAULT NOW()
);
`);

    // Pre-authorization Enhancement table  
    await pool.query(`
  CREATE TABLE IF NOT EXISTS   preauth_enhancement (
    enhancement_id          BIGSERIAL PRIMARY KEY,
    preauth_id              BIGINT REFERENCES preauth_master(preauth_id) ON DELETE CASCADE,

    requested_amount        NUMERIC(12,2) NOT NULL,
    approved_amount         NUMERIC(12,2),

    approval_reference_no   VARCHAR(100),

    status                  VARCHAR(30) NOT NULL,
    -- SUBMITTED / APPROVED / REJECTED

    reason                  TEXT,

    created_by              BIGINT,
    created_at              TIMESTAMP DEFAULT NOW()
);
`);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS claim_tracking (
    claim_id BIGSERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    admission_id BIGINT NOT NULL,
    patient_id BIGINT NOT NULL,
    preauth_id BIGINT,

    insurance_id BIGINT,
    tpa_name VARCHAR(100),

    claim_reference_no VARCHAR(100),

    -- Billing / Claim
    total_bill_amount NUMERIC(12,2) DEFAULT 0,
    claimed_amount NUMERIC(12,2) DEFAULT 0,

    -- Insurance Decision
    approved_amount NUMERIC(12,2) DEFAULT 0,
    deduction_amount NUMERIC(12,2) DEFAULT 0,

    -- Settlement Tracking
    payment_received_amount NUMERIC(12,2) DEFAULT 0,
    payment_reference_no VARCHAR(100),
    payment_date DATE,
    tds_amount NUMERIC(12,2) DEFAULT 0,

    status VARCHAR(30) DEFAULT 'SUBMITTED',

    remarks TEXT,

    created_at TIMESTAMP DEFAULT NOW(),
    created_by INT,
    updated_at TIMESTAMP DEFAULT NOW(),
    updated_by INT,

    CHECK (claimed_amount >= 0),
    CHECK (approved_amount >= 0),
    CHECK (deduction_amount >= 0),
    CHECK (approved_amount <= claimed_amount)
    );
`);

    //Accounts Table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS accounts (
    account_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    payment_id INT NOT NULL REFERENCES payments(payment_id) ON DELETE CASCADE,
    transaction_type VARCHAR(20) NOT NULL, -- CREDIT / DEBIT
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'INR',
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id) ON DELETE CASCADE
);
`);

    // task tickets  table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS task_tickets (
    ticket_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    ticket_type VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    priority VARCHAR(20) NOT NULL DEFAULT 'S1',
    assigned_role VARCHAR(50),
    no_of_stages INTEGER DEFAULT 0,
    assigned_to INT REFERENCES employees(employee_id),
    created_by INT REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_role BOOLEAN DEFAULT FALSE, 
    logs JSONB,
    updated_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //ticket stages table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS ticket_stages (
    stage_id SERIAL PRIMARY KEY,
    ticket_id INT NOT NULL REFERENCES task_tickets(ticket_id) ON DELETE CASCADE,
    stage_name VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL,
    stage_time TIMESTAMP,
    remarks TEXT,
    changed_by INT REFERENCES employees(employee_id),
    logs JSONB,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // CSSD Module tables
    await pool.query(`
  CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
`);
    // Instruments table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS instruments (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(50),
    is_set BOOLEAN DEFAULT FALSE,
    set_composition_count INT DEFAULT 1,
    shelf_life_days INT DEFAULT 180,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    // Sterilizers table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS sterilizers (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    method VARCHAR(50) NOT NULL CHECK (method IN ('Autoclave', 'ETO', 'Dry Heat', 'Plasma')),
    location_id INT NOT NULL REFERENCES work_locations(location_id),
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    //     await pool.query(`
    // CREATE SEQUENCE IF NOT EXISTS receipt_seq START 1;
    // `);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS receipt_sequence (
    hospital_id INTEGER PRIMARY KEY
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    // Receipts table
    await pool.query(`
CREATE TABLE IF NOT EXISTS cssd_receipts (
    id SERIAL PRIMARY KEY,

    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    receipt_no VARCHAR(50) NOT NULL,

    department_id INT
        REFERENCES departments(dept_id)
        ON UPDATE CASCADE,

    received_by INT
        REFERENCES employees(employee_id),

    notes TEXT,

    received_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
`);


    // Receipt items table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_receipt_items (
    id SERIAL PRIMARY KEY,
    receipt_id INT REFERENCES cssd_receipts(id) ON DELETE CASCADE,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    instrument_id INT REFERENCES instruments(id),
    barcode_rfid VARCHAR(100),
    quantity INT NOT NULL DEFAULT 1,
    condition VARCHAR(20) NOT NULL CHECK (condition IN ('Soiled', 'Damaged', 'Good')),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);

    //     await pool.query(`
    //   CREATE SEQUENCE IF NOT EXISTS inspection_seq START 1;
    // `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS inspection_sequence (
    hospital_id INTEGER PRIMARY KEY REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);

    // Inspections table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_inspections (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    inspection_no VARCHAR(50)  NOT NULL,
    receipt_item_id INT REFERENCES cssd_receipt_items(id),
    instrument_id INT REFERENCES instruments(id),
    is_set_complete BOOLEAN DEFAULT TRUE,
    is_damaged BOOLEAN DEFAULT FALSE,
    chemical_indicator_placed BOOLEAN DEFAULT FALSE,
    package_label VARCHAR(100),
    packaged_by VARCHAR(100) NOT NULL,
    damage_notes TEXT,
    packaged_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    //     await pool.query(`
    // CREATE SEQUENCE IF NOT EXISTS batch_seq START 1;
    // `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS batch_sequence (
    hospital_id INTEGER PRIMARY KEY
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    // Batches table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_batches (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    batch_no VARCHAR(50)  NOT NULL,
    sterilizer_id INT REFERENCES sterilizers(id),
    method VARCHAR(50) NOT NULL CHECK (method IN ('Autoclave', 'ETO', 'Dry Heat', 'Plasma')),
    temperature_celsius NUMERIC(5,1),
    pressure_kpa NUMERIC(7,1),
    duration_minutes INT,
    cycle_start TIMESTAMP,
    cycle_end TIMESTAMP,
    cycle_result VARCHAR(10) CHECK (cycle_result IN ('Pass', 'Fail', 'Pending')),
    operated_by VARCHAR(100) NOT NULL,
    notes TEXT,
    status VARCHAR(20) DEFAULT 'In Progress' CHECK (status IN ('In Progress', 'Completed', 'Failed', 'Recalled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    // Batch packages table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_batch_packages (
    id SERIAL PRIMARY KEY,
    batch_id INT REFERENCES cssd_batches(id) ON DELETE CASCADE,
    inspection_id INT REFERENCES cssd_inspections(id),
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    package_label VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    //     await pool.query(`
    // CREATE SEQUENCE IF NOT EXISTS indicator_seq START 1;
    // `);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS indicator_sequence (
    hospital_id INTEGER PRIMARY KEY
    REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    // Indicator tests table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_indicator_tests (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    test_no VARCHAR(50)  NOT NULL,
    batch_id INT REFERENCES cssd_batches(id),
    indicator_type VARCHAR(30) NOT NULL CHECK (indicator_type IN ('Biological', 'Chemical', 'Bowie-Dick')),
    indicator_brand VARCHAR(100),
    lot_no VARCHAR(100),
    result VARCHAR(10) CHECK (result IN ('Pass', 'Fail', 'Pending')),
    incubation_hours INT,
    tested_by VARCHAR(100) NOT NULL,
    tested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    //     await pool.query(`
    //   CREATE SEQUENCE IF NOT EXISTS sterile_lot_seq START 1;
    // `);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS sterile_lot_sequence (
    hospital_id INTEGER PRIMARY KEY
    REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    // Sterile Inventory
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_sterile_inventory (
    id SERIAL PRIMARY KEY,
    sterile_lot_no VARCHAR(50)  NOT NULL,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    batch_id INT REFERENCES cssd_batches(id),
    instrument_id INT REFERENCES instruments(id),
    qty_sterilized INT NOT NULL DEFAULT 0,
    qty_available INT NOT NULL DEFAULT 0,
    sterilized_on DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE,
    storage_location VARCHAR(100),
    status VARCHAR(20) DEFAULT 'In Stock' CHECK (status IN ('In Stock', 'Issued', 'Expired', 'Recalled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`);
    //     await pool.query(`
    //   CREATE SEQUENCE IF NOT EXISTS issue_seq START 1;
    // `);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS issue_sequence (
    hospital_id INTEGER PRIMARY KEY REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_issues (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    issue_no VARCHAR(50)  NOT NULL,
    department_id INT REFERENCES departments(dept_id) ON UPDATE CASCADE,
    sterile_lot_id INT REFERENCES cssd_sterile_inventory(id),
    instrument_id INT REFERENCES instruments(id),
    qty_issued INT NOT NULL,
    issued_by VARCHAR(100) NOT NULL,
    issued_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    acknowledged_by VARCHAR(100),
    acknowledged_at TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) DEFAULT 'Issued' CHECK (status IN ('Issued', 'Cancelled', 'Returned'))
);`);
    //     await pool.query(`
    //   CREATE SEQUENCE IF NOT EXISTS recall_seq START 1;
    // `);
    await pool.query(`
  CREATE TABLE IF NOT EXISTS recall_sequence (
    hospital_id INTEGER PRIMARY KEY REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    last_number INTEGER NOT NULL DEFAULT 0
);
`);
    // Recalls table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_recalls (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    recall_no VARCHAR(50)  NOT NULL,
    batch_id INT REFERENCES cssd_batches(id),
    recall_reason TEXT NOT NULL,
    items_recalled INT DEFAULT 0,
    depts_notified TEXT,
    initiated_by VARCHAR(100) NOT NULL,
    initiated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP,
    resolution_notes TEXT,
    status VARCHAR(20) DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);
    // Audit logs table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS cssd_audit_logs (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    action_type VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id INT,
    entity_ref VARCHAR(100),
    performed_by VARCHAR(100),
    details JSONB,
    performed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);
    // Backfill hospital_id for older CSSD tables before creating indexes.
    for (const tableName of [
      "cssd_receipts",
      "cssd_inspections",
      "cssd_batches",
      "cssd_batch_packages",
      "cssd_indicator_tests",
      "cssd_sterile_inventory",
      "cssd_issues",
      "cssd_recalls",
      "cssd_audit_logs",
    ]) {
      await pool.query(`ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE CASCADE`);
    }

    // Create indexes for CSSD tables
    await pool.query(`
CREATE INDEX IF NOT EXISTS idx_batch_packages_batch ON cssd_batch_packages(batch_id);
CREATE INDEX IF NOT EXISTS idx_indicator_tests_batch ON cssd_indicator_tests(batch_id);
CREATE INDEX IF NOT EXISTS idx_sterile_inventory_batch ON cssd_sterile_inventory(batch_id);
CREATE INDEX IF NOT EXISTS idx_sterile_inventory_status ON cssd_sterile_inventory(status);
CREATE INDEX IF NOT EXISTS idx_issues_department ON cssd_issues(department_id);
CREATE INDEX IF NOT EXISTS idx_issues_sterile_lot ON cssd_issues(sterile_lot_id);
CREATE INDEX IF NOT EXISTS idx_recalls_batch ON cssd_recalls(batch_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON cssd_audit_logs(entity_type, entity_id);
`);

    //emr documents table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS emr_documents (
  doc_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
  doc_type VARCHAR(100),
  doc_Url TEXT,
  docs_content JSONB,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  uploaded_by INT REFERENCES employees(employee_id) ON DELETE SET NULL
);`
    );

    // radiology master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS radiology_master (
    radiology_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES service_item_mapping(service_id) NOT NULL,
    modality VARCHAR(50) NOT NULL,
    radiology_name VARCHAR(150) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_by INT REFERENCES employees(employee_id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    //radiology orders table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS radiology_orders (
    order_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    radiology_id INT NOT NULL REFERENCES radiology_master(radiology_id),
    invoice_id INT REFERENCES billing_invoice(id),
    order_status VARCHAR(20) DEFAULT 'ORDERED' CHECK (order_status IN ('ORDERED', 'IN PROGRESS', 'COMPLETED', 'CANCELLED')),
    notes TEXT,
    ordered_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id),
    created_by INT REFERENCES employees(employee_id)
); 
`);

    await pool.query(`ALTER TABLE radiology_orders ADD COLUMN IF NOT EXISTS invoice_id INT REFERENCES billing_invoice(id);`);

    //radiology files table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS radiology_files (
    file_id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES radiology_orders(order_id) ON DELETE CASCADE,
    modality VARCHAR(50),
    study_date TIMESTAMP,
    study_instance_uid VARCHAR(100),
    orthanc_study_id VARCHAR(100),
    orthnanc_instance_id VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Created',
    is_approved BOOLEAN DEFAULT FALSE,
    is_rejected BOOLEAN DEFAULT FALSE,
    rejection_reason TEXT,
    interpretation_report TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id)
);
ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;
ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS is_rejected BOOLEAN DEFAULT FALSE;
ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS interpretation_report TEXT;
`);

// radiology interpretation 
await pool.query(`
CREATE TABLE IF NOT EXISTS radiology_interpretation (
    interpretation_id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES radiology_orders(order_id) ON DELETE CASCADE,
    file_id INT REFERENCES radiology_files(file_id),
    interpretation JSONB,
    status VARCHAR(50) DEFAULT 'Created',
    emp_sign TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id)
);
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS hospital_id INT REFERENCES hospital_info(hospital_id);
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS verified_by INT REFERENCES employees(employee_id);
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP;
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS issued_by INT REFERENCES employees(employee_id);
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS issued_at TIMESTAMP;
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS updated_by INT REFERENCES employees(employee_id);
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS remarks TEXT;
ALTER TABLE radiology_interpretation ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
`);

    // Procedure Module tables
    // Procedure Master
    await pool.query(`
  CREATE TABLE IF NOT EXISTS procedure_master (
    id           SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    name         VARCHAR(150) NOT NULL UNIQUE,
    duration     INT NOT NULL DEFAULT 60,       -- minutes
    department_id INT REFERENCES departments(dept_id),
    description  TEXT,
    is_active    BOOLEAN DEFAULT TRUE,
    created_at   TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);

    // Procedure Orders
    await pool.query(`
  CREATE TABLE IF NOT EXISTS procedure_orders (
    id                  SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    order_no            VARCHAR(50) UNIQUE NOT NULL,
    patient_id          INT NOT NULL REFERENCES patients(patient_id),
    doctor_id           INT NOT NULL REFERENCES employees(employee_id),
    procedure_id        INT NOT NULL REFERENCES procedure_master(id),
    total_sessions      INT NOT NULL DEFAULT 1,
    completed_sessions  INT NOT NULL DEFAULT 0,
    status              VARCHAR(20) DEFAULT 'Active'
                          CHECK (status IN ('Active','Completed','Cancelled','On Hold')),
    priority            VARCHAR(20) DEFAULT 'Routine'
                          CHECK (priority IN ('Routine','Urgent','Emergency')),
    notes               TEXT,
    prescribed_at       TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_at          TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);
    // Procedure Sessions 
    await pool.query(`
  CREATE TABLE IF NOT EXISTS procedure_sessions (
    id               SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    session_no       VARCHAR(50) UNIQUE NOT NULL,
    order_id         INT NOT NULL REFERENCES procedure_orders(id) ON DELETE CASCADE,
    session_number   INT NOT NULL,               -- 1 of 10, 2 of 10 ...
    scheduled_time   TIMESTAMPTZ,
    start_time       TIMESTAMPTZ,
    end_time         TIMESTAMPTZ,
    status           VARCHAR(20) DEFAULT 'Scheduled'
                       CHECK (status IN ('Scheduled','In Progress','Completed','Cancelled','No Show')),
    staff_id         INT REFERENCES employees(employee_id),                        
    equipment_id     INT REFERENCES asset_master(asset_id),
    notes            TEXT,
    report_url       VARCHAR(500),
    created_at       TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMPTZ
);`);

    // Procedure Session Results
    await pool.query(`
  CREATE TABLE IF NOT EXISTS procedure_session_results (
    id               SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    session_id       INT NOT NULL REFERENCES procedure_sessions(id) ON DELETE CASCADE,
    blood_pressure   VARCHAR(20),               
    pulse_rate       INT,
    temperature      NUMERIC(4,1),
    spo2             INT,
    weight           NUMERIC(5,2),
    observations     TEXT,
    complications    TEXT,
    follow_up_needed BOOLEAN DEFAULT FALSE,
    recorded_by      INT REFERENCES employees(employee_id),
    recorded_at      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);`);

    //surgery Catergory Master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_category_master (
    category_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //surgery master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_master (
    surgery_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    category_id INT REFERENCES surgery_category_master(category_id),
    surgery_name VARCHAR(150) NOT NULL,
    description TEXT,
    risk_level VARCHAR(20) CHECK (risk_level IN ('Low', 'Medium', 'High')),
    surgery_type VARCHAR(50) CHECK (surgery_type IN ('Minor', 'Major')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    // surgery orders table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_orders (
    order_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casesheet_id INT REFERENCES casesheets(casesheet_id),
    surgery_id INT NOT NULL REFERENCES surgery_master(surgery_id),
    priority VARCHAR(20) CHECK (priority IN ('Routine', 'Urgent', 'Emergency')) DEFAULT 'Routine',
    status VARCHAR(20) CHECK (status IN ('Scheduled','Fitness Clearance','Pre-Surgery Clearance','OT-Scheduled','In-Progress','Completed', 'Cancelled', 'No Show','Rescheduled')) DEFAULT 'Scheduled',
    notes TEXT,
    complexity_level VARCHAR(20) CHECK (complexity_level IN ('Low', 'Medium', 'High')),
    is_admission_required BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //fitness clearance master table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS fitness_clearance_master (
    clearance_id SERIAL PRIMARY KEY,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    casheet_id INT REFERENCES casesheets(casesheet_id),
    surgery_id INT REFERENCES surgery_master(surgery_id),
    surgery_order_id INT REFERENCES surgery_orders(order_id),
    height_cm NUMERIC(5,2),
    weight_kg NUMERIC(5,2),
    bmi NUMERIC(4,1), 
    blood_pressure VARCHAR(20),
    heart_rate INT,
    respiratory_rate INT,
    temperature NUMERIC(4,1),
    spo2 INT,
    dibetic_status BOOLEAN,
    hypertension_status BOOLEAN,
    cardiac_issues BOOLEAN,
    pulmonary_issues BOOLEAN,
    renal_issues BOOLEAN,
    hepatic_issues BOOLEAN,
    other_comorbidities JSONB,
    blood_sugar_level NUMERIC(5,2),
    prevoius_surgeries JSONB,
    fitness_status VARCHAR(25) CHECK (fitness_status IN ('Fit', 'Unfit', 'Requires Optimization')) DEFAULT 'Requires Optimization',
    recommendations TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //surgery clearance table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_clearance (
    clearance_id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    clearance_type VARCHAR(20),
    ref_id INT,
    clearance_status VARCHAR(20) CHECK (clearance_status IN ('Pending', 'Cleared', 'Not Cleared')) DEFAULT 'Pending',
    remarks TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //surgery plan table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_plan (
    plan_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    surgery_id INT NOT NULL REFERENCES surgery_master(surgery_id),
    planned_surgery_date TIMESTAMP,
    estimated_duration_minutes INT,
    pre_op_instructions TEXT,
    post_op_instructions TEXT,
    complexity_level TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    // surgery schedules table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_schedule (
    schedule_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    room_id INT REFERENCES rooms(room_id),
    scheduled_start_time TIMESTAMP,
    scheduled_end_time TIMESTAMP,
    actual_start_time TIMESTAMP,
    actual_end_time TIMESTAMP,
    schedule_status VARCHAR(20) CHECK (schedule_status IN ('Scheduled', 'In Progress', 'Completed', 'Cancelled', 'Rescheduled')) DEFAULT 'Scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //surgery team table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_team ( 
    team_id SERIAL PRIMARY KEY,
    schedule_id INT NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    employee_id INT NOT NULL REFERENCES employees(employee_id),
    is_primary BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //pre-surgery vitals table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS pre_surgery_vitals (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    vitas JSONB,
    additional_observations JSONB,
    is_ot_reshedule_required BOOLEAN DEFAULT FALSE,
    reason_for_reschedule TEXT,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    recorded_by INT REFERENCES employees(employee_id)
);
`);

    // surgery execution table
    await pool.query(`
  CREATE TABLE IF NOT EXISTS surgery_execution (
    execution_id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    schedule_id INT NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
    order_id INT NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
    patient_id INT NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
    surgery_id INT NOT NULL REFERENCES surgery_master(surgery_id),
    intra_op_observations TEXT,
    outcome VARCHAR(20) CHECK (outcome IN ('Successful', 'Complicated', 'Failed')) DEFAULT 'Successful',  
    complications TEXT,
    post_op_plan TEXT,
    patient_status VARCHAR(20) CHECK (patient_status IN ('Stable', 'Critical', 'Deceased')) DEFAULT 'Stable',
    notes TEXT,
    procedure_notes TEXT,
    surgon_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT REFERENCES employees(employee_id),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_by INT REFERENCES employees(employee_id)
);
`);

    //feedback tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS feedback_jobs (
    id SERIAL PRIMARY KEY,
    hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    patient_id INTEGER NOT NULL REFERENCES patients(patient_id),
    casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id),

    scheduled_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, PROCESSING, SENT, FAILED

    attempts INT DEFAULT 0,
    last_error TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (casesheet_id)
  );
    `);

    await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_feedback_jobs_status_schedule
    ON feedback_jobs(status, scheduled_at)
  `);

    // ── Feedback Tokens ───────────────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS feedback_tokens (
        id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        casesheet_id INTEGER NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
        token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
        expiry_date TIMESTAMPTZ NOT NULL,
        is_used BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT unique_casesheet_token UNIQUE (casesheet_id)
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_feedback_tokens_token ON feedback_tokens(token);
    `);

    // ── Feedback ──────────────────────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id                   SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        patient_id           INTEGER     NOT NULL REFERENCES patients(patient_id)  ON DELETE CASCADE,
        casesheet_id         INTEGER     NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
        token_id             INTEGER     NOT NULL REFERENCES feedback_tokens(id),
        doctor_rating        SMALLINT    NOT NULL CHECK (doctor_rating        BETWEEN 1 AND 5),
        staff_rating         SMALLINT    NOT NULL CHECK (staff_rating         BETWEEN 1 AND 5),
        cleanliness_rating   SMALLINT    NOT NULL CHECK (cleanliness_rating   BETWEEN 1 AND 5),
        waiting_time_rating  SMALLINT    NOT NULL CHECK (waiting_time_rating  BETWEEN 1 AND 5),
        overall_rating       SMALLINT    NOT NULL CHECK (overall_rating        BETWEEN 1 AND 5),
        comments             TEXT,
        recommend            BOOLEAN     NOT NULL DEFAULT TRUE,
        submitted_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT unique_feedback_per_casesheet UNIQUE (casesheet_id)
      );
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_feedback_submitted_at ON feedback(submitted_at);
      CREATE INDEX IF NOT EXISTS idx_feedback_overall_rating ON feedback(overall_rating);
    `);

    // ── Message Logs ──────────────────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS message_logs (
        id          SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        patient_id  INTEGER      NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        casesheet_id INTEGER     NOT NULL REFERENCES casesheets(casesheet_id) ON DELETE CASCADE,
        mobile      VARCHAR(15)  NOT NULL,
        message     TEXT         NOT NULL,
        channel     VARCHAR(20)  NOT NULL DEFAULT 'SMS' CHECK (channel IN ('SMS','WHATSAPP')),
        status      VARCHAR(20)  NOT NULL DEFAULT 'MOCK_SENT',
        sent_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      );
    `);

    // Update existing table structure if it exists
    await pool.query(`
  DO $$ 
  BEGIN
    -- Check if table exists and alter column size
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'icd_master') THEN
      BEGIN
        ALTER TABLE icd_master ALTER COLUMN icd_category TYPE VARCHAR(100);
      EXCEPTION
        WHEN OTHERS THEN NULL; -- Ignore if already correct size
      END;
      
      -- Add unique constraint if it doesn't exist
      BEGIN
        ALTER TABLE icd_master ADD CONSTRAINT icd_master_icd_code_key UNIQUE (icd_code);
      EXCEPTION
        WHEN duplicate_table THEN NULL; -- Ignore if constraint already exists
      END;
    END IF;
  END $$;
`);

    // ─── Complaint Management Module ────────────────────────────────────────
    // Sequence for human-readable complaint numbers (CMS-YYYY-NNNNN)
    await pool.query(`CREATE SEQUENCE IF NOT EXISTS complaint_number_seq START 1`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaints (
        complaint_id     SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_number VARCHAR(30) ,
        title            VARCHAR(255) NOT NULL,
        description      TEXT         NOT NULL,
        category         VARCHAR(50)  NOT NULL DEFAULT 'GENERAL',
        priority         VARCHAR(20)  NOT NULL DEFAULT 'LOW',
        status           VARCHAR(50)  NOT NULL DEFAULT 'OPEN',
        raised_by        INTEGER      NOT NULL REFERENCES employees(employee_id),
        assigned_to      INTEGER      REFERENCES employees(employee_id),
        department_id    INTEGER      REFERENCES departments(dept_id),
        resolved_at      TIMESTAMP,
        closed_at        TIMESTAMP,
        created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
        updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Safe migration for existing installations without complaint_number column
    // await pool.query(`
    //   ALTER TABLE complaints ADD COLUMN IF NOT EXISTS complaint_number VARCHAR(30)
    // `);
    // await pool.query(`
    //   CREATE UNIQUE INDEX IF NOT EXISTS idx_complaints_number
    //     ON complaints(complaint_number) WHERE complaint_number IS NOT NULL
    // `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS housekeeping_details (
        detail_id            SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id         INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        area_type            VARCHAR(100),
        issue_type           VARCHAR(100),
        severity             VARCHAR(50),
        location_description TEXT,
        created_at           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaint_comments (
        comment_id   SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        commented_by INTEGER NOT NULL REFERENCES employees(employee_id),
        comment      TEXT    NOT NULL,
        created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaint_attachments (
        attachment_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id  INTEGER      NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        file_name     VARCHAR(255) NOT NULL,
        file_path     VARCHAR(500) NOT NULL,
        file_type     VARCHAR(100),
        uploaded_by   INTEGER      NOT NULL REFERENCES employees(employee_id),
        created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaint_logs (
        log_id       SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id INTEGER      NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        action       VARCHAR(100) NOT NULL,
        old_status   VARCHAR(50),
        new_status   VARCHAR(50),
        performed_by INTEGER REFERENCES employees(employee_id),
        notes        TEXT,
        created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaint_otp (
        otp_id       SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id INTEGER     NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        otp          VARCHAR(10) NOT NULL,
        expires_at   TIMESTAMP   NOT NULL,
        attempts     INTEGER     DEFAULT 0,
        created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(complaint_id)
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS complaint_message_logs (
        message_id      SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        complaint_id    INTEGER      NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
        message_type    VARCHAR(50)  DEFAULT 'OTP',
        recipient       VARCHAR(255),
        message_content TEXT,
        status          VARCHAR(20)  DEFAULT 'SENT',
        created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
      )
    `);
    // ─────────────────────────────────────────────────────────────────────────

    // HR Module — extend employees table
    await pool.query(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS joining_date DATE`);
    await pool.query(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS employment_type VARCHAR(20) DEFAULT 'full-time'`);
    await pool.query(`ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE`);

    // attendance — source field allows future biometric integration without schema change
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        attendance_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        employee_id   INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        date          DATE    NOT NULL,
        check_in      TIME,
        check_out     TIME,
        status        VARCHAR(20) NOT NULL DEFAULT 'Absent'
                        CHECK (status IN ('Present','Absent','Late','Half-day','On-Leave')),
        source        VARCHAR(20) DEFAULT 'manual'
                        CHECK (source IN ('manual','biometric','qr')),
        device_id     VARCHAR(100),
        notes         TEXT,
        marked_by     INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (employee_id, date)
      )
    `);

    // leave_balance
    await pool.query(`
      CREATE TABLE IF NOT EXISTS leave_balance (
        balance_id       SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        employee_id INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        sick_leave       NUMERIC(5,1) DEFAULT 12,
        earned_leave     NUMERIC(5,1) DEFAULT 15,
        optional_holiday NUMERIC(5,1) DEFAULT 2,
        year             INTEGER DEFAULT EXTRACT(YEAR FROM CURRENT_DATE),
        updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await pool.query(`ALTER TABLE leave_balance ADD COLUMN IF NOT EXISTS optional_holiday NUMERIC(5,1) DEFAULT 2`);
    await pool.query(`ALTER TABLE leave_balance DROP COLUMN IF EXISTS casual_leave`);
    await pool.query(`ALTER TABLE holidays ADD COLUMN IF NOT EXISTS holiday_type VARCHAR(20) DEFAULT 'declared'`);

    // salary_structure
    await pool.query(`
      CREATE TABLE IF NOT EXISTS salary_structure (
        structure_id   SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        employee_id    INTEGER NOT NULL UNIQUE REFERENCES employees(employee_id) ON DELETE CASCADE,
        basic          NUMERIC(12,2) NOT NULL DEFAULT 0,
        hra            NUMERIC(12,2) DEFAULT 0,
        allowances     NUMERIC(12,2) DEFAULT 0,
        deductions     NUMERIC(12,2) DEFAULT 0,
        effective_from DATE DEFAULT CURRENT_DATE,
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // payroll
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payroll (
        payroll_id   SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        employee_id  INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
        month        INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
        year         INTEGER NOT NULL,
        basic        NUMERIC(12,2) DEFAULT 0,
        hra          NUMERIC(12,2) DEFAULT 0,
        allowances   NUMERIC(12,2) DEFAULT 0,
        deductions   NUMERIC(12,2) DEFAULT 0,
        gross_salary NUMERIC(12,2) DEFAULT 0,
        net_salary   NUMERIC(12,2) DEFAULT 0,
        working_days INTEGER DEFAULT 0,
        present_days INTEGER DEFAULT 0,
        status       VARCHAR(20) DEFAULT 'pending'
                       CHECK (status IN ('pending','processed','paid')),
        generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        paid_at      TIMESTAMP,
        UNIQUE (employee_id, month, year)
      )
    `);

    // issuable items price master table 
    await pool.query(`
      CREATE TABLE IF NOT EXISTS issuable_items_price_master (
        id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
        pack_size VARCHAR(50) NOT NULL,
        price NUMERIC(12,2) NOT NULL,
        is_unit_applicable BOOLEAN DEFAULT TRUE,
        unit_price NUMERIC(12,2) NOT NULL,
        effective_from TIMESTAMP NOT NULL,
        effective_to TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by INT REFERENCES employees(employee_id)
      )
    `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_asset_code_per_hospital'
          ) THEN
              ALTER TABLE asset_master
              ADD CONSTRAINT uq_asset_code_per_hospital
              UNIQUE (hospital_id, asset_code);
          END IF;
      END $$;
      `);
    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_serial_per_hospital'
          ) THEN
              ALTER TABLE asset_master
              ADD CONSTRAINT uq_serial_per_hospital
              UNIQUE (hospital_id, serial_number);
          END IF;
      END $$;
      `);
    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_pm_frequency_per_hospital'  
          ) THEN
              ALTER TABLE maintenance_frequency_master
              ADD CONSTRAINT uq_pm_frequency_per_hospital
              UNIQUE (hospital_id, frequency_name);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_pm_schedule_per_hospital'  
          ) THEN
              ALTER TABLE maintenance_schedule
              ADD CONSTRAINT uq_pm_schedule_per_hospital
              UNIQUE (hospital_id, asset_id, frequency_id);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_assignment_per_hospital'  
          ) THEN
              ALTER TABLE maintenance_engineer_assignment
              ADD CONSTRAINT uq_assignment_per_hospital
              UNIQUE (hospital_id, schedule_id, engineer_id, vendor_id, planned_visit_date);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_pm_log_per_assignment'  
          ) THEN
              ALTER TABLE maintenance_log
              ADD CONSTRAINT uq_pm_log_per_assignment
              UNIQUE (hospital_id, assignment_id);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_complaint_per_hospital'  
          ) THEN
              ALTER TABLE breakdown_register
              ADD CONSTRAINT uq_complaint_per_hospital
              UNIQUE (hospital_id, complaint_no);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_breakdown_assignment'  
          ) THEN
              ALTER TABLE breakdown_actions
              ADD CONSTRAINT uq_breakdown_assignment
              UNIQUE (hospital_id, breakdown_id, assignment_type, assigned_to);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_calibration_per_hospital'  
          ) THEN
              ALTER TABLE calibration_log
              ADD CONSTRAINT uq_calibration_per_hospital
              UNIQUE (hospital_id, asset_id, calibration_date);
          END IF;
      END $$;
      `);

    await pool.query(`
      DO $$
      BEGIN
          IF NOT EXISTS (
              SELECT 1
              FROM pg_constraint
              WHERE conname = 'uq_uom_hospital'  
          ) THEN
              ALTER TABLE uom_master
              ADD CONSTRAINT uq_uom_hospital
              UNIQUE (hospital_id, uom_name);
          END IF;
      END $$;
      `);

    await pool.query(`
        CREATE UNIQUE INDEX IF NOT EXISTS uq_pending_disposal_per_hospital
        ON asset_disposal(hospital_id, asset_id)
        WHERE approval_status = 'PENDING';
      `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_complaint_no_per_hospital
      ON complaints(hospital_id, complaint_number)
      WHERE complaint_number IS NOT NULL;
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_receipt_no_per_hospital
ON cssd_receipts(hospital_id, receipt_no);
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_inspection_no_per_hospital
ON cssd_inspections(hospital_id, inspection_no);
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_batch_no_per_hospital
ON cssd_batches(hospital_id, batch_no);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_batch_packages_hospital
ON cssd_batch_packages(hospital_id);
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_cssd_inspections_hospital
ON cssd_inspections(hospital_id);
    `);

    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_indicator_no_per_hospital
ON cssd_indicator_tests(hospital_id, test_no);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_indicator_batch_hospital
ON cssd_indicator_tests(batch_id, hospital_id);
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_recall_per_hospital
ON cssd_recalls(hospital_id, recall_no);
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_issue_per_hospital
ON cssd_issues(hospital_id, issue_no);
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_sterilelot_per_hospital
ON cssd_sterile_inventory(hospital_id, sterile_lot_no);
    `);

    // Leave Module
    await pool.query(`
    CREATE TABLE IF NOT EXISTS leave_type_master (
    leave_type_id SERIAL PRIMARY KEY,

    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    leave_name VARCHAR(100) NOT NULL,

    leave_code VARCHAR(20) NOT NULL,

    default_days NUMERIC(5,1) DEFAULT 0,

    carry_forward BOOLEAN DEFAULT FALSE,

    description TEXT,

    is_active BOOLEAN DEFAULT TRUE,

    created_by VARCHAR(100),

    updated_by VARCHAR(100),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
  `);
    await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_leave_type_master
ON leave_type_master(hospital_id, leave_code);
  `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_leave_balance (

    balance_id SERIAL PRIMARY KEY,

    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    employee_id INTEGER NOT NULL
        REFERENCES employees(employee_id)
        ON DELETE CASCADE,

    leave_type_id INTEGER NOT NULL
        REFERENCES leave_type_master(leave_type_id),

    year INTEGER NOT NULL,

    opening_balance NUMERIC(5,1) DEFAULT 0,

    credited NUMERIC(5,1) DEFAULT 0,

    used NUMERIC(5,1) DEFAULT 0,

    remaining NUMERIC(5,1) DEFAULT 0,

    created_by VARCHAR(100),

    updated_by VARCHAR(100),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    last_credited_at TIMESTAMP,

    last_credit_reason TEXT,

    UNIQUE
    (
        hospital_id,
        employee_id,
        leave_type_id,
        year
    )
);
  `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS leave_credit_history (

    history_id SERIAL PRIMARY KEY,

    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    employee_id INTEGER NOT NULL
        REFERENCES employees(employee_id),

    leave_type_id INTEGER NOT NULL
        REFERENCES leave_type_master(leave_type_id),

    year INTEGER,

    credit_days NUMERIC(5,1),

    credit_reason TEXT,

    credited_by VARCHAR(100),

    credited_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
  `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS employee_leave_applications (

    leave_application_id SERIAL PRIMARY KEY,

    hospital_id INTEGER NOT NULL
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    application_no VARCHAR(50) NOT NULL,

    employee_id INTEGER NOT NULL
        REFERENCES employees(employee_id)
        ON DELETE CASCADE,

    leave_type_id INTEGER NOT NULL
        REFERENCES leave_type_master(leave_type_id),

    reporting_manager_id INTEGER REFERENCES employees(employee_id),
    
    approved_by INTEGER REFERENCES employees(employee_id),

    from_date DATE NOT NULL,

    to_date DATE NOT NULL,

    total_days NUMERIC(5,1) NOT NULL,

    is_half_day BOOLEAN DEFAULT FALSE,

    half_day_type VARCHAR(20)
        CHECK (half_day_type IN ('First Half','Second Half')),

    reason TEXT,

    status VARCHAR(20)
        DEFAULT 'Pending'
        CHECK
        (
            status IN
            (
                'Draft',
                'Pending',
                'Approved',
                'Rejected',
                'Cancelled',
                'Withdrawn'
            )
        ),

    approver_remarks TEXT,

    approved_rejected_at TIMESTAMP,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    applied_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
  `);

    await pool.query(`
    CREATE TABLE IF NOT EXISTS leave_application_sequence(

    hospital_id INTEGER PRIMARY KEY
        REFERENCES hospital_info(hospital_id)
        ON DELETE CASCADE,

    last_number INTEGER DEFAULT 0

);
  `);



    // dashboard access table 
    await pool.query(`
CREATE TABLE IF NOT EXISTS dashboard_access (
  access_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL,
  dashboard_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  valid_until TIMESTAMP
);
`);


    //Lab Queue Table
    await pool.query(`
CREATE TABLE IF NOT EXISTS lab_queue (
  queue_id SERIAL PRIMARY KEY,
  hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
  patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
  invoice_id VARCHAR(50) REFERENCES billing_invoice(invoice_number),
  date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_by INTEGER REFERENCES employees(employee_id),
  sequence_number INTEGER NOT NULL,
  status VARCHAR(20) DEFAULT 'Created' CHECK (status IN ('Created', 'Completed', 'Cancelled')),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`);

    // Dedicated Print Customization Tables (3 Separate Tables for Lab Report, Prescription, and Bill/Receipt)
    // 1. Lab Report Print Templates
    await pool.query(`
      CREATE TABLE IF NOT EXISTS lab_report_print_templates (
        template_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        template_name VARCHAR(150) DEFAULT 'Lab Report Template',
        is_active BOOLEAN DEFAULT TRUE,
        page_size VARCHAR(20) DEFAULT 'A4',
        page_orientation VARCHAR(20) DEFAULT 'portrait',
        margin_top NUMERIC(6,2) DEFAULT 12,
        margin_bottom NUMERIC(6,2) DEFAULT 12,
        margin_left NUMERIC(6,2) DEFAULT 12,
        margin_right NUMERIC(6,2) DEFAULT 12,
        primary_color VARCHAR(30) DEFAULT '#1a73e8',
        secondary_color VARCHAR(30) DEFAULT '#2c3e50',
        font_family VARCHAR(100) DEFAULT '''Times New Roman'', serif',
        font_size_base VARCHAR(20) DEFAULT '12px',
        header_enabled BOOLEAN DEFAULT TRUE,
        header_bg_color VARCHAR(30) DEFAULT '#ffffff',
        hospital_name VARCHAR(255),
        hospital_tagline VARCHAR(255),
        hospital_address TEXT,
        hospital_contact VARCHAR(100),
        hospital_email VARCHAR(100),
        hospital_website VARCHAR(100),
        hospital_reg_no VARCHAR(100),
        hospital_gstin VARCHAR(100),
        header_custom_html TEXT,
        logos JSONB DEFAULT '[]'::jsonb,
        badges JSONB DEFAULT '[]'::jsonb,
        custom_elements JSONB DEFAULT '[]'::jsonb,
        watermark_enabled BOOLEAN DEFAULT FALSE,
        watermark_type VARCHAR(20) DEFAULT 'text',
        watermark_text VARCHAR(100) DEFAULT 'HOSPITAL RECORD',
        watermark_image_url TEXT,
        watermark_opacity NUMERIC(4,2) DEFAULT 0.08,
        footer_enabled BOOLEAN DEFAULT TRUE,
        footer_text TEXT DEFAULT 'This is a computer generated report. No signature required.',
        footer_custom_html TEXT,
        terms_and_conditions TEXT,
        table_format_config JSONB DEFAULT '{}'::jsonb,
        patient_card_format_config JSONB DEFAULT '{}'::jsonb,
        footer_format_config JSONB DEFAULT '{}'::jsonb,
        watermark_size INTEGER DEFAULT 56,
        watermark_rotation INTEGER DEFAULT -35,
        watermark_color VARCHAR(30) DEFAULT '#1a73e8',
        watermark_alignment VARCHAR(30) DEFAULT 'center',
        signatures JSONB DEFAULT '[]'::jsonb,
        custom_css TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_hospital_lab_template UNIQUE (hospital_id)
      );

      -- 2. Prescription Print Templates
      CREATE TABLE IF NOT EXISTS prescription_print_templates (
        template_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        template_name VARCHAR(150) DEFAULT 'Prescription Template',
        is_active BOOLEAN DEFAULT TRUE,
        page_size VARCHAR(20) DEFAULT 'A4',
        page_orientation VARCHAR(20) DEFAULT 'portrait',
        margin_top NUMERIC(6,2) DEFAULT 12,
        margin_bottom NUMERIC(6,2) DEFAULT 12,
        margin_left NUMERIC(6,2) DEFAULT 12,
        margin_right NUMERIC(6,2) DEFAULT 12,
        primary_color VARCHAR(30) DEFAULT '#000000',
        secondary_color VARCHAR(30) DEFAULT '#2c3e50',
        font_family VARCHAR(100) DEFAULT '''Times New Roman'', serif',
        font_size_base VARCHAR(20) DEFAULT '12px',
        header_enabled BOOLEAN DEFAULT TRUE,
        header_bg_color VARCHAR(30) DEFAULT '#ffffff',
        hospital_name VARCHAR(255),
        hospital_tagline VARCHAR(255),
        hospital_address TEXT,
        hospital_contact VARCHAR(100),
        hospital_email VARCHAR(100),
        hospital_website VARCHAR(100),
        hospital_reg_no VARCHAR(100),
        hospital_gstin VARCHAR(100),
        header_custom_html TEXT,
        logos JSONB DEFAULT '[]'::jsonb,
        badges JSONB DEFAULT '[]'::jsonb,
        custom_elements JSONB DEFAULT '[]'::jsonb,
        watermark_enabled BOOLEAN DEFAULT FALSE,
        watermark_type VARCHAR(20) DEFAULT 'text',
        watermark_text VARCHAR(100) DEFAULT 'HOSPITAL RECORD',
        watermark_image_url TEXT,
        watermark_opacity NUMERIC(4,2) DEFAULT 0.08,
        footer_enabled BOOLEAN DEFAULT TRUE,
        footer_text TEXT DEFAULT 'This is a computer-generated document. Please bring this on your next visit.',
        footer_custom_html TEXT,
        terms_and_conditions TEXT,
        signatures JSONB DEFAULT '[]'::jsonb,
        custom_css TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_hospital_prescription_template UNIQUE (hospital_id)
      );

      -- 3. Bill & Receipt Print Templates
      CREATE TABLE IF NOT EXISTS bill_print_templates (
        template_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        template_name VARCHAR(150) DEFAULT 'Bill and Receipt Template',
        is_active BOOLEAN DEFAULT TRUE,
        page_size VARCHAR(20) DEFAULT 'A4',
        page_orientation VARCHAR(20) DEFAULT 'portrait',
        margin_top NUMERIC(6,2) DEFAULT 12,
        margin_bottom NUMERIC(6,2) DEFAULT 12,
        margin_left NUMERIC(6,2) DEFAULT 12,
        margin_right NUMERIC(6,2) DEFAULT 12,
        primary_color VARCHAR(30) DEFAULT '#000000',
        secondary_color VARCHAR(30) DEFAULT '#2c3e50',
        font_family VARCHAR(100) DEFAULT '''Helvetica Neue'', Arial, sans-serif',
        font_size_base VARCHAR(20) DEFAULT '12px',
        header_enabled BOOLEAN DEFAULT TRUE,
        header_bg_color VARCHAR(30) DEFAULT '#ffffff',
        hospital_name VARCHAR(255),
        hospital_tagline VARCHAR(255),
        hospital_address TEXT,
        hospital_contact VARCHAR(100),
        hospital_email VARCHAR(100),
        hospital_website VARCHAR(100),
        hospital_reg_no VARCHAR(100),
        hospital_gstin VARCHAR(100),
        header_custom_html TEXT,
        logos JSONB DEFAULT '[]'::jsonb,
        badges JSONB DEFAULT '[]'::jsonb,
        custom_elements JSONB DEFAULT '[]'::jsonb,
        watermark_enabled BOOLEAN DEFAULT FALSE,
        watermark_type VARCHAR(20) DEFAULT 'text',
        watermark_text VARCHAR(100) DEFAULT 'PAID INVOICE',
        watermark_image_url TEXT,
        watermark_opacity NUMERIC(4,2) DEFAULT 0.08,
        footer_enabled BOOLEAN DEFAULT TRUE,
        footer_text TEXT DEFAULT 'This is a computer generated invoice and does not require physical signature.',
        footer_custom_html TEXT,
        terms_and_conditions TEXT,
        bank_details JSONB DEFAULT '{}'::jsonb,
        signatures JSONB DEFAULT '[]'::jsonb,
        custom_css TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_hospital_bill_template UNIQUE (hospital_id)
      );

      -- 4. Discharge Summary Print Templates
      CREATE TABLE IF NOT EXISTS discharge_summary_print_templates (
        template_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        template_name VARCHAR(150) DEFAULT 'Discharge Summary Template',
        is_active BOOLEAN DEFAULT TRUE,
        page_size VARCHAR(20) DEFAULT 'A4',
        page_orientation VARCHAR(20) DEFAULT 'portrait',
        margin_top NUMERIC(6,2) DEFAULT 10,
        margin_bottom NUMERIC(6,2) DEFAULT 10,
        margin_left NUMERIC(6,2) DEFAULT 10,
        margin_right NUMERIC(6,2) DEFAULT 10,
        primary_color VARCHAR(30) DEFAULT '#1a73e8',
        secondary_color VARCHAR(30) DEFAULT '#1e293b',
        font_family VARCHAR(100) DEFAULT '''Helvetica Neue'', Arial, sans-serif',
        font_size_base VARCHAR(20) DEFAULT '11.5px',
        header_enabled BOOLEAN DEFAULT TRUE,
        header_bg_color VARCHAR(30) DEFAULT '#ffffff',
        hospital_name VARCHAR(255),
        hospital_tagline VARCHAR(255),
        hospital_address TEXT,
        hospital_contact VARCHAR(150),
        hospital_email VARCHAR(150),
        hospital_website VARCHAR(150),
        hospital_reg_no VARCHAR(100),
        hospital_gstin VARCHAR(100),
        header_custom_html TEXT,
        logos JSONB DEFAULT '[]'::jsonb,
        badges JSONB DEFAULT '[]'::jsonb,
        custom_elements JSONB DEFAULT '[]'::jsonb,
        watermark_enabled BOOLEAN DEFAULT FALSE,
        watermark_type VARCHAR(20) DEFAULT 'text',
        watermark_text VARCHAR(150) DEFAULT 'DISCHARGE SUMMARY',
        watermark_image_url TEXT,
        watermark_opacity NUMERIC(4,2) DEFAULT 0.06,
        watermark_size INTEGER DEFAULT 52,
        watermark_rotation INTEGER DEFAULT -35,
        watermark_color VARCHAR(30) DEFAULT '#1a73e8',
        watermark_alignment VARCHAR(30) DEFAULT 'center',
        table_format_config JSONB DEFAULT '{}'::jsonb,
        patient_card_format_config JSONB DEFAULT '{}'::jsonb,
        discharge_sections_config JSONB DEFAULT '{}'::jsonb,
        footer_format_config JSONB DEFAULT '{}'::jsonb,
        footer_enabled BOOLEAN DEFAULT TRUE,
        footer_text TEXT,
        footer_custom_html TEXT,
        terms_and_conditions TEXT,
        signatures JSONB DEFAULT '[]'::jsonb,
        custom_css TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT unique_hospital_discharge_summary_template UNIQUE (hospital_id)
      );

      
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS table_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS patient_card_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS footer_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS watermark_size INTEGER DEFAULT 56;
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS watermark_rotation INTEGER DEFAULT -35;
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS watermark_color VARCHAR(30) DEFAULT '#1a73e8';
      ALTER TABLE lab_report_print_templates ADD COLUMN IF NOT EXISTS watermark_alignment VARCHAR(30) DEFAULT 'center';

      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS patient_card_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS footer_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS watermark_size INTEGER DEFAULT 56;
      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS watermark_rotation INTEGER DEFAULT -35;
      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS watermark_color VARCHAR(30) DEFAULT '#000000';
      ALTER TABLE prescription_print_templates ADD COLUMN IF NOT EXISTS watermark_alignment VARCHAR(30) DEFAULT 'center';

      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS patient_card_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS footer_format_config JSONB DEFAULT '{}'::jsonb;
      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS watermark_size INTEGER DEFAULT 56;
      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS watermark_rotation INTEGER DEFAULT -35;
      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS watermark_color VARCHAR(30) DEFAULT '#000000';
      ALTER TABLE bill_print_templates ADD COLUMN IF NOT EXISTS watermark_alignment VARCHAR(30) DEFAULT 'center';

      -- Non-Asset Store Transfers Table
      CREATE TABLE IF NOT EXISTS non_asset_transfers (
        id SERIAL PRIMARY KEY,
        transfer_number VARCHAR(50) UNIQUE NOT NULL,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        from_store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        to_store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
        request_reason TEXT,
        rejection_reason TEXT,
        requested_by INTEGER,
        requested_by_name VARCHAR(150),
        approved_by INTEGER,
        approved_by_name VARCHAR(150),
        requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        actioned_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Non-Asset Transfer Items Table
      CREATE TABLE IF NOT EXISTS non_asset_transfer_items (
        id SERIAL PRIMARY KEY,
        transfer_id INTEGER NOT NULL REFERENCES non_asset_transfers(id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
        item_varient_id INTEGER NOT NULL REFERENCES item_varient(id) ON DELETE CASCADE,
        source_stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        destination_stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        batch_no VARCHAR(100) NOT NULL,
        expiry_date VARCHAR(50),
        requested_quantity INTEGER NOT NULL CHECK (requested_quantity > 0),
        transferred_quantity INTEGER DEFAULT 0,
        unit_price NUMERIC(12,2) DEFAULT 0,
        selling_price NUMERIC(12,2) DEFAULT 0,
        status VARCHAR(50) DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Non-Asset Stock Movement History Table
      CREATE TABLE IF NOT EXISTS non_asset_movement_history (
        movement_id SERIAL PRIMARY KEY,
        transfer_id INTEGER REFERENCES non_asset_transfers(id) ON DELETE SET NULL,
        transfer_number VARCHAR(50),
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES item_master(item_id) ON DELETE CASCADE,
        item_varient_id INTEGER NOT NULL REFERENCES item_varient(id) ON DELETE CASCADE,
        from_store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        to_store_id INTEGER NOT NULL REFERENCES store_master(store_id) ON DELETE CASCADE,
        batch_no VARCHAR(100) NOT NULL,
        expiry_date VARCHAR(50),
        quantity INTEGER NOT NULL,
        movement_type VARCHAR(50) DEFAULT 'INTER_STORE_TRANSFER',
        action VARCHAR(50) NOT NULL,
        performed_by_id INTEGER,
        performed_by_name VARCHAR(150),
        remarks TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Ensure items_master view exists for backward compatibility with legacy controllers
    await pool.query(`
      CREATE OR REPLACE VIEW items_master AS SELECT * FROM item_master;
    `);

    // Ensure bed services, hourly pricing, and IPD clearance billing columns exist
    await pool.query(`
      ALTER TABLE service_master ADD COLUMN IF NOT EXISTS service_type VARCHAR(50) DEFAULT 'general';
      ALTER TABLE service_master ADD COLUMN IF NOT EXISTS bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL;
      ALTER TABLE service_master ADD COLUMN IF NOT EXISTS bed_type VARCHAR(50);
      ALTER TABLE service_master ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC(12, 2) DEFAULT 0;

      ALTER TABLE beds ADD COLUMN IF NOT EXISTS service_id INTEGER REFERENCES service_master(service_id) ON DELETE SET NULL;
      ALTER TABLE beds ADD COLUMN IF NOT EXISTS hourly_rate NUMERIC(12, 2) DEFAULT 0;

      ALTER TABLE service_charge_master ALTER COLUMN tax_id DROP NOT NULL;
      ALTER TABLE service_department_mapping ALTER COLUMN hospital_id DROP NOT NULL;
      ALTER TABLE billing_invoice_items ALTER COLUMN service_id DROP NOT NULL;

      ALTER TABLE billing_invoice ADD COLUMN IF NOT EXISTS total_hours NUMERIC(10, 2) DEFAULT 0;
      ALTER TABLE billing_invoice ADD COLUMN IF NOT EXISTS bed_charges NUMERIC(12, 2) DEFAULT 0;
      ALTER TABLE billing_invoice ADD COLUMN IF NOT EXISTS bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL;

      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS total_stay_hours NUMERIC(10, 2) DEFAULT 0;
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS bed_hourly_rate NUMERIC(12, 2) DEFAULT 0;
      ALTER TABLE admissions ADD COLUMN IF NOT EXISTS total_bed_charge NUMERIC(12, 2) DEFAULT 0;

      ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;
      ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS is_rejected BOOLEAN DEFAULT FALSE;
      ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
      ALTER TABLE radiology_files ADD COLUMN IF NOT EXISTS interpretation_report TEXT;

      ALTER TABLE service_item_mapping ALTER COLUMN valid_from SET DEFAULT CURRENT_DATE;
      ALTER TABLE service_item_mapping ALTER COLUMN valid_from DROP NOT NULL;

      ALTER TABLE tab_master DROP CONSTRAINT IF EXISTS tab_master_tab_name_key;

      CREATE TABLE IF NOT EXISTS role_tab_access (
        role_access_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        role_name VARCHAR(100) NOT NULL,
        tab_id INT NOT NULL REFERENCES tab_master(tab_id) ON DELETE CASCADE,
        tab_code VARCHAR(50) NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, role_name, tab_code)
      );

      INSERT INTO service_category (hospital_id, category_name, is_active, created_at)
      SELECT h.hospital_id, 'Bed Accommodation', true, NOW()
      FROM hospital_info h
      WHERE h.hospital_id = 1 AND NOT EXISTS (
        SELECT 1 FROM service_category
        WHERE hospital_id = h.hospital_id AND category_name ILIKE '%Bed%'
      );

      -- Fix typo column verfication_aurority_signature in lab_result_interpretation
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'lab_result_interpretation' AND column_name = 'verfication_aurority_signature'
        ) THEN
          ALTER TABLE lab_result_interpretation RENAME COLUMN verfication_aurority_signature TO verfication_authority_signature;
        END IF;

        ALTER TABLE lab_result_interpretation ADD COLUMN IF NOT EXISTS verfication_authority_signature TEXT;
        ALTER TABLE lab_result_interpretation ADD COLUMN IF NOT EXISTS verification_authority_signature TEXT;
      END $$;

      -- =====================================================================
      -- FINANCE & ACCOUNTING MODULE (TALLY PRIME STYLE DOUBLE-ENTRY SYSTEM)
      -- =====================================================================

      CREATE TABLE IF NOT EXISTS accounting_chart_of_accounts (
        group_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        parent_group_id INTEGER REFERENCES accounting_chart_of_accounts(group_id) ON DELETE SET NULL,
        group_name VARCHAR(150) NOT NULL,
        group_code VARCHAR(50) NOT NULL,
        category VARCHAR(20) NOT NULL CHECK (category IN ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE')),
        nature VARCHAR(20) NOT NULL CHECK (nature IN ('DEBIT', 'CREDIT')),
        is_system BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, group_code)
      );

      CREATE TABLE IF NOT EXISTS accounting_ledgers (
        ledger_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        group_id INTEGER NOT NULL REFERENCES accounting_chart_of_accounts(group_id) ON DELETE RESTRICT,
        ledger_name VARCHAR(150) NOT NULL,
        ledger_code VARCHAR(60) NOT NULL,
        category VARCHAR(20) NOT NULL CHECK (category IN ('ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE')),
        party_type VARCHAR(30) DEFAULT 'NONE' CHECK (party_type IN ('NONE', 'CASH', 'BANK', 'PATIENT', 'VENDOR', 'TAX', 'SYSTEM')),
        party_id INTEGER,
        opening_debit NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        opening_credit NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        opening_balance_approved BOOLEAN DEFAULT FALSE,
        opening_approved_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        opening_approved_at TIMESTAMP,
        is_system BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, ledger_code)
      );

      CREATE TABLE IF NOT EXISTS accounting_bank_accounts (
        bank_account_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        ledger_id INTEGER NOT NULL REFERENCES accounting_ledgers(ledger_id) ON DELETE RESTRICT,
        bank_name VARCHAR(150) NOT NULL,
        account_holder_name VARCHAR(150) NOT NULL,
        account_number VARCHAR(50) NOT NULL,
        ifsc_code VARCHAR(30),
        branch_name VARCHAR(150),
        account_type VARCHAR(30) DEFAULT 'CURRENT' CHECK (account_type IN ('CURRENT', 'SAVINGS', 'OD', 'CC')),
        is_default BOOLEAN DEFAULT FALSE,
        is_active BOOLEAN DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, account_number)
      );

      CREATE TABLE IF NOT EXISTS accounting_periods (
        period_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        period_name VARCHAR(50) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        is_closed BOOLEAN DEFAULT FALSE,
        is_locked BOOLEAN DEFAULT FALSE,
        closed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        closed_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, period_name)
      );

      CREATE TABLE IF NOT EXISTS accounting_opening_balance_batches (
        batch_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        as_of_date DATE NOT NULL,
        total_debit NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        total_credit NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        status VARCHAR(20) DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'APPROVED', 'POSTED')),
        notes TEXT,
        entered_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        approved_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        approved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS accounting_opening_balance_items (
        item_id SERIAL PRIMARY KEY,
        batch_id INTEGER NOT NULL REFERENCES accounting_opening_balance_batches(batch_id) ON DELETE CASCADE,
        ledger_id INTEGER NOT NULL REFERENCES accounting_ledgers(ledger_id) ON DELETE RESTRICT,
        debit_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        credit_amount NUMERIC(15,2) NOT NULL DEFAULT 0.00,
        party_type VARCHAR(30),
        party_id INTEGER,
        reference_no VARCHAR(100),
        remarks TEXT
      );

      CREATE TABLE IF NOT EXISTS accounting_voucher_sequences (
        seq_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        voucher_type VARCHAR(20) NOT NULL,
        prefix VARCHAR(20) NOT NULL,
        current_seq INTEGER NOT NULL DEFAULT 0,
        padding INTEGER NOT NULL DEFAULT 4,
        UNIQUE (hospital_id, voucher_type)
      );

      CREATE TABLE IF NOT EXISTS accounting_vouchers (
        voucher_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        period_id INTEGER REFERENCES accounting_periods(period_id) ON DELETE SET NULL,
        voucher_number VARCHAR(60) NOT NULL,
        voucher_type VARCHAR(20) NOT NULL CHECK (voucher_type IN ('RECEIPT', 'PAYMENT', 'CONTRA', 'JOURNAL', 'PURCHASE', 'SALES', 'DEBIT_NOTE', 'CREDIT_NOTE')),
        voucher_date DATE NOT NULL,
        reference_number VARCHAR(100),
        reference_date DATE,
        narration TEXT,
        source_module VARCHAR(40) NOT NULL DEFAULT 'MANUAL',
        source_table VARCHAR(60),
        source_id VARCHAR(100),
        total_debit NUMERIC(15,2) NOT NULL,
        total_credit NUMERIC(15,2) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'POSTED' CHECK (status IN ('DRAFT', 'POSTED', 'REVERSED', 'CANCELLED')),
        reversed_voucher_id INTEGER REFERENCES accounting_vouchers(voucher_id) ON DELETE SET NULL,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        approved_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        approved_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, voucher_number)
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_voucher_source
        ON accounting_vouchers(hospital_id, source_module, source_table, source_id)
        WHERE status != 'CANCELLED' AND source_module != 'MANUAL';

      CREATE INDEX IF NOT EXISTS idx_accounting_vouchers_hosp_date
        ON accounting_vouchers(hospital_id, voucher_date DESC);

      CREATE TABLE IF NOT EXISTS accounting_voucher_entries (
        entry_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        voucher_id INTEGER NOT NULL REFERENCES accounting_vouchers(voucher_id) ON DELETE CASCADE,
        ledger_id INTEGER NOT NULL REFERENCES accounting_ledgers(ledger_id) ON DELETE RESTRICT,
        entry_type VARCHAR(6) NOT NULL CHECK (entry_type IN ('DEBIT', 'CREDIT')),
        amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
        party_type VARCHAR(30),
        party_id INTEGER,
        line_narration TEXT,
        is_reconciled BOOLEAN DEFAULT FALSE,
        reconciled_date DATE,
        bank_statement_ref VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_accounting_entries_ledger
        ON accounting_voucher_entries(hospital_id, ledger_id);

      CREATE TABLE IF NOT EXISTS accounting_supplier_payments (
        supplier_payment_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        vendor_id INTEGER NOT NULL REFERENCES vendor_master(vendor_id) ON DELETE RESTRICT,
        grn_id VARCHAR(100) REFERENCES grn(id) ON DELETE SET NULL,
        voucher_id INTEGER REFERENCES accounting_vouchers(voucher_id) ON DELETE SET NULL,
        payment_number VARCHAR(60) NOT NULL,
        payment_date DATE NOT NULL,
        payment_mode VARCHAR(30) NOT NULL CHECK (payment_mode IN ('CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT', 'RTGS', 'IMPS', 'CARD')),
        bank_account_id INTEGER REFERENCES accounting_bank_accounts(bank_account_id) ON DELETE SET NULL,
        payment_reference VARCHAR(120),
        amount NUMERIC(15,2) NOT NULL CHECK (amount > 0),
        is_advance BOOLEAN DEFAULT FALSE,
        status VARCHAR(20) DEFAULT 'POSTED' CHECK (status IN ('POSTED', 'REVERSED', 'CANCELLED')),
        remarks TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, payment_number)
      );

      CREATE TABLE IF NOT EXISTS accounting_audit_log (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id VARCHAR(100) NOT NULL,
        action VARCHAR(30) NOT NULL,
        old_values JSONB,
        new_values JSONB,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Safe non-destructive accounting integration columns on existing HIMS tables
      ALTER TABLE billing_payments ADD COLUMN IF NOT EXISTS bank_account_id INTEGER;
      ALTER TABLE billing_payments ADD COLUMN IF NOT EXISTS voucher_id INTEGER;
      ALTER TABLE billing_invoice ADD COLUMN IF NOT EXISTS voucher_id INTEGER;

      ALTER TABLE grn ADD COLUMN IF NOT EXISTS total_amount NUMERIC(15,2) DEFAULT 0;
      ALTER TABLE grn ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(15,2) DEFAULT 0;
      ALTER TABLE grn ADD COLUMN IF NOT EXISTS net_amount NUMERIC(15,2) DEFAULT 0;
      ALTER TABLE grn ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(15,2) DEFAULT 0;
      ALTER TABLE grn ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) DEFAULT 'UNPAID';
      ALTER TABLE grn ADD COLUMN IF NOT EXISTS voucher_id INTEGER;

      -- Safe additive OT & Surgery Master -> Service Master integration columns
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS surgery_code VARCHAR(50);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS specialty_id INTEGER REFERENCES specializations(sp_id) ON DELETE SET NULL;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS specialty VARCHAR(150);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS default_duration_minutes INTEGER DEFAULT 60;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS surgery_price NUMERIC(12,2) NOT NULL DEFAULT 0;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS tax_id INTEGER REFERENCES tax_master(tax_id) ON DELETE SET NULL;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS required_ot_type VARCHAR(100);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS service_id INTEGER REFERENCES service_item_mapping(service_id) ON DELETE SET NULL;

      CREATE UNIQUE INDEX IF NOT EXISTS uq_service_item_mapping_op_surgery
      ON service_item_mapping (hospital_id, service_type, service_ref_id)
      WHERE service_type = 'Operation Surgery';

      CREATE UNIQUE INDEX IF NOT EXISTS uq_surgery_master_hospital_code
      ON surgery_master (hospital_id, LOWER(TRIM(surgery_code)))
      WHERE surgery_code IS NOT NULL AND TRIM(surgery_code) <> '';

      CREATE UNIQUE INDEX IF NOT EXISTS uq_surgery_master_active_name
      ON surgery_master (hospital_id, LOWER(TRIM(surgery_name)))
      WHERE is_active = true;

      -- Stage 3: Minimal 1:1 OT configuration extension on existing rooms table
      CREATE TABLE IF NOT EXISTS ot_room_configurations (
        ot_config_id SERIAL PRIMARY KEY,
        room_id INTEGER NOT NULL UNIQUE REFERENCES rooms(room_id) ON DELETE CASCADE,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        ot_type VARCHAR(100) NOT NULL DEFAULT 'General',
        operating_start_time TIME,
        operating_end_time TIME,
        is_24x7 BOOLEAN NOT NULL DEFAULT FALSE,
        turnaround_minutes INTEGER NOT NULL DEFAULT 30,
        operational_status VARCHAR(30) NOT NULL DEFAULT 'Available'
          CHECK (operational_status IN ('Available', 'In-Use', 'Cleaning', 'Maintenance', 'Blocked')),
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Safe additive OT & Surgery Master -> Service Master integration columns
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS surgery_code VARCHAR(50);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS specialty_id INTEGER REFERENCES specializations(sp_id) ON DELETE SET NULL;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS specialty VARCHAR(150);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS default_duration_minutes INTEGER DEFAULT 60;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS surgery_price NUMERIC(12,2) NOT NULL DEFAULT 0;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS tax_id INTEGER REFERENCES tax_master(tax_id) ON DELETE SET NULL;
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS required_ot_type VARCHAR(100);
      ALTER TABLE surgery_master ADD COLUMN IF NOT EXISTS service_id INTEGER REFERENCES service_item_mapping(service_id) ON DELETE SET NULL;

      CREATE UNIQUE INDEX IF NOT EXISTS uq_service_item_mapping_op_surgery
      ON service_item_mapping (hospital_id, service_type, service_ref_id)
      WHERE service_type = 'Operation Surgery';

      CREATE UNIQUE INDEX IF NOT EXISTS uq_surgery_master_hospital_code
      ON surgery_master (hospital_id, LOWER(TRIM(surgery_code)))
      WHERE surgery_code IS NOT NULL AND TRIM(surgery_code) <> '';

      CREATE UNIQUE INDEX IF NOT EXISTS uq_surgery_master_active_name
      ON surgery_master (hospital_id, LOWER(TRIM(surgery_name)))
      WHERE is_active = true;

      -- Stage 3: Minimal 1:1 OT configuration extension on existing rooms table
      CREATE TABLE IF NOT EXISTS ot_room_configurations (
        ot_config_id SERIAL PRIMARY KEY,
        room_id INTEGER NOT NULL UNIQUE REFERENCES rooms(room_id) ON DELETE CASCADE,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        ot_type VARCHAR(100) NOT NULL DEFAULT 'General',
        operating_start_time TIME,
        operating_end_time TIME,
        is_24x7 BOOLEAN NOT NULL DEFAULT FALSE,
        turnaround_minutes INTEGER NOT NULL DEFAULT 30,
        operational_status VARCHAR(30) NOT NULL DEFAULT 'Available'
          CHECK (operational_status IN ('Available', 'In-Use', 'Cleaning', 'Maintenance', 'Blocked')),
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 4: OT & Surgery Equipment Requirements (references existing categories/items/assets only)
      CREATE TABLE IF NOT EXISTS ot_equipment_requirements (
        requirement_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        scope_type VARCHAR(20) NOT NULL CHECK (scope_type IN ('SURGERY', 'OT_ROOM')),
        surgery_id INTEGER REFERENCES surgery_master(surgery_id) ON DELETE CASCADE,
        room_id INTEGER REFERENCES rooms(room_id) ON DELETE CASCADE,
        category_id INTEGER REFERENCES items_category_master(category_id) ON DELETE SET NULL,
        item_id INTEGER REFERENCES item_master(item_id) ON DELETE SET NULL,
        store_asset_id INTEGER REFERENCES assets(asset_id) ON DELETE SET NULL,
        biomedical_asset_id INTEGER REFERENCES asset_master(asset_id) ON DELETE SET NULL,
        equipment_label VARCHAR(200),
        required_qty INTEGER NOT NULL DEFAULT 1 CHECK (required_qty > 0),
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        notes TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 5: OT Scheduling, Encounter Links, Team Roles & Booking History (Additive Only)
      ALTER TABLE surgery_orders ADD COLUMN IF NOT EXISTS admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL;
      ALTER TABLE surgery_orders ADD COLUMN IF NOT EXISTS visit_id VARCHAR REFERENCES opd_visits(visit_id) ON DELETE SET NULL;
      ALTER TABLE surgery_orders ADD COLUMN IF NOT EXISTS encounter_type VARCHAR(20);

      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS expected_duration_minutes INTEGER;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS primary_surgeon_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS anesthetist_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS is_emergency BOOLEAN NOT NULL DEFAULT FALSE;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS booking_notes TEXT;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS status_reason TEXT;
      ALTER TABLE surgery_schedule ADD COLUMN IF NOT EXISTS turnaround_minutes INTEGER DEFAULT 30;

      ALTER TABLE surgery_team ADD COLUMN IF NOT EXISTS team_role VARCHAR(50) DEFAULT 'Supporting Staff';

      ALTER TABLE surgery_schedule DROP CONSTRAINT IF EXISTS surgery_schedule_schedule_status_check;
      ALTER TABLE surgery_schedule ADD CONSTRAINT surgery_schedule_schedule_status_check
        CHECK (schedule_status IN (
          'Scheduled', 'Confirmed', 'Rescheduled', 'Postponed',
          'Cancelled', 'Emergency Booking', 'In Progress', 'Completed'
        ));

      CREATE TABLE IF NOT EXISTS surgery_booking_history (
        history_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        action_type VARCHAR(40) NOT NULL,
        previous_status VARCHAR(30),
        new_status VARCHAR(30),
        previous_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        new_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        previous_start_time TIMESTAMP,
        previous_end_time TIMESTAMP,
        new_start_time TIMESTAMP,
        new_end_time TIMESTAMP,
        reason TEXT,
        remarks TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_surgery_schedule_hosp_room_time
      ON surgery_schedule (hospital_id, room_id, scheduled_start_time, scheduled_end_time);

      CREATE INDEX IF NOT EXISTS idx_surgery_booking_history_sched
      ON surgery_booking_history (schedule_id, performed_at DESC);

      -- Stage 6: Pre-Operative Management (Additive Only, reuses existing clinical & EMR document tables)
      CREATE TABLE IF NOT EXISTS ot_preop_assessments (
        assessment_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        fitness_clearance_id INTEGER REFERENCES fitness_clearance_master(clearance_id) ON DELETE SET NULL,
        medical_history TEXT,
        clinical_conditions JSONB DEFAULT '{}'::jsonb,
        allergies TEXT,
        relevant_medications JSONB DEFAULT '[]'::jsonb,
        vitals_snapshot JSONB DEFAULT '{}'::jsonb,
        previous_anaesthesia_history TEXT,
        asa_grade VARCHAR(20),
        risk_assessment VARCHAR(30),
        risk_notes TEXT,
        fasting_status VARCHAR(60),
        npo_since TIMESTAMP,
        surgical_site VARCHAR(200),
        site_marked BOOLEAN NOT NULL DEFAULT FALSE,
        readiness_status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (readiness_status IN ('Pending', 'In Progress', 'Ready', 'Not Ready', 'Requires Review')),
        emergency_override BOOLEAN NOT NULL DEFAULT FALSE,
        emergency_override_reason TEXT,
        emergency_authorized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        emergency_authorized_at TIMESTAMP,
        reviewed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        reviewed_at TIMESTAMP,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_preop_consents (
        consent_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        consent_type VARCHAR(40) NOT NULL CHECK (consent_type IN ('Surgical', 'Anaesthesia', 'Procedure-Specific')),
        consent_status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (consent_status IN ('Pending', 'Obtained', 'Verified', 'Declined', 'Revoked')),
        consented_at TIMESTAMP,
        responsible_clinician_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        emr_document_id INTEGER REFERENCES emr_documents(doc_id) ON DELETE SET NULL,
        document_url TEXT,
        remarks TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (schedule_id, consent_type)
      );

      CREATE TABLE IF NOT EXISTS ot_preop_checklist_config (
        config_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        item_key VARCHAR(60) NOT NULL,
        item_label VARCHAR(200) NOT NULL,
        category VARCHAR(60) DEFAULT 'General',
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, item_key)
      );

      CREATE TABLE IF NOT EXISTS ot_preop_checklist_responses (
        response_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        config_id INTEGER NOT NULL REFERENCES ot_preop_checklist_config(config_id) ON DELETE CASCADE,
        status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (status IN ('Pending', 'Completed', 'Not Applicable', 'Flagged')),
        verified_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        verified_at TIMESTAMP,
        notes TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (schedule_id, config_id)
      );

      CREATE TABLE IF NOT EXISTS ot_preop_investigation_reviews (
        review_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        order_source VARCHAR(20) NOT NULL CHECK (order_source IN ('LAB', 'RADIOLOGY')),
        source_order_id INTEGER NOT NULL,
        review_status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (review_status IN ('Pending', 'Reviewed - Clear', 'Requires Follow-up', 'Abnormal - Escalated')),
        remarks TEXT,
        reviewed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (schedule_id, order_source, source_order_id)
      );

      CREATE TABLE IF NOT EXISTS ot_preop_audit_logs (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        entity_type VARCHAR(40) NOT NULL,
        entity_id INTEGER,
        action VARCHAR(50) NOT NULL,
        previous_values JSONB,
        new_values JSONB,
        reason TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 7: Intra-Operative Surgery Management (Additive Only; reuses assets, stock, non_asset_movement_history, surgery_execution)
      CREATE TABLE IF NOT EXISTS ot_intraop_records (
        intraop_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        surgery_id INTEGER REFERENCES surgery_master(surgery_id) ON DELETE SET NULL,
        room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,

        -- 1. OT Patient Entry
        patient_arrived BOOLEAN NOT NULL DEFAULT FALSE,
        patient_arrival_time TIMESTAMP,
        ot_entry_time TIMESTAMP,
        identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
        identity_verified_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        identity_verified_at TIMESTAMP,
        procedure_verified BOOLEAN NOT NULL DEFAULT FALSE,
        procedure_verified_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        procedure_verified_at TIMESTAMP,
        entry_responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        entry_notes TEXT,

        -- 4. Surgery Execution
        actual_surgery_start_time TIMESTAMP,
        actual_surgery_end_time TIMESTAMP,
        surgeon_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        assistant_surgeon_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        supporting_staff JSONB DEFAULT '[]'::jsonb,
        procedure_performed TEXT,
        operative_findings TEXT,
        surgical_notes TEXT,
        complications TEXT,
        had_complications BOOLEAN NOT NULL DEFAULT FALSE,
        blood_loss_ml NUMERIC(10,2),
        specimen_sent BOOLEAN NOT NULL DEFAULT FALSE,
        specimen_details TEXT,

        -- 6. Completion & Authorized Sign-Off
        outcome VARCHAR(30) DEFAULT 'Successful'
          CHECK (outcome IN ('Successful', 'Complicated', 'Failed')),
        patient_status VARCHAR(30) DEFAULT 'Stable'
          CHECK (patient_status IN ('Stable', 'Critical', 'Deceased')),
        post_op_instructions TEXT,
        post_op_destination VARCHAR(100),
        surgeon_signed_off BOOLEAN NOT NULL DEFAULT FALSE,
        surgeon_signoff_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        surgeon_signoff_at TIMESTAMP,
        anaesthesia_signed_off BOOLEAN NOT NULL DEFAULT FALSE,
        anaesthesia_signoff_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        anaesthesia_signoff_at TIMESTAMP,
        is_finalized BOOLEAN NOT NULL DEFAULT FALSE,
        finalized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        finalized_at TIMESTAMP,

        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_safety_checklist_config (
        config_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        phase VARCHAR(20) NOT NULL CHECK (phase IN ('SIGN_IN', 'TIME_OUT', 'SIGN_OUT')),
        item_key VARCHAR(80) NOT NULL,
        item_label VARCHAR(250) NOT NULL,
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, phase, item_key)
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_safety_checklist (
        response_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        config_id INTEGER NOT NULL REFERENCES ot_intraop_safety_checklist_config(config_id) ON DELETE CASCADE,
        status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (status IN ('Pending', 'Completed', 'Not Applicable', 'Flagged')),
        completed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        completed_at TIMESTAMP,
        notes TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (schedule_id, config_id)
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_anaesthesia (
        anaesthesia_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        anaesthesia_type VARCHAR(80),
        anaesthetist_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        anaesthesia_start_time TIMESTAMP,
        anaesthesia_end_time TIMESTAMP,
        asa_grade VARCHAR(20),
        airway_management TEXT,
        induction_agents TEXT,
        monitoring_details JSONB DEFAULT '{}'::jsonb,
        intraop_vitals_log JSONB DEFAULT '[]'::jsonb,
        clinical_observations TEXT,
        anaesthesia_notes TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_equipment_consumables (
        usage_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        record_type VARCHAR(20) NOT NULL CHECK (record_type IN ('EQUIPMENT', 'CONSUMABLE', 'IMPLANT')),
        source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('STORE_ASSET', 'BIOMEDICAL_ASSET', 'INVENTORY_STOCK', 'CSSD_STERILE', 'MANUAL')),
        store_asset_id INTEGER REFERENCES assets(asset_id) ON DELETE SET NULL,
        biomedical_asset_id INTEGER REFERENCES asset_master(asset_id) ON DELETE SET NULL,
        item_id INTEGER REFERENCES item_master(item_id) ON DELETE SET NULL,
        item_varient_id INTEGER REFERENCES item_varient(id) ON DELETE SET NULL,
        stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        store_id INTEGER REFERENCES store_master(store_id) ON DELETE SET NULL,
        movement_id INTEGER REFERENCES non_asset_movement_history(movement_id) ON DELETE SET NULL,
        item_name VARCHAR(250) NOT NULL,
        item_code VARCHAR(100),
        quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
        batch_no VARCHAR(100),
        expiry_date VARCHAR(50),
        is_implant BOOLEAN NOT NULL DEFAULT FALSE,
        implant_details TEXT,
        serial_number VARCHAR(120),
        consumption_status VARCHAR(30) NOT NULL DEFAULT 'Selected'
          CHECK (consumption_status IN ('Selected', 'Consumed', 'Returned', 'Used (Asset)')),
        selected_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        selected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        consumed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        consumed_at TIMESTAMP,
        returned_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        returned_at TIMESTAMP,
        remarks TEXT
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_audit_logs (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER,
        action VARCHAR(60) NOT NULL,
        previous_values JSONB,
        new_values JSONB,
        reason TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 8: Post-Operative Recovery and Patient Transfer (Additive Only; reuses wards, rooms, beds, admissions, ipd_bed_transfers, ipd_vitals, ipd_mar_administrations)
      CREATE TABLE IF NOT EXISTS ot_postop_recovery (
        recovery_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        ot_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        recovery_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        recovery_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
        recovery_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        recovery_location_text VARCHAR(250),
        arrival_time TIMESTAMP,
        responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        recovery_status VARCHAR(30) NOT NULL DEFAULT 'Awaiting Recovery'
          CHECK (recovery_status IN ('Awaiting Recovery', 'In Recovery', 'Under Observation', 'Ready for Transfer', 'Transferred')),
        ready_for_transfer_at TIMESTAMP,
        ready_authorized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        aldrete_discharge_score INTEGER,
        handover_summary TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_observations (
        observation_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        recovery_id INTEGER NOT NULL REFERENCES ot_postop_recovery(recovery_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        observed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        recorded_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        consciousness_level VARCHAR(80),
        pain_score INTEGER,
        temperature NUMERIC(5,2),
        bp_systolic INTEGER,
        bp_diastolic INTEGER,
        pulse_rate INTEGER,
        respiratory_rate INTEGER,
        spo2 NUMERIC(5,2),
        anaesthesia_recovery_status VARCHAR(80),
        aldrete_score INTEGER,
        clinical_observations TEXT,
        medications_administered JSONB DEFAULT '[]'::jsonb,
        recovery_notes TEXT,
        ipd_vital_id INTEGER REFERENCES ipd_vitals(vital_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_transfers (
        transfer_record_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        recovery_id INTEGER NOT NULL REFERENCES ot_postop_recovery(recovery_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        from_location_text VARCHAR(250) NOT NULL,
        from_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        to_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
        to_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        to_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        to_location_text VARCHAR(250) NOT NULL,
        transfer_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        transfer_reason TEXT NOT NULL,
        responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        handover_notes TEXT,
        transfer_status VARCHAR(30) NOT NULL DEFAULT 'Completed'
          CHECK (transfer_status IN ('Pending Handover', 'Completed', 'Cancelled')),
        ipd_bed_transfer_id INTEGER REFERENCES ipd_bed_transfers(transfer_id) ON DELETE SET NULL,
        authorized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_audit_logs (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER,
        action VARCHAR(60) NOT NULL,
        previous_values JSONB,
        new_values JSONB,
        reason TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 7: Intra-Operative Surgery Management (Additive Only; reuses assets, stock, non_asset_movement_history, surgery_execution)
      CREATE TABLE IF NOT EXISTS ot_intraop_records (
        intraop_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        surgery_id INTEGER REFERENCES surgery_master(surgery_id) ON DELETE SET NULL,
        room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,

        -- 1. OT Patient Entry
        patient_arrived BOOLEAN NOT NULL DEFAULT FALSE,
        patient_arrival_time TIMESTAMP,
        ot_entry_time TIMESTAMP,
        identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
        identity_verified_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        identity_verified_at TIMESTAMP,
        procedure_verified BOOLEAN NOT NULL DEFAULT FALSE,
        procedure_verified_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        procedure_verified_at TIMESTAMP,
        entry_responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        entry_notes TEXT,

        -- 4. Surgery Execution
        actual_surgery_start_time TIMESTAMP,
        actual_surgery_end_time TIMESTAMP,
        surgeon_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        assistant_surgeon_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        supporting_staff JSONB DEFAULT '[]'::jsonb,
        procedure_performed TEXT,
        operative_findings TEXT,
        surgical_notes TEXT,
        complications TEXT,
        had_complications BOOLEAN NOT NULL DEFAULT FALSE,
        blood_loss_ml NUMERIC(10,2),
        specimen_sent BOOLEAN NOT NULL DEFAULT FALSE,
        specimen_details TEXT,

        -- 6. Completion & Authorized Sign-Off
        outcome VARCHAR(30) DEFAULT 'Successful'
          CHECK (outcome IN ('Successful', 'Complicated', 'Failed')),
        patient_status VARCHAR(30) DEFAULT 'Stable'
          CHECK (patient_status IN ('Stable', 'Critical', 'Deceased')),
        post_op_instructions TEXT,
        post_op_destination VARCHAR(100),
        surgeon_signed_off BOOLEAN NOT NULL DEFAULT FALSE,
        surgeon_signoff_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        surgeon_signoff_at TIMESTAMP,
        anaesthesia_signed_off BOOLEAN NOT NULL DEFAULT FALSE,
        anaesthesia_signoff_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        anaesthesia_signoff_at TIMESTAMP,
        is_finalized BOOLEAN NOT NULL DEFAULT FALSE,
        finalized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        finalized_at TIMESTAMP,

        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_safety_checklist_config (
        config_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        phase VARCHAR(20) NOT NULL CHECK (phase IN ('SIGN_IN', 'TIME_OUT', 'SIGN_OUT')),
        item_key VARCHAR(80) NOT NULL,
        item_label VARCHAR(250) NOT NULL,
        is_mandatory BOOLEAN NOT NULL DEFAULT TRUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, phase, item_key)
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_safety_checklist (
        response_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        config_id INTEGER NOT NULL REFERENCES ot_intraop_safety_checklist_config(config_id) ON DELETE CASCADE,
        status VARCHAR(30) NOT NULL DEFAULT 'Pending'
          CHECK (status IN ('Pending', 'Completed', 'Not Applicable', 'Flagged')),
        completed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        completed_at TIMESTAMP,
        notes TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (schedule_id, config_id)
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_anaesthesia (
        anaesthesia_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        anaesthesia_type VARCHAR(80),
        anaesthetist_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        anaesthesia_start_time TIMESTAMP,
        anaesthesia_end_time TIMESTAMP,
        asa_grade VARCHAR(20),
        airway_management TEXT,
        induction_agents TEXT,
        monitoring_details JSONB DEFAULT '{}'::jsonb,
        intraop_vitals_log JSONB DEFAULT '[]'::jsonb,
        clinical_observations TEXT,
        anaesthesia_notes TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_equipment_consumables (
        usage_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        record_type VARCHAR(20) NOT NULL CHECK (record_type IN ('EQUIPMENT', 'CONSUMABLE', 'IMPLANT')),
        source_type VARCHAR(30) NOT NULL CHECK (source_type IN ('STORE_ASSET', 'BIOMEDICAL_ASSET', 'INVENTORY_STOCK', 'CSSD_STERILE', 'MANUAL')),
        store_asset_id INTEGER REFERENCES assets(asset_id) ON DELETE SET NULL,
        biomedical_asset_id INTEGER REFERENCES asset_master(asset_id) ON DELETE SET NULL,
        item_id INTEGER REFERENCES item_master(item_id) ON DELETE SET NULL,
        item_varient_id INTEGER REFERENCES item_varient(id) ON DELETE SET NULL,
        stock_id INTEGER REFERENCES stock(id) ON DELETE SET NULL,
        store_id INTEGER REFERENCES store_master(store_id) ON DELETE SET NULL,
        movement_id INTEGER REFERENCES non_asset_movement_history(movement_id) ON DELETE SET NULL,
        item_name VARCHAR(250) NOT NULL,
        item_code VARCHAR(100),
        quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
        batch_no VARCHAR(100),
        expiry_date VARCHAR(50),
        is_implant BOOLEAN NOT NULL DEFAULT FALSE,
        implant_details TEXT,
        serial_number VARCHAR(120),
        consumption_status VARCHAR(30) NOT NULL DEFAULT 'Selected'
          CHECK (consumption_status IN ('Selected', 'Consumed', 'Returned', 'Used (Asset)')),
        selected_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        selected_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        consumed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        consumed_at TIMESTAMP,
        returned_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        returned_at TIMESTAMP,
        remarks TEXT
      );

      CREATE TABLE IF NOT EXISTS ot_intraop_audit_logs (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER,
        action VARCHAR(60) NOT NULL,
        previous_values JSONB,
        new_values JSONB,
        reason TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 8: Post-Operative Recovery and Patient Transfer (Additive Only; reuses wards, rooms, beds, admissions, ipd_bed_transfers, ipd_vitals, ipd_mar_administrations)
      CREATE TABLE IF NOT EXISTS ot_postop_recovery (
        recovery_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL UNIQUE REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        ot_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        recovery_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        recovery_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
        recovery_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        recovery_location_text VARCHAR(250),
        arrival_time TIMESTAMP,
        responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        recovery_status VARCHAR(30) NOT NULL DEFAULT 'Awaiting Recovery'
          CHECK (recovery_status IN ('Awaiting Recovery', 'In Recovery', 'Under Observation', 'Ready for Transfer', 'Transferred')),
        ready_for_transfer_at TIMESTAMP,
        ready_authorized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        aldrete_discharge_score INTEGER,
        handover_summary TEXT,
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_observations (
        observation_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        recovery_id INTEGER NOT NULL REFERENCES ot_postop_recovery(recovery_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        observed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        recorded_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        consciousness_level VARCHAR(80),
        pain_score INTEGER,
        temperature NUMERIC(5,2),
        bp_systolic INTEGER,
        bp_diastolic INTEGER,
        pulse_rate INTEGER,
        respiratory_rate INTEGER,
        spo2 NUMERIC(5,2),
        anaesthesia_recovery_status VARCHAR(80),
        aldrete_score INTEGER,
        clinical_observations TEXT,
        medications_administered JSONB DEFAULT '[]'::jsonb,
        recovery_notes TEXT,
        ipd_vital_id INTEGER REFERENCES ipd_vitals(vital_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_transfers (
        transfer_record_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        recovery_id INTEGER NOT NULL REFERENCES ot_postop_recovery(recovery_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        admission_id INTEGER REFERENCES admissions(admission_id) ON DELETE SET NULL,
        from_location_text VARCHAR(250) NOT NULL,
        from_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        to_ward_id INTEGER REFERENCES wards(ward_id) ON DELETE SET NULL,
        to_room_id INTEGER REFERENCES rooms(room_id) ON DELETE SET NULL,
        to_bed_id INTEGER REFERENCES beds(bed_id) ON DELETE SET NULL,
        to_location_text VARCHAR(250) NOT NULL,
        transfer_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        transfer_reason TEXT NOT NULL,
        responsible_staff_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        handover_notes TEXT,
        transfer_status VARCHAR(30) NOT NULL DEFAULT 'Completed'
          CHECK (transfer_status IN ('Pending Handover', 'Completed', 'Cancelled')),
        ipd_bed_transfer_id INTEGER REFERENCES ipd_bed_transfers(transfer_id) ON DELETE SET NULL,
        authorized_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_postop_audit_logs (
        audit_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        entity_type VARCHAR(50) NOT NULL,
        entity_id INTEGER,
        action VARCHAR(60) NOT NULL,
        previous_values JSONB,
        new_values JSONB,
        reason TEXT,
        performed_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        performed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Stage 9: Surgery <-> Existing Billing, Service Master & Inventory Traceability Bridge (Additive Only)
      CREATE TABLE IF NOT EXISTS ot_billing_policy_config (
        policy_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL UNIQUE REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        billing_trigger_policy VARCHAR(30) NOT NULL DEFAULT 'FLEXIBLE'
          CHECK (billing_trigger_policy IN ('FLEXIBLE', 'AFTER_COMPLETION', 'BEFORE_SURGERY')),
        reuse_existing_unpaid_invoice BOOLEAN NOT NULL DEFAULT TRUE,
        allow_consumable_item_billing BOOLEAN NOT NULL DEFAULT TRUE,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS ot_surgery_billing_links (
        link_id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        schedule_id INTEGER NOT NULL REFERENCES surgery_schedule(schedule_id) ON DELETE CASCADE,
        order_id INTEGER REFERENCES surgery_orders(order_id) ON DELETE SET NULL,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        surgery_id INTEGER REFERENCES surgery_master(surgery_id) ON DELETE SET NULL,
        service_id INTEGER REFERENCES service_item_mapping(service_id) ON DELETE SET NULL,
        invoice_id INTEGER NOT NULL REFERENCES billing_invoice(id) ON DELETE CASCADE,
        invoice_item_id INTEGER NOT NULL REFERENCES billing_invoice_items(id) ON DELETE CASCADE,
        charge_category VARCHAR(30) NOT NULL
          CHECK (charge_category IN ('PRIMARY_SURGERY', 'ADDITIONAL_SERVICE', 'CONSUMABLE_IMPLANT')),
        usage_id INTEGER REFERENCES ot_intraop_equipment_consumables(usage_id) ON DELETE SET NULL,
        quantity NUMERIC(10,2) NOT NULL DEFAULT 1,
        unit_price NUMERIC(12,2) NOT NULL DEFAULT 0,
        tax_percent NUMERIC(6,2) NOT NULL DEFAULT 0,
        line_total NUMERIC(12,2) NOT NULL DEFAULT 0,
        billing_trigger_stage VARCHAR(30),
        created_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE UNIQUE INDEX IF NOT EXISTS uq_ot_billing_primary_surgery
      ON ot_surgery_billing_links (hospital_id, schedule_id)
      WHERE charge_category = 'PRIMARY_SURGERY';

      CREATE UNIQUE INDEX IF NOT EXISTS uq_ot_billing_consumable_usage
      ON ot_surgery_billing_links (hospital_id, usage_id)
      WHERE usage_id IS NOT NULL;

      -- Stage 10: OT Role-Based Access Control (14 granular permissions per hospital & role)
      CREATE TABLE IF NOT EXISTS ot_role_permissions (
        id SERIAL PRIMARY KEY,
        hospital_id INTEGER NOT NULL REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
        role_name VARCHAR(100) NOT NULL,
        permission_code VARCHAR(60) NOT NULL,
        is_allowed BOOLEAN NOT NULL DEFAULT FALSE,
        updated_by INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (hospital_id, role_name, permission_code)
      );
    `);

    console.log("✅ Database tables created successfully (snake_case)");
    return true;
  } catch (error) {
    console.error("❌ Error creating tables:", error);
    console.error("❌ Full error details:", error.message);
    console.error("❌ Stack trace:", error.stack);
    return false;
  }
};

// Function to insert country currency data
async function insertCountryCurrencyIfEmpty() {
  try {
    // Check if table exists and has data
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'country_currency'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log(
        "⚠️  country_currency table does not exist yet. Skipping insertion.",
      );
      return;
    }

    const result = await pool.query(
      "SELECT COUNT(*)::int AS count FROM country_currency",
    );

    if (result.rows[0].count > 0) {
      console.log("✅ country_currency already has data. Skipping CSV insert.");
      return;
    }

    console.log("📋 Table empty. Inserting CSV data...");

    const csvPath = path.join(
      __dirname,
      "../Dataset/countries_and_currencies.csv",
    );

    // Check if file exists
    if (!fs.existsSync(csvPath)) {
      console.log("⚠️  CSV file not found at:", csvPath);
      console.log("Skipping country currency data insertion.");
      return;
    }

    const rows = [];

    fs.createReadStream(csvPath)
      .pipe(csv())
      .on("data", (row) => {
        rows.push([
          row.country_name,
          row.country_code,
          row.currency_name,
          row.currency_code,
          true, // is_active
        ]);
      })
      .on("end", async () => {
        const insertQuery = `
          INSERT INTO country_currency
          (country_name, country_code, currency_name, currency_code, is_active)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (country_name) DO NOTHING
        `;

        for (const r of rows) {
          await pool.query(insertQuery, r);
        }

        console.log(
          "✅ Country & currency CSV inserted successfully (is_active = true).",
        );
      })
      .on("error", (error) => {
        console.error("❌ Error reading CSV file:", error.message);
      });
  } catch (error) {
    console.error(
      "⚠️  Warning in insertCountryCurrencyIfEmpty:",
      error.message,
    );
  }
}

// Insert ICD11 codes from CSV if table is empty
async function insertIcd11CodesIfEmpty() {
  try {
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'icd_master'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log(
        "⚠️  icd_master table does not exist yet. Skipping insertion.",
      );
      return;
    }

    const result = await pool.query(
      "SELECT COUNT(*)::int AS count FROM icd_master",
    );

    if (result.rows[0].count > 0) {
      console.log("✅ icd_master already has data. Skipping CSV insert.");
      return;
    }

    console.log("📋 ICD master table empty. Inserting CSV data...");

    const csvPath = path.join(__dirname, "../Dataset/icd11_codes.csv");

    // Check if file exists
    if (!fs.existsSync(csvPath)) {
      console.log("⚠️  ICD11 CSV file not found at:", csvPath);
      console.log("Skipping ICD11 codes data insertion.");
      return;
    }

    const rows = [];

    fs.createReadStream(csvPath)
      .pipe(csv())
      .on("data", (row) => {
        // Handle different possible column names
        const category = row.Category || row.category;
        const code = row["ICD-11 Code"] || row["icd_code"] || row.icd_code;
        const name =
          row["Condition Name"] || row["condition_name"] || row.condition_name;

        if (category && code && name) {
          rows.push([category.trim(), code.trim(), name.trim()]);
        }
      })
      .on("end", async () => {
        const insertQuery = `
          INSERT INTO icd_master
          (icd_category, icd_code, condition_name)
          VALUES ($1, $2, $3)
          ON CONFLICT (icd_code) DO NOTHING
        `;

        let insertedCount = 0;
        for (const r of rows) {
          // Skip header row or empty rows
          if (r[0] && r[1] && r[2] && r[1] !== "ICD-11 Code") {
            try {
              await pool.query(insertQuery, r);
              insertedCount++;
            } catch (err) {
              console.log(
                `Warning: Could not insert ICD code ${r[1]}: ${err.message}`,
              );
            }
          }
        }

        console.log(
          `✅ ICD11 codes CSV inserted successfully. ${insertedCount} records inserted.`,
        );
      })
      .on("error", (error) => {
        console.error("❌ Error reading ICD11 CSV file:", error.message);
      });
  } catch (error) {
    console.error("⚠️  Warning in insertIcd11CodesIfEmpty:", error.message);
  }
}

// Insert LOINC codes from JSON if table is empty
async function insertLoincCodesIfEmpty() {
  try {
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'lonic_code_master'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log(
        "⚠️  lonic_code_master table does not exist yet. Skipping insertion.",
      );
      return;
    }

    const result = await pool.query(
      "SELECT COUNT(*)::int AS count FROM lonic_code_master",
    );

    if (result.rows[0].count > 0) {
      console.log("✅ lonic_code_master already has data. Skipping JSON insert.");
      return;
    }

    console.log("📋 LOINC master table empty. Inserting JSON data...");

    const jsonPath = path.join(__dirname, "../Dataset/loinc_codes.json");

    // Check if file exists
    if (!fs.existsSync(jsonPath)) {
      console.log("⚠️  LOINC JSON file not found at:", jsonPath);
      console.log("Skipping LOINC codes data insertion.");
      return;
    }

    // Read and parse JSON file
    const jsonData = fs.readFileSync(jsonPath, "utf8");
    const loincData = JSON.parse(jsonData);

    if (!loincData.codes) {
      console.log("⚠️  Invalid JSON structure. Expected 'codes' property.");
      return;
    }

    const insertQuery = `
      INSERT INTO lonic_code_master
      (code, componets, property, method, class, long_name, short_name)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `;

    let insertedCount = 0;
    const codes = Object.values(loincData.codes);

    for (const codeData of codes) {
      try {
        await pool.query(insertQuery, [
          codeData.code || "",
          codeData.component || "",
          codeData.property || "",
          codeData.method || "",
          codeData.class || "",
          codeData.long_name || "",
          codeData.short_name || "",
        ]);
        insertedCount++;
      } catch (err) {
        console.log(`⚠️  Error inserting code ${codeData.code}:`, err.message);
      }
    }

    console.log(
      `✅ LOINC codes JSON inserted successfully. Total records: ${insertedCount}`,
    );
  } catch (error) {
    console.error("⚠️  Warning in insertLoincCodesIfEmpty:", error.message);
  }
}

// Insert specializations from CSV if table is empty
async function insertSpecializationsIfEmpty() {
  try {
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'specializations'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      console.log(
        "⚠️  specializations table does not exist yet. Skipping insertion.",
      );
      return;
    }

    const result = await pool.query(
      "SELECT COUNT(*)::int AS count FROM specializations",
    );

    if (result.rows[0].count > 0) {
      console.log("✅ specializations already has data. Skipping CSV insert.");
      return;
    }

    console.log("📋 Specializations table empty. Inserting CSV data...");

    const csvPath = path.join(
      __dirname,
      "../Dataset/specailzation.csv",
    );

    // Check if file exists
    if (!fs.existsSync(csvPath)) {
      console.log("⚠️  CSV file not found at:", csvPath);
      console.log("Skipping specializations data insertion.");
      return;
    }

    const specializationsSet = new Set();

    fs.createReadStream(csvPath)
      .pipe(csv())
      .on("data", (row) => {
        // Add primary_specialty if not empty
        if (row.primary_specialty && row.primary_specialty.trim()) {
          specializationsSet.add(row.primary_specialty.trim());
        }
        // Add secondary_specialty if not empty
        if (row.secondary_specialty && row.secondary_specialty.trim()) {
          specializationsSet.add(row.secondary_specialty.trim());
        }
      })
      .on("end", async () => {
        const insertQuery = `
          INSERT INTO specializations (name)
          VALUES ($1)
          ON CONFLICT (name) DO NOTHING
        `;

        let insertedCount = 0;
        for (const specialization of specializationsSet) {
          try {
            const result = await pool.query(insertQuery, [specialization]);
            if (result.rowCount > 0) {
              insertedCount++;
            }
          } catch (err) {
            console.log(`⚠️  Error inserting specialization ${specialization}:`, err.message);
          }
        }

        console.log(
          `✅ Specializations CSV inserted successfully. Total unique records: ${insertedCount}`,
        );
      })
      .on("error", (error) => {
        console.error("❌ Error reading specializations CSV file:", error.message);
      });
  } catch (error) {
    console.error(
      "⚠️  Warning in insertSpecializationsIfEmpty:",
      error.message,
    );
  }
}

// Initialize
(async () => {
  console.log("🚀 Starting database initialization...");

  const tablesCreated = await createTables();

  if (!tablesCreated) {
    console.error("❌ Table creation failed. Skipping data insertion.");
    console.error("❌ Please check the error messages above and fix the issues.");
    return;
  }

  console.log("📊 Tables created successfully. Starting data insertion...");

  await insertCountryCurrencyIfEmpty();
  await insertIcd11CodesIfEmpty();
  await insertLoincCodesIfEmpty();
  // await insertSpecializationsIfEmpty();

  console.log("✅ Database initialization completed!");
})();

// Utility functions
export const createDefaultAddress = async () => {
  const result = await pool.query(
    `INSERT INTO address DEFAULT VALUES RETURNING address_id`,
  );
  return result.rows[0].address_id;
};

export const createDefaultCommunication = async () => {
  const result = await pool.query(
    `INSERT INTO communication DEFAULT VALUES RETURNING contact_id`,
  );
  return result.rows[0].contact_id;
};

export default pool;
