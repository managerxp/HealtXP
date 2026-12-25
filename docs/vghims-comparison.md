# What the VGHIMS screenshots have that HealthXP does not (2026-12-25)

Compared the top menu (Patients, OPD, IPD, Surgery, OT, Diagnostics, Pharmacy, Inventory & Assets, HR, Doctor Shifts, Finance, Master Data) and the patient portal with what is built here.

## Already in HealthXP
Patients, registration with dependent profiles, appointments, referrals, OPD check-in and active visits, case sheet, consultation, lab reports and prescriptions, the whole IPD flow, lab workflow and labels, radiology and the DICOM viewer, pharmacy, inventory and assets, HR, doctor shifts, finance, master data, Ctrl K search.

## CSSD (sterile supply): done in this stretch
The module already existed (receipt, inspection and packing, sterilization cycles, indicator validation, sterile stock, issue to wards, recalls, audit log, instrument and sterilizer masters) but no menu pointed to it. It now has a CSSD group in the menu, and a test covers the whole loop and that one hospital cannot see another's.

## Missing or thin
| Area | In the screenshots | In HealthXP today |
|---|---|---|
| Surgery | Separate pages: surgery orders, clearances, anaesthesia fitness, consent form, schedule and needs, pre-surgery vitals, execution, analytics | One Operation Theatre page: diary, booking, consent ticks, pre-op and WHO checklists, anaesthesia notes, operation note, implants, sign-off. No surgery order from the doctor, no fitness assessment, no pre-surgery vitals, no printable consent, no analytics |
| OT | Rental pricing, equipment management, post-operative recovery, billing reconciliation, OT dashboard and analytics | Not built. Theatre list only. The biomedical equipment module is not linked to OT |
| Patient portal | Book an appointment, vitals and charts, radiology and DICOM, billing, profile and settings | Lab reports, appointments (list only), video visits, prescriptions, discharge summaries, my data |
| Look and feel | Top menu bar with a panel under each item, F2 menu key, underlined shortcut letters | Left menu |

## Surgery and OT: built (branch surgery-ot)
Surgery orders with a worked-out status, anaesthesia fitness (ASA, airway, decision), pre-surgery vitals, printable consent, booking into the theatre diary (blocked until fit, except emergencies), recovery room with Aldrete scoring, OT rates and equipment with service dates, billing reconciliation with invoice creation, and an OT dashboard with analytics.
Not built: a separate screen for intra-operative notes (the existing Theatre Diary page already holds the checklists, operation note and implants).
