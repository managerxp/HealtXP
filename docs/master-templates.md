# Default master templates

When a hospital or clinic is registered, HealthXP can fill its starting lists (roles, departments and so on) from a template. This note covers how it works, what each template holds, how to roll it out, and what it does not do. Everything here was built and tested on the local database only; nothing has been run on the live site.

## 1. What was found in the project

| List | Table | Name column | Notes |
|---|---|---|---|
| Roles | `roles` | `role` | No unique rule on the name. Staff keep the role as plain text, not a link. |
| Designations | `designations` | `designation` | Same as roles. |
| Departments | `departments` | `department` | Same as roles. |
| Specializations | `specializations` | `name` | Unique per hospital. |
| Qualifications | `qualifications` | `qualification_name` | Unique name. |
| Leave types | `leave_type_master` | `leave_name`, `leave_code` | Unique code per hospital. |
| Units of measure | `uom_master` | `uom_name`, `unit` | Unique name per hospital. |
| Menu access | `role_tab_access`, `tab_master` | `role_name`, `tab_code` | One row per role and menu entry. |

Not found as lists of their own, so **not filled**: ward, bed and room types, patient categories, blood groups, payment modes, shift types, appointment types, and a doctor-specialization-role list. Other lists exist (service, tax, store, test category and so on) but are left empty on purpose, because they carry prices, tax rates or reference ranges that must come from the hospital.

## 2. Architecture

```
Super Admin
  |-- Default master templates page --> /api/master-templates (list, edit, duplicate, turn on/off, versions)
  |-- Existing hospitals tab ---------> /api/master-templates/hospitals/:id/preview | apply
  |
Registration form (MasterDataBox) --> POST /api/hospital-info
                                          |  one database transaction
                                          |-- hospital, address, contact, admin employee
                                          |-- SAVEPOINT -> provisionNewHospital()
                                          |       apply(): lock hospital, plan, insert, log, permissions
                                          |   on failure: roll back to the savepoint only
                                          `-- COMMIT  (response carries "masters" summary or error)

