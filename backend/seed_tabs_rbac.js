import pool from './config/database.js';

// All tabs defined from Sidebar.jsx
const allTabs = [
  // Quick
  { name: 'Dashboard', code: '1', route: '/dashboard', section_code: 'DASHBOARD' },
  { name: 'Patients', code: '2', route: '/patients', section_code: 'PATIENTS' },
  { name: 'Patients Registration', code: '3', route: '/add-patient/basic', section_code: 'PATIENTS' },

  // OPD
  { name: 'OPD', code: '8', route: '/opd-checkin', section_code: 'OPD' },
  { name: 'OPD - Check-in', code: '8.1', route: '/opd-checkin', section_code: 'OPD' },
  { name: 'OPD - Case Sheet', code: '8.2', route: '/opd-casesheets', section_code: 'OPD' },
  { name: 'OPD - Examine', code: '8.3', route: '/opd-consultation', section_code: 'OPD' },
  { name: 'OPD - Lab Reports', code: '8.4', route: '/lab-reports', section_code: 'OPD' },
  { name: 'OPD - Prescriptions', code: '8.5', route: '/opd-prescriptions', section_code: 'OPD' },
  { name: 'OPD - Monitoring', code: '8.6', route: '/monitoring-dashboard', section_code: 'OPD' },
  { name: 'OPD - Active Visits', code: '8.7', route: '/active-visits', section_code: 'OPD' },

  // IPD
  { name: 'IPD', code: '9', route: '/ipd/dashboard', section_code: 'IPD' },
  { name: 'IPD - Dashboard', code: '9.1', route: '/ipd/dashboard', section_code: 'IPD' },
  { name: 'IPD - Admit Patient', code: '9.2', route: '/ipd/admission', section_code: 'IPD' },
  { name: 'IPD - Admitted Patients', code: '9.3', route: '/ipd/patients', section_code: 'IPD' },
  { name: 'IPD - Bed Chart', code: '9.4', route: '/ipd/bed-chart', section_code: 'IPD' },
  { name: 'IPD - Doctor Daily Rounds', code: '9.5', route: '/ipd/doctor-rounds', section_code: 'IPD' },
  { name: 'IPD - Daily Nursing Rounds', code: '9.6', route: '/ipd/nursing-rounds', section_code: 'IPD' },
  { name: 'IPD - Discharge Summary', code: '9.7', route: '/ipd/discharge-summary', section_code: 'IPD' },
  { name: 'IPD - Discharge Clearance', code: '9.8', route: '/ipd/clearance', section_code: 'IPD' },

  // Lab
  { name: 'Lab', code: '18', route: '/master-lab-tests', section_code: 'LAB' },
  { name: 'Lab - Lab Tests', code: '18.1', route: '/master-lab-tests', section_code: 'LAB' },
  { name: 'Lab - Sample Collection', code: '18.2', route: '/sample-collection', section_code: 'LAB' },
  { name: 'Lab - Verify Sample', code: '18.3', route: '/verify-sample', section_code: 'LAB' },
  { name: 'Lab - Result Entry', code: '18.4', route: '/add-test-result-entry', section_code: 'LAB' },
  { name: 'Lab - Interpretation', code: '18.5', route: '/lab-interpretation', section_code: 'LAB' },
  { name: 'Lab - Reports', code: '18.6', route: '/lab-reports', section_code: 'LAB' },
  { name: 'Lab - Verify Interpretation', code: '18.7', route: '/lab-interpretation-verification', section_code: 'LAB' },
  { name: 'Lab - Test Category', code: '18.8', route: '/lab-test-category', section_code: 'LAB' },
  { name: 'Lab - LOINC Codes', code: '18.9', route: '/lonic-codes', section_code: 'LAB' },
  { name: 'Lab - Labels', code: '18.10', route: '/lab-labels', section_code: 'LAB' },

  // Radiology
  { name: 'Radiology', code: '32', route: '/radiology-dashboard', section_code: 'RADIOLOGY' },
  { name: 'Radiology - Master', code: '32.1', route: '/radiology-master', section_code: 'RADIOLOGY' },
  { name: 'Radiology - Orders', code: '32.2', route: '/radiology-ordered', section_code: 'RADIOLOGY' },
  { name: 'Radiology - Dashboard', code: '32.3', route: '/radiology-dashboard', section_code: 'RADIOLOGY' },
  { name: 'Radiology - Interpretation', code: '32.4', route: '/radiology-interpretation', section_code: 'RADIOLOGY' },
  { name: 'Radiology - DICOM Viewer', code: '32.5', route: '/dicomm-view', section_code: 'RADIOLOGY' },
  { name: 'Radiology - Verify Reports', code: '32.6', route: '/radiology-verify-interpretation', section_code: 'RADIOLOGY' },

  // Billing
  { name: 'Billing', code: '23', route: '/billing-dashboard', section_code: 'BILLING' },
  { name: 'Billing - Payments', code: '23.2', route: '/payment', section_code: 'BILLING' },
  { name: 'Billing - Bill', code: '23.3', route: '/billing', section_code: 'BILLING' },
  { name: 'Billing - Quotations', code: '23.4', route: '/quotations', section_code: 'BILLING' },
  { name: 'Billing - Dashboard', code: '23.5', route: '/billing-dashboard', section_code: 'BILLING' },

  // Services
  { name: 'Services', code: '22', route: '/tax-master', section_code: 'SERVICES' },
  { name: 'Services - Tax', code: '22.1', route: '/tax-master', section_code: 'SERVICES' },
  { name: 'Services - Service-Item Map', code: '22.2', route: '/revised-service-item-mapping', section_code: 'SERVICES' },
  { name: 'Services - Discount', code: '22.3', route: '/discount-master', section_code: 'SERVICES' },
  { name: 'Services - Issuable Price', code: '22.4', route: '/issuable-items-price', section_code: 'SERVICES' },

  // Hospital Facility
  { name: 'Hospital', code: '14', route: '/manage-beds', section_code: 'ROOMS' },
  { name: 'Hospital - Buildings', code: '14.1.1', route: '/building-master', section_code: 'ROOMS' },
  { name: 'Hospital - Floors', code: '14.1.2', route: '/floor-master', section_code: 'ROOMS' },
  { name: 'Hospital - Wards', code: '14.1.3', route: '/wards-master', section_code: 'ROOMS' },
  { name: 'Hospital - Rooms', code: '14.1.4', route: '/rooms-master', section_code: 'ROOMS' },
  { name: 'Hospital - Beds', code: '14.1.5', route: '/bed-master', section_code: 'ROOMS' },
  { name: 'Hospital - Manage Beds', code: '14.1.6', route: '/manage-beds', section_code: 'ROOMS' },

  // Master Data
  { name: 'Master Data', code: '12', route: '/dashboard-access', section_code: 'MASTER' },
  { name: 'Master - Designations', code: '12.1', route: '/add-designation', section_code: 'MASTER' },
  { name: 'Master - Departments', code: '12.2', route: '/add-department', section_code: 'MASTER' },
  { name: 'Master - Roles', code: '12.3', route: '/add-role', section_code: 'MASTER' },
  { name: 'Master - Specializations', code: '12.4', route: '/add-specialization', section_code: 'MASTER' },
  { name: 'Master - Symptoms', code: '12.5', route: '/add-symptom', section_code: 'MASTER' },
  { name: 'Master - Slots', code: '12.7', route: '/master-slots', section_code: 'MASTER' },
  { name: 'Master - Med Categories', code: '12.8', route: '/medication-category', section_code: 'MASTER' },
  { name: 'Master - Consultations', code: '12.11', route: '/consultancy-master', section_code: 'MASTER' },
  { name: 'Master - ICD', code: '12.12', route: '/icd-master', section_code: 'MASTER' },
  { name: 'Master - Tab Master', code: '12.13', route: '/tab-master', section_code: 'MASTER' },
  { name: 'Master - Tab Access', code: '12.14', route: '/tab-access', section_code: 'MASTER' },
  { name: 'Master - Insurance', code: '12.15', route: '/insurance-master', section_code: 'MASTER' },
  { name: 'Master - Blood Pricing', code: '12.16', route: '/blood-component-pricing', section_code: 'MASTER' },
  { name: 'Master - Qualifications', code: '12.17', route: '/add-qualification', section_code: 'MASTER' },
  { name: 'Master - Work Locations', code: '12.18', route: '/work-locations', section_code: 'MASTER' },
  { name: 'Master - Tasks', code: '12.19', route: '/task-master', section_code: 'MASTER' },
  { name: 'Master - Dashboard Access', code: '12.20', route: '/dashboard-access', section_code: 'MASTER' },

  // Print Customization
  { name: 'Print Customization', code: '38', route: '/customization/lab-report', section_code: 'MASTER' },
  { name: 'Print - Lab Report Layout', code: '38.1', route: '/customization/lab-report', section_code: 'MASTER' },
  { name: 'Print - Prescription Layout', code: '38.2', route: '/customization/prescription', section_code: 'MASTER' },
  { name: 'Print - Bill & Receipt Layout', code: '38.3', route: '/customization/bill-receipt', section_code: 'MASTER' },

  // Inventory Master
  { name: 'Inventory Master', code: '21', route: '/items-master', section_code: 'ITEMS' },
  { name: 'Inventory Master - Categories', code: '21.1', route: '/items-category', section_code: 'ITEMS' },
  { name: 'Inventory Master - Sub Categories', code: '21.2', route: '/items-subcategory', section_code: 'ITEMS' },
  { name: 'Inventory Master - Items', code: '21.3', route: '/items-master', section_code: 'ITEMS' },
  { name: 'Inventory Master - Item Variants', code: '21.3.1', route: '/master/item-varient', section_code: 'ITEMS' },
  { name: 'Inventory Master - UOM Master', code: '21.4', route: '/master/uom-master', section_code: 'ITEMS' },
  { name: 'Inventory Master - Item Specs Parameter', code: '21.5', route: '/master/item-specs-parameter', section_code: 'ITEMS' },
  { name: 'Inventory Master - Item Specs Template', code: '21.6', route: '/master/item-specs-template', section_code: 'ITEMS' },
  { name: 'Inventory Master - Template Fields', code: '21.7', route: '/master/item-specs-template-fields', section_code: 'ITEMS' },
  { name: 'Inventory Master - Rates', code: '21.8', route: '/rates-master', section_code: 'ITEMS' },

  // Inventory
  { name: 'Inventory', code: '10', route: '/inventory/dashboard', section_code: 'INVENTORY' },
  { name: 'Inventory - Dashboard', code: '10.1.0', route: '/inventory/dashboard', section_code: 'INVENTORY' },
  { name: 'Inventory - Stores', code: '10.1.1', route: '/master/store-master', section_code: 'INVENTORY' },
  { name: 'Inventory - Store In-Charge', code: '10.1.2', route: '/master/store-incharge', section_code: 'INVENTORY' },
  { name: 'Inventory - Vendors', code: '10.1.3', route: '/master/vendor-master', section_code: 'INVENTORY' },
  { name: 'Inventory - Goods Receipt (GRN)', code: '10.1.4', route: '/inventory/grn', section_code: 'INVENTORY' },
  { name: 'Inventory - Stock & Inventory', code: '10.1.5', route: '/inventory/stock', section_code: 'INVENTORY' },
  { name: 'Inventory - Assets', code: '10.1.6', route: '/inventory/assets', section_code: 'INVENTORY' },
  { name: 'Inventory - Asset Movement', code: '10.1.7', route: '/inventory/assets/movement', section_code: 'INVENTORY' },
  { name: 'Inventory - Store Transfers', code: '10.1.8', route: '/inventory/non-asset-transfers', section_code: 'INVENTORY' },

  // Pharmacy
  { name: 'Pharmacy', code: '40', route: '/pharmacy-dashboard', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Dashboard', code: '40.1', route: '/pharmacy-dashboard', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Prescriptions', code: '40.2', route: '/pharmacy/prescriptions', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Dispense', code: '40.3', route: '/pharmacy/dispense', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Ward Indents', code: '40.4', route: '/pharmacy/requests', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Returns', code: '40.5', route: '/pharmacy/returns', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Stock & Expiry', code: '40.6', route: '/pharmacy/stock', section_code: 'PHARMACY' },
  { name: 'Pharmacy - Reports', code: '40.7', route: '/pharmacy/reports', section_code: 'PHARMACY' },

  // HR
  { name: 'HR', code: '4', route: '/employees', section_code: 'HR' },
  { name: 'HR - Employees', code: '4.1', route: '/employees', section_code: 'HR' },
  { name: 'HR - Employee Registration', code: '4.2', route: '/add-employee/basic', section_code: 'HR' },
  { name: 'HR - Shift Template', code: '4.3.1', route: '/add-shift-template', section_code: 'HR' },
  { name: 'HR - Assign Shift', code: '4.3.2', route: '/assign-shift', section_code: 'HR' },
  { name: 'HR - View Shifts', code: '4.3.3', route: '/view-shift', section_code: 'HR' },
  { name: 'HR - My Shifts', code: '4.3.4', route: '/my-shifts', section_code: 'HR' },
  { name: 'HR - Leave Approval', code: '4.5.1', route: '/leave-approval', section_code: 'HR' },
  { name: 'HR - Leave Credit', code: '4.5.2', route: '/leave-credit', section_code: 'HR' },
  { name: 'HR - Leave Apply', code: '4.5.3', route: '/leave-application', section_code: 'HR' },
  { name: 'HR - Leave Report', code: '4.5.4', route: '/leave-report', section_code: 'HR' },
  { name: 'HR - Holidays', code: '4.6', route: '/holidays', section_code: 'HR' },
  { name: 'HR - Attendance', code: '4.7.1', route: '/attendance', section_code: 'HR' },
  { name: 'HR - My Attendance', code: '4.7.2', route: '/my-attendance', section_code: 'HR' },
  { name: 'HR - Salary Structure', code: '4.8.1', route: '/salary-structure', section_code: 'HR' },
  { name: 'HR - Payroll', code: '4.8.2', route: '/payroll', section_code: 'HR' },
  { name: 'HR - Payslips', code: '4.8.3', route: '/my-payslips', section_code: 'HR' },
  { name: 'HR - Reports', code: '4.9', route: '/hr-reports', section_code: 'HR' },
  { name: 'HR - Leave Types', code: '4.10.1', route: '/leave-type', section_code: 'HR' },
  { name: 'HR - Credit Leave', code: '4.10.2', route: '/credit-leave', section_code: 'HR' },
  { name: 'HR - Apply Leave', code: '4.10.3', route: '/leave-apply', section_code: 'HR' },

  // Doctor Shifts
  { name: 'Doctor Shifts', code: '37', route: '/doctor-shifts', section_code: 'DOCTOR_SHIFTS' },
  { name: 'Doctor Shifts - Shifts', code: '37.1', route: '/doctor-shifts', section_code: 'DOCTOR_SHIFTS' },
  { name: 'Doctor Shifts - View', code: '37.2', route: '/view-doctor-shifts', section_code: 'DOCTOR_SHIFTS' },
  { name: 'Doctor Shifts - Appointments', code: '37.3', route: '/upcoming-appointments', section_code: 'DOCTOR_SHIFTS' }
];

