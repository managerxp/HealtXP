# ABDM M3 (we ask for records, as a HIU): what the 16 cases need, and what we have

Written 2026-12-24 from ABDM's M3 guide and M3 UI test-case page. HIU_FLOW_107 to 114 are marked mandatory for private entities.
Status words: **Built** = works and tested. **Partly**. **Not built**.

## Things that must be true first (not code)

| Need | Status | Who |
|---|---|---|
| Registered as a records-requesting facility (HIU) with an ID | Not confirmed. The M3 pages do not say how to register | You, ask ABDM |
| Public HTTPS address for ABDM to call back (five callbacks) and for other hospitals to send records to. Set it as `ABDM_PUBLIC_URL` in the server settings | Not done. Same address as M1 scan-and-share and M2 | You |
| Decryption of incoming records (Curve25519, HKDF, AES-GCM) | Built (shared with M2, tested both ways with our own code). Not yet tried against ABDM's Fidelius tool | Me |
| Reading ABDM FHIR bundles | Partly: a plain-lines reader exists (`utils/fhirRead.js`); screen built, not tried with real ABDM | Me |

## Cases

| Case | What is tested | We have | Status |
|---|---|---|---|
| HIU_FLOW_102 | Doctor raises a consent request by the patient's ABHA address: purpose, dates, record types; it shows "Requested" | ABHA address is stored on patients (M1). No consent screen or call | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_103 | Request reaches the patient's phone app with our name, purpose, period, record types | Depends on the call above | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_104 | List of requests with status (Granted, Expired, Denied, Revoked) and times | Needs a stored request table and the status callbacks | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_105 | Patient denies: we show "Denied" with time, no data | Same | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_106 | Patient grants (maybe after editing): we show "Granted" and fetch only the granted types | Same, plus fetch call. One request can give several consent artefacts (one per facility); keep all of them | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_107 | Fetch and show a diagnostic report, structured and PDF | A viewer for FHIR bundles and for PDFs | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_108 | Prescription | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_109 | Discharge summary | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_110 | Consultation note | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_111 | Immunisation record | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_112 | Health record | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_113 | Wellness record | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_114 | Invoice (structured only) | Same | Backend receives, decrypts and reads it; screen built, not tried with real ABDM |
| HIU_FLOW_301 | A consent that expires (the page's example is 2 minutes) shows "Expired" and gives no data | Needs the status handling | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_201 | Patient revokes: we can no longer reach the records, time shown | Needs the revoke callback | Backend built and tested; screen built, not tried with real ABDM |
| HIU_FLOW_202 | We mark revoked consents and block access to their records | Same | Backend built and tested; screen built, not tried with real ABDM |

## Build order I would follow

1. Settle the encryption method (shared with M2: build once, use both ways).
2. Table for consent requests and their artefacts; the five callbacks; one "Records from other hospitals" screen on the patient chart.
3. Raise request, track status, fetch records with every artefact kept (never only the first).
4. Decrypt, store, and show records. Show ABDM's own error text, never our own words for its codes.
5. Tests against a stand-in for ABDM, then the real sandbox.

Rules from the guide to keep: store the request id and every artefact id; check the status code before reading a body (a 202 with nothing means the answer comes on the callback); log whole callback bodies on arrival; say up front when something cannot work, such as decryption missing.

Biggest unknowns: registering as a HIU, the public address, and the FHIR viewer, which is large because each record type is laid out differently.

## What was built (2026-12-25), backend only

Files: `routes/abdmHiu.js`, `utils/fhirRead.js`, new tables `abdm_consent_requests`, `abdm_artefacts`, `abdm_fetches`, `abdm_received`. One test (the 15th in `abdm.test.mjs`) walks the whole journey against a stand-in for ABDM and for the other hospital.

- Raise a request by ABHA address (purpose, record types, dates, how many days we keep the records). Says up front what is missing (ABDM keys, facility ID, `ABDM_PUBLIC_URL`) and sends nothing until it is all there.
- Five callbacks: request accepted (ABDM's own error text is kept as is), status, patient's decision, consent details, request-for-records answer. Every artefact of a grant is stored and fetched, not the first only.
- Records arrive at a one-time address with a long random key in it; decrypted with our key, checksum checked, bad ones reported and never stored; our private key is dropped when the transfer ends; ABDM is told what was received.
- Revoked, denied, expired or past the keep-until date: the stored copy is erased and the record refuses to open ("consent is revoked").
- Staff endpoints under `/api/abdm/hiu`: `ready`, `request`, `requests/:patientId`, `refresh/:id`, `records/:patientId`, `record/:id`.

Not done or guessed:
- Screen built: Patients list, row menu, "ABDM records" (two tabs: share our records, records from other hospitals). Opened and checked in the browser; the ask-and-read steps are covered only by the backend test.
- Callback body shapes are guesses from the method names (bodies are logged on arrival so wrong guesses show up at once). Same for `sessionStatus RECEIVED/FAILED` on our notice.
- The request-expiry setting (the 2-minute case, HIU_FLOW_301) is not sent; the page does not say which field carries it. Expiry we hear about is handled.
- The "requester" on the request uses the staff member's name and a stand-in identifier until doctors carry a registry number (M4).
- Same facility ID is used for asking and for giving records; ask ABDM whether a separate requester registration is needed.
- Viewer shows plain lines and any embedded PDF data, not ABDM's exact layouts; PDF/structured side by side (107) needs the screen.
- Not tried against the real sandbox.
