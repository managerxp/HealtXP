# ABDM M4 (registries: professionals and facilities): what the guide covers, and what we have

Written 2026-12-24 from ABDM's M4 guide (91 operations). The M4 UI test-case page has not been read yet, so there is no case list here. The guide has no error codes and its folder has no test file, so the official M4 cases are unknown until read.
Status words: **Built** works and tested. **Partly**. **Not built**.

M4 does not move health records. It makes our doctors and our hospital known to ABDM, so every record flow has a verified provider behind it. It is the route to the **facility ID** that M1 scan-and-share and all of M2 and M3 depend on.

## Who M4 is for

M4 is for registering people and places in the two government registries. That is a one-time or occasional office task, not a daily desk screen. It is separate from the sandbox keys we already use and uses a different server (`apihspsbx.abdm.gov.in`).
If your clinic is already in the Health Facility Registry with a facility ID, most of the facility part is not needed for the clinic: you only need the link to our keys (below).

## The five journeys

| Journey | What it does | Calls | We have | Status |
|---|---|---|---|---|
| Health professional ID (HPID) by Aadhaar | A doctor or nurse gets an HPR ID: Aadhaar OTP, check an existing account, pick an ID name, verify mobile, create | 9 | Staff records exist (employees). Nothing talks to the registry | Not built |
| Professional registration in the registry | Login (password, Aadhaar OTP or mobile OTP), verify mobile and email, register or update the professional with council, course, college, university; upload documents; read the profile | about 20 | We store a licence number for staff, but no council, course, college or ID of the registry kind | Not built |
| Professional account tools | Password change and recovery, ID card, profile, forgot-my-ID by Aadhaar or mobile, search by ID or mobile | about 20 | None | Not built |
| Master lists | Fetch the codes the calls take instead of names: councils, courses, colleges, universities, states, districts, sub-districts, languages, systems of medicine (registry side) and facility types, subtypes, specialities, LGD states and districts (facility side) | about 32 | None. The guide says to fetch these live and never type them in | Not built |
| Facility registration (HFR) | Check for duplicates by address, then four steps: basic, additional, detailed information, submit. A tracking ID and a status (Draft, Submitted) go with it. Send OTP to the contact and validate it to link to the professional registry | 12 | Hospital record holds name, address, state, district. It lacks the registry's ownership, facility type, LGD codes, location and specialities | Not built |
| Link the facility to our bridge | One call (`MutipleHRPAddUpdateServices`) says: this facility ID, this bridge, type provider, active. Plus search facilities and read what is registered against our bridge | 4 | Only the facility ID is stored (for scan-and-share). No link call | Not built |

Also needed from the shared gateway: update the bridge address (the public web address), read the bridge's services. These are the same calls M2 and M3 need.

## What I would build, in order

1. **Facility link only (small, unblocks everything).** One staff screen: enter the facility ID, link it to our bridge, set the public address, read back what ABDM holds. This is what M1 scan-and-share, M2 and M3 need first.
2. **Master lists** as a small cached fetch used by every later screen (never typed in).
3. **Professional registration** for our doctors, only if you want them registered through us. Many clinics do this on ABDM's own portal instead.
4. **Facility registration (HFR)** only if the clinic is not yet registered. If it is, skip.

## Decisions I need from you

- Is the clinic already registered in the Health Facility Registry (does it have a facility ID)? If yes, journey 5 is not needed.
- Do you want doctors registered **through our software**, or are you happy for them to do it on ABDM's own portal? Only the first needs the 40+ professional calls.
- Do you hold access (login) to the registry sandbox (`apihspsbx.abdm.gov.in`)? The guide's calls need its own credentials, which are not the same as the ones in `.env`.
