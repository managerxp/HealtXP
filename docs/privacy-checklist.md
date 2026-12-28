# Privacy and security checklist for a hospital using HealthXP

HIPAA is a US law. In India the rules that apply are the DPDP Act 2023, NABH standards and, if you use it, ABDM.
HealthXP gives you the technical safeguards below. It cannot make a hospital compliant on its own: the right-hand column is work only the hospital can do.
This is a working checklist, not legal advice. Ask your lawyer or compliance officer to confirm what applies to you.

## What HealthXP already does

| Need | In HealthXP | Where |
|---|---|---|
| Only the right people see a record | Roles and menu access; each hospital sees only its own data (enforced in the database) | Built in |
| Know who opened a record | Every open or change of a patient record is logged; reads by other systems (FHIR keys) too | Privacy page, "Who opened patient records" |
| Review the log | Filter by patient, staff member and dates; download as CSV | Privacy page |
| Patient consent | Consent recorded at registration with the notice version; guardian consent for under 18 | Registration |
| Patient's right of access | Patient downloads their data from the portal; admin can download one patient's file | Portal "My data", Privacy page |
| Correction and erasure requests | Patients ask in the portal; admin answers and the reply is kept | Privacy page |
| Screen left open | Staff are signed out after 30 minutes idle, patients in the portal after 10 | Automatic |
| Strong sign-in | Two-step login for staff (turn it on for every admin and doctor) | Built in |
| Other systems reading data | Each system gets its own key, read-only, revocable; every read is logged | Connect other systems |
| Backups | Nightly backups | Built in |
| Lost or stolen data | Revoke keys, reset passwords, use the access log to see what was opened | Privacy page |

## What the hospital still has to do

- [ ] Name a person to answer privacy complaints and put their name and email in `GRIEVANCE_NAME` and `GRIEVANCE_EMAIL` in `.env`. The patient privacy notice shows it.
- [ ] Decide how long you keep records and how fast you answer patient requests. Write it down.
- [ ] Turn on two-step login for every admin, doctor and billing user. Do not share logins.
- [ ] Remove access for staff who leave, the same day. Review who has the admin role every quarter.
- [ ] Review the access log monthly. Look for staff opening records of people they do not treat, and for opens late at night.
- [ ] Give each outside system its own key, named for who uses it. Revoke keys you no longer use. Never email a key in plain text.
- [ ] If you receive HL7 messages, keep the HL7 port on a private network or VPN. It has no password.
- [ ] Sign a written agreement with every outside company that handles patient data (lab, insurer, hosting, WhatsApp provider). Under HIPAA this is called a business associate agreement; under DPDP, a data processor contract.
- [ ] Keep the server up to date, use HTTPS only, and keep disk encryption on the database server.
- [ ] Train staff: no screenshots of records in personal chats, lock screens when leaving, report a lost phone at once.
- [ ] Write a breach plan: who is told, how fast, who contacts the regulator and the patients. DPDP expects notice of a breach to the Data Protection Board and affected people.
- [ ] Test a restore from backup at least twice a year.

## Settings you can change

| Setting | Where | Default |
|---|---|---|
| Staff idle sign-out (minutes, 0 turns it off) | `VITE_IDLE_MINUTES` in the frontend build | 30 |
| Patient portal idle sign-out | Built in | 10 |
