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
| Health_RECORD_CREATION_101 | Records created in ABDM's FHIR format with SNOMED CT / LOINC codes | Nothing produces FHIR. Our lab tests carry LOINC codes in places; prescriptions, notes and discharge are plain database rows and printed PDFs | Not built |
| HIP_INTI_LINK_504 | Get a link token for the patient (reuse a valid one, tokens last 6 months) | The patient's ABHA address is stored (M1). No token call | Not built |
| HIP_INTI_LINK_505 | Link the patient's visit ("care context") to their ABHA address using that token | We have visits, but no care-context record or linking call | Not built |
| HIP_INTI_LINK_506 | Linked records can be pulled by the patient in the phone app | Needs the data push below | Not built |
| USER_INIT_LINK_601 | Patient logs in to the phone app (the patient should be registered with no ABHA, for this route) | Phone app only, no code of ours | Not code |
| USER_INIT_LINK_602 | Patient searches for our facility under "Link new facility" | Needs the facility ID registered and bridge address set | Not built |
| USER_INIT_LINK_603 | ABDM sends the patient's details; we match on mobile, then fuzzy name match | M1 scan-and-share already matches on ABHA number, or name + mobile + gender + birth year. Needs a looser fuzzy step for this route | Partly |
| USER_INIT_LINK_606 | Find the record by mobile, name, gender, age (plus or minus 5 years) and return it | Same matching as above, with an age window | Partly |
| USER_INIT_LINK_604 | We list the patient's available care contexts, the patient picks | Not built (needs care contexts) | Not built |
| USER_INIT_LINK_605 | OTP consent for linking, sent by us (the HIP) | We can send SMS and WhatsApp; no link-OTP flow | Not built |
| USER_INIT_LINK_607 | Linking completes, patient pulls records | Not built | Not built |
| HIP_INIT_NOTIFY_HIECM | SMS deep link sent when the patient has a mobile but no ABHA address | We can send messages; the ABDM "notify2" call is not built | Not built |
| HIP_INIT_SHARE_CARECONTEXT | On a "get data" request: check consent, record types and dates, encrypt, push to the requester's address, notify ABDM. Eight record types, each structured and as PDF with patient and doctor details | Nothing built. Lab, radiology, prescriptions, discharge summaries, invoices exist as data and prints. Immunisation and wellness records do not exist in the system at all | Not built |

## Build order I would follow

1. Fetch the data-flow and Fidelius pages and settle the encryption method.
2. Care-context record (one per visit) and the link-token + linking calls.
3. FHIR bundle writers, one record type at a time: prescription, lab report, discharge summary, consultation note, invoice, then health record, then immunisation and wellness (these need new screens first).
4. The incoming callbacks (data request, consent notice, discovery, link init/confirm) and the encrypted push.
5. Tests with a stand-in for ABDM like the M1 ones, then the real sandbox with a phone app.

Biggest unknowns: the FHIR bundle format (large, strict, ABDM validates it) and the public address.
