# HealthXP vs eMedHub (emedhub.in) — comparison

Source: eMedHub's public website (home, products, pricing, security, WhatsApp, solutions pages), read on 2026-12-24.
Their numbers (350+ hospitals, 4,000+ doctors, 99.9% uptime) are their own marketing claims; I could not verify them or how deep each module really is.
The HealthXP column is based on our code and earlier work, not a fresh line-by-line audit.

## 1. Who they are
Coimbatore + Hyderabad company (Tecnospice). Cloud HMS/HIMS + EHR for hospitals, clinics, labs. "Built by doctors", "go live in 7 days", ABDM-verified (since 2022), NABH-ready. Hosted on AWS Mumbai. Patient app and clinic app on Google Play and App Store.

## 2. Pricing (public)
| Plan | Price | Includes |
|---|---|---|
| Clinic (up to 5 doctors) | Rs 4,999 / month | OPD, pharmacy, appointments, patient portal, WhatsApp reminders, basic reports |
| Hospital (up to 50 doctors) | Rs 14,999 / month | + IPD, lab, radiology, ABDM, NABH audit trails, TPA/insurance, HR and payroll, assets, OT, analytics |
| Enterprise (50+ doctors) | Custom | + AI assistant, custom modules, SLA, on-premise option, 24/7 phone |
Annual = 20% off. No per-user fee. Migration and training included.

## 3. Feature comparison
Legend: YES = we have it. PART = partly. NO = not built.

| Area | eMedHub | HealthXP | Gap? |
|---|---|---|---|
| Registration, OPD, IPD, beds, discharge | YES | YES | - |
| Token / queue management | YES (with real-time display) | YES (token + QR) | We lack the big waiting-room display screen |
| Appointments + online booking | YES | YES | - |
| Patient portal | YES (web + mobile apps) | YES (web only) | No native Android/iOS apps |
| Lab (barcode/QR, ranges, approval) | YES | YES | - |
| Radiology + DICOM viewer + PACS | YES | YES (viewer + upload; no direct PACS/scanner link) | PACS link |
| Pharmacy + inventory | YES | YES (RxNorm, stock replies, photo scan) | - |
| Drug-interaction alerts | YES | NO | Gap (safety) |
| Billing, invoices | YES | YES (first-visit fee, card slip) | - |
| TPA / insurance claims (pre-auth, settlement) | YES | PART (masters and receivable report only) | Biggest billing gap |
| ABDM / ABHA | YES, certified | PART (ABHA number field only) | Big gap: no ABHA create/link, no record sharing |
| NABH audit trails | YES | PART (audit log exists) | Consent, incident, infection, waste logs missing |
| HR + payroll | YES | YES (PF, ESI, prof tax, fee share, bank file) | We lack TDS / Form 16 |
| Asset management | YES | YES | - |
| Purchase / GRN / vendors | YES | YES | - |
| Operation theatre | YES (Hospital plan) | YES | OT billing, admission link |
| Diet / canteen | YES (diet plans, canteen billing) | PART (diet exists, no canteen) | Small |
| Specialty EMR: General, Eye, OB-GYN, Paeds, Diabetes, Psychiatry | YES, 6 specialty modules | PART (paediatric form and a few department forms) | Gap: no eye, OB-GYN, diabetes, psychiatry packs |
| IVF / fertility, optical shop, Ayurveda pharmacy | YES | NO | Niche |
| AI assistant (notes, discharge summary, ICD-10) | YES (Enterprise) | PART (AI connector, Autopilot, handwriting backup) | Compare depth in a demo |
| WhatsApp messages | YES, bills/reports/reminders, per-message toggles | YES (inbox, templates, reminders, usage, per-clinic) | We are ahead on two-way inbox |
| SMS | YES | NO / not verified | Check |
| Payment gateway (Cashfree) | YES | NO online gateway (card slip only) | Gap |
| Teleconsultation | Mentioned in portal | NO | Gap |
| Multi-branch under one organisation | YES | YES (multi-clinic, branch overview) | - |
| Security: tenant isolation, encryption, backups, audit | YES, published page | YES (database-level isolation, audit) | We have no public security page, no automatic backups, no two-step login |
| Hosting | AWS Mumbai, 99.9% target | Own VPS | They look more serious to buyers |
| Go-live service | 7 days, data migration, training | Manual + user manual | No migration tool or onboarding kit |
| Marketing / trust | 350+ hospitals, certificates, customer stories | Landing page only | Need proof pages |

## 4. Where we are behind (to work on, in order)
1. **ABDM / ABHA** (create and link ABHA, share records). Their main selling point; many hospitals will ask first.
2. **Insurance / TPA claims** (pre-auth, claim, settlement, rejection).
3. **Specialty packs**: eye, OB-GYN, diabetes, psychiatry (paeds exists).
4. **Drug-interaction warnings** in prescriptions.
5. **Online payment gateway** (UPI/cards from the patient portal and bills).
6. **Mobile apps** for patients and clinic staff (or a proper installable web app).
7. **NABH logs**: consent, incidents, infection control, biomedical waste.
8. **Waiting-room token screen**.
9. **Security trust items**: automatic backups, two-step login, a public security page.
10. **Go-live kit**: data import tool, training material.
11. TDS / Form 16, teleconsultation, canteen (smaller).

## 5. Where we are better or equal
- **WhatsApp**: two-way inbox, approved templates, medicine-reminder tablets, per-clinic usage and billing view. They only send one-way messages.
- **Medicine stock replies and photo scanner** (patient sends a photo; we read it).
- **Payroll depth**: PF, ESI, professional tax, doctor fee-share, bank file. They only list "payroll processing".
- **Registration**: country-aware phone picker, free address lookup, first-visit fee, token QR, card slip number.
- **Radiology + OT built in with DICOM viewer**; theirs is similar, so equal.
- **Multi-clinic with database-level separation** and a branch overview for owners.
- **Light/dark mode, responsive on phones** (tested at 3 sizes), working user manual with screenshots.
- **Autopilot** and AI connector (an AI server you control, patient photos stay with you).
- **Pricing freedom**: we have no public price; theirs is Rs 4,999 / 14,999 a month. We can undercut or bundle.

## 6. Suggested plan
- Next 2 builds: **ABDM/ABHA** (you are already in ABDM sandbox testing) and **insurance claims**.
- Then: specialty packs, drug interactions, payment gateway.
- In parallel (no code risk): public security page, pricing page, customer stories, demo booking form on the landing page.

## 7. Things I could not check
- Their real software (no login). Module depth is unknown; their feature pages use generic text.
- Their sprint-release page loads in the browser only, so I did not read it.
- Whether they really hold ABDM "M1/M2/M3" milestones; they link a certificate PDF.
