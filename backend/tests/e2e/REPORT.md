# Backend end-to-end test report (11 Dec 2026)

**Verdict: the backend is not working end to end, and is not safe to expose to a network.**

Tested on a fresh local database (commit `6dac0fc`), with email/SMS/WhatsApp settings removed. Numbers include the fixes below.

## Results

| Suite | Cases | Pass | Fail |
|---|---|---|---|
| Workflow tests (`workflows.test.mjs`) | 72 | 67 | 5 |
| Endpoint sweep (`results/test-cases.csv`) | 3,619 | 3,464 | 155 |

Sweep failures: 145 server errors and 10 "success for an invalid request". No crashes.

## Critical

1. **Fixed:** most endpoints needed no login. Every `/api` route now requires a valid token, except sign-in and
   password reset, health check, country list, hospital sign-up, patient self-registration and the patient
   feedback link (`middleware/authMiddleware.js`). The frontend attaches the token in `utils/authFetch.js`.
2. **Fixed:** two requests that crashed the server, `DELETE /api/employees/:id` for an unknown employee
   (`res.json(404)` instead of `res.status(404)`) and `GET /api/shifts/details` (rethrow after responding, and a
   filter on a missing column).

3. **Fixed (basic role and hospital checks,** `middleware/authz.js`, 14 tests in `authz.test.mjs`): staff are limited to
   their own hospital, administration needs the `admin` role, platform pages need the super admin, patients see only
   their own family, and `/auth/select-profile` no longer issues a token for any patient ID without a login.
   **Not covered:** records fetched by their own ID other than patients and employees (for example a bill or
   admission) are not checked against the hospital, and `/uploads` files are still public.
4. **Possible token leak in Google login** (found by reading `routes/auth.js`, not tested): the callback redirects
   to `state.redirectUrl` with the token attached, without checking it against the allowed URLs.

## Broken features

| Test | Problem |
|---|---|
| TC-APT-00 | `/api/slots` uses table `master_appointment_slots`, which is never created. (Doctor-shift slots work.) |
| TC-CAT-01/02 | Category master: table `category_master` is never created. |
| TC-MFR-01/02 | Manufacturer master: table `manufacturer_master` is never created. |

143 endpoints returned a server error at least once. Besides the above, tables missing on a fresh database include
`medicines_add`, `medicine_categories`, `emergency_triage` and `doctor_records`, and queries reference columns that
do not exist (for example `a.admission_date`, `p.phone_number`, `cs.past_medical_history`).
An older database may have some of these; a new install does not. Full list: filter the CSV on `server error`.

## What passed

Admin login and token checks, wrong/missing credentials, hospital sign-up and hospital-admin login,
departments / designations / roles / specializations CRUD, building → floor → ward → room → bed (single-bed creation was fixed: it now saves hospital and asset),
patient registration and lookup, doctor creation, doctor shift slots, appointment booking and double-booking refusal.

## Limits

- The sweep sends only generic requests (no login, bad token, missing record, empty body). A PASS there means
  "rejected cleanly", **not** that the feature works.
- Real business flows are covered only by the workflow tests. Billing, pharmacy, lab, IPD, inventory, finance,
  HR/payroll, insurance claims and the other modules have no flow tests yet.
- Not tested: file uploads, Google login, OTP/email delivery, role-based permissions, concurrency, load.

## Run it again

From `HealtXP/backend`, with the database on port 5433 running. The first run on a new machine needs the dev
backend stopped (it snapshots the database).

```powershell
node --test --test-concurrency=1 tests/e2e/workflows.test.mjs
```

```powershell
node tests/e2e/sweep.mjs; node tests/e2e/report.mjs
```

## Security fixes (security.test.mjs, 6 tests)

- Hospital isolation is enforced by PostgreSQL row level security (`config/tenant.js`). The database user needs CREATEROLE, and the server stops if it cannot set this up.
- Sort query options are limited to plain column names and ASC/DESC; uploads need a login (hospital logos excepted); failed logins are limited.
- Still open: files are not checked per hospital; opd_visits inserts in opdVisit.Controller.js and checkin.Controller.js omit visit_id, so they fail (older bug).
- Document numbers and master codes are unique per hospital (config/tenant.js); new visit, prescription, quotation and GRN IDs include the hospital id.
- 12 endpoints return 500 for a hospital admin with or without isolation (missing columns, unchecked input).

## Broken endpoints fixed (supersedes the tables and counts above)

- Missing tables and columns are added at startup (`config/schemaFixes.js`); wrong column names in queries were corrected; `/api/opd-visits` is now mounted.
- Database input errors return 400/409 with a message instead of 500 (`middleware/dbErrors.js`).
- 100 tests pass; all 1,216 routes answer without a server error with generic requests, as super admin and as hospital admin. That does not prove each screen's full flow works.
- OPD receipt returns "Bill not found": nothing creates OPD bills.
- No ABDM / Ayushman Bharat API integration is in this code; only an ABHA ID field.

## Files, packages, Google login (supersedes "files are not checked per hospital" above; 102 tests pass)

- `/uploads` is limited to the owning hospital (`middleware/fileAccess.js`); hospital logos stay public.
- Google login only redirects to origins in FRONTEND_URLS. Not tested against Google.
- npm audit: no vulnerabilities in backend production or frontend packages; 2 moderate in nodemon (development only). pdfjs-dist is now 6.x.
- Still open: unencrypted database connection, no backups, no ABDM integration in this code.
