# eMedHub vs HealthXP: every module, every feature

Read on 2026-12-25 from https://emedhub.in/products and the 23 product pages under it, plus /solutions, /nabh, /whatsapp-integration, /security, /emr-software and /sprint-releases. Their pages list 6 features per module (138 in all). The short descriptions under each feature are the same template text, so the feature names are the real information.

Status: **Have** = built and works, **Partial** = some of it exists, **Missing** = nothing in HealthXP. "Have" was checked against the code (menu, screens, routes), not assumed. Partial items say what is there and what is not.

Their site claims "23+ modules, 350+ hospitals, 99.9% uptime". The header stats on the products page differ from the body text (16+/253+/71.9% against 23+/350+/99.9%), so treat their numbers as marketing.

## Update, 2026-12-25: what has been built since this list was made

The rows below were written before the build started and are **not** re-marked one by one. Built since, each on its own local branch (none pushed), in this order: insurance claims, drug warnings, online payments, waiting-room TV, security and NABH registers, go-live kit, TDS and Form 16, diabetology, psychiatry, ophthalmology, OB-GYN, paediatrics, lab flags, nursing station, referrals, form builder, queue extras, purchase approvals, depreciation, purchase analytics, radiology flags, teleconsultation and refill requests, optical shop, Ayurveda pharmacy, IVF, staff meals, appraisals, dental chart and plan, dental billing.

Still open: **mobile app** (one app for patients and staff, planned for later), analyser/LIS machine interface and PACS connection (need real equipment to test), SMS (WhatsApp only today), insurer portal / NHCX cashless links, ABDM milestone 4, and dental X-ray attachments.

## Clinical (5 modules)

| Module | Feature | Status | Notes / what to build |
|---|---|---|---|
| Hospital Information System | Patient registration and management | Have | |
| | Admission / discharge / transfer | Have | Admit, bed chart, discharge clearance |
| | Bed management and allocation | Have | Bed chart, manage beds |
| | Real-time census dashboard | Partial | IPD dashboard exists. Build: one live "beds full / free / by ward" board |
| | NABH-compliant documentation | Partial | Safety registers, audit trail, consents. Build: policy/SOP document store, NABH checklist tracker |
| | Multi-branch support | Have | Multi-clinic and branch overview |
| Electronic Health Records | Specialty-wise clinical templates | Partial | Cardiology, neurology, oncology, orthopaedics, paediatrics, dental. Missing: eye, OB-GYN, diabetes, psychiatry, GP |
| | ABDM / ABHA integration | Have | M1 done; M2/M3 built, not yet tested on sandbox; M4 not started |
| | Cross-department timeline | Have | EMR encounters |
| | Smart prescription builder | Have | Drug search, interaction and allergy warnings |
| | Medical history tracking | Have | |
| | Customisable workflows | Partial | Print layouts only. Build: per-clinic form builder (fields and sections) |
| Outpatient Management | Token / queue management | Have | |
| | Doctor consultation module | Have | |
| | Prescription generation | Have | |
| | Follow-up scheduling | Have | |
| | Referral management | Partial | Referral appears in discharge summary and print. Build: referral letter + referral register (to/from, status) |
| | OPD billing integration | Have | |
| Inpatient Management | Bed allocation and tracking | Have | |
| | Nursing notes and charts | Partial | Daily nursing rounds. Build: vitals chart, intake/output, medication administration record (MAR) |
| | Treatment plan management | Partial | Doctor rounds. Build: structured care plan with goals and review |
| | Discharge summary generation | Have | |
| | IP billing and advance tracking | Have | Advance payments module |
| | Ward / room management | Have | |
| Patient Portal | Online appointment booking | Have | |
| | Report viewing and download | Have | |
| | Bill payment gateway | Have | Razorpay (needs your keys) |
| | Teleconsultation access | **Missing** | Build: video visit (booking, link, doctor and patient join, e-prescription after) |
| | Medical history access | Have | |
| | Prescription refill requests | Partial | Refill reminders to patients exist. Build: patient "request refill" button and doctor approval queue |