// Predefined role access mappings
const roleMappings = {
  Doctor: [
    '1', '2', '3',
    '8', '8.1', '8.2', '8.3', '8.4', '8.5', '8.6', '8.7',
    '9', '9.1', '9.2', '9.3', '9.4', '9.5', '9.6', '9.7', '9.8',
    '18', '18.4', '18.5', '18.6',
    '32', '32.3', '32.2', '32.4', '32.5',
    '37', '37.1', '37.2', '37.3'
  ],
  Nurse: [
    '1', '2', '3',
    '8', '8.1', '8.6', '8.7',
    '9', '9.1', '9.2', '9.3', '9.4', '9.5', '9.6', '9.8',
    '37', '37.2'
  ],
  Pharmacist: [
    '1',
    '40', '40.1', '40.2', '40.3', '40.4', '40.5', '40.6', '40.7',
    '10', '10.1.0', '10.1.4', '10.1.5', '10.1.8',
    '21', '21.1', '21.2', '21.3', '21.8'
  ],
  'Lab Technician': [
    '1',
    '18', '18.1', '18.2', '18.3', '18.4', '18.5', '18.6', '18.7', '18.8', '18.9', '18.10'
  ],
  Radiologist: [
    '1',
    '32', '32.1', '32.2', '32.3', '32.4', '32.5', '32.6'
  ],
  Receptionist: [
    '1', '2', '3',
    '8', '8.1', '8.7',
    '37', '37.3'
  ],
  Billing: [
    '1', '2',
    '23', '23.2', '23.3', '23.4', '23.5',
    '22', '22.1', '22.2', '22.3', '22.4',
    '12', '12.15'
  ]
};

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Drop the UNIQUE(tab_name) constraint on tab_master if it exists, so duplicate names under different modules are allowed
    await client.query(`
      ALTER TABLE tab_master DROP CONSTRAINT IF EXISTS tab_master_tab_name_key;
    `);

    // Ensure tab_code is unique per hospital or globally
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'tab_master_hospital_tab_code_key'
        ) THEN
          BEGIN
            ALTER TABLE tab_master ADD CONSTRAINT tab_master_hospital_tab_code_key UNIQUE (hospital_id, tab_code);
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;
      END $$;
    `);

    // 2. Create role_tab_access table for proper RBAC
    await client.query(`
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

    // 3. Ensure hospital_info has at least 1 record
    const hospRes = await client.query('SELECT hospital_id FROM hospital_info LIMIT 1');
    const hospital_id = hospRes.rows.length > 0 ? hospRes.rows[0].hospital_id : 1;

    // 4. Ensure roles exist in roles table
    const standardRoles = ['admin', 'Doctor', 'Nurse', 'Pharmacist', 'Lab Technician', 'Radiologist', 'Receptionist', 'Billing', 'HR'];
    for (const r of standardRoles) {
      await client.query(`
        INSERT INTO roles (hospital_id, role, is_active)
        VALUES ($1, $2, TRUE)
        ON CONFLICT DO NOTHING
      `, [hospital_id, r]);
    }

    // 5. Fetch section ids
    const secRes = await client.query('SELECT section_id, section_code FROM sidebar_sections');
    const sectionMap = {};
    secRes.rows.forEach(s => {
      sectionMap[s.section_code] = s.section_id;
    });

    console.log(`Inserting ${allTabs.length} tabs into tab_master for hospital_id: ${hospital_id}...`);

    const insertedTabMap = {}; // code -> tab_id

    for (const tab of allTabs) {
      const section_id = sectionMap[tab.section_code] || 1;
      
      const res = await client.query(`
        INSERT INTO tab_master (hospital_id, section_id, tab_name, tab_code, tab_routes, is_active)
        VALUES ($1, $2, $3, $4, $5, TRUE)
        ON CONFLICT (tab_code) DO UPDATE
        SET tab_name = EXCLUDED.tab_name,
            tab_routes = EXCLUDED.tab_routes,
            section_id = EXCLUDED.section_id,
            is_active = TRUE
        RETURNING tab_id, tab_code;
      `, [hospital_id, section_id, tab.name, tab.code, tab.route]);

      insertedTabMap[res.rows[0].tab_code] = res.rows[0].tab_id;
    }

    console.log('All tabs inserted/updated in tab_master successfully!');

    // 6. Populate role_tab_access
    console.log('Populating role_tab_access mappings...');
    for (const [roleName, codes] of Object.entries(roleMappings)) {
      for (const code of codes) {
        const tab_id = insertedTabMap[code];
        if (tab_id) {
          await client.query(`
            INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active)
            VALUES ($1, $2, $3, $4, TRUE)
            ON CONFLICT (hospital_id, role_name, tab_code) DO UPDATE
            SET is_active = TRUE, tab_id = EXCLUDED.tab_id;
          `, [hospital_id, roleName, tab_id, code]);
        }
      }
    }

    console.log('Role tab access populated successfully!');

    await client.query('COMMIT');
    console.log('Seed completed successfully!');
    process.exit(0);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed error:', err);
    process.exit(1);
  } finally {
    client.release();
  }
}

seed();
