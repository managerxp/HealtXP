# HealthXP production readiness (checked 28 December 2026)

Checked on a development computer. The live server was not checked. ABDM is deliberately left to the end.

## Fixed in this round

| Problem | Why it mattered |
|---|---|
| The staff list sent each person's two-step login secret to any signed-in staff member | A colleague could produce someone else's login codes |
| Every new staff account got the password `welcome` | Anyone knowing a new person's email could sign in as them |
| Deployment guide did not create the backups folder for the server account | The app's own nightly backup would probably fail on the server |
| Any signed-in staff member could read case sheets, prescriptions, results and legal registers | Patient records open to front desk and housekeeping |
| Server announced its software, and the web server did not insist on HTTPS | Small hardening |

## Must do before real patients

1. **Check each staff member's role name.** The server now limits clinical records by role: admins and clinicians see all, lab sees tests and imaging, pharmacy sees prescriptions, everyone else sees none. A role it does not recognise (say a custom title) gets no clinical access. The list of words is in `backend/utils/clinicalAccess.js`. Menus still show those screens to everyone.
2. **Reset old `welcome` passwords.** Accounts created before this fix may still use it. Ask every staff member to use "Forgot password", or have it reset for them.
3. **Turn on two-step login** for every admin and doctor. If anyone had it on before this fix, turn it off and on again for a new secret.
4. **Run the link check on the live server:** `node scripts/check-links.js` in `backend`. The development database has 50 records pointing to things that do not exist, and because of them its backup does not restore cleanly.
5. **Set up off-server backups** (`deploy/backup.sh`) and practise one restore. The in-app nightly backup covers the database only, not uploaded files.
6. **Install the package updates:** two high-rated and one moderate known flaw (axios, es-toolkit, semver).
7. **Try each role on the live site** with real logins: front desk, nurse, doctor, lab, pharmacy, billing, patient.
8. **Clinical review** by doctors of drug warnings, lab flags, pregnancy warnings, the partograph, the 3D wording and the legal register fields.

## Access rule: known limits

- Front desk can still open dental charts (the dental module allows it on purpose).
- Patient allergies stay visible to front desk, who record them at registration.

## Restore drill result

Local database backed up and restored into an empty one: 374 tables and 110,663 rows matched. Three links between tables failed to restore because of the broken records above.

## Not checked

- The live server: HTTPS, firewall, settings, disk space, backups, email, WhatsApp and payments.
- Load: how it behaves with many users at once.
- An outside security test. Arrange one before a large hospital relies on it.
- Legal compliance (DPDP, NABH): needs a consultant.