## Specialty EMR (6 modules)

| Module | Feature | Status | Notes / what to build |
|---|---|---|---|
| General Physician | Smart consultation templates | Partial | Favourite prescriptions exist. Build: condition templates (fever, hypertension...) |
| | Common diagnosis library | Have | ICD master |
| | Drug interaction alerts | Have | Starter list of about 30 pairs; needs clinician review |
| | Follow-up reminders | Have | WhatsApp follow-up reminders |
| | Referral letter generation | Partial | Same gap as referral management |
| | Investigation ordering | Have | |
| Ophthalmology | Visual acuity recording | **Missing** | Build: eye exam form, both eyes, with and without glasses |
| | Slit lamp examination | **Missing** | Build: structured findings per eye part |
| | Retinal imaging integration | **Missing** | Build: attach fundus/OCT images to the eye record (DICOM viewer can be reused) |
| | Surgical planning tools | **Missing** | Build: eye surgery planning on top of the OT module |
| | IOL calculation | **Missing** | Build: standard IOL power formulas (SRK/T etc.) with K and axial length |
| | Follow-up tracking | Partial | Generic follow-up exists |
| Obstetrics and Gynaecology | Antenatal care tracking | **Missing** | Build: pregnancy record (LMP, EDD, visits, weight, BP, scans) |
| | Delivery management | **Missing** | Build: labour and delivery record, partograph, newborn details |
| | Fetal monitoring records | **Missing** | Build: fetal heart rate and scan entries on the pregnancy record |
| | Postnatal care plans | **Missing** | Build: postnatal visits and mother/baby checks |
| | Gynaecological procedures | **Missing** | Build: procedure templates and notes |
| | High-risk pregnancy alerts | **Missing** | Build: rule flags (age, BP, diabetes, previous C-section) |
| Paediatrics | Growth chart tracking | Have | Growth percentiles, head circumference |
| | Vaccination schedule | Partial | Vaccination history captured. Build: full schedule (national schedule), due/overdue list, WhatsApp vaccine reminder tied to it |
| | Developmental milestones | Have | |
| | Paediatric drug dosing | **Missing** | Build: weight-based dose calculator in the prescription screen |
| | NICU management | **Missing** | NICU exists only as a ward name. Build: NICU chart (feeds, phototherapy, ventilator days) |
| | Child health records | Partial | Covered by the paediatric form; no single child health card |
| Diabetology | Blood glucose tracking | **Missing** | Build: glucose log per patient with chart |
| | HbA1c trend analysis | **Missing** | Build: trend chart from lab results (HbA1c) |
| | Complication screening | **Missing** | Build: yearly checklist (eye, kidney, foot, nerve) with due dates |
| | Insulin dose management | **Missing** | Build: insulin regimen record |
| | Diet plan integration | Partial | Diet prescription exists for inpatients. Build: link to a diabetes diet plan |
| | Foot examination records | **Missing** | Build: foot exam form |
| Psychiatry | PHQ-9 / GAD-7 scoring | **Missing** | Build: two questionnaires with auto score and severity band |
| | Mental status examination | **Missing** | Build: MSE form |
| | Therapy session notes | **Missing** | Build: session notes with confidential access |
| | Medication management | Partial | General prescribing only |
| | Risk assessment tools | **Missing** | Build: suicide/violence risk checklist |
| | Progress tracking | **Missing** | Build: score trend over visits |

## Diagnostics (2 modules)

| Module | Feature | Status | Notes / what to build |
|---|---|---|---|
| Laboratory | Sample collection and tracking | Have | Collection, verify sample |
| | Barcode / QR integration | Have | Sample labels |
| | Auto-validation rules | **Missing** | Build: rules that auto-approve results inside range and hold the rest |
| | Report generation | Have | Report layout customisation |
| | Normal range flagging | Partial | Reference ranges and interpretation exist. Build: clear H/L/critical flags on the report |
| | LIS / analyser integration | **Missing** | Build: machine interface (HL7/ASTM) so results arrive without typing. Needs a real analyser to test |
| Radiology | DICOM viewer integration | Have | |
| | Structured reporting | Partial | Free-text report. Build: structured fields per study type |
| | PACS connectivity | Partial | Viewer and upload. Build: connect to a hospital PACS / modality |
| | Worklist management | Have | |
| | Critical alert system | **Missing** | Build: "critical finding" flag that alerts the ordering doctor |
| | Report templates | Partial | Build: template library per study (chest X-ray, USG...) |

