# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Hospital owners, administrators and IT heads** evaluating a hospital information system for a clinic or multi-department hospital in India.
- **Day-to-day staff who use it after purchase:** front-desk registration, nurses at the triage station, doctors in consultation, lab, pharmacy, billing and accounts. Many are not technical; the product must be easy to learn on a shared desktop or tablet.

## Product Purpose

HealthXP is a hospital information management system (HIMS) that connects OPD, IPD, lab, pharmacy, billing and accounts so nothing is typed twice. Success on the public site = a visitor understands that in one screen and starts the 14-day free trial or signs in.

## Positioning

One connected record from front desk to ledger: a check-in creates the token, the nurse's vitals reach the doctor, the doctor's lab tests become lab orders, medicines reach the pharmacy, every payment (cash, UPI, card, split across methods) posts to the books, and receipts print silently on the counter printer.

## Operating Context

- Routes the site must keep: `/login` (Sign in), the free-trial signup, in-page anchors for Modules, Care Flow and Free Trial.
- Staff use desktops at counters, laptops, and tablets on the ward; receipt printers through the HealthXP print agent.
- Nurse-first or direct-to-doctor queue, set per hospital and per doctor. Vitals recorded are chosen per hospital.

## Capabilities and Constraints

- Stack: React + Vite + Chakra UI v2 (some MUI). Do not migrate.
- Modules that exist: OPD and queue, nurse vitals and triage, doctor consultation and prescriptions, IPD admission, beds and rounds, discharge, lab orders, pharmacy dispensing and stores, billing and receipts, split payments, accounts (vouchers, day book, reports), staff and role-based access, patient portal, DPDP privacy notices.
- AI features are a goal, not yet shipped: do not claim them on the site.

## Brand Commitments

- Names: HealthXP, "Powered by ManagerXP", ManagerXP Private Limited (the company). Sibling products: FlowXP (restaurant billing, flowxp.in), CafeXP, RaceXP (in development).
- Logo assets: `src/assets/logo/healthxp-transparent.png` (original), `healthxp-black.png`, `healthxp-white.png`.
- Palette direction chosen by the user (2026-12-13): **deep teal**, distinct from ManagerXP (black + red) and FlowXP (navy + blue).
- Footer follows the ManagerXP site footer structure: brand and line, Company, Products, Resources, Contact, social links, copyright.

## Evidence on Hand

- Real company contact (ManagerXP): hello@managerxp.com, +91 96795 49136, 8-2-644/1/205 F205, Hiline Complex, Road No. 12, Banjara Hills, Hyderabad 500034. LinkedIn linkedin.com/company/managerxp, Instagram instagram.com/manager.xp. Startup India (DPIIT) recognised.
- The working product itself (screens can be shown).
- **Absent, never fabricate:** hospital customer names or logos, testimonials, patient counts, uptime or certification claims, prices.

## Product Principles

1. Easy for non-technical hospital staff beats feature count.
2. Show the connected flow, not a list of modules.
3. Honest status: nothing unshipped is claimed.
4. One clear next step: start the free trial or sign in.

## Accessibility & Inclusion

Readable at arm's length on shared counter screens and tablets: 16px minimum body text, large touch targets, strong contrast.
