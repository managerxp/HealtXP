// Tables and columns the controllers use but createTables() never made. Safe to run on every start.

// every table gets an id, a hospital (filled in by tenant.js) and timestamps
const table = (name, id, columns) => `
  CREATE TABLE IF NOT EXISTS ${name} (
    ${id} SERIAL PRIMARY KEY,
    hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    ${columns},
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
  )`;
const patient = 'patient_id INTEGER REFERENCES patients(patient_id) ON DELETE CASCADE';
const columns = (name, list) => list.map((c) => `ALTER TABLE ${name} ADD COLUMN IF NOT EXISTS ${c}`);

const STATEMENTS = [
  table('category_master', 'category_id', `name VARCHAR(150) NOT NULL, description TEXT, status VARCHAR(30) DEFAULT 'Active',
    category_code VARCHAR(50), created_by VARCHAR(100), updated_by VARCHAR(100)`),
  table('manufacturer_master', 'manufacturer_id', `name VARCHAR(200) NOT NULL, country VARCHAR(100), status VARCHAR(30) DEFAULT 'Active',
    description TEXT, contact_number VARCHAR(30), email VARCHAR(150), address TEXT, created_by VARCHAR(100), updated_by VARCHAR(100)`),
  table('purchase_master', 'purchase_id', `invoice_no VARCHAR(100), invoice_date DATE, purchase_order_no VARCHAR(100), vendor_id INTEGER,
    vendor_contact VARCHAR(100), vendor_address TEXT, payment_terms VARCHAR(100), payment_status VARCHAR(30), quantity NUMERIC(12,2),
    unit_price NUMERIC(14,2), total_amount NUMERIC(14,2), tax_amount NUMERIC(14,2), discount NUMERIC(14,2), grand_total NUMERIC(14,2),
    currency VARCHAR(10), remarks TEXT, created_by VARCHAR(100), updated_by VARCHAR(100)`),
  table('equipment_name_master', 'equipment_name_id', `equipment_name VARCHAR(200) NOT NULL, prefix VARCHAR(20),
    category_id INTEGER REFERENCES category_master(category_id), status VARCHAR(30) DEFAULT 'Active',
    created_by VARCHAR(100), updated_by VARCHAR(100)`),
  table('equipments', 'id', `equipment_id VARCHAR(100), name VARCHAR(200), category_id INTEGER REFERENCES category_master(category_id),
    equipment_name_id INTEGER REFERENCES equipment_name_master(equipment_name_id), manufacturer VARCHAR(200), model VARCHAR(100),
    serial_number VARCHAR(100), purchase_date DATE, warranty_expiry DATE, manufactured_date DATE, amc_vendor VARCHAR(200),
    amc_start_date DATE, amc_end_date DATE, amc_cost NUMERIC(14,2), amc_contact VARCHAR(100), cost NUMERIC(14,2), description TEXT,
    current_status VARCHAR(50), is_active BOOLEAN DEFAULT TRUE, created_by VARCHAR(100), updated_by VARCHAR(100)`),
  table('asset_category', 'category_id', `category_name VARCHAR(150) NOT NULL, category_code VARCHAR(20), description VARCHAR(255),
    is_biomedical BOOLEAN DEFAULT TRUE, is_active BOOLEAN DEFAULT TRUE, created_by INTEGER, updated_by INTEGER`),
  table('medicine_categories', 'category_id', 'category_name VARCHAR(150) NOT NULL, is_active BOOLEAN DEFAULT TRUE'),
  table('medicines_add', 'medicine_id', `medicine_name VARCHAR(200) NOT NULL, category_id INTEGER REFERENCES medicine_categories(category_id),
    manufacturer_name VARCHAR(200), strength VARCHAR(100), scientific_name VARCHAR(200), mfd_date DATE, exp_date DATE,
    batch_no VARCHAR(100), purchase_date DATE, invoice_no VARCHAR(100), invoice_upload TEXT, notes TEXT, is_active BOOLEAN DEFAULT TRUE`),
  table('drugs_items', 'drug_id', `item_id INTEGER, generic_name VARCHAR(200), scientific_name VARCHAR(200),
    strength VARCHAR(100), brand_name VARCHAR(200), manufacturer VARCHAR(200), form VARCHAR(100), no_of_units_per_pack INTEGER,
    unit_of_measure VARCHAR(50), indications TEXT, contraindications TEXT, side_effects TEXT, storage_instructions TEXT`),
  table('emergency_triage', 'triage_id', `${patient}, case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
    reason_for_visit TEXT, mode_of_arrival VARCHAR(100), triage_level VARCHAR(50), symptoms TEXT, assessment_notes TEXT,
    created_by INTEGER REFERENCES employees(employee_id)`),
  table('insurance', 'insurance_id', `${patient}, provider_name VARCHAR(255) NOT NULL, policy_number VARCHAR(100) NOT NULL,
    coverage_details TEXT, valid_from DATE, valid_to DATE`),
  table('master_appointment_slots', 'slot_id', `emp_id INTEGER REFERENCES employees(employee_id) ON DELETE CASCADE, date DATE,
    total_slots INTEGER DEFAULT 0, reserved_slots INTEGER DEFAULT 0, time_slots JSONB`),

  // which hospital sent each uploaded file (middleware/fileAccess.js)
  `CREATE TABLE IF NOT EXISTS uploaded_files (
    name TEXT PRIMARY KEY,
    hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE CASCADE,
    uploaded_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
  )`,

  // reports go to WhatsApp only for patients who said yes at registration
  ...columns('communication', ['whatsapp_opt_in BOOLEAN NOT NULL DEFAULT FALSE']),
  ...columns('patients', ['dob_estimated BOOLEAN NOT NULL DEFAULT FALSE']), // date of birth worked out from a stated age
  ...columns('appointments', ['reminder_sent_at TIMESTAMPTZ']),
  // Autopilot: which automatic jobs each hospital turned on, and a record of everything they did. Job "all" is the master switch.
  table('autopilot_settings', 'setting_id', `job VARCHAR(40) NOT NULL, enabled BOOLEAN NOT NULL DEFAULT FALSE,
    mode VARCHAR(10) NOT NULL DEFAULT 'preview', quiet_from TIME NOT NULL DEFAULT '21:00', quiet_to TIME NOT NULL DEFAULT '08:00'`),
  'CREATE UNIQUE INDEX IF NOT EXISTS autopilot_settings_job ON autopilot_settings (hospital_id, job)',
  table('automation_log', 'log_id', `job VARCHAR(40) NOT NULL, entity VARCHAR(40), entity_id INTEGER, action VARCHAR(12) NOT NULL, detail TEXT`),
  'CREATE INDEX IF NOT EXISTS automation_log_job ON automation_log (hospital_id, job, created_at DESC)',
  // chosen at sign-up: a clinic gets the short menu, a hospital the full one
  ...columns('hospital_info', ["facility_type VARCHAR(10) NOT NULL DEFAULT 'hospital'", "registration_fee NUMERIC(10,2) NOT NULL DEFAULT 0", "google_review_url VARCHAR(500)"]),
  // the date the doctor asks the patient to come back (WhatsApp reminder the day before)
  ...columns('prescriptions', ['follow_up_date DATE', 'voice_url TEXT']),
  // a branch points at the clinic it was added from
  ...columns('hospital_info', ['parent_hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE SET NULL']),
  // a clinic's own WhatsApp number; the token is stored encrypted (services/clinicWhatsapp.js)
  table('clinic_whatsapp', 'id', `whatsapp_account_id TEXT, phone_number_id TEXT NOT NULL, display_phone TEXT, access_token TEXT NOT NULL`),
  'CREATE UNIQUE INDEX IF NOT EXISTS clinic_whatsapp_hospital ON clinic_whatsapp (hospital_id)',
  'CREATE UNIQUE INDEX IF NOT EXISTS clinic_whatsapp_number ON clinic_whatsapp (phone_number_id)',
  // every WhatsApp message to or from a patient, for the Inbox screen; phone is digits with country code
  table('whatsapp_messages', 'message_id', `phone VARCHAR(20) NOT NULL, direction VARCHAR(3) NOT NULL, body TEXT, wa_message_id TEXT, read_at TIMESTAMPTZ`),
  'CREATE INDEX IF NOT EXISTS whatsapp_messages_chat ON whatsapp_messages (hospital_id, phone, message_id)',
  'CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_messages_wa ON whatsapp_messages (hospital_id, wa_message_id) WHERE wa_message_id IS NOT NULL',
  ...columns('whatsapp_messages', ["status VARCHAR(10)"]), // sent, delivered, read or failed (outgoing only)
  // who looks after a chat
  // one row per WhatsApp message the server sends (kept for good, unlike the chat copies), so the super admin can see usage per clinic
  table('whatsapp_usage', 'usage_id', `kind VARCHAR(10) NOT NULL, template TEXT, ok BOOLEAN NOT NULL DEFAULT TRUE`),
  'CREATE INDEX IF NOT EXISTS whatsapp_usage_clinic ON whatsapp_usage (hospital_id, created_at)',
  // sent from the clinic's own connected number: they pay WhatsApp themselves, so no credit is used
  ...columns('whatsapp_usage', ['own_number BOOLEAN NOT NULL DEFAULT FALSE']),
  table('whatsapp_chats', 'chat_id', `phone VARCHAR(20) NOT NULL, assigned_to INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL`),
  'CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_chats_phone ON whatsapp_chats (hospital_id, phone)',
  table('whatsapp_quick_replies', 'reply_id', `title VARCHAR(60) NOT NULL, body TEXT NOT NULL`),
  // staff-only notes on a chat (never sent to the patient)
  table('whatsapp_notes', 'note_id', `phone VARCHAR(20) NOT NULL, author_id INTEGER REFERENCES employees(employee_id) ON DELETE SET NULL, body TEXT NOT NULL`),
  'CREATE INDEX IF NOT EXISTS whatsapp_notes_chat ON whatsapp_notes (hospital_id, phone, note_id)',
  ...columns('casesheets', ['history_of_present_illness TEXT', 'past_medical_history TEXT', 'medications TEXT', 'allergies TEXT',
    'nursing_notes JSONB', 'medical_notes TEXT']),
  ...columns('opd_visits', ['case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL', 'visit_status VARCHAR(30)']),
  // visits created without an id (follow-ups, the second check-in route) get one here
  'CREATE SEQUENCE IF NOT EXISTS opd_visit_extra_seq',
  `ALTER TABLE opd_visits ALTER COLUMN visit_id SET DEFAULT to_char(CURRENT_DATE, 'YYMMDD') || '-F' || nextval('opd_visit_extra_seq')`,
  ...columns('admissions', ['admission_date TIMESTAMPTZ GENERATED ALWAYS AS (admission_time) STORED']),
  ...columns('asset_location', ['assigned_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP']),
  // items_master is a view of item_master, so add the columns to the table and refresh the view
  ...columns('item_master', ['is_procedure_asset BOOLEAN DEFAULT FALSE', 'barcode_url TEXT']),
  'CREATE OR REPLACE VIEW items_master AS SELECT * FROM item_master',
  ...columns('vendor_master', ['contact_person VARCHAR(100)']),
  ...columns('asset_location', ['hospital_id INTEGER REFERENCES hospital_info(hospital_id) ON DELETE CASCADE']),
  `UPDATE asset_location al SET hospital_id = am.hospital_id FROM asset_master am
    WHERE am.asset_id = al.asset_id AND al.hospital_id IS NULL AND am.hospital_id IS NOT NULL`,
  ...columns('referrals', [`status VARCHAR(30) DEFAULT 'pending'`]),
  ...columns('lab_test_sample_collection', ['container_id VARCHAR(100)']),
  'CREATE UNIQUE INDEX IF NOT EXISTS leave_balance_employee ON leave_balance (employee_id)',
  // DPDP: what each person agreed to, who looked at their record, and their requests about their data
  table('consent_records', 'consent_id', `${patient}, purpose VARCHAR(60) NOT NULL, granted BOOLEAN NOT NULL, notice_version VARCHAR(20),
    given_by VARCHAR(20), given_by_name VARCHAR(150), channel VARCHAR(30)`),
  table('privacy_audit_log', 'log_id', `actor_id INTEGER, actor_role VARCHAR(50), action VARCHAR(10), path TEXT, entity VARCHAR(40),
    entity_id VARCHAR(40), status INTEGER, ip VARCHAR(60)`),
  'CREATE INDEX IF NOT EXISTS privacy_audit_entity ON privacy_audit_log (hospital_id, entity, entity_id, created_at DESC)',
  table('data_requests', 'request_id', `${patient}, request_type VARCHAR(20) NOT NULL, details TEXT, status VARCHAR(20) DEFAULT 'open',
    resolution_note TEXT, resolved_by INTEGER, resolved_at TIMESTAMPTZ`),
  // radiology: report text on the existing order, and the scan images (a PDF or picture each)
  ...columns('investigation_orders', ['findings TEXT', 'impression TEXT', 'reported_by INTEGER REFERENCES employees(employee_id)', 'reported_at TIMESTAMPTZ']),
  table('radiology_images', 'image_id', 'order_id INTEGER NOT NULL REFERENCES investigation_orders(order_id) ON DELETE CASCADE, file_url VARCHAR(500) NOT NULL, caption VARCHAR(200)'),
  'CREATE INDEX IF NOT EXISTS radiology_images_order ON radiology_images (order_id)',
  // the new menu entry for hospitals whose menu list was filled in before it existed
  `INSERT INTO tab_master (hospital_id, section_id, tab_name, tab_code, tab_routes, is_active)
   SELECT (SELECT MIN(hospital_id) FROM hospital_info), (SELECT section_id FROM sidebar_sections WHERE section_code = 'LAB'), 'Lab - Radiology', '18.11', '/radiology', TRUE
    WHERE EXISTS (SELECT 1 FROM tab_master) AND EXISTS (SELECT 1 FROM hospital_info) ON CONFLICT (tab_code) DO NOTHING`,
  // operation theatre
  table('ot_theatres', 'theatre_id', "name VARCHAR(100) NOT NULL, status VARCHAR(20) DEFAULT 'Active'"),
  table('ot_cases', 'case_id', `patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, theatre_id INTEGER REFERENCES ot_theatres(theatre_id),
    procedure_name VARCHAR(250) NOT NULL, diagnosis TEXT, site_side VARCHAR(50), priority VARCHAR(20) DEFAULT 'Elective', status VARCHAR(20) DEFAULT 'Scheduled',
    scheduled_start TIMESTAMPTZ, scheduled_end TIMESTAMPTZ, started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ,
    surgeon_id INTEGER REFERENCES employees(employee_id), assistant_id INTEGER REFERENCES employees(employee_id),
    anaesthetist_id INTEGER REFERENCES employees(employee_id), scrub_nurse_id INTEGER REFERENCES employees(employee_id),
    consent_surgery BOOLEAN DEFAULT FALSE, consent_anaesthesia BOOLEAN DEFAULT FALSE, consent_note TEXT, preop JSONB, who JSONB,
    anaesthesia_type VARCHAR(50), anaesthesia_notes TEXT, findings TEXT, procedure_done TEXT, blood_loss_ml INTEGER, complications TEXT, postop_instructions TEXT,
    swab_count_ok BOOLEAN, instrument_count_ok BOOLEAN, signed_by INTEGER REFERENCES employees(employee_id), signed_at TIMESTAMPTZ, created_by INTEGER`),
  'CREATE INDEX IF NOT EXISTS ot_cases_start ON ot_cases (hospital_id, scheduled_start)',
  table('ot_implants', 'implant_id', "case_id INTEGER NOT NULL REFERENCES ot_cases(case_id) ON DELETE CASCADE, name VARCHAR(200) NOT NULL, manufacturer VARCHAR(150), size VARCHAR(80), batch_no VARCHAR(100), serial_no VARCHAR(100), quantity INTEGER DEFAULT 1, expiry_date DATE"),
  `INSERT INTO tab_master (hospital_id, section_id, tab_name, tab_code, tab_routes, is_active)
   SELECT (SELECT MIN(hospital_id) FROM hospital_info), (SELECT section_id FROM sidebar_sections WHERE section_code = 'IPD'), 'IPD - Operation Theatre', '9.9', '/ot', TRUE
    WHERE EXISTS (SELECT 1 FROM tab_master) AND EXISTS (SELECT 1 FROM hospital_info) ON CONFLICT (tab_code) DO NOTHING`,
  // surgery orders, pre-anaesthetic fitness, pre-surgery vitals, recovery, OT equipment and theatre rates
  table('doctor_specializations', 'id', "employee_id INTEGER NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE, specialization VARCHAR(100) NOT NULL, is_primary BOOLEAN DEFAULT FALSE"),
  table('consultation_specialty_data', 'id', "visit_id TEXT NOT NULL, patient_id INTEGER, specialization_key VARCHAR(40) NOT NULL, template_key VARCHAR(40), template_version INTEGER DEFAULT 1, data JSONB NOT NULL DEFAULT '{}', status VARCHAR(10) DEFAULT 'draft', recorded_by INTEGER, UNIQUE (hospital_id, visit_id, specialization_key)"),
  table('surgery_orders', 'order_id', "patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, procedure_name VARCHAR(250) NOT NULL, diagnosis TEXT, site_side VARCHAR(50), priority VARCHAR(12) DEFAULT 'Elective', planned_date DATE, est_duration_min INTEGER, needs TEXT, notes TEXT, consent_risks TEXT, case_id INTEGER, cancelled_at TIMESTAMPTZ, cancel_reason TEXT, ordered_by INTEGER"),
  table('anaesthesia_fitness', 'fitness_id', "order_id INTEGER NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE, asa_grade INTEGER NOT NULL, mallampati INTEGER, comorbidities TEXT, medications TEXT, fasting_from TIMESTAMPTZ, decision VARCHAR(25) NOT NULL, conditions TEXT, assessed_by INTEGER, assessed_at TIMESTAMPTZ DEFAULT NOW()"),
  'CREATE UNIQUE INDEX IF NOT EXISTS anaesthesia_fitness_once ON anaesthesia_fitness (order_id)',
  table('surgery_vitals', 'vital_id', 'order_id INTEGER NOT NULL REFERENCES surgery_orders(order_id) ON DELETE CASCADE, bp_sys INTEGER, bp_dia INTEGER, pulse INTEGER, spo2 NUMERIC(4,1), temp NUMERIC(4,1), weight NUMERIC(5,1), resp_rate INTEGER, notes TEXT, recorded_by INTEGER'),
  ...columns('ot_theatres', ['rate_per_hour NUMERIC(10,2) DEFAULT 0']),
  ...columns('ot_cases', ['invoice_id INTEGER']),
  table('ot_equipment', 'equipment_id', "name VARCHAR(150) NOT NULL, category VARCHAR(80), theatre_id INTEGER, status VARCHAR(15) DEFAULT 'Available', rate_per_hour NUMERIC(10,2) DEFAULT 0, last_service DATE, next_service DATE"),
  table('ot_equipment_use', 'use_id', 'case_id INTEGER NOT NULL REFERENCES ot_cases(case_id) ON DELETE CASCADE, equipment_id INTEGER NOT NULL REFERENCES ot_equipment(equipment_id), hours NUMERIC(5,2) NOT NULL, rate NUMERIC(10,2) NOT NULL DEFAULT 0'),
  table('ot_recovery', 'recovery_id', "case_id INTEGER NOT NULL REFERENCES ot_cases(case_id) ON DELETE CASCADE, bay VARCHAR(20), arrived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), scores JSONB NOT NULL DEFAULT '[]', discharged_at TIMESTAMPTZ, discharged_to VARCHAR(12), override_reason TEXT, notes TEXT, recorded_by INTEGER"),
  'CREATE UNIQUE INDEX IF NOT EXISTS ot_recovery_once ON ot_recovery (case_id)',
  // payroll: statutory settings per clinic, per-employee flags and numbers, and the new pay lines
  table('payroll_settings', 'settings_id', 'pf_enabled BOOLEAN DEFAULT FALSE, pf_employee_pct NUMERIC(5,2) DEFAULT 12, pf_employer_pct NUMERIC(5,2) DEFAULT 12, pf_wage_ceiling NUMERIC(10,2) DEFAULT 15000, esi_enabled BOOLEAN DEFAULT FALSE, esi_employee_pct NUMERIC(5,2) DEFAULT 0.75, esi_employer_pct NUMERIC(5,2) DEFAULT 3.25, esi_wage_ceiling NUMERIC(10,2) DEFAULT 21000, pt_slabs JSONB DEFAULT \'[]\''),
  'CREATE UNIQUE INDEX IF NOT EXISTS payroll_settings_hospital ON payroll_settings (hospital_id)',
  ...columns('hospital_info', ['abdm_hip_id VARCHAR(40)']),
  // asked at sign-up; with the plan's doctors they decide the menu (utils/seats.js syncView). Empty = made before the question existed.
  ...columns('hospital_info', ['planned_doctors INTEGER', 'overnight_stays BOOLEAN']),
  ...columns('patients', ['abha_address VARCHAR(100)']),
  table('abdm_queue', 'queue_id', "patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, counter_id VARCHAR(20) NOT NULL, token_number INTEGER NOT NULL, abha_address VARCHAR(100), status VARCHAR(10) DEFAULT 'open', expires_at TIMESTAMP"),
  table('abdm_requests', 'req_id', "request_id VARCHAR(60) NOT NULL, kind VARCHAR(30), patient_id INTEGER, answer JSONB, done BOOLEAN DEFAULT FALSE"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_requests_rid ON abdm_requests (request_id)',
  ...columns('abdm_requests', ['sent JSONB']),
  table('abdm_care_contexts', 'care_context_id', "patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, visit_id VARCHAR(50), reference_number VARCHAR(70) NOT NULL, display VARCHAR(200), hi_type VARCHAR(40) DEFAULT 'OPConsultation', linked_at TIMESTAMPTZ"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_cc_ref ON abdm_care_contexts (hospital_id, reference_number)',
  ...columns('abdm_care_contexts', ['occurred_at TIMESTAMPTZ', 'admission_id INTEGER']),
  table('abdm_link_tokens', 'token_id', "patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, abha_address VARCHAR(100), token TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL"),
  table('abdm_link_sessions', 'session_id', "transaction_id VARCHAR(80) NOT NULL, patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE, link_ref VARCHAR(80)"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_ls_txn ON abdm_link_sessions (transaction_id)',
  ...columns('abdm_link_sessions', ['otp_hash VARCHAR(80)', 'otp_until TIMESTAMPTZ', 'tries INTEGER DEFAULT 0']),
  table('abdm_consents', 'abdm_consent_id', "consent_id VARCHAR(80) NOT NULL, status VARCHAR(20), patient_address VARCHAR(100), detail JSONB"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_consents_cid ON abdm_consents (consent_id)',
  table('abdm_transfers', 'transfer_id', "transaction_id VARCHAR(80), consent_id VARCHAR(80), status VARCHAR(20), detail JSONB"),
  // dental
  table('dental_teeth', 'row_id', 'patient_id INTEGER NOT NULL, tooth INTEGER NOT NULL, condition VARCHAR(12) NOT NULL, note VARCHAR(200), updated_by INTEGER'),
  'CREATE UNIQUE INDEX IF NOT EXISTS dental_teeth_one ON dental_teeth (hospital_id, patient_id, tooth)',
  table('dental_plan_items', 'item_id', "patient_id INTEGER NOT NULL, tooth INTEGER, procedure VARCHAR(40) NOT NULL, cost NUMERIC(10,2) DEFAULT 0, invoice_id INTEGER, status VARCHAR(10) DEFAULT 'planned', note VARCHAR(200), done_on DATE, visit_id INTEGER, created_by INTEGER"),
  ...columns('dental_plan_items', ['invoice_id INTEGER']), // added after first release: existing clinics need the alter
  table('dental_chairs', 'chair_id', 'name VARCHAR(40) NOT NULL, is_active BOOLEAN DEFAULT TRUE'),
  table('dental_implants', 'implant_id', 'patient_id INTEGER NOT NULL, tooth INTEGER NOT NULL, maker VARCHAR(80), model VARCHAR(80), size VARCHAR(40), lot_no VARCHAR(60), serial_no VARCHAR(60), placed_on DATE, note VARCHAR(200), created_by INTEGER'),
  ...columns('appointments', ['chair_id INTEGER']),
  table('dental_sittings', 'sitting_id', 'patient_id INTEGER NOT NULL, item_id INTEGER NOT NULL, sitting_date DATE NOT NULL, note VARCHAR(500), created_by INTEGER'),
  table('dental_quotes', 'quote_id', 'patient_id INTEGER NOT NULL, items JSONB NOT NULL, total NUMERIC(10,2) NOT NULL, valid_until DATE, accepted_at TIMESTAMPTZ, created_by INTEGER'),
  table('dental_consents', 'consent_id', 'patient_id INTEGER NOT NULL, item_id INTEGER, procedure VARCHAR(40), consent_text TEXT NOT NULL, signed_name VARCHAR(120) NOT NULL, relation VARCHAR(30) NOT NULL, signature TEXT NOT NULL, created_by INTEGER'),
  ...columns('dental_plan_items', ['details JSONB']),
  ...columns('dental_sittings', ['step VARCHAR(60)']),
  // per-doctor plans: an empty value means a flat plan with no seat limit, so existing subscribers keep theirs
  ...columns('plans', ['facility VARCHAR(10)', 'included_doctors INTEGER', 'extra_doctor_price NUMERIC(10,2)']),
  ...columns('hospital_subscriptions', ['doctor_seats INTEGER']),
  // extra branches bought by a main clinic (hospital_id), per year
  table('branch_addons', 'addon_id', "branches INTEGER NOT NULL, status VARCHAR(12) NOT NULL, amount NUMERIC(10,2) NOT NULL, ends_at TIMESTAMPTZ"),
  table('dental_visits', 'visit_id', 'patient_id INTEGER NOT NULL, visit_date DATE NOT NULL, complaint VARCHAR(300), findings TEXT, procedure_notes TEXT, next_visit_on DATE, created_by INTEGER'),
  // FHIR API access keys (only a hash of the key is kept)
  table('fhir_keys', 'key_id', 'name VARCHAR(80) NOT NULL, key_hash VARCHAR(64) NOT NULL, key_hint VARCHAR(8), revoked_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ'),
  'CREATE UNIQUE INDEX IF NOT EXISTS fhir_keys_hash ON fhir_keys (key_hash)',
  // HL7 v2: our facility name, where to send, what was sent, and a log
  table('hl7_settings', 'settings_id', 'facility VARCHAR(40), out_host VARCHAR(120), out_port INTEGER, enabled_at TIMESTAMPTZ'),
  'CREATE UNIQUE INDEX IF NOT EXISTS hl7_settings_h ON hl7_settings (hospital_id)',
  'CREATE UNIQUE INDEX IF NOT EXISTS hl7_settings_facility ON hl7_settings (facility) WHERE facility IS NOT NULL',
  table('hl7_sent', 'sent_id', 'kind VARCHAR(4) NOT NULL, entity_id VARCHAR(40) NOT NULL'),
  'CREATE UNIQUE INDEX IF NOT EXISTS hl7_sent_once ON hl7_sent (hospital_id, kind, entity_id)',
  table('hl7_log', 'log_id', 'direction VARCHAR(3) NOT NULL, message_type VARCHAR(12), control_id VARCHAR(40), status VARCHAR(10), detail TEXT'),
  // appraisals
  table('appraisal_cycles', 'cycle_id', "name VARCHAR(80) NOT NULL, period_start DATE NOT NULL, period_end DATE NOT NULL, criteria JSONB NOT NULL, status VARCHAR(8) DEFAULT 'open'"),
  table('appraisals', 'appraisal_id', "cycle_id INTEGER NOT NULL, employee_id INTEGER NOT NULL, reviewer_id INTEGER NOT NULL, status VARCHAR(10) DEFAULT 'assigned', goals JSONB DEFAULT '[]', self_ratings JSONB, self_comment TEXT, mgr_ratings JSONB, mgr_comment TEXT, score NUMERIC(3,2), grade VARCHAR(30), submitted_at TIMESTAMPTZ, reviewed_at TIMESTAMPTZ, finalized_at TIMESTAMPTZ, acknowledged_at TIMESTAMPTZ, employee_reply TEXT"),
  'CREATE UNIQUE INDEX IF NOT EXISTS appraisals_once ON appraisals (cycle_id, employee_id)',
  // ambulance desk and canteen counter
  table('ambulance_vehicles', 'vehicle_id', 'vehicle_no VARCHAR(20) NOT NULL, vehicle_type VARCHAR(30), driver_name VARCHAR(100), driver_phone VARCHAR(20), is_active BOOLEAN NOT NULL DEFAULT TRUE'),
  'CREATE UNIQUE INDEX IF NOT EXISTS ambulance_vehicles_no ON ambulance_vehicles (hospital_id, vehicle_no)',
  table('ambulance_trips', 'trip_id', `vehicle_id INTEGER NOT NULL REFERENCES ambulance_vehicles(vehicle_id), patient_name VARCHAR(150), patient_phone VARCHAR(20),
    pickup VARCHAR(300) NOT NULL, drop_to VARCHAR(300), driver_name VARCHAR(100), notes VARCHAR(500), started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    picked_at TIMESTAMPTZ, completed_at TIMESTAMPTZ, cancelled BOOLEAN NOT NULL DEFAULT FALSE, charge NUMERIC(10,2), payment_mode VARCHAR(10), recorded_by INTEGER`),
  'CREATE UNIQUE INDEX IF NOT EXISTS ambulance_one_open_trip ON ambulance_trips (vehicle_id) WHERE completed_at IS NULL AND cancelled IS NOT TRUE',
  table('canteen_items', 'item_id', 'name VARCHAR(100) NOT NULL, price NUMERIC(10,2) NOT NULL, is_active BOOLEAN NOT NULL DEFAULT TRUE'),
  'CREATE UNIQUE INDEX IF NOT EXISTS canteen_items_name ON canteen_items (hospital_id, LOWER(name))',
  table('canteen_sales', 'sale_id', 'bill_no INTEGER NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, payment_mode VARCHAR(10) NOT NULL, customer VARCHAR(100), client_ref VARCHAR(60) NOT NULL, sold_by INTEGER, cancelled BOOLEAN NOT NULL DEFAULT FALSE, cancelled_by INTEGER'),
  'CREATE UNIQUE INDEX IF NOT EXISTS canteen_sales_bill ON canteen_sales (hospital_id, bill_no)',
  'CREATE UNIQUE INDEX IF NOT EXISTS canteen_sales_ref ON canteen_sales (hospital_id, client_ref)',
  // the two screens in the menu of an existing database (a new one gets them from sidebarTabsSeed). Roles are
  // given them only when the row is first added, so access an admin later takes away stays away.
  ...[['8.26', 'OPD - Ambulance', '/ambulance', 'reception|nurs|doctor|emergency|driver'], ['8.27', 'OPD - Canteen', '/canteen', 'reception|billing|cashier|canteen|kitchen']]
    .map(([code, name, route, roles]) => `WITH added AS (
      INSERT INTO tab_master (hospital_id, section_id, tab_name, tab_code, tab_routes, is_active)
      SELECT hospital_id, section_id, '${name}', '${code}', '${route}', TRUE FROM tab_master WHERE tab_code = '8.1'
      ON CONFLICT (tab_code) DO NOTHING RETURNING tab_id, tab_code)
    INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active)
    SELECT r.hospital_id, r.role_name, a.tab_id, a.tab_code, TRUE FROM added a JOIN role_tab_access r ON r.tab_code = '8.1' AND r.is_active
    WHERE LOWER(r.role_name) ~ '${roles}' ON CONFLICT (hospital_id, role_name, tab_code) DO NOTHING`),
  ...columns('ambulance_trips', ['patient_id INTEGER', 'invoice_id INTEGER', 'lat NUMERIC(9,6)', 'lng NUMERIC(9,6)', 'located_at TIMESTAMPTZ']),
  table('canteen_settings', 'settings_id', 'gst_rate NUMERIC(4,2) NOT NULL DEFAULT 0, gstin VARCHAR(15)'),
  'CREATE UNIQUE INDEX IF NOT EXISTS canteen_settings_h ON canteen_settings (hospital_id)',
  ...columns('canteen_sales', ['gst_rate NUMERIC(4,2) NOT NULL DEFAULT 0', 'gstin VARCHAR(15)']),
  // staff meals
  table('staff_meal_settings', 'settings_id', "prices JSONB NOT NULL DEFAULT '{}', monthly_cap NUMERIC(10,2)"),
  'CREATE UNIQUE INDEX IF NOT EXISTS staff_meal_settings_h ON staff_meal_settings (hospital_id)',
  table('staff_meals', 'meal_id', 'employee_id INTEGER NOT NULL, meal_date DATE NOT NULL, meal_type VARCHAR(12) NOT NULL, unit_price NUMERIC(10,2) NOT NULL, waived BOOLEAN DEFAULT FALSE, recorded_by INTEGER'),
  'CREATE UNIQUE INDEX IF NOT EXISTS staff_meals_once ON staff_meals (employee_id, meal_date, meal_type)',
  ...columns('payroll', ['meal_deduction NUMERIC(12,2) DEFAULT 0']),
  // IVF
  table('ivf_cycles', 'cycle_id', "patient_id INTEGER NOT NULL, cycle_type VARCHAR(20) NOT NULL, status VARCHAR(10) DEFAULT 'active', started_on DATE NOT NULL, partner_name VARCHAR(120), protocol VARCHAR(120), created_by INTEGER"),
  table('ivf_events', 'event_id', "cycle_id INTEGER NOT NULL, kind VARCHAR(12) NOT NULL, details JSONB NOT NULL, recorded_by INTEGER, recorded_at TIMESTAMPTZ DEFAULT NOW()"),
  table('ivf_embryos', 'embryo_id', "cycle_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, label VARCHAR(30) NOT NULL, day INTEGER NOT NULL, grade VARCHAR(6), status VARCHAR(12) DEFAULT 'culture', tank VARCHAR(20), canister VARCHAR(20), straw VARCHAR(20), position VARCHAR(20), frozen_on DATE, thawed_on DATE, transferred_cycle_id INTEGER, transferred_on DATE"),
  "CREATE UNIQUE INDEX IF NOT EXISTS ivf_embryo_slot ON ivf_embryos (hospital_id, tank, canister, straw, position) WHERE status = 'frozen'",
  table('ivf_log', 'log_id', "cycle_id INTEGER NOT NULL, embryo_id INTEGER, action VARCHAR(12) NOT NULL, by_user INTEGER, by_name VARCHAR(120), witness_id INTEGER, witness_name VARCHAR(120), details JSONB, at TIMESTAMPTZ DEFAULT NOW()"),
  // optical shop
  table('optical_prescriptions', 'rx_id', 'patient_id INTEGER NOT NULL, rx JSONB NOT NULL, issued_on DATE DEFAULT CURRENT_DATE, issued_by INTEGER'),
  table('optical_frames', 'frame_id', 'sku VARCHAR(40) NOT NULL, brand VARCHAR(60) NOT NULL, model VARCHAR(60), colour VARCHAR(40), price NUMERIC(10,2) DEFAULT 0, qty INTEGER DEFAULT 0'),
  'CREATE UNIQUE INDEX IF NOT EXISTS optical_frames_sku ON optical_frames (hospital_id, sku)',
  table('optical_orders', 'order_id', "patient_id INTEGER NOT NULL, prescription_id INTEGER, frame_id INTEGER, lens_type VARCHAR(80) NOT NULL, frame_price NUMERIC(10,2) DEFAULT 0, lens_price NUMERIC(10,2) DEFAULT 0, advance NUMERIC(10,2) DEFAULT 0, paid_later NUMERIC(10,2) DEFAULT 0, status VARCHAR(12) DEFAULT 'ordered', ready_at TIMESTAMPTZ, delivered_at TIMESTAMPTZ, created_by INTEGER"),
  // ayurveda pharmacy
  table('ayur_formulations', 'formulation_id', "name VARCHAR(120) NOT NULL, kind VARCHAR(20) DEFAULT 'other', source VARCHAR(120), ingredients JSONB NOT NULL, base_output NUMERIC, output_unit VARCHAR(12), instructions TEXT"),
  table('ayur_herbs', 'herb_id', "name VARCHAR(80) NOT NULL, unit VARCHAR(8) DEFAULT 'g', qty NUMERIC(12,3) DEFAULT 0, reorder_level NUMERIC(12,3) DEFAULT 0"),
  table('ayur_batches', 'batch_id', "formulation_id INTEGER NOT NULL, batch_no VARCHAR(30) NOT NULL, times NUMERIC NOT NULL, used JSONB, status VARCHAR(10) DEFAULT 'prepared', qc JSONB, output_qty NUMERIC, prepared_by INTEGER, qc_by INTEGER, qc_at TIMESTAMPTZ"),
  // video visits and refill requests
  table('video_visits', 'visit_id', "patient_id INTEGER NOT NULL, doctor_id INTEGER NOT NULL, scheduled_at TIMESTAMPTZ NOT NULL, status VARCHAR(12) DEFAULT 'scheduled', reason VARCHAR(300), room VARCHAR(80) NOT NULL, consent_at TIMESTAMPTZ, patient_joined_at TIMESTAMPTZ, doctor_joined_at TIMESTAMPTZ, created_by INTEGER"),
  table('refill_requests', 'request_id', "patient_id INTEGER NOT NULL, prescription_id VARCHAR(50) NOT NULL, note VARCHAR(500), status VARCHAR(10) DEFAULT 'pending', reason VARCHAR(300), new_prescription_id VARCHAR(50), decided_by INTEGER, decided_at TIMESTAMPTZ"),
  // radiology flags: normal / abnormal / critical on the report, and the log of critical findings told to a doctor
  ...columns('investigation_orders', ['rad_flag VARCHAR(10)', 'rad_flag_finding VARCHAR(200)']),
  ...columns('investigation_orders', ['verified_by INTEGER', 'verified_at TIMESTAMPTZ', 'verify_note VARCHAR(500)']), // second doctor's check of a signed report
  table('radiology_critical_alerts', 'alert_id', 'order_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, finding VARCHAR(200) NOT NULL, flagged_by_name VARCHAR(120), flagged_at TIMESTAMPTZ DEFAULT NOW(), informed_to VARCHAR(150), method VARCHAR(12), note VARCHAR(500), informed_by_name VARCHAR(120), informed_by_user INTEGER, informed_at TIMESTAMPTZ'),
  'CREATE UNIQUE INDEX IF NOT EXISTS radiology_critical_order ON radiology_critical_alerts (order_id)',
  // asset depreciation: hospital defaults, and optional terms on each asset
  table('depreciation_settings', 'setting_id', "method VARCHAR(4) DEFAULT 'SLM', life_years INTEGER DEFAULT 10, salvage_pct NUMERIC(5,2) DEFAULT 5"),
  'CREATE UNIQUE INDEX IF NOT EXISTS depreciation_settings_hospital ON depreciation_settings (hospital_id)',
  ...columns('asset_master', ['dep_method VARCHAR(4)', 'dep_life_years INTEGER', 'dep_salvage_pct NUMERIC(5,2)', 'dep_start_date DATE']),
  // purchase approvals: who made and who approved, and each hospital's approval limit
  ...columns('purchase_requisition', ['created_by_user INTEGER', 'approved_by_user INTEGER']),
  ...columns('purchase_order', ['created_by_user INTEGER', 'approved_by_user INTEGER']),
  table('purchase_settings', 'setting_id', 'po_limit NUMERIC(14,2) DEFAULT 50000, allow_self_approval BOOLEAN DEFAULT FALSE'),
  'CREATE UNIQUE INDEX IF NOT EXISTS purchase_settings_hospital ON purchase_settings (hospital_id)',
  // queue extras: priority patients, counter a token is called to, minutes per patient
  ...columns('opd_visits', ["queue_priority VARCHAR(10) DEFAULT 'normal'", 'priority_reason VARCHAR(100)', 'called_counter VARCHAR(30)']),
  table('queue_settings', 'setting_id', "minutes INTEGER DEFAULT 10, counters JSONB DEFAULT '[]'"),
  'CREATE UNIQUE INDEX IF NOT EXISTS queue_settings_hospital ON queue_settings (hospital_id)',
  // form builder: forms a hospital designs, and the entries filled in
  table('custom_forms', 'form_id', "name VARCHAR(100) NOT NULL, description VARCHAR(300), fields JSONB DEFAULT '[]', status VARCHAR(10) DEFAULT 'draft', version INTEGER DEFAULT 1, created_by_name VARCHAR(120)"),
  table('custom_form_entries', 'entry_id', "form_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, form_name VARCHAR(100), version INTEGER, fields JSONB NOT NULL, answers JSONB NOT NULL, filled_by_name VARCHAR(120), filled_by_user INTEGER, filled_at TIMESTAMPTZ DEFAULT NOW()"),
  'CREATE INDEX IF NOT EXISTS custom_form_entries_idx ON custom_form_entries (hospital_id, patient_id, filled_at DESC)',
  // referral tracker: referrals out to another department or hospital, followed to an outcome
  table('referral_tracker', 'referral_id', "patient_id INTEGER NOT NULL, kind VARCHAR(10) NOT NULL, urgency VARCHAR(10) DEFAULT 'routine', to_department VARCHAR(100), to_doctor VARCHAR(100), to_facility VARCHAR(150), reason VARCHAR(500) NOT NULL, clinical_summary TEXT, status VARCHAR(12) DEFAULT 'requested', history JSONB DEFAULT '[]', outcome TEXT, referred_by_name VARCHAR(120), referred_by_user INTEGER"),
  'CREATE INDEX IF NOT EXISTS referral_tracker_idx ON referral_tracker (hospital_id, status, created_at DESC)',
  // nursing: vitals extras, medicine orders and doses, care plans
  'ALTER TABLE ipd_vitals ADD COLUMN IF NOT EXISTS consciousness VARCHAR(20)',
  'ALTER TABLE ipd_vitals ADD COLUMN IF NOT EXISTS on_oxygen BOOLEAN DEFAULT FALSE',
  'ALTER TABLE ipd_vitals ADD COLUMN IF NOT EXISTS recorded_by_name VARCHAR(120)',
  'ALTER TABLE ipd_vitals ADD COLUMN IF NOT EXISTS recorded_by_user INTEGER',
  table('nursing_orders', 'order_id', "admission_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, medicine VARCHAR(120) NOT NULL, dose VARCHAR(60) NOT NULL, route VARCHAR(20), prn BOOLEAN DEFAULT FALSE, times JSONB DEFAULT '[]', start_date DATE NOT NULL, end_date DATE, instructions VARCHAR(300), status VARCHAR(10) DEFAULT 'active', ordered_by_name VARCHAR(120), stopped_by_name VARCHAR(120), stopped_at TIMESTAMPTZ"),
  'CREATE INDEX IF NOT EXISTS nursing_orders_idx ON nursing_orders (hospital_id, admission_id, status)',
  table('nursing_doses', 'dose_id', 'order_id INTEGER NOT NULL, admission_id INTEGER NOT NULL, scheduled_at TIMESTAMPTZ NOT NULL, status VARCHAR(20) NOT NULL, given_at TIMESTAMPTZ, reason VARCHAR(200), by_name VARCHAR(120), by_id INTEGER'),
  'CREATE UNIQUE INDEX IF NOT EXISTS nursing_doses_once ON nursing_doses (order_id, scheduled_at)',
  table('nursing_care_plans', 'plan_id', "admission_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, problem VARCHAR(200) NOT NULL, goal VARCHAR(300) NOT NULL, interventions TEXT NOT NULL, target_date DATE, status VARCHAR(10) DEFAULT 'active', evaluation VARCHAR(500), created_by_name VARCHAR(120), reviewed_by_name VARCHAR(120), reviewed_at TIMESTAMPTZ"),
  'CREATE INDEX IF NOT EXISTS nursing_care_plans_idx ON nursing_care_plans (hospital_id, admission_id)',
  // lab flags: critical limits and critical-value alerts
  table('lab_critical_limits', 'limit_id', 'name VARCHAR(100) NOT NULL, low NUMERIC, high NUMERIC, unit VARCHAR(20)'),
  'CREATE UNIQUE INDEX IF NOT EXISTS lab_critical_limits_name ON lab_critical_limits (hospital_id, lower(name))',
  table('lab_critical_alerts', 'alert_id', 'result_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, test_name VARCHAR(255), param VARCHAR(100) NOT NULL, value VARCHAR(40), direction VARCHAR(5), unit VARCHAR(20), acknowledged_at TIMESTAMPTZ, acknowledged_by VARCHAR(120), informed_to VARCHAR(120), note VARCHAR(300)'),
  'CREATE UNIQUE INDEX IF NOT EXISTS lab_critical_alerts_once ON lab_critical_alerts (result_id, param)',
  // paediatrics: growth, vaccines, newborn unit
  table('paeds_records', 'record_id', "patient_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL, recorded_at TIMESTAMPTZ NOT NULL, details JSONB DEFAULT '{}', notes TEXT, recorded_by INTEGER, recorded_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS paeds_records_idx ON paeds_records (hospital_id, patient_id, kind, recorded_at DESC)',
  // OB-GYN: pregnancies and their visits
  table('ob_pregnancies', 'pregnancy_id', "patient_id INTEGER NOT NULL, lmp DATE NOT NULL, edd DATE NOT NULL, edd_source VARCHAR(20), gravida INTEGER, para INTEGER, abortions INTEGER, living INTEGER, previous_csection BOOLEAN DEFAULT FALSE, blood_group VARCHAR(4), status VARCHAR(20) DEFAULT 'active', notes TEXT, created_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS ob_pregnancies_idx ON ob_pregnancies (hospital_id, patient_id, status)',
  table('ob_records', 'record_id', "pregnancy_id INTEGER NOT NULL, patient_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL, recorded_at TIMESTAMPTZ NOT NULL, details JSONB DEFAULT '{}', notes TEXT, recorded_by INTEGER, recorded_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS ob_records_idx ON ob_records (hospital_id, pregnancy_id, recorded_at DESC)',
  // ophthalmology: eye records and images
  table('eye_records', 'record_id', "patient_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL, recorded_at TIMESTAMPTZ NOT NULL, details JSONB DEFAULT '{}', notes TEXT, recorded_by INTEGER, recorded_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS eye_records_idx ON eye_records (hospital_id, patient_id, kind, recorded_at DESC)',
  table('eye_images', 'image_id', 'patient_id INTEGER NOT NULL, eye VARCHAR(5) NOT NULL, image_type VARCHAR(20) NOT NULL, mime VARCHAR(20) NOT NULL, data BYTEA NOT NULL, taken_at TIMESTAMPTZ DEFAULT NOW(), notes VARCHAR(300), recorded_by INTEGER, recorded_by_name VARCHAR(120)'),
  'CREATE INDEX IF NOT EXISTS eye_images_idx ON eye_images (hospital_id, patient_id)',
  // psychiatry: questionnaires, mental status exam, risk checklist, therapy notes, medicines
  table('psychiatry_records', 'record_id', "patient_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL, recorded_at TIMESTAMPTZ NOT NULL, score INTEGER, details JSONB DEFAULT '{}', notes TEXT, recorded_by INTEGER, recorded_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS psychiatry_records_idx ON psychiatry_records (hospital_id, patient_id, kind, recorded_at DESC)',
  // diabetes care: sugar log, HbA1c, insulin, foot exams, yearly checks
  table('diabetes_records', 'record_id', "patient_id INTEGER NOT NULL, kind VARCHAR(20) NOT NULL, recorded_at TIMESTAMPTZ NOT NULL, value NUMERIC(7,2), context VARCHAR(20), details JSONB DEFAULT '{}', notes TEXT, recorded_by INTEGER, recorded_by_name VARCHAR(120)"),
  'CREATE INDEX IF NOT EXISTS diabetes_records_idx ON diabetes_records (hospital_id, patient_id, kind, recorded_at DESC)',
  // income tax on salary (TDS)
  ...columns('payroll', ['tds NUMERIC(12,2) DEFAULT 0']),
  ...columns('payroll_settings', ['tds_enabled BOOLEAN DEFAULT FALSE', 'tan VARCHAR(10)', 'employer_pan VARCHAR(10)']),
  // what clinics pay ManagerXP online (routes/planPay.js): plans and extra branches
  table('platform_payments', 'platform_payment_id', "kind VARCHAR(10) NOT NULL, plan_id INTEGER, quantity INTEGER, amount NUMERIC(10,2) NOT NULL, total NUMERIC(10,2) NOT NULL, base_ends_at TIMESTAMPTZ, days INTEGER NOT NULL, order_id VARCHAR(60) UNIQUE NOT NULL, status VARCHAR(10) NOT NULL, gateway_payment_id VARCHAR(60), paid_at TIMESTAMPTZ, buyer_gstin VARCHAR(15), buyer_state VARCHAR(2), invoice_no VARCHAR(16) UNIQUE, invoice JSONB"),
  // one running invoice number per financial year, shared by all clinics (so no hospital_id)
  'CREATE TABLE IF NOT EXISTS platform_invoice_numbers (fy VARCHAR(5) PRIMARY KEY, last INTEGER NOT NULL)',
  // go-live: the patient's number in the old system
  ...columns('patients', ['legacy_id VARCHAR(50)']),
  // NABH-style safety registers (entries are never edited or deleted, only closed)
  table('safety_logs', 'log_id', "kind VARCHAR(30) NOT NULL, happened_at TIMESTAMPTZ NOT NULL, location VARCHAR(120), summary VARCHAR(300) NOT NULL, severity VARCHAR(30), details JSONB, status VARCHAR(10) DEFAULT 'open', action_taken TEXT, reported_by INTEGER, reported_by_name VARCHAR(120), closed_by_name VARCHAR(120), closed_at TIMESTAMPTZ"),
  "CREATE INDEX IF NOT EXISTS safety_logs_idx ON safety_logs (hospital_id, kind, happened_at DESC)",
  // two-step login (authenticator app)
  ...columns('employees', ['totp_secret VARCHAR(64)', 'totp_enabled BOOLEAN DEFAULT FALSE', 'totp_recovery JSONB']),
  // waiting-room TV: when a token was last called
  ...columns('opd_visits', ['called_at TIMESTAMPTZ']),
  // pay a bill online: one row per payment link
  table('online_payments', 'online_payment_id', "invoice_id INTEGER NOT NULL, token VARCHAR(60) UNIQUE NOT NULL, amount NUMERIC(12,2) NOT NULL, gateway VARCHAR(20) DEFAULT 'razorpay', gateway_order_id VARCHAR(60), gateway_payment_id VARCHAR(60), status VARCHAR(25) DEFAULT 'created', paid_at TIMESTAMPTZ, note TEXT, created_by INTEGER"),
  "CREATE INDEX IF NOT EXISTS online_payments_order_idx ON online_payments (gateway_order_id)",
  // consultation fee paid while booking: no bill exists until the money arrives; refunds are recorded on the same row
  ...columns('online_payments', ['appointment_id INTEGER', 'refund_id VARCHAR(60)', 'refunded_at TIMESTAMPTZ', 'refunded_by INTEGER']),
  'ALTER TABLE online_payments ALTER COLUMN invoice_id DROP NOT NULL',
  // what each plan leaves out, and how many departments it allows (empty = no limit)
  ...columns('plans', ['excluded_features JSONB', 'max_departments INTEGER']),
  // each clinic's own way of taking money (Razorpay secrets are encrypted), and what the patient says they paid by UPI or bank page
  table('clinic_payments', 'clinic_payment_id', "razorpay_key_id VARCHAR(60), razorpay_secret TEXT, razorpay_hook TEXT, upi_id VARCHAR(100), upi_name VARCHAR(80), bank_link VARCHAR(300)"),
  'CREATE UNIQUE INDEX IF NOT EXISTS clinic_payments_one ON clinic_payments (hospital_id)',
  ...columns('online_payments', ['claim_reference VARCHAR(60)']),
  // insurance claims: what the insurer said at each step, and the bill the claim was made from
  ...columns('claim_tracking', ['rejection_reason TEXT', 'patient_share NUMERIC(12,2) DEFAULT 0', 'invoice_ids JSONB', 'resubmitted_count INTEGER DEFAULT 0', 'submitted_at TIMESTAMPTZ', 'settled_at TIMESTAMPTZ']),
  table('claim_events', 'event_id', "claim_id INTEGER NOT NULL, action VARCHAR(30), from_status VARCHAR(30), to_status VARCHAR(30), amount NUMERIC(12,2), note TEXT, by_user INTEGER"),
  // M3: we ask for another hospital's records. A request can give several artefacts (one per hospital); each is fetched on its own.
  table('abdm_consent_requests', 'request_row_id', "patient_id INTEGER, abha_address VARCHAR(100), purpose VARCHAR(20), hi_types JSONB, date_from TIMESTAMPTZ, date_to TIMESTAMPTZ, erase_at TIMESTAMPTZ, status VARCHAR(20) DEFAULT 'REQUESTED', abdm_request_id VARCHAR(80), message TEXT, requested_by VARCHAR(120), status_at TIMESTAMPTZ DEFAULT NOW()"),
  table('abdm_artefacts', 'artefact_row_id', "consent_id VARCHAR(80) NOT NULL, abdm_request_id VARCHAR(80), status VARCHAR(20), detail JSONB, erase_at TIMESTAMPTZ, status_at TIMESTAMPTZ DEFAULT NOW()"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_artefacts_cid ON abdm_artefacts (consent_id)',
  table('abdm_fetches', 'fetch_id', "consent_id VARCHAR(80), patient_id INTEGER, push_token VARCHAR(80), private_key TEXT, nonce VARCHAR(80), transaction_id VARCHAR(80), hip_id VARCHAR(80), status VARCHAR(20) DEFAULT 'ASKED', message TEXT, pages_seen INTEGER DEFAULT 0, page_count INTEGER, results JSONB DEFAULT '[]'::jsonb"),
  'CREATE UNIQUE INDEX IF NOT EXISTS abdm_fetches_tok ON abdm_fetches (push_token)',
  table('abdm_received', 'received_id', "consent_id VARCHAR(80), transaction_id VARCHAR(80), patient_id INTEGER, care_context_reference VARCHAR(100), hi_type VARCHAR(40), content TEXT, erased_at TIMESTAMPTZ"),
  table('abha_consent', 'consent_id', "employee_id INTEGER, worker_name VARCHAR(200), beneficiary_name VARCHAR(255), abha_number VARCHAR(20), version VARCHAR(10)"),
  ...columns('salary_structure', ['pf_applicable BOOLEAN DEFAULT TRUE', 'esi_applicable BOOLEAN DEFAULT TRUE', 'uan VARCHAR(20)', 'esi_no VARCHAR(20)', 'pan VARCHAR(10)', 'fee_share_pct NUMERIC(5,2) DEFAULT 0']),
  ...columns('payroll', ['pf_wage NUMERIC(12,2) DEFAULT 0', 'pf_employee NUMERIC(12,2) DEFAULT 0', 'pf_employer NUMERIC(12,2) DEFAULT 0', 'esi_employee NUMERIC(12,2) DEFAULT 0', 'esi_employer NUMERIC(12,2) DEFAULT 0',
    'professional_tax NUMERIC(12,2) DEFAULT 0', 'fee_share_base NUMERIC(12,2) DEFAULT 0', 'fee_share_amount NUMERIC(12,2) DEFAULT 0', 'paid_days NUMERIC(5,1) DEFAULT 0']),
  // age is shown on queues, slips and receipts but was only filled when someone typed it: derive it from the date of birth
  `CREATE OR REPLACE FUNCTION patients_set_age() RETURNS trigger AS $$
   BEGIN
     IF NEW.date_of_birth IS NOT NULL THEN
       NEW.age := date_part('year', age(CURRENT_DATE, NEW.date_of_birth))::int;
     END IF;
     RETURN NEW;
   END $$ LANGUAGE plpgsql`,
  'DROP TRIGGER IF EXISTS patients_age ON patients',
  'CREATE TRIGGER patients_age BEFORE INSERT OR UPDATE OF date_of_birth ON patients FOR EACH ROW EXECUTE FUNCTION patients_set_age()',
  `UPDATE patients SET age = date_part('year', age(CURRENT_DATE, date_of_birth))::int
    WHERE date_of_birth IS NOT NULL AND age IS DISTINCT FROM date_part('year', age(CURRENT_DATE, date_of_birth))::int`,
  // default master templates (global, edited by the super admin) and what each hospital got from them
  `CREATE TABLE IF NOT EXISTS master_templates (template_key VARCHAR(60) PRIMARY KEY, name VARCHAR(120) NOT NULL, facility VARCHAR(10) NOT NULL DEFAULT 'hospital',
    description TEXT, modules JSONB NOT NULL DEFAULT '[]', items JSONB NOT NULL DEFAULT '{}', permissions JSONB NOT NULL DEFAULT '{}', version INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE, is_builtin BOOLEAN NOT NULL DEFAULT FALSE, updated_by VARCHAR(120), updated_at TIMESTAMPTZ DEFAULT NOW())`,
  `CREATE TABLE IF NOT EXISTS master_template_versions (template_key VARCHAR(60) NOT NULL, version INTEGER NOT NULL, snapshot JSONB NOT NULL, saved_by VARCHAR(120), saved_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (template_key, version))`,
  table('master_provision_log', 'log_id', "master VARCHAR(30) NOT NULL, code VARCHAR(80) NOT NULL, name VARCHAR(200), row_id INTEGER, outcome VARCHAR(12) NOT NULL, template_key VARCHAR(60), template_version INTEGER"),
  'CREATE UNIQUE INDEX IF NOT EXISTS master_provision_log_uq ON master_provision_log (hospital_id, master, code)',
  ...columns('hospital_info', ['master_template VARCHAR(60)', 'master_template_version INTEGER', 'masters_initialized_at TIMESTAMPTZ', 'online_booking BOOLEAN DEFAULT FALSE', 'speciality VARCHAR(60)']),
];

export async function applySchemaFixes(pool) {
  for (const sql of STATEMENTS) {
    try {
      await pool.query(sql);
    } catch (error) {
      // one screen's table must not stop the whole server
      console.error('⚠️  Schema fix skipped:', error.message, '::', sql.trim().split('\n')[0]);
    }
  }
}