## Pharmacy (3 modules)

| Module | Feature | Status | Notes / what to build |
|---|---|---|---|
| Pharmacy | Inventory management | Have | |
| | Prescription processing | Have | |
| | Drug interaction alerts | Partial | At prescribing. Build: also at dispensing counter |
| | Batch and expiry tracking | Have | Stock and expiry |
| | Purchase order management | Partial | Vendors and GRN exist. Build: purchase orders from pharmacy low stock |
| | Auto-reorder alerts | Partial | Reorder level on the drug form. Build: low-stock alert list and suggested order |
| Ayurveda Pharmacy | Classical formulation library | **Missing** | Build: formulation master (Ayurvedic classics) |
| | Custom preparation tracking | **Missing** | Build: in-house preparation batches |
| | Herb inventory management | **Missing** | Build: raw herb stock |
| | Batch processing | **Missing** | Build: batch record from herbs to finished medicine |
| | Quality control records | **Missing** | Build: QC checklist per batch |
| | Practitioner-specific dispensing | **Missing** | Build: dispense rules per practitioner |
| Optical CRM | Lens prescription management | **Missing** | Build: spectacle prescription record |
| | Frame inventory tracking | **Missing** | Build: frame stock (reuse inventory) |
| | Order processing and billing | **Missing** | Build: optical order, job card, delivery |
| | Customer follow-up system | **Missing** | Build: reminders (collection, annual check) |
| | Insurance / TPA claims | **Missing** | Reuse the claims module |
| | Multi-store support | Partial | Multi-store exists for inventory; optical stores not built |

## Administrative (7 modules)

| Module | Feature | Status | Notes / what to build |
|---|---|---|---|
| Appointment Management | Online booking portal | Have | |
| | SMS / WhatsApp reminders | Have | WhatsApp. SMS only if you add a provider |
| | Multi-doctor scheduling | Have | |
| | Slot management | Have | |
| | Walk-in handling | Have | Check-in |
| | Rescheduling and cancellation | Have | |
| Queue Management | Real-time queue display | Have | Waiting-room TV |
| | Automated routing | Partial | Nurse queue to doctor queue is automatic. Build: routing to lab/pharmacy counters |
| | Wait time estimation | **Missing** | Build: estimate from queue length and average consult time |
| | SMS notifications | Partial | WhatsApp only |
| | Priority queue support | Partial | Emergency triage exists; no priority flag in the OPD queue (senior citizen, emergency) |
| | Multi-counter management | **Missing** | Build: counters/rooms with "now serving" per counter |
| HR Management | Attendance tracking | Have | |
| | Leave management | Have | |
| | Payroll processing | Have | PF, ESI, professional tax, TDS, bank file |
| | Employee self-service | Have | My attendance, leave, payslips |
| | Shift management | Have | |
| | Performance tracking | **Missing** | Build: appraisal cycles, goals, scores |
| Asset Management | Asset tracking and tagging | Have | |
| | Maintenance scheduling | Have | Preventive maintenance and breakdown |
| | Depreciation tracking | **Missing** | Build: yearly depreciation and book value |
| | Warranty management | Have | AMC contracts and expiry reminders |
| | Procurement integration | Partial | Build: asset created from GRN |
| | Asset audit reports | Partial | Build: physical verification report |
| Purchase Management | Purchase requisitions | Partial | Ward indents exist; no purchase requisition |
| | Vendor management | Have | |
| | GRN processing | Have | |
| | Purchase order tracking | Partial | Build: PO status (open, partly received, closed) |
| | Approval workflows | **Missing** | Build: approval chain by amount |
| | Purchase analytics | Partial | Build: spend by vendor and item |
| TPA Integration | Pre-authorisation management | Have | |
| | Claim submission | Have | Claim from bill |
| | Settlement tracking | Have | Part payments, TDS |
| | Rejection management | Have | Reason, resubmit |
| | Insurance master database | Have | |
| | Cashless processing | Partial | Manual. Build: insurer/TPA portal links or NHCX when you want to |
| Canteen Management | Menu management | Have | Food item master |
| | Patient diet plans | Have | Diet prescription and meal templates |
| | Staff meal tracking | **Missing** | Build: staff meal register and monthly deduction |
| | Inventory control | Partial | Uses general inventory |
| | Billing integration | Partial | Build: meal charges to the patient bill |
| | Nutritional information | Have | Food master holds nutrition values |

