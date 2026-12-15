# HealthXP audit (14 Dec 2026), before any fix

How it was checked:
- **Pages:** all 350 fixed routes, opened in the production build at 360px and 1440px. All save, update and delete requests were blocked, so no data changed.
- **Screenshots:** 13 key pages at 360, 768, 1024, 1440 and 1920px, saved in `_audit/before/`.
- **Contrast:** the axe checker (WCAG A and AA) on those 13 pages.
- **Security:** the existing security and permission tests, 23 of 23 passing, run on a throwaway copy of the database.
- **Login used:** the hospital admin test account only. Doctor and nurse screens were checked through the API tests, not in the browser, because no test passwords exist for those accounts.

## Critical

- **C1 Speed:** the main JavaScript file is 9.8 MB (2.2 MB compressed). Every page waits for it to download.
  - On this machine, the login page first shows content at 1.7 s.
  - Over a hospital network this will exceed the 2.5 s target.
  - In the crawl, the median time for a page to settle was 3.6 s. That figure is inflated, because two crawls ran at once on a busy machine.
- **C2 No database backups:** no backup job and no dump files exist. Last night's database crash recovered on its own, but nothing would restore the data if it hadn't.
- **C3 Backend stops on a slow database start:** if the database isn't ready within 30 s, the backend shuts down and stays down. This happened today.

## High

- **H1 A crashing page and broken data calls:**
  - `/procedure-masters` crashes with an unhandled error.
  - `/services`, `/feedback-dashboard` and `/procedure-masters` send `hospital_id=undefined` and are refused (403).
  - `/patient-insurance-mapping` sends the search box object as the hospital ID and is refused.
- **H2 Calls to missing endpoints:** 47 pages call API addresses that don't exist (404) or reject the request.
  - Indents, purchase orders, requisitions, stock analytics, stock verification.
  - `/api/items-master/with-specifications` (9 pages), `/api/stock/available` (4 pages).
  - The expiry report fails with "getExpiryReport is not a function".
  - `/assign-shift` shows a blank page.
- **H3 Contrast fails WCAG AA on 9 of 13 key pages:**
  - grey #7A7A85 text on white and grey;
  - #718096 on white;
  - small dark text on the lavender card;
  - amber and red status text on tinted backgrounds;
  - white on orange.
- **H4 Unlabelled controls:** pharmacy dispensing and employees have dropdowns with no label (axe "critical"). On the login page a focusable element is hidden from screen readers. The dashboard's progress bars have no name.
- **H5 Text is clipped instead of reflowing:** the page hides sideways overflow, so nothing scrolls sideways, but content gets cut off. At 360px the landing page's "Try Now" button is cut off at the right edge.
- **H6 Repeated saves can create duplicates:** if a save request is retried, for example after a network drop, it can create a second patient or invoice. The main forms disable their buttons while saving; the backend has no duplicate-request protection.

## Medium

- **M1 Dashboard repeats figures and shows confusing ones:**
  - Visits today appears twice (top figure and "Visits today" card).
  - Patients appears twice ("Patient Directory" card and "Registered patients" card).
  - "Outstanding balance ₹0" sits beside "2 unpaid invoices".
  - Two filter groups (period, and All/New/Billing) sit side by side over one chart.
- **M2 Dashboard loads slowly:** at 1440px and 360px it still showed "Loading hospital intelligence..." 1.2 s after its requests had finished.
- **M3 Greeting has no space:** it reads "Good morningDev Admin".
- **M4 Sidebar has icons only, no labels:** at 900px height, one icon is cut in half above the settings icon. New staff have to guess what each icon is.
- **M5 Billing summary is unclear:** "Total Invoices 2" is labelled "Unpaid invoices", "Total Items 0" appears, and ₹0.00 amounts show in red (a status colour used for an amount).
- **M6 Dates can be off by one day:**
  - 132 places in the app work out dates in UTC. Before 5:30 am, India's "today" is the previous day in UTC, so "today" filters and date-picker minimums are wrong in those hours.
  - The backend relies on the database's time zone (India here, usually UTC on a hosted database).
- **M7 Super-admin pages open by URL:** a hospital admin can open `/admin-dashboard`, `/admin-plans` and `/hospital-info`. The API refuses their data (so no leak), but the pages show errors.
- **M8 Inconsistent text styles:**
  - 383 places use text below 12px;
  - 120 labels are forced into capitals ("SEARCH", "INVOICE #");
  - monospace is used in 121 places;
  - 327 different colour codes are hard-coded.
- **M9 Document upload can't work once deployed:** it calls a fixed `http://localhost:8000` address.
- **M10 Wording that reads as generated:**
  - "Loading hospital intelligence...";
  - "Have a great and productive day";
  - "Hospital Operations, Clinical Care & ERP in One Calm Workspace";
  - the search box shows "⌘K", the Mac shortcut, on Windows.

## Low

- L1 Appointments at 360px: the search icon overlaps the placeholder text.
- L2 The landing page's entrance animation leaves the hero blank for the first second or so.
- L3 One page passes "sm" as an SVG width and height (console error).
- L4 Each database request makes two extra calls to set and reset the hospital. That's fine at current load.

## Reliability (report only; I won't change infrastructure or the database without your approval)

- **Health check:** `/api/health` says "running" without checking the database.
- **Monitoring and alerts:** none. There's a log library (winston), but the server logs with console.
- **Process restart:** no process manager (pm2, a Windows service, or Docker) restarts the backend after a crash.
- **Backups and restore:** none (C2). There's no tested restore procedure.
- **Rollback:** not a git repository, so there's no version history to roll back to. There are copies in `_backup/`.
- **Database connection:** not encrypted (noted in the earlier security report).
- **Retries:** safe retries need duplicate-request keys (H6).

## Passed

- **Hospital separation:** one hospital can't read, change or delete another's records.
- **Roles:** nurse and patient limits hold, and uploaded files are limited to their own hospital (23 of 23 tests).
- **Server speed:** dashboard API calls take 15–50 ms one at a time, and about 150 ms for six in parallel.
- **No crash screens:** no page showed the "could not be shown" error screen at either width.
