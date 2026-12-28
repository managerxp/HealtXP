# Plan: patient portal, speciality onboarding, dental, items from the two zips, subscriptions

Source zips: `GG.zip` (an older copy of this same project plus a patient website in `client/`, and a larger surgery and radiology module) and `dental_erp-main.zip` (a separate dental clinic system, different database design). Both were read only; nothing in them was run. Their code is **adapted into** our project, never copied over existing files.

Rules for every phase: one branch per phase, additive database changes only, tests before commit, nothing pushed until asked.

## What we already have
- Patient sign-in by one-time code (SMS or WhatsApp), and a portal showing reports, appointments, prescriptions, discharge summaries, video visits and refill requests.
- Doctor consultation fees, doctor slots and appointments inside the staff app.
- Default master templates, including dental, orthopaedic, eye, skin, paediatric, gynaecology, multi-speciality.
- Basic dental care (tooth findings, treatment plan, visit notes, invoice), surgery and theatre, radiology, online payments for bills, plans and subscriptions.

## Phase 1: patient booking and portal
- Public page per clinic or hospital: doctors, speciality, consultation fee (read from the fee the hospital set), open slots, "Call us" and WhatsApp buttons.
- Patient signs in with a **WhatsApp code only**, then books, cancels and reschedules a slot.
- Portal additions: bills and past payments, family members, feedback.
- Payment gateway at booking is left for later; the booking records the fee so payment can be added without rework.
- Depends on: the WhatsApp login-code template being approved.

## Phase 2: speciality at onboarding
- A clear "Speciality" dropdown on registration and self sign-up (Dental, Orthopaedic, Eye, ... Multi-speciality), driving the starting lists (already built) and which menu entries show.

## Phase 3: dental (from the dental zip)
- Picture tooth chart, chair-wise appointment calendar, treatment plan with priced quotation, multiple sittings per procedure, signed consent, holiday calendar.
- Already covered by our own modules, so not ported: pharmacy, inventory, billing, lab, radiology, multi-branch.

## Phase 4: hospital items from GG.zip
- Surgery and theatre: compare stage by stage with ours and add what is missing (pre-anaesthesia clearance, safety checklist, recovery monitoring, implant tracking, theatre billing and reports).
- Radiology: interpretation and verification steps, radiology lists.
- Portal pages: vitals, after-discharge follow-up.
- Each item is checked against the current screen first, so nothing is duplicated.

Status: the theatre items (fitness check, safety checklist, recovery, implants, theatre billing and reports) were already built. Added: second-doctor verification of scan reports, the patient's own readings in the portal, booking the follow-up after discharge.

## Phase 5: subscriptions, per doctor (clinics and hospitals)

Decided: both clinics and hospitals pay **per active doctor**. Prices are yours to set; clinics and hospitals can have different prices per doctor.

- **Who counts:** an active staff member whose role is Doctor, Consultant Doctor or Visiting Doctor. Nurses, reception and other staff are free. A person who works at two branches is counted once per account that lists them.
- **Plan setup (Super Admin):** price per doctor per month or year, separate clinic and hospital plans, optional minimum number of doctors, free trial as today.
- **Buying:** the hospital picks how many doctors to pay for and sees the total.
- **At the limit:** adding one more active doctor asks them to buy another seat. Patient records, billing and existing doctors keep working.
- **Changes mid-period:** added seats are charged for the days left; removed seats apply from the next renewal.
- **Reports:** Super Admin sees paid seats against active doctors for each hospital.
- **Existing subscriptions:** stay on their current plan until renewal.

Decided: a Visiting Doctor counts as a full paid seat, and both monthly and yearly billing are offered.

### Plans (agreed, prices before GST)

| Plan | Paid monthly | Paid yearly (per month) | Yearly total | Doctors included | Extra doctor, per month (monthly / yearly) |
|---|---|---|---|---|---|
| Clinic | Rs 3,999 per doctor | Rs 2,999 per doctor (25% off) | Rs 35,988 per doctor | charged per doctor | same as the plan price |
| Hospital Starter | Rs 10,000 | Rs 8,000 (20% off) | Rs 96,000 | 3 | Rs 2,500 / Rs 2,000 |
| Hospital Growth | Rs 15,000 | Rs 12,000 (20% off) | Rs 1,44,000 | 6 | Rs 2,000 / Rs 1,600 |
| Enterprise | from Rs 30,000 | yearly contract | custom | 15 or more | in the contract |

How the doctor counts were chosen: Starter works out to about Rs 3,333 per doctor and Growth to Rs 2,500, against Rs 3,999 (monthly) or Rs 2,999 (yearly) for a clinic. A hospital gets a moderate volume discount without the hospital plan becoming a cheap way to run a clinic. Hospital plans are for accounts registered as a hospital.

Enterprise, proposed terms (confirm each before promising it to a customer):

- Service level: 99.5% monthly uptime; a service credit if missed.
- Support: named account manager, priority phone and WhatsApp; system-down answered within 1 hour, other urgent issues within 4 working hours.
- Onboarding: data migration, staff training, go-live help.
- Extras: multiple branches, API and HL7/FHIR connections, custom reports, backup restore drill every quarter.

Note: the service today runs on one server, so do not promise more than 99.5% until there is a standby server and monitoring.

Status: built. Six plans are added at the prices above (Enterprise stays by hand). A clinic or hospital asks for one, and the super admin activates it under Subscription Plans once paid. Not built: taking the payment inside the app, and GST on an invoice.

## Phase 6: payments and later
- Pay the consultation fee while booking, refunds on cancel.

Decided: paying online is the patient's choice, and staff approve each refund.

Status: built. A patient can pay the fee for a booking from their portal; the bill is made when the money arrives. A cancelled paid booking is listed under Patient portal link, where the clinic admin presses Refund. Needs the Razorpay keys on the server. All clinics' payments go into that one Razorpay account.

## Not decided
- Whether `dental_erp-main` is yours to reuse (check the licence if someone else wrote it).
