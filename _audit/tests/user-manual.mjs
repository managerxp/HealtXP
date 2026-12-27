// Builds docs/user-manual (HTML + PDF) from live screenshots of the test hospital. Saves are blocked.
// Run with the backend (6100) and built frontend (5174) up:  node user-manual.mjs
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { env } from "../../backend/tests/e2e/harness.mjs"; // for the super admin sign-in only; nothing is printed

const APP = "http://localhost:5174", API = "http://localhost:6100";
const OUT = new URL("../../docs/user-manual/", import.meta.url);
mkdirSync(new URL("img/", OUT), { recursive: true });
const [email, password] = readFileSync(new URL("../../backend/tests/e2e/results/dev-login.txt", import.meta.url), "utf8").trim().split(/\r?\n/);
const login = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }).then((r) => r.json());

const adminLogin = await fetch(`${API}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: env.ADMIN_EMAIL.trim(), password: env.ADMIN_PASSWORD.trim() }) }).then((r) => r.json());
const browser = await chromium.launch({ channel: "msedge", headless: true });
async function open(signedIn, token = login.token) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
  await ctx.addInitScript((t) => { try { if (t) localStorage.setItem("token", t); localStorage.setItem("hx_nav", "expanded"); } catch {} }, signedIn ? token : null);
  await ctx.route(`${API}/**`, (r) => (["GET", "OPTIONS"].includes(r.request().method()) ? r.continue() : r.abort()));
  return ctx.newPage();
}
const missed = [];
async function shot(page, file, path, act) {
  try {
    if (path) await page.goto(APP + path, { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => !/Loading( dashboard)?\.\.\./.test(document.body.innerText), null, { timeout: 45000 });
    await page.waitForFunction(() => ![...document.querySelectorAll(".chakra-spinner")].some((e) => e.offsetParent), null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    if (act) { await act(page); await page.waitForTimeout(800); }
    await page.screenshot({ path: new URL(`img/${file}.png`, OUT).pathname.replace(/^\/(\w:)/, "$1") });
    return `img/${file}.png`;
  } catch (e) { missed.push(`${file}: ${e.message.split("\n")[0]}`); return null; }
}

const guest = await open(false), user = await open(true), root = await open(true, adminLogin.token);
await user.route(/\/clinics\/mine/, (r) => r.continue()); // reading only: the list of your clinics
const chapters = [];
const chapter = (title, who, intro) => chapters.push({ title, who, intro, steps: [] });
const step = async (page, file, path, title, lines, act) => chapters.at(-1).steps.push({ title, lines, img: await shot(page, file, path, act) });

chapter("Getting started", "Everyone", "How to sign in and find your way around.");
await step(guest, "01-signin", "/login", "Sign in", ["Open HealthXP and choose Sign In.", "Type your work email and password, then press Sign in to workspace.", "Forgot your password? Use the link above the password box."]);
await step(user, "02-home", "/dashboard", "Your dashboard", ["The menu along the top lists every part of HealthXP. Point at a name to see its pages.", "The large cards are the daily jobs: register a patient, book an appointment, open the patient list.", "Press Ctrl K (or click the search box) to jump to any page.", "Prefer the menu on the left? Press the side menu button at the top right. The same button brings the top menu back."]);
await step(user, "03-account", "/dashboard", "Your account menu", ["Press your name at the top right.", "Here are My clinics, the User manual and Sign out.", "Whether you see the Clinic menu (short) or the Hospital menu (full) is chosen when the clinic signs up. The HealthXP team can change it."], (p) => p.getByRole("button", { name: /^Account menu for/ }).click());

chapter("1. Register a patient", "Front desk", "Do this once, the first time a patient visits. The patient gets a UMR number that follows them everywhere.");
await step(user, "10-register", "/add-patient/basic", "Basic details", ["Choose Primary Profile, or Family Member if they belong to someone already registered.", "Fill name, date of birth, gender and phone. Fields are saved as you move to the next step."], async (p) => {
  await p.getByPlaceholder("e.g. Rohan").fill("Test");
  await p.getByPlaceholder("e.g. Pillai").fill("Patient");
});
await step(user, "11-contact", "/add-patient/contact", "Contact, address, ID and medical details", ["Continue through the 5 steps: Basic, Contact, Address, Identification, Medical.", "On the last step, save. The UMR number is shown: write it on the patient's file."]);
await step(user, "12-patients", "/patients", "Find a registered patient", ["Open Patients and type the name, phone or UMR number."]);

chapter("2. Book an appointment or check in", "Front desk", "Book ahead with a doctor, or check in a walk-in patient for today.");
await step(user, "20-appointments", "/appointments", "Appointments", ["Search, filter by status or date, and see every booking.", "To book, choose the patient, the doctor, then a free time slot. A slot can be booked only once."]);
await step(user, "21-checkin", "/opd-checkin", "OPD check-in", ["Find the patient, pick the doctor and write the main complaint.", "Saving creates today's visit and a token for the queue."]);
const hid = JSON.parse(Buffer.from(login.token.split(".")[1], "base64url").toString()).hospital_id;
await step(user, "22-first-visit-fee", "/opd-checkin", "First-visit fee and card payment", ["A patient's first visit adds the first-visit (registration) fee to the bill next to the consultation fee. Later visits do not charge it again.", "The administrator sets the amount for the clinic: press the OP Flow button at the top, then First-visit (registration) fee, then Save fee.", "Paying by card? Charge the total on the card machine, then type the slip or approval number from the machine into Card machine slip number. Check-in stays locked until it is typed.", "The printed receipt lists every charge and shows how it was paid, with the slip number."], async (p) => {
  await p.getByRole("button", { name: /OP Flow/ }).click();
  await p.getByText("First-visit (registration) fee").first().waitFor({ timeout: 20000 });
});
await step(user, "23-counter-qr", "/counter-qr", "Counter QR poster", ["Press Counter QR on the check-in screen and print the page. Put it in front of the counter.", "Patients scan it with their phone, type their mobile number and see their token and where they are in the queue. No login is needed.", "Every printed receipt also carries its own QR code for the same page."]);
await step(guest, "24-token-page", "/queue?h=" + hid, "What the patient sees", ["The patient types the mobile number given at the counter and presses Show my token.", "The page then shows today's token, the doctor and the stage, for example Nurse first or Doctor next. The patient's name is not shown."]);

chapter("3. Vitals, consultation and prescription", "Nurse and doctor", "The nurse records vitals; the doctor sees them during the consultation.");
await step(user, "30-vitals", "/opd-vitals", "Record vitals (nurse)", ["Pick the waiting patient and enter the vitals your hospital uses.", "Save; the doctor sees exactly what was recorded."]);
await step(user, "31-consult", "/opd-consultation", "Consult (doctor)", ["Open the patient from your queue.", "Write complaints and diagnosis, add medicines with dose, days and food timing, and add lab tests.", "Lab tests the lab offers become lab orders automatically; priced tests go onto the visit's bill.", "Fill Come back on to set the next visit. The patient gets a WhatsApp reminder the day before (once WhatsApp is set up and Autopilot is on)."]);

chapter("Dental", "Dentist, front desk", "Tooth chart, treatment plan, quotation, consent and chair calendar. Open OPD, then Dental.");
await step(user, "D5-dental", "/dental", "Find the patient", ["Type 3 letters of the name or phone and tap the patient.", "The tooth chart opens. Tap a tooth to record its condition. Tooth numbers follow the FDI system; press Show milk teeth for a child."], async (p) => {
  const box = p.getByPlaceholder("Find the patient: type 3 letters of the name or phone");
  await box.fill(process.env.DENTAL_PATIENT || "tes");
  await p.waitForTimeout(2500);
  await box.locator("xpath=following-sibling::div[1]/div[1]").click();
  await p.getByText("Tooth chart", { exact: true }).waitFor({ timeout: 20000 });
});
await step(user, "D6-chairs", "/dental", "Chair calendar, plan and consent", ["Add your chairs once on Chair calendar, then give each appointment a chair.", "On the patient record, add procedures with their cost to the treatment plan. Tick the ones the patient is considering to make a quotation they can be given.", "Press Take consent before a procedure; the patient signs on the screen. A signed consent cannot be changed or deleted.", "Record each sitting, mark the procedure done in a visit note, and bill accepted or done procedures. Each is billed once."], (p) => p.getByRole("button", { name: "Chair calendar" }).click());

chapter("4. Laboratory", "Lab staff", "The tube label is linked to the patient when the sample is collected, not when the label is printed.");
await step(user, "40-labels", "/lab-labels", "Print tube labels", ["Create labels by container type and print them. Each has its own number, a QR code and a barcode.", "Stick the label along the length of the tube, so the barcode lines go around it.", "A printed label belongs to no patient yet."]);
await step(user, "41-collect", "/sample-collection", "Collect the sample", ["Open the patient's test order.", "Stick a label on the tube, press Collect on the order, then press Scan and point at the barcode.", "That links the label to the patient, visit and test. The label cannot be used again.", "Check the name and UMR on screen against the patient before saving."]);
await step(user, "41b-scan", "/sample-collection", "Scan the tube label", ["On the collection form press Scan.", "Phone on a secure (https) address: point the camera at the barcode.", "Otherwise press Take or choose a photo and photograph the barcode, close and in good light.", "A USB or Bluetooth scanner also works: click the label box and scan.", "If a QR code will not read, scan the barcode or type the number printed on the label."], async (p) => {
  await p.getByRole("button", { name: "Collect" }).first().click();
  await p.getByRole("button", { name: "Scan", exact: true }).click();
});
await step(user, "42-result", "/add-test-result-entry", "Enter results", ["Collected samples are listed here. Press Enter Results on the test.", "Type each value, then save for verification."], (p) => p.getByText("Lab Test Management").waitFor({ timeout: 20000 }).catch(async (e) => { throw new Error(p.url() + " | " + (await p.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 120)); }));
await step(user, "43-reports", "/lab-reports", "Reports", ["View and print finished reports."]);

chapter("5. Billing", "Billing desk", "Make a bill and take the money on one screen.");
await step(user, "50-billing", "/billing", "Bills", ["Unpaid and paid bills are on two tabs. Search by invoice number, patient or UMR.", "Press Create Invoice to start a new bill."]);
await step(user, "51-newbill", null, "Find the patient", ["Type a name, UMR or phone and tap the patient."], (p) => p.getByRole("button", { name: "Create Invoice" }).first().click());
await step(user, "52-charge", null, "Add services and charge", ["Search a service and tap it. Tap again, or use + and −, to change the quantity.", "Choose a discount if there is one, choose Cash, UPI or Card, and press Charge.", "Split across methods takes part cash, part UPI.", "Not paying now? Press Save unpaid, collect later."], async (p) => {
  const dialog = p.getByRole("dialog");
  await dialog.getByLabel("Find patient").waitFor();
  await dialog.locator('button:has-text("UMR")').first().click();
  await dialog.getByLabel("Find service").waitFor();
  await dialog.locator('button:has-text("₹")').first().click();
});

for (const [title, who, intro, steps] of [["Pharmacy","Pharmacist","Give medicines and take payment.",[["70-dispense","/pharmacy/dispense","Dispense and charge",["Choose your store.","Pick the doctor's prescription, or Direct / Walk-in Sale.","Press Add on a medicine, or scan its barcode to find it.","Choose the payment mode and press Charge."]],["71-prescriptions","/pharmacy/prescriptions","Prescriptions waiting",["See prescriptions sent by doctors."]],["72-stock","/pharmacy/stock","Stock",["Check quantity, batch and expiry date."]],["73-returns","/pharmacy/returns","Returns",["Take back medicines a patient returns."]],["74-reports","/pharmacy/reports","Pharmacy reports",["Review dispensing and sales."]]]],["Inpatients","Nurse, doctor, front desk","Admit a patient, care for them on the ward and discharge them.",[["80-ipd","/ipd/dashboard","Inpatient overview",["See who is admitted."]],["81-admit","/ipd/admission","Admit a patient",["Choose the patient, doctor, ward and bed, then save."]],["82-beds","/ipd/bed-chart","Bed chart",["See which beds are free or occupied."]],["83-nursing","/ipd/nursing-rounds","Nursing rounds",["Record observations for each admitted patient."]],["84-doctor","/ipd/doctor-rounds","Doctor rounds",["Record the doctor's notes and orders."]],["85-discharge","/ipd/discharge-summary","Discharge",["Write the discharge summary, get clearance, then release the bed."]]]],["Insurance and accounts","Billing and accounts staff","Insurance companies, claims and the books.",[["90-insurers","/insurance-company-master","Insurance companies",["Add the insurers your hospital works with."]],["91-claims","/claims","Claims",["Raise and follow up claims."]],["92-finance","/finance/dashboard","Finance",["See income, payables and receivables."]],["93-vouchers","/finance/vouchers","Vouchers",["Enter payments and journal entries."]]]],["Staff","Administrator, HR","Employees, shifts, leave and pay.",[["A0-employees","/employees","Employees",["Add staff and set what each role can do."]],["A1-shifts","/assign-shift","Shifts",["Assign shifts to staff."]],["A2-leave","/leave-apply","Leave",["Apply for leave; an approver accepts or rejects it."]],["A3-payroll","/payroll","Payroll",["Prepare salaries."]]]],["Setting up the hospital","Administrator","Do this once before the first patient.",[["B0-dept","/add-department","1. Departments",["Add each department."]],["B1-doctor","/add-employee","2. Doctors and staff",["Add each person with their role and department."]],["B2-slots","/doctor-shifts","3. Doctor times (needed for online booking)",["Open Doctor Shifts, then Shifts, and press the doctor's name.","Press Choose Dates and pick the days. Set the from time, to time and minutes for each patient.","Press Create Shifts. These are the times patients can book. A work location is only needed if the doctor sits in a particular ward or room.","Add new dates before the old ones run out: patients see the next 30 days only."]],["B3-building","/building-master","4. Buildings, wards, rooms and beds",["Add buildings first, then wards, rooms and beds."]],["B4-services","/services","5. Services and prices",["Add what you charge for. These appear on the billing screen."]],["B5-lab","/lab-data","6. Lab tests",["Add the tests your lab offers, with their parameters."]]]]]) {
  chapter(title, who, intro);
  for (const [file, path, name, lines] of steps) await step(user, file, path, name, lines);
}
chapter("Adding a medicine", "Pharmacist, administrator", "Look the medicine up in RxNorm so the generic name, strength and form are filled for you.");
// the test hospital has no drug category yet, so stand-ins fill the two lists (read only, nothing is saved)
const cors = { "access-control-allow-origin": APP, "access-control-allow-credentials": "true" };
await user.route(/items-subCategory-master\/drugs/, (r) => r.fulfill({ json: { success: true, data: [{ subcategory_id: 1, subcategory_name: "Medicines" }] }, headers: cors }));
await user.route(/items-master\?subcategory_id/, (r) => r.fulfill({ json: { success: true, data: [{ item_id: 1, item_name: "Paracetamol", item_code: "MED-PCM" }] }, headers: cors }));
await step(user, "C0-drug", "/drug-master", "Add a medicine", ["Open Drug Master, choose the category and the item, then press Add.", "Type the generic name in Look up medicine, e.g. paracetamol 500, and tap the right line.", "RxNorm is a US list: check the boxes. Indian brand names are often not in it, so type those yourself.", "Fill brand and manufacturer, then save."], async (p) => {
  await p.locator("select").nth(0).selectOption({ index: 1 });
  await p.locator("select").nth(1).selectOption({ index: 1 });
  await p.getByRole("button", { name: /add.*drug/i }).first().click();
  const dialog = p.getByRole("dialog");
  await dialog.getByPlaceholder("Type a generic name, e.g. paracetamol 500").fill("paracetamol 500");
  await dialog.getByRole("button", { name: "Paracetamol, 500 mg, Oral Tablet" }).waitFor({ timeout: 30000 });
});
chapter("Patient portal", "Patients", "Patients see their own lab reports and appointments on their phone. Staff only need to tell them the address.");
await step(guest, "D0-portal-login", "/patient-login?h=1", "Patient sign-in", ["Give the patient your hospital's portal link: the address ends in /patient-login?h= followed by your hospital number. Without it the page asks for the link.", "Type the mobile number given at registration and choose WhatsApp or SMS.", "Press Send code, then type the 6-digit code and press Sign in.", "A wrong number or code is refused, so nobody sees another patient's records."], (p) => p.locator("#pp-phone").fill("98765 43210"));
await step(user, "D2-booking", "/patient-portal-link", "Switch on online booking", ["Open Patient portal link. Tick Take bookings online.", "This publishes a page with your doctors, specialities, consultation fees and open times. Patients book there, and can move or cancel a booking.", "Set each doctor's fee, and create their times under Doctor Shifts, Shifts, first. No booking is offered on a clinic holiday.", "Copy the link, or print the code for the reception desk."]);
await step(user, "D3-payments", "/patient-portal-link", "How patients pay", ["Pay at the hospital is always offered.", "To take money from a patient's phone, fill in Razorpay keys, a UPI ID or your bank's payment page, then press Save. The money goes to your own account.", "Razorpay payments are marked paid by themselves. For UPI or bank payments the front desk checks the money arrived and marks it paid.", "A cancelled paid booking is listed here; the administrator approves each refund."], (p) => p.getByText("How patients pay").scrollIntoViewIfNeeded());
chapter("Patient feedback", "Front desk, administrator", "Patients rate their visit from a link; staff read the answers.");
await step(user, "D1-feedback", "/feedback-dashboard", "Read the feedback", ["After a visit the patient is sent a personal feedback link (WhatsApp, once it is set up for your hospital).", "The patient opens it, answers and submits. A link can be used once.", "Open Feedback here to read the answers and spot problems early."]);
chapter("Several clinics and branches", "Owner or administrator", "One person can run many clinics or branches with the same email and password.");
await step(user, "E0-branches", "/dashboard", "See your clinics and add a branch", ["Open the account menu (your name, top right) and choose My clinics.", "Type your password again and press Show my clinics: every clinic and branch you belong to is listed, and you can open any of them.", "Administrators press + Add a branch, type a different name (and a city if you like) and press Add branch.", "Branches use your same email and password. At sign-in, choose the clinic or branch from the list."], async (p) => {
  await p.getByRole("button", { name: /^Account menu for/ }).click();
  await p.getByRole("menuitem", { name: "My clinics" }).click();
  await p.getByRole("dialog").getByPlaceholder("Your password").fill(password);
  await p.getByRole("dialog").getByRole("button", { name: "Show my clinics" }).click();
  await p.getByRole("dialog").getByRole("button", { name: "+ Add a branch" }).waitFor({ timeout: 20000 });
});
await step(user, "E1-overview", "/branch-overview", "Branch overview", ["Open the account menu and choose Branch overview (administrators only).", "Type your password and press Show branches.", "Each clinic or branch shows today's appointments and visits, money collected today and this month, with an All together row at the bottom.", "Press Open on a row to switch into that branch."], async (p) => {
  await p.getByLabel(/Enter your password/).fill(password);
  await p.getByRole("button", { name: "Show branches" }).click();
  await p.getByText("All together").waitFor({ timeout: 20000 });
});
chapter("WhatsApp inbox", "Front desk", "Read and answer the patients' WhatsApp messages without leaving HealthXP.");
await step(user, "E2-inbox", "/whatsapp-inbox", "Answer patients", ["Open WhatsApp inbox. Each chat shows the last message and how many are unread.", "A patient who writes to you can be answered with a normal message for 24 hours. After that, only approved reminders can be sent.", "Use quick replies for common answers, add an internal note only your staff see, and assign a chat to a colleague.", "Ticks show whether your message was sent, delivered or read."]);
chapter("Medicine questions, tablet reminders and photos on WhatsApp", "Owner or administrator, pharmacy", "Patients ask if a medicine is in stock and get tablet reminders, all on WhatsApp. Both are switched on under Autopilot.");
await step(user, "E4-medicine", "/autopilot", "Switch on the medicine helpers", ["Open Autopilot. Find Medicine question replies and Tablet reminders. Both start off.", "Start each one in Preview: it only notes what it would send, so you can check it first. Then change it to Live.", "Tablet reminders send up to three messages a day for each patient, so each one is charged by WhatsApp. Patients can reply STOP to stop them."], async (p) => { await p.getByText("Medicine question replies").first().scrollIntoViewIfNeeded(); });
await step(user, "E4-medicine-ask", "/autopilot", "What patients get", ["A patient writes, for example, do you have paracetamol? and is told Yes with the price, or that it is out of stock, or that your pharmacy staff will check. The quantity is never shown.", "A patient can send a photo of a medicine strip, box or printed prescription. The server reads the text on it and checks each medicine against your stock. Photos are not saved.", "Handwriting is hard to read. If nothing is recognised, the patient is asked to type the name.", "Tablet reminders go out at 8 in the morning, 1 at lunch and 8 at night, only for patients who agreed to WhatsApp messages, listing the medicines to take then, with food timing and the next visit date."], async (p) => { await p.getByText("Tablet reminders").first().scrollIntoViewIfNeeded(); });
chapter("Super admin: WhatsApp usage", "Platform owner (super admin)", "See how many WhatsApp messages each clinic and hospital used, and what they cost.");
await step(root, "E3-usage", "/admin-usage", "Usage per clinic", ["Sign in as super admin and open Usage, then WhatsApp usage in the side menu.", "Pick a month. The table shows reminders sent, chat replies, messages not delivered, the total and the estimated charge for every clinic, branch and hospital.", "WhatsApp's real price depends on the country and message kind, so type your latest price per message in the box above the table to match your bill.", "Counting started when this screen was added: earlier months show zero.","Click Download CSV to save the table for Excel."]);
chapter("Radiology (X-ray, scans)", "Radiology staff, doctors", "Scans are ordered like lab tests and come back here as pictures and a signed report.");
await step(user, "R1-worklist", "/radiology", "The radiology worklist", ["Open Lab, then Radiology. The list shows every scan ordered, newest first. Filter by status or search a patient.", "Press a scan to open its page."]);
await step(user, "R2-report", "/radiology", "Pictures, report and sign-off", ["On the scan page, upload the pictures (JPG, PNG, PDF) or a DICOM file straight from the machine. DICOM opens in a viewer where you can change brightness and contrast, zoom, turn and invert it.", "If the name inside the DICOM file is not the ordered patient, a warning shows. Check before you go on.", "Type the findings and the impression. Press Save draft to keep working, or Sign and finish to lock the report. A signed report cannot be changed.", "Press Print to give the patient the report."]);

chapter("Operation theatre", "Surgeons, theatre nurses, administrator", "Book a surgery, tick the safety steps, write the operation note and keep an implant log.");
await step(user, "O1-diary", "/ot", "The theatre diary", ["Open IPD, then Operation Theatre. Choose the day. Each theatre has its own column of booked surgeries.", "The administrator adds the theatres first (Add theatre). Then Book surgery asks for the patient, theatre, surgeon, anaesthetist, time and the operation.", "A theatre, surgeon or anaesthetist cannot be booked twice at the same time."]);
await step(user, "O2-case", "/ot", "Safety steps and the operation note", ["Open a case. Before it can start, record the surgical consent, the anaesthesia consent (if anaesthesia is planned) and the WHO sign-in.", "The pre-op checklist and anaesthesia notes are filled on the same page.", "During the case press WHO time out. At the end record WHO sign out, the operation note, blood loss, and that the swab and instrument counts are correct.", "Write each implant (name and batch or serial number) in the implant log.", "Press Sign and finish. A signed case is locked. Print gives the operation record."]);

chapter("Payroll: PF, ESI, doctor fee share and bank file", "Administrator, accountant", "Salary is worked out from attendance. Leave and public holidays are paid.");
await step(user, "P1-payroll", "/payroll", "Generate the month", ["Open HR, then Payroll. Choose the month and press Generate Payroll. Running it again recalculates, but a month already marked Paid is never changed.", "Each row shows paid days, fee share, other deductions, PF, ESI and professional tax. To pay the government this month shows the totals."]);
await step(user, "P2-settings", "/payroll", "PF, ESI and tax settings", ["Press PF, ESI and tax settings. Switch PF and ESI on if your clinic must pay them, and check the rates and pay limits with your accountant.", "Professional tax: one line per slab, for example 15000:200 means 200 a month from 15,000 pay. Your state sets the slabs.", "Save, then generate the month again."], async (p) => { await p.getByRole("button", { name: /PF, ESI and tax settings/ }).click(); await p.getByText("Provident fund (PF)").waitFor({ timeout: 20000 }); });
await step(user, "P3-structure", "/salary-structure", "Salary of each person", ["Open Salary structure and press Add or Edit for a person.", "Fill basic, HRA and allowances. For doctors paid by fees, type Share of consultation fees (%): that part of the consultation fees paid for their patients that month is added to their pay. The first-visit fee and unpaid bills are not counted.", "PAN, PF number and ESI number are kept here. Untick Takes part in PF or ESI for anyone who is exempt."], async (p) => { await p.getByRole("button", { name: /add/i }).first().click(); await p.getByText("Share of consultation fees").waitFor({ timeout: 20000 }); });
await step(user, "P4-bank", "/payroll", "Bank file and payslips", ["Press Bank file to download a spreadsheet (CSV) of each person's account, IFSC and net pay. Anyone without bank details is skipped and named in a message. Send the file to your bank in the layout it asks for.", "Staff open My payslips to see and print their own payslip with PF, ESI and tax lines."]);

chapter("Registering a new hospital or clinic", "Owner", "The first sign-up form for a new clinic or hospital.");
await step(guest, "S1-signup", "/login?mode=signup", "Hospital details", ["Choose Clinic (short menu) or Hospital (full menu).", "Pick the country code beside the contact number. The flag list is searchable, and picking a country also sets the country and currency below it.", "Type the street. Address suggestions appear: press one to fill the city, state and postal code, then correct anything that is wrong."]);

chapter("Plans and opening day", "Owner or administrator", "Choose a plan by the number of doctors, and get ready for the first day.");
await step(user, "S2-plan", "/my-plan", "Choose a plan", ["Open My Plan. A new account has a 14 day free trial.", "Type how many doctors you have, then press Request this plan. Only doctors are counted; nurses and reception are free. Prices are before GST.", "The HealthXP team switches the plan on once payment is received. At the doctor limit, ask for more seats before adding another doctor."]);
await step(user, "S4-branches", "/my-plan", "Add extra branches to your plan", ["You need a paid plan first. A free trial cannot add branches.", "Add the branch itself first, from My clinics in the account menu.", "In the main clinic, open My Plan. Type the number of extra branches and press Request branches.", "A year costs, before GST: Clinic 9,999 for one branch, 18,999 for two, 26,999 for three. Hospital 27,999, 52,999 and 74,999.", "The HealthXP team switches them on once payment is received. Adding more during the year costs only the days left.", "Paid branches use the main clinic's plan, and doctors at all locations count together towards it. Each branch keeps its own patients, staff and bills.", "If you have more branches than you paid for, the ones added first are covered. When the year ends without renewal, branches need their own plan."]);
await step(user, "S3-golive", "/go-live", "Go-live kit", ["Open Go-live. Work through the setup checklist until it is green.", "Set each doctor's consultation fee and the first-visit fee, then press Save fees.", "Bring in old patients: download the template, fill it, press Check the file, then import.", "Print the first-day guide for each team."]);

chapter("Sign out", "Everyone", "Always sign out on a shared computer.");
await step(user, "60-signout", "/dashboard", "Sign out", ["Press your name at the top right, then Sign out."], (p) => p.getByRole("button", { name: /^Account menu for/ }).click());
await browser.close();
chapters.slice(1).forEach((c, i) => { c.title = `${i + 1}. ${c.title.replace(/^\d+\. /, "")}`; });

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HealthXP user manual</title>
<style>body{font:15px/1.6 "Segoe UI",sans-serif;color:#161616;max-width:900px;margin:0 auto;padding:24px}h1{font-size:30px}h2{font-size:22px;margin-top:40px;border-bottom:2px solid #A39AF5;padding-bottom:6px;break-before:page}h3{font-size:17px;margin-bottom:4px}.who{color:#5F5F6B}img{width:100%;border:1px solid #ddd;border-radius:10px}section{break-inside:avoid;margin-bottom:28px}a{color:#4A3FD1}</style>
<h1>HealthXP user manual</h1><p class="who">Screens show a test hospital with made-up patients.</p><ul>${chapters.map((c, i) => `<li><a href="#c${i}">${esc(c.title)}</a> <span class="who">(${c.who})</span></li>`).join("")}</ul>
${chapters.map((c, i) => `<h2 id="c${i}">${esc(c.title)}</h2><p class="who">For: ${c.who}. ${esc(c.intro)}</p>${c.steps.map((s) => `<section><h3>${esc(s.title)}</h3><ol>${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>${s.img ? `<img src="${s.img}" alt="${esc(s.title)} screen">` : ""}</section>`).join("")}`).join("")}`;
writeFileSync(new URL("index.html", OUT), html);
const pb = await chromium.launch({ channel: "msedge", headless: true });
const pp = await pb.newPage();
await pp.goto(new URL("index.html", OUT).href, { waitUntil: "load" });
await pp.pdf({ path: new URL("HealthXP-user-manual.pdf", OUT).pathname.replace(/^\/(\w:)/, "$1"), format: "A4", printBackground: true, margin: { top: "14mm", bottom: "14mm", left: "12mm", right: "12mm" } });
await pb.close();
console.log("steps", chapters.flatMap((c) => c.steps).length, "missed:", missed.join(" | ") || "none");
