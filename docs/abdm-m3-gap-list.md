# ABDM M3 (we ask for records, as a HIU): what the 16 cases need, and what we have

Written 2026-12-24 from ABDM's M3 guide and M3 UI test-case page. HIU_FLOW_107 to 114 are marked mandatory for private entities.
Status words: **Built** = works and tested. **Partly**. **Not built**.

## Things that must be true first (not code)

| Need | Status | Who |
|---|---|---|
| Registered as a records-requesting facility (HIU) with an ID | Not confirmed. The M3 pages do not say how to register | You, ask ABDM |
| Public HTTPS address for ABDM to call back (five callbacks: consent started, status, approved/denied/revoked, artefact details, records received) | Not done. Same address as M1 scan-and-share and M2 | You |
| Decryption of incoming records (Curve25519, HKDF, AES-GCM) | Not built. Guide says to build it from the data-flow and Fidelius pages (not downloaded yet) | I fetch those pages |
| Reading ABDM FHIR bundles and showing them to the doctor | Not built | Me |

## Cases

| Case | What is tested | We have | Status |
|---|---|---|---|
| HIU_FLOW_102 | Doctor raises a consent request by the patient's ABHA address: purpose, dates, record types; it shows "Requested" | ABHA address is stored on patients (M1). No consent screen or call | Not built |
| HIU_FLOW_103 | Request reaches the patient's phone app with our name, purpose, period, record types | Depends on the call above | Not built |
| HIU_FLOW_104 | List of requests with status (Granted, Expired, Denied, Revoked) and times | Needs a stored request table and the status callbacks | Not built |
| HIU_FLOW_105 | Patient denies: we show "Denied" with time, no data | Same | Not built |
| HIU_FLOW_106 | Patient grants (maybe after editing): we show "Granted" and fetch only the granted types | Same, plus fetch call. One request can give several consent artefacts (one per facility); keep all of them | Not built |
| HIU_FLOW_107 | Fetch and show a diagnostic report, structured and PDF | A viewer for FHIR bundles and for PDFs | Not built |
| HIU_FLOW_108 | Prescription | Same | Not built |
| HIU_FLOW_109 | Discharge summary | Same | Not built |
| HIU_FLOW_110 | Consultation note | Same | Not built |
| HIU_FLOW_111 | Immunisation record | Same | Not built |
| HIU_FLOW_112 | Health record | Same | Not built |
| HIU_FLOW_113 | Wellness record | Same | Not built |
| HIU_FLOW_114 | Invoice (structured only) | Same | Not built |
| HIU_FLOW_301 | A consent that expires (the page's example is 2 minutes) shows "Expired" and gives no data | Needs the status handling | Not built |
| HIU_FLOW_201 | Patient revokes: we can no longer reach the records, time shown | Needs the revoke callback | Not built |
| HIU_FLOW_202 | We mark revoked consents and block access to their records | Same | Not built |

## Build order I would follow

1. Settle the encryption method (shared with M2: build once, use both ways).
2. Table for consent requests and their artefacts; the five callbacks; one "Records from other hospitals" screen on the patient chart.
3. Raise request, track status, fetch records with every artefact kept (never only the first).
4. Decrypt, store, and show records. Show ABDM's own error text, never our own words for its codes.
5. Tests against a stand-in for ABDM, then the real sandbox.

Rules from the guide to keep: store the request id and every artefact id; check the status code before reading a body (a 202 with nothing means the answer comes on the callback); log whole callback bodies on arrival; say up front when something cannot work, such as decryption missing.

Biggest unknowns: registering as a HIU, the public address, and the FHIR viewer, which is large because each record type is laid out differently.
