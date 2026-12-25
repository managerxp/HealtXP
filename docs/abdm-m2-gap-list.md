# ABDM M2 (we send records out, as a HIP): what the 13 cases need, and what we have

Written 2026-12-24 from ABDM's M2 guide and the M2 UI test-case page (updated by ABDM 23 Oct 2026). All 13 cases are mandatory.
Status words: **Built** = works and is tested here. **Partly** = pieces exist. **Not built**.

## Things that must be true before any M2 call (not code)

| Need | Status | Who |
|---|---|---|
| Clinic registered in the Health Facility Registry, with its facility ID | Not confirmed. M1 scan-and-share already stores this ID per clinic (`abdm_hip_id`) | You |
| That facility ID linked to our ABDM client ID (NHPR portal or ABDM's linking calls) | Not done | You |
| A public HTTPS address for our server, told to ABDM with the "update bridge URL" call | Not done. Same address M1 scan-and-share needs | You, then I make the call |
| ABDM's key-exchange method (Curve25519, HKDF, AES-GCM, "Fidelius") | Not built. The guide says to build it from the data-flow and Fidelius pages, which are not downloaded yet | I fetch those pages |

## Cases

| Case | What is tested | We have | Status |
|---|---|---|---|
| Health_RECORD_CREATION_101 | Records created in ABDM's FHIR format with SNOMED CT / LOINC codes | Nothing produces FHIR. Our lab tests carry LOINC codes in places; prescriptions, notes and discharge are plain database rows and printed PDFs | Partly: the OP consultation record (complaint, diagnosis with ICD-10, medicines) is built, checked and viewable by staff; the other record types are not. Not yet run through ABDM's validator |
| HIP_INTI_LINK_504 | Get a link token for the patient (reuse a valid one, tokens last 6 months) | Built (stand-in tested): token asked once, reused while valid. The 6-month validity is assumed, to confirm from ABDM's answer | Built, untried on real sandbox |
| HIP_INTI_LINK_505 | Link the patient's visit ("care context") to their ABHA address using that token | Built: one care context per OPD visit, named without any diagnosis; linking sent with the token; marked linked when ABDM answers. IPD admissions not included yet | Built, untried on real sandbox |
| HIP_INTI_LINK_506 | Linked records can be pulled by the patient in the phone app | Needs the data push below | Built on our side with the push; untried on real sandbox |
| USER_INIT_LINK_601 | Patient logs in to the phone app (the patient should be registered with no ABHA, for this route) | Phone app only, no code of ours | Not code |
| USER_INIT_LINK_602 | Patient searches for our facility under "Link new facility" | Needs the facility ID registered and bridge address set | Not built |
| USER_INIT_LINK_603 | ABDM sends the patient's details; we match on mobile, then fuzzy name match | Built: mobile, then first name and birth year within 5 years; none or several matches answers with an error, never a guess | Built, untried on real sandbox |
| USER_INIT_LINK_606 | Find the record by mobile, name, gender, age (plus or minus 5 years) and return it | Built with the matching above (gender not yet part of it) | Built, untried on real sandbox |
| USER_INIT_LINK_604 | We list the patient's available care contexts, the patient picks | Built: only visits not yet linked are offered | Built, untried on real sandbox |
| USER_INIT_LINK_605 | OTP consent for linking, sent by us (the HIP) | Built: a 6-digit code goes to the patient on WhatsApp, kept only as a hash for 15 minutes, 3 tries, works once. If it cannot be sent, linking is refused, never skipped. Tested with a stand-in sender: no real message sent. Uses the login-code template unless ABDM_LINK_OTP_TEMPLATE names another | Built, untried on real sandbox |
| USER_INIT_LINK_607 | Linking completes, patient pulls records | Linking completes and marks the visits linked; pulling needs the record push | Partly |
| HIP_INIT_NOTIFY_HIECM | SMS deep link sent when the patient has a mobile but no ABHA address | We can send messages; the ABDM "notify2" call is not built | Not built |
| HIP_INIT_SHARE_CARECONTEXT | On a "get data" request: check consent, record types and dates, encrypt, push to the requester's address, notify ABDM. Eight record types, each structured and as PDF with patient and doctor details | Nothing built. Lab, radiology, prescriptions, discharge summaries, invoices exist as data and prints. Immunisation and wellness records do not exist in the system at all | Partly: consent notice stored and acknowledged, request checked (consent granted, not expired, dates, record types, our patient), request acknowledged, one encrypted page per visit sent to the requester, ABDM told which visits were delivered. Only the OP consultation record type exists. Tested with a stand-in requester and decryption; not run against ABDM |

## Build order I would follow

1. Fetch the data-flow and Fidelius pages and settle the encryption method.
2. Care-context record (one per visit) and the link-token + linking calls.
3. FHIR bundle writers, one record type at a time: prescription, lab report, discharge summary, consultation note, invoice, then health record, then immunisation and wellness (these need new screens first).
4. The incoming callbacks (data request, consent notice, discovery, link init/confirm) and the encrypted push.
5. Tests with a stand-in for ABDM like the M1 ones, then the real sandbox with a phone app.

Biggest unknowns: the FHIR bundle format (large, strict, ABDM validates it) and the public address.

## Built so far (stage 1 of M2, on the abdm branch)

Callbacks guard: a Bearer token must be present; answers must match a call we sent; discovery, init and confirm must name one of our facility IDs. Anything else is refused and logged. Whole callback bodies are logged on arrival, because several payload shapes are not published. ABDM gives no way to verify the token's signature.
Staff can open a patient's care contexts (`GET /api/abdm/hip/care-contexts/:patientId`: visits, how many are not yet findable elsewhere, token validity) and start linking (`POST /api/abdm/hip/link/:patientId`). There is no screen for these yet.
Tests: one stand-in test covering token, link, discover, init, confirm, and the refusals.
Next: FHIR bundle writers and the encrypted push (HIP_INIT_SHARE_CARECONTEXT), the SMS notify call, then a staff screen.

Bundles: `GET /api/abdm/hip/bundle/:careContextId` returns the OP consultation record built from the visit, with a list of problems (nothing recorded, or a reference leaving the record) for the desk to read before anything is sent. Medicines and complaints go out as text, with no SNOMED code, because we hold no mapping; diagnoses carry ICD-10. Visits with nothing recorded are never linked or offered to ABDM; staff see how many are waiting for a record.

Push: consent notices (`/api/v3/consent/request/hip/notify`) and record requests (`/api/v3/hip/health-information/request`) are answered. Each visit goes as its own page with fresh keys (the scheme fixes the IV from the two nonces, so one key for several entries would reuse it). The requester's push address must be https and not a local or private name. The consent's own signature is not checked. Revoked, expired or ungranted consents send nothing. Each transfer is recorded (`abdm_transfers`).

Other record types: lab report (DiagnosticReport, one per test, one Observation per result line), invoice (from the clinic invoice and its items; paid = "balanced") and discharge summary (from the IPD discharge summary: diagnosis, procedures, medicines, care plan). Each is its own care context (`LAB-<visit>`, `BILL-<visit>`, `IPD-<admission>`) with its own record type, so linking sends one group per type and a consent for one type fetches only that type. All text only, no SNOMED/LOINC codes, no PDF attachment; not run through ABDM's validator. Still without a data model: immunisation, wellness, health document. IPD discharge summaries are linked only once written; admissions without one have no care context.