## Beyond the 23 modules (other pages on their site)

| Item | Status | Notes / what to build |
|---|---|---|
| IVF and fertility solution (stimulation, embryology, cryobank, NARTSR reporting, witness verification) | **Missing** | A whole specialty pack. Large |
| Diagnostic lab as a standalone product (test order to report, TAT reports) | Partial | Lab works; build a turnaround-time report |
| Eye hospital pack (vision records, IOL and OT planning, optical store connected to chart) | **Missing** | = Ophthalmology + Optical above |
| WhatsApp: lab report, OP, IP and pharmacy invoices, appointment cancellation, reminders, vaccination reminder, every message on its own switch | Have | Built and switchable; real sending needs your account set up |
| Security: tenant isolation, encryption, backups, role access, audit trail | Have | Row-level isolation, backups, two-step login, audit. Encryption at rest depends on your server disk |
| NABH page (10 chapters of standards) | Partial | Safety registers built. Build: chapter-wise NABH checklist with evidence upload |
| Patient app and clinic app (Android and iOS) | **Missing** | Build: patient app first (portal as an app), then staff app |
| Custom / tailored software | n/a | A service, not a module |
| Data migration and training in 2 to 4 weeks | Partial | Go-live kit: checklist, patient import, guides. Build: import for services, prices and medicines |
| Release notes (version 18.1, 23 Jun 2026) | n/a | A PDF at emedhub.in/media/release-notes.pdf. I did not download it; say if you want it read |
| Pricing (page data shows 3 plans, INR 4,999 to 14,999) | n/a | Marketing; see their /pricing page |

## Totals

Across their 23 module pages (138 features): **60 Have, 34 Partial, 44 Missing.** Fully missing modules: Ayurveda Pharmacy, Optical CRM. Mostly missing: Ophthalmology, OB-GYN, Diabetology, Psychiatry.

## What to build, in the order I would do it

1. **Specialty packs that need only forms and charts** (cheap, many features each): Diabetology (6), Psychiatry (6), Ophthalmology (6), OB-GYN (6). That is 24 features.
2. **Paediatric gaps**: vaccination schedule with due list, weight-based dosing, NICU chart.
3. **Lab and radiology quality**: abnormal and critical flags, auto-validation, critical-finding alert, report templates. Analyser (LIS) interface later, it needs a real machine.
4. **Clinical records depth**: MAR and vitals chart for nurses, care plans, referral letters and register, form builder.
5. **Queue extras**: priority flag, wait-time estimate, counters.
6. **Purchase and assets**: approval workflow, purchase requisition and order status, depreciation, analytics.
7. **Teleconsultation** and **patient refill requests**.
8. **Mobile apps** (patient app first).
9. **Optical** and **Ayurveda pharmacy**: whole modules, only if you have clinics that need them.
10. **IVF pack**: largest; only with a clinic ready to guide the design.
11. **Staff meal tracking** and canteen billing.
12. **Performance appraisals**.

Where HealthXP is ahead of their list: online payment links, drug-interaction at prescribing, e-claims history, DICOM upload, payroll with TDS, waiting-room TV with voice, ABDM staff screens, safety registers, two-step login, backups, go-live checklist, dental, oncology, cardiology, neurology, blood bank, CSSD, emergency triage and OT. None of those appear on their module list.
