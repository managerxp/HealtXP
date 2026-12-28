# ABDM M1: what ABDM tests vs what HealthXP has (private entity)

Source: the ABDM M1 guide downloaded to `.claude/skills/abdm-m1/` (catalogue 2026.09.16). Assumes HealthXP is a **private** entity; government adds demographic-auth creation and benefit search.
"Built" = stage 1 code in `backend/routes/abdm.js` and `frontend/src/pages/AddPatients/AbhaModal.jsx`.
ABDM runs the final test on one build with their tester present. Every mandatory case must pass.

## 1. Create ABHA by Aadhaar OTP
| Case | What is tested | Status |
|---|---|---|
| CRT_ABHA_101 | "Create ABHA" option on screen | Built |
| CRT_ABHA_104 | Aadhaar check, exact message "Aadhaar Number is not valid", masked entry | Built (exact message, masked field, nothing sent) |
| CRT_ABHA_102 | Show ABDM's approved consent text, "I Agree" tick, record the consent | Built (word-for-word text, 5 declarations + 2 confirmations, stored with who and when) |
| CRT_ABHA_105 | 6-digit OTP, show masked mobile (xxxxxx1234) and the API message | Built (ABDM's message shown) |
| CRT_ABHA_106 | Resend after 60 s, at most 2 times, visible counter | Built (60 s, two resends, counter, enforced on the server too) |
| CRT_ABHA_107 | Verify OTP, errors as per API | Built |
| CRT_ABHA_108/109 | If the patient's mobile differs from the Aadhaar mobile, verify it with its own OTP | Built (own OTP when the mobile differs) |
| CRT_ABHA_112 | At least 3 ABHA address suggestions, custom address with rules shown green/red, "already exists" choices | Built (suggestions, custom address with green/red rules, "already exists" choices) |
| CRT_ABHA_113 | Show the 14-digit ABHA number, address and profile | Built |
| CRT_ABHA_114 | View and download the ABHA card | Built (view and download; says so when the ABHA is not KYC verified) |
| CRT_ABHA_116 | Returning patient: match on mobile, name, gender, age or UHID, reuse the existing patient record | Built (match on name, mobile, gender, year of birth; link to the existing patient) |
| CRT_ABHA_103 | Consent in other languages | Optional |

## 2. Log in with an ABHA number (VRFY_ABHA_101, 201)
Aadhaar OTP and ABHA-mobile OTP, then fill the registration form from the profile. Built (both OTP routes, profile fetch, read-only name/date of birth/gender, mobile-update prompt, card). Checked against ABDM stub and real sandbox request shapes; a full run needs a sandbox ABHA.

## 3. Log in with an ABHA address (VRFY_ABHA_102, 202)
Built (address search, Aadhaar or mobile OTP, PHR profile and card). Uses the separate PHR host.

## 4. Find a forgotten ABHA by mobile (VRFY_ABHA_301 to 308)
Built: mobile entry, list of ABHAs on that number, none found, pick one and send OTP, verify, fill the form, wrong OTP, and "already linked in HMIS" comparison screen.

## 5. Log in with Aadhaar OTP (VRFY_ABHA_401 to 405)
Built: find by Aadhaar, wrong OTP, none found (offer create), exists, resend.

## 6. One ABHA per patient (TAGGING_UNIQUEPATIENTID_UNIQUEABHANUMBER)
Built: saving or editing a patient is refused when another patient already holds that ABHA number, and the ABHA window blocks it too.

## 7. Scan and share at the counter (SHARE_PATIENT_PROFILE_701, 702)
Built on our side (callback, auto-registration, returning patient, queue token per counter, counter QR in the ABHA window). Needs a public HTTPS address registered with ABDM and the facility ID before it can run for real; token expiry unit to confirm at onboarding. Needs a public callback URL on our server (the Callback URL box on the sandbox page), a counter QR, token and queue, and returning-patient handling.

## Suggested build order
1. Finish create-by-Aadhaar properly (consent, resend, mobile check, address, card, returning patient) plus the one-ABHA-per-patient rule.
2. Login by ABHA number, by Aadhaar, and find by mobile (they share one profile-to-form step).
3. Login by ABHA address.
4. Scan and share (needs the callback URL).
5. Full test with the NHA workbook and the tester.

## Open questions
- Confirm private (not government) entity.
- The consent text must be the exact approved wording from ABDM's sandbox site.
- Callback URL: public https, no port, lower-case letters, digits and hyphens in the host.