master_templates (+ master_template_versions)   what a template holds, with versions
master_provision_log                            what was already handled per hospital, by stable code
hospital_info.master_template / _version / masters_initialized_at
```

How a run decides, per item (matched by a stable code made from the name, and by name ignoring case):

1. Already in the hospital's log (created earlier, even if renamed, switched off or deleted since): **skipped**.
2. A record with the same name exists and is active: **existing**, remembered in the log, not duplicated.
3. Same name exists but is switched off: **skipped**, never switched back on.
4. Leave type whose code is used by a different leave type: **conflicting**, not added.
5. Otherwise: **created** and logged.

Two runs on one hospital take turns (a database lock per hospital), so running twice or at the same time cannot create duplicates.

## 3. Database changes

All additive and safe to repeat; they are created when the backend starts (`backend/config/schemaFixes.js`). No existing table is altered except three new empty columns on `hospital_info`.

- `master_templates`: template key, name, facility, description, modules, items, permissions, version, on/off, built-in flag.
- `master_template_versions`: a copy of every saved version.
- `master_provision_log`: per hospital, which list and code was handled, the record it points to, and the outcome. Unique on hospital, list and code.
- `hospital_info`: `master_template`, `master_template_version`, `masters_initialized_at` (all empty for existing hospitals).

## 4. Files

| File | Purpose |
|---|---|
| `backend/utils/masterTemplates.js` | The 10 built-in templates (data only). |
| `backend/services/masterProvisioning.js` | Seed built-ins, plan (preview), apply, and the registration hook. |
| `backend/routes/masterTemplates.js` | Super Admin API. |
| `backend/controllers/common/Hospitalinfo.Controller.js` | Registration calls the hook before the commit. |
| `backend/middleware/authz.js`, `backend/server.js` | Route is Super Admin only and mounted at `/api/master-templates`. |
| `frontend/src/pages/MasterTemplates.jsx` | Templates page and "Existing hospitals" tab. |
| `frontend/src/components/MasterDataBox.jsx` | Box on the registration form. |
| `frontend/src/modules/common/Hospitalinfo.jsx` | Sends the template choice with registration. |
| `backend/tests/e2e/master-templates.test.mjs` | The tests. |

## 5. API (all Super Admin only)

| Call | Does |
|---|---|
| `GET /api/master-templates` | List with counts. |
| `GET /api/master-templates/:key` | One template with its versions. |
| `GET /api/master-templates/:key/versions/:n` | An earlier version. |
| `POST /api/master-templates` | Create. |
| `PUT /api/master-templates/:key` | Edit; makes a new version. |
| `POST /api/master-templates/:key/duplicate` | Copy. |
| `PATCH /api/master-templates/:key/active` | Turn on or off. |
| `POST /api/master-templates/preview` | What a template would create for a new hospital (registration form). |
| `GET /api/master-templates/hospitals/:id/preview` | What is new, existing, skipped, conflicting for an existing hospital. Changes nothing. |
| `POST /api/master-templates/hospitals/:id/apply` | Adds the missing items and returns the summary. |

Registration (`POST /api/hospital-info`) accepts `master_template`, `initialize_masters` (default on; `false` turns it off), `modules`, `master_exclude` and `master_extra`. The response has a `masters` summary, or an `error` message if filling failed (the hospital is still created).

## 6. How lists link together

Staff records keep role, designation, department and specialization as **text names**, so the lists are not joined by numbers in this project. Nothing was invented to change that. What is linked:

- Every created row carries the new hospital's own `hospital_id`, so hospitals never share or see each other's lists.
- Each row's database id is read back after insert and stored in `master_provision_log`, never typed in.
- Menu access rows take their `tab_id` from `tab_master` by menu code at run time.
- Template specialization names were checked against the consultation panel mapping (for example "Dentist" opens the dental panel).

Links between lists (for example which department a designation belongs to) are **not** stored, because the project has no place for them.

## 7. Starting permissions

Menu access is added only for roles that currently have **no** access rows in that hospital, only from codes that exist in `tab_master`, and never for any admin role. Codes are the same ones already used by the baseline hospital; anything not clearly mapped is left unassigned.

| Role | Menu codes (hospital templates) |
|---|---|
| doctor | 1, 2, 8, 8.2, 8.3, 8.4, 8.5, 8.7, 9, 9.1, 9.3, 9.5, 9.7 |
| nurse | 1, 2, 3, 8, 8.1, 8.2, 8.6, 8.7, 9, 9.1, 9.3, 9.4, 9.6 |
| receptionist | 1, 2, 3, 8, 8.1, 8.7 |
| billing executive | 1, 23, 23.2, 23.3, 23.5 |
| pharmacist | 1, 40, 40.1, 40.2, 40.3, 40.5, 40.6, 40.7 |
| laboratory technician | 1, 18, 18.1, 18.2, 18.3, 18.4, 18.6 |
Clinic templates give doctor and nurse the same codes without the `9` ward entries, and have no pharmacist or lab technician (the multi-speciality clinic adds both). Roles with no row here (Cashier, Accountant, Ward Manager and so on) get **no** access until the hospital admin assigns it.

## 8. What each facility type gets

| Template | For | Roles | Designations | Departments | Specializations | Qualifications | Leave types | Units of measure | Roles with menu access |
|---|---|---|---|---|---|---|---|---|---|
| General Clinic (`general-clinic`) | clinic | 7 | 8 | 5 | 1 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Multi-Speciality Clinic (`multi-speciality-clinic`) | clinic | 11 | 10 | 15 | 12 | 15 | 0 | 12 | doctor, nurse, receptionist, billing executive, pharmacist, laboratory technician |
| General Hospital (`general-hospital`) | hospital | 20 | 22 | 16 | 10 | 15 | 5 | 12 | doctor, nurse, receptionist, pharmacist, laboratory technician, billing executive |
| Multi-Speciality Hospital (`multi-speciality-hospital`) | hospital | 26 | 30 | 37 | 27 | 15 | 5 | 12 | doctor, nurse, receptionist, pharmacist, laboratory technician, billing executive |
| Dental Clinic (`dental-clinic`) | clinic | 8 | 8 | 10 | 7 | 4 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Paediatric Clinic (`paediatric-clinic`) | clinic | 7 | 8 | 5 | 2 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Eye Clinic (`eye-clinic`) | clinic | 7 | 8 | 5 | 1 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Skin Clinic (`skin-clinic`) | clinic | 7 | 8 | 5 | 1 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Gynaecology Clinic (`gynaecology-clinic`) | clinic | 7 | 8 | 5 | 2 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |
| Orthopaedic Clinic (`orthopaedic-clinic`) | clinic | 7 | 8 | 5 | 2 | 15 | 0 | 0 | doctor, nurse, receptionist, billing executive |


Full lists for four of them follow; the other clinic templates are the General Clinic set with their own specialization and department names.

### General Clinic

Modules assumed: none

- **Roles:** Doctor, Consultant Doctor, Visiting Doctor, Nurse, Receptionist, Billing Executive, Cashier
- **Designations:** Consultant, Junior Consultant, Duty Doctor, Staff Nurse, Receptionist, Billing Executive, Cashier, Hospital Administrator
- **Departments:** General Medicine, Reception, Nursing, Billing, Administration
- **Specializations:** General Physician
- **Qualifications:** MBBS, MD, MS, DNB, BDS, MDS, BAMS, BHMS, B.Sc Nursing, GNM, DMLT, B.Pharm, D.Pharm, MBA, Diploma
- **Leave types:** 
- **Units of measure:** 

### General Hospital

Modules assumed: ipd, ot, emergency, pharmacy, lab, radiology, hr

- **Roles:** Doctor, Consultant Doctor, Visiting Doctor, Nurse, Receptionist, Billing Executive, Cashier, Nursing Supervisor, Front Office Executive, Accountant, Medical Records Officer, Hospital Manager, Ward Manager, Pharmacist, Pharmacy Manager, Laboratory Technician, Laboratory Manager, Radiologist, Radiology Technician, HR Manager
- **Designations:** Medical Director, Medical Superintendent, Chief Medical Officer, Senior Consultant, Consultant, Junior Consultant, Resident Medical Officer, Duty Doctor, Surgeon, Anesthesiologist, Staff Nurse, Head Nurse, Nursing Superintendent, Receptionist, Billing Executive, Cashier, Accountant, Hospital Administrator, Branch Manager, Physiotherapist, Ward Boy, Housekeeping Executive
- **Departments:** General Medicine, General Surgery, Pediatrics, Obstetrics and Gynecology, Orthopedics, Emergency Medicine, Nursing, Reception, Administration, Billing, Operation Theatre, Pharmacy, Laboratory, Radiology, Human Resources, Medical Records
- **Specializations:** General Physician, Pediatrician, Orthopedic Surgeon, General Surgeon, Gynecologist, Obstetrician, Anesthesiologist, Radiologist, Pathologist, Emergency Medicine Specialist
- **Qualifications:** MBBS, MD, MS, DNB, BDS, MDS, BAMS, BHMS, B.Sc Nursing, GNM, DMLT, B.Pharm, D.Pharm, MBA, Diploma
- **Leave types:** Casual Leave, Sick Leave, Earned Leave, Maternity Leave, Loss of Pay
- **Units of measure:** Tablet, Capsule, Strip, Bottle, Vial, Ampoule, Tube, Box, Piece, Pack, Milliliter, Gram

### Multi-Speciality Hospital

Modules assumed: ipd, icu, ot, emergency, pharmacy, lab, radiology, hr, inventory, finance

- **Roles:** Doctor, Consultant Doctor, Visiting Doctor, Nurse, Receptionist, Billing Executive, Cashier, Nursing Supervisor, Front Office Executive, Accountant, Medical Records Officer, Hospital Manager, Ward Manager, Pharmacist, Pharmacy Manager, Laboratory Technician, Laboratory Manager, Radiologist, Radiology Technician, OT Technician, Anesthesiologist, Surgeon, HR Manager, Inventory Manager, Store Keeper, Housekeeping Staff
- **Designations:** Medical Director, Medical Superintendent, Chief Medical Officer, Senior Consultant, Consultant, Junior Consultant, Resident Medical Officer, Duty Doctor, Surgeon, Anesthesiologist, Staff Nurse, Head Nurse, Nursing Superintendent, Receptionist, Billing Executive, Cashier, Accountant, Hospital Administrator, Branch Manager, Physiotherapist, Ward Boy, Housekeeping Executive, Store Manager, Store Keeper, HR Executive, OT Technician, Radiology Technician, Lab Technician, Pharmacist, Senior Pharmacist
- **Departments:** General Medicine, General Surgery, Pediatrics, Obstetrics and Gynecology, Orthopedics, Emergency Medicine, Nursing, Reception, Administration, Billing, Cardiology, Neurology, Dermatology, Ophthalmology, ENT, Dentistry, Psychiatry, Pulmonology, Gastroenterology, Nephrology, Urology, Oncology, Endocrinology, Anesthesiology, Physiotherapy, Maintenance, Housekeeping, Intensive Care, Operation Theatre, Pharmacy, Laboratory, Pathology, Radiology, Human Resources, Inventory, Finance and Accounts, Medical Records
- **Specializations:** General Physician, Pediatrician, Cardiologist, Neurologist, Orthopedic Surgeon, General Surgeon, Gynecologist, Obstetrician, Dermatologist, Ophthalmologist, ENT Specialist, Dentist, Psychiatrist, Pulmonologist, Gastroenterologist, Nephrologist, Urologist, Oncologist, Endocrinologist, Anesthesiologist, Radiologist, Pathologist, Emergency Medicine Specialist, Physiotherapist, Neonatologist, Neurosurgeon, Pediatric Surgeon
- **Qualifications:** MBBS, MD, MS, DNB, BDS, MDS, BAMS, BHMS, B.Sc Nursing, GNM, DMLT, B.Pharm, D.Pharm, MBA, Diploma
- **Leave types:** Casual Leave, Sick Leave, Earned Leave, Maternity Leave, Loss of Pay
- **Units of measure:** Tablet, Capsule, Strip, Bottle, Vial, Ampoule, Tube, Box, Piece, Pack, Milliliter, Gram

### Dental Clinic

Modules assumed: none

- **Roles:** Doctor, Consultant Doctor, Visiting Doctor, Nurse, Receptionist, Billing Executive, Cashier, Dental Assistant
- **Designations:** Chief Dental Surgeon, Consultant, Dental Surgeon, Dental Assistant, Receptionist, Billing Executive, Cashier, Hospital Administrator
- **Departments:** General Dentistry, Orthodontics, Endodontics, Periodontics, Prosthodontics, Oral Surgery, Pediatric Dentistry, Reception, Billing, Administration
- **Specializations:** Dentist, Orthodontist, Endodontist, Periodontist, Prosthodontist, Oral Surgeon, Pediatric Dentist
- **Qualifications:** BDS, MDS, Diploma, MBA
- **Leave types:** 
- **Units of measure:** 


## 9. Registration workflow

1. Super Admin opens Register hospital, enters the number of doctors and says whether patients stay overnight. That decides the starting lists and the menu: up to 5 doctors with nobody overnight get the shorter one.
2. The "Default master data" box picks the recommended starting set and shows counts per list.
3. "Preview and customize" lists every name; untick any to leave it out.
4. The tick-box "Automatically initialize default master data" is on by default; unticked, the hospital is created empty.
5. On Create, the hospital and its admin are created and the lists are filled in the same step.

## 10. Existing hospitals

Super Admin, Default master templates, "Existing hospitals" tab: choose the hospital (and optionally a template), press Preview, read the table (will add, already there, skipped, conflict), then "Initialize missing default masters". It adds only missing items, keeps every change the hospital made, never switches anything back on, never overwrites menu access, and does nothing until a person presses the button. Deploying the update does **not** touch any existing hospital.

## 11. Migration and deployment

Migration is automatic and additive: restarting the backend creates the three new tables and three empty columns. Built-in templates are written into the database the first time the Templates page, the API or a registration needs them (existing rows are never overwritten, so edits survive restarts).

Checklist for the live site (nothing below has been done; each step needs your go-ahead):

1. Take a database backup first.
2. Make sure the `master-templates` branch has been pushed and merged in its turn (it sits on top of the earlier branches).
3. Deploy, restart the backend, check the log shows no schema error.
4. Check the three new tables exist and `hospital_info` has the three new columns.
5. Open Super Admin, Default master templates: ten templates should be listed.
6. Check that `tab_master` is filled on the live site (permissions need it).
7. Register one test clinic and one test hospital; check counts and that only the admin employee exists; delete them afterwards.
8. Run Preview on one real hospital and read it before pressing apply anywhere.
9. Keep the registration box on its default (on). To go back to the old behaviour, untick it per registration.

Rollback: unticking the box restores the old behaviour for new hospitals. Created rows are ordinary list entries and can be edited or deleted by the hospital; the new tables can stay unused.

## 12. Tests and results

`backend/tests/e2e/master-templates.test.mjs`, run on a throwaway copy of the database: **8 of 8 pass.** They cover template data rules (no admin role, no duplicates, clinics have no wards), registration for hospital, clinic and a chosen template, counts, a second hospital left alone, no extra employees or patients, repeat runs, items renamed, switched off or deleted staying that way, four runs at once, menu access never overwritten and only real menu codes used, editing with versions, copies, turning a template off, a forced failure rolling back the lists while keeping the hospital, and access limited to Super Admin.
Existing tests re-run and still passing: custom forms (4), specialty consult (8), clinic flow (8), multi-clinic (4), permissions (14). The frontend build passes. The full set of about 70 test files was not re-run.

## 13. Limitations

- The new screens have not been opened in a browser yet; they are verified by build only.
- No doctor-specialization-role list, and no ward, bed, room, payment mode, patient category, blood group, shift or appointment type lists exist to fill.
- Module licensing is only a tag on template items plus a module list; the project has no per-hospital module switch.
- Branches of a clinic (`parent_hospital_id`) are not filled automatically; use the existing-hospital action.
- Links between lists are not stored.
- Permissions cover six roles only; other roles start with no menu access.
- Editing a template does not change hospitals already made, by design.
- Public self sign-up uses the standard set for its facility type.
