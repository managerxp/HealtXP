import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, Button, Input, Text, Tabs, TabList, Tab, TabPanels, TabPanel, VStack, Radio, RadioGroup, HStack, Alert, AlertIcon, Checkbox, Box, Wrap, Badge, Image, SimpleGrid, Select } from "@chakra-ui/react";
import { abdmAPI, api } from "../../utils/api";
import AbhaShare from "./AbhaShare";

// ABDM M1: create an ABHA, or log in / find an existing one. Wording of the consent and the fixed messages is ABDM's own.
// The Aadhaar number goes only to ABDM through our server and is never saved.

const TERMS = "I, hereby declare that I am voluntarily sharing my Aadhaar number and demographic information issued by UIDAI, with National Health Authority (NHA) for the sole purpose of creation of ABHA number. I understand that my ABHA number can be used and shared for purposes as may be notified by ABDM from time to time including provision of healthcare services. Further, I am aware that my personal identifiable information (Name, Address, Age, Date of Birth, Gender and Photograph) may be made available to the entities working in the National Digital Health Ecosystem (NDHE) which inter alia includes stakeholders and entities such as healthcare professionals (e.g. doctors), facilities (e.g. hospitals, laboratories) and data fiduciaries (e.g. health programmes), which are registered with or linked to the Ayushman Bharat Digital Mission (ABDM), and various processes there under. I authorize NHA to use my Aadhaar number for performing Aadhaar based authentication with UIDAI as per the provisions of the Aadhaar (Targeted Delivery of Financial and other Subsidies, Benefits and Services) Act, 2016 for the aforesaid purpose. I understand that UIDAI will share my e-KYC details, or response of “Yes” with NHA upon successful authentication. I have been duly informed about the option of using other IDs apart from Aadhaar; however, I consciously choose to use Aadhaar number for the purpose of availing benefits across the NDHE. I am aware that my personal identifiable information excluding Aadhaar number / VID number can be used and shared for purposes as mentioned above. I reserve the right to revoke the given consent at any point of time as per provisions of Aadhaar Act and Regulations.";
// a private entity removes the word "government" from the declarations
const DECL = [
  ["d1", "I am voluntarily sharing my Aadhaar Number / Virtual ID issued by the Unique Identification Authority of India (“UIDAI”), and my demographic information for the purpose of creating an Ayushman Bharat Health Account number (“ABHA number”) and Ayushman Bharat Health Account address (“ABHA Address”). I authorize NHA to use my Aadhaar number / Virtual ID for performing Aadhaar based authentication with UIDAI as per the provisions of the Aadhaar (Targeted Delivery of Financial and other Subsidies, Benefits and Services) Act, 2016 for the aforesaid purpose. I understand that UIDAI will share my e-KYC details, or response of “Yes” with NHA upon successful authentication."],
  ["d2", "I intend to create Ayushman Bharat Health Account Number (“ABHA number”) and Ayushman Bharat Health Account address (“ABHA Address”) using document other than Aadhaar. (Leave this unticked to use Aadhaar)"],
  ["d3", "I consent to usage of my ABHA address and ABHA number for linking of my legacy (past) health records and those which will be generated during this encounter."],
  ["d4", "I authorize the sharing of all my health records with healthcare provider(s) for the purpose of providing healthcare services to me during this encounter."],
  ["d5", "I consent to the anonymization and subsequent use of my health records for public health purposes."],
];

const dobToInput = (d) => { const m = String(d || "").match(/^(\d{2})-(\d{2})-(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d : ""; };
const ageOf = (iso) => { if (!iso) return ""; const b = new Date(iso), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a >= 0 ? String(a) : ""; };
const genderOf = (g) => ({ M: "male", F: "female", O: "other" }[String(g || "").toUpperCase()] || "");
const last4 = (s) => String(s || "").replace(/\D/g, "").slice(-4);
const errMsg = (e) => e?.response?.data?.message || "Could not reach ABDM. Try again.";

// six digit OTP box with the resend rules: wait 60 s, two resends at most, counter always visible
function OtpBox({ message, onVerify, onResend, busy, verifyLabel = "Verify" }) {
  const [otp, setOtp] = useState("");
  const [left, setLeft] = useState(60);
  const [used, setUsed] = useState(0);
  const [note, setNote] = useState("");
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft((s) => s - 1), 1000); return () => clearTimeout(t); }, [left]);
  const resend = async () => {
    if (used >= 2) { setNote("Maximum OTP resend attempts reached. Please try again after 30 mins"); return; }
    setNote("");
    if (await onResend()) { setUsed((u) => u + 1); setLeft(60); setOtp(""); }
  };
  return (
    <VStack align="stretch" spacing="3">
      {message && <Text fontSize="sm" fontWeight="600">{message}</Text>}
      <Input aria-label="OTP" placeholder="6-digit OTP" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
      <HStack justify="space-between">
        <Button size="sm" variant="outline" onClick={resend} isDisabled={left > 0 || busy}>Resend OTP</Button>
        <Text fontSize="xs" color="gray.600">{left > 0 ? `Resend in ${left}s · ` : ""}Resends used {used} of 2</Text>
      </HStack>
      {note && <Alert status="warning" fontSize="sm" borderRadius="md"><AlertIcon />{note}</Alert>}
      <Button colorScheme="blue" onClick={() => onVerify(otp)} isLoading={busy} isDisabled={otp.length !== 6}>{verifyLabel}</Button>
    </VStack>
  );
}

export default function AbhaModal({ isOpen, onClose, formData, onDone }) {
  const navigate = useNavigate();
  const fullName = `${formData?.FirstName || ""} ${formData?.LastName || ""}`.trim();
  const [tab, setTab] = useState(0); // 0 create, 1 log in / find
  const [flow, setFlow] = useState("create"); // create | login
  const [lm, setLm] = useState("abha"); // login method: abha | aadhaar | find | address
  const [step, setStep] = useState("start");
  const [worker, setWorker] = useState("");
  const [ticks, setTicks] = useState({});
  const [patientName, setPatientName] = useState(fullName);
  const [consentId, setConsentId] = useState(null);
  const [aadhaar, setAadhaar] = useState("");
  const [abhaNo, setAbhaNo] = useState("");
  const [addrLogin, setAddrLogin] = useState("");
  const [findMobile, setFindMobile] = useState("");
  const [found, setFound] = useState({ txnId: "", list: [], pick: "0" });
  const [via, setVia] = useState("abdm");
  const [phone, setPhone] = useState(String(formData?.PhoneNumber || "").replace(/\D/g, "").slice(-10));
  const [txn, setTxn] = useState("");
  const [msg, setMsg] = useState("");
  const [profile, setProfile] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [suggest, setSuggest] = useState({ list: [], suffix: "@sbx" });
  const [addr, setAddr] = useState("");
  const [exists, setExists] = useState(false);
  const [mobTxn, setMobTxn] = useState(false);
  const [mobAsked, setMobAsked] = useState(false);
  const [card, setCard] = useState({ url: "", err: "" });
  const [match, setMatch] = useState(null);
  const [notFound, setNotFound] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => { if (isOpen) { setPatientName(fullName); setPhone(String(formData?.PhoneNumber || "").replace(/\D/g, "").slice(-10)); } }, [isOpen]); // eslint-disable-line
  useEffect(() => () => card.url && URL.revokeObjectURL(card.url), [card.url]);

  const reset = () => { setStep("start"); setTxn(""); setMsg(""); setErr(""); setTicks({}); setConsentId(null); setAadhaar(""); setAbhaNo(""); setAddrLogin(""); setFindMobile(""); setProfile(null); setAccounts([]); setMatch(null); setCard({ url: "", err: "" }); setAddr(""); setExists(false); setMobTxn(false); setMobAsked(false); setNotFound(""); setFlow("create"); };
  const close = () => { reset(); onClose(); };
  const run = async (fn) => { setBusy(true); setErr(""); try { return await fn(); } catch (e) { setErr(errMsg(e)); return false; } finally { setBusy(false); } };

  // ---- consent (create, and Aadhaar login) ----
  const toConsent = (f) => run(async () => {
    if (!patientName.trim()) { setErr("Enter the patient's name first."); return; }
    setFlow(f); setNotFound("");
    setWorker((await api.get("/abdm/consent-info")).data.workerName);
    setStep("consent");
  });
  const agree = () => run(async () => { setConsentId((await abdmAPI.consent(patientName.trim(), Object.keys(ticks).filter((k) => ticks[k]))).data.consentId); setStep("aadhaar"); });
  const aadhaarOk = /^\d{12}$/.test(aadhaar.replace(/\s/g, ""));
  const cleanAadhaar = aadhaar.replace(/\s/g, "");

  const sendAadhaarOtp = () => run(async () => {
    if (!aadhaarOk) { setErr("Aadhaar Number is not valid"); return; } // nothing is sent
    try {
      const r = flow === "create" ? await abdmAPI.createOtp({ aadhaar: cleanAadhaar, consentId }) : await abdmAPI.loginOtp({ mode: "aadhaar", value: cleanAadhaar, consentId });
      setTxn(r.data.txnId); setMsg(r.data.message || ""); setStep("otp");
    } catch (e) {
      if (e?.response?.data?.code === "NOT_FOUND") { setNotFound(e.response.data.message); setStep("notfound"); return; }
      throw e;
    }
  });
  // no ABHA on this Aadhaar: create one from what we already hold, never asking for the Aadhaar again
  const createInstead = () => run(async () => { setFlow("create"); const r = await abdmAPI.createOtp({ aadhaar: cleanAadhaar, consentId }); setTxn(r.data.txnId); setMsg(r.data.message || ""); setStep("otp"); });

  const resendOtp = async () => !!(await run(async () => {
    const r = flow === "create"
      ? await abdmAPI.createOtp({ aadhaar: cleanAadhaar, txnId: txn, consentId })
      : await abdmAPI.loginOtp({ mode: lm, value: lm === "aadhaar" ? cleanAadhaar : lm === "address" ? addrLogin : abhaNo, via, txnId: txn, consentId, index: found.pick, searchTxn: found.txnId });
    setMsg(r.data.message || msg); if (r.data.txnId) setTxn(r.data.txnId); return true;
  }));

  const verifyCreate = (otp) => run(async () => {
    const r = await abdmAPI.createConfirm({ txnId: txn, otp, mobile: phone, consentId });
    setProfile(r.data); setTxn(r.data.txnId);
    if (!r.data.isNew) setMsg(r.data.message || "This account already exists");
    setStep(r.data.needsMobileVerify ? "mobile" : "address");
    if (!r.data.needsMobileVerify) loadSuggestions(r.data.txnId);
  });

  // ---- log in / find ----
  const startLogin = () => run(async () => {
    setFlow("login"); setNotFound("");
    if (lm === "aadhaar") return toConsent("login");
    if (lm === "find") {
      if (!/^\d{10}$/.test(findMobile)) { setErr("Please enter a valid mobile number."); return; }
      try { const r = await abdmAPI.findSearch(findMobile); setFound({ txnId: r.data.txnId, list: r.data.list, pick: String(r.data.list[0]?.index ?? 0) }); setStep("pick"); }
      catch (e) { if (e?.response?.data?.code === "NOT_FOUND") { setNotFound(e.response.data.message); setStep("notfound"); return; } throw e; }
      return;
    }
    const value = lm === "abha" ? abhaNo : addrLogin;
    const r = await abdmAPI.loginOtp({ mode: lm, value, via });
    setTxn(r.data.txnId); setMsg(r.data.message || ""); setStep("otp");
  });
  const sendPicked = () => run(async () => { const r = await abdmAPI.loginOtp({ mode: "find", index: found.pick, searchTxn: found.txnId }); setTxn(r.data.txnId); setMsg(r.data.message || ""); setStep("otp"); });
  const verifyLogin = (otp) => run(async () => {
    const r = await abdmAPI.loginConfirm({ mode: lm, txnId: txn, otp, via });
    setTxn(r.data.txnId);
    if (r.data.accounts) {
      if (!r.data.accounts.length) { setNotFound("No ABHA was found."); setStep("notfound"); return; }
      setAccounts(r.data.accounts); setStep("choose"); return;
    }
    setProfile(r.data); await finish(r.data.txnId, r.data);
  });
  const choose = (a) => run(async () => { const r = await abdmAPI.loginSelect(txn, a.abhaNumber); setProfile(r.data); await finish(r.data.txnId, r.data); });

  // ---- communication mobile (create) ----
  const sendMobileOtp = async () => !!(await run(async () => { const r = await abdmAPI.mobileOtp(txn, phone); setMsg(r.data.message || ""); setMobTxn(true); return true; }));
  const verifyMobile = (otp) => run(async () => { setProfile((await abdmAPI.mobileConfirm(txn, otp)).data); setStep("address"); loadSuggestions(txn); });

  // ---- ABHA address (create) ----
  const loadSuggestions = async (id) => { try { setSuggest((await abdmAPI.suggestions(id)).data); } catch (e) { setErr(errMsg(e)); } };
  const name = addr.replace(/@.*$/, "");
  const rules = [
    ["8 to 18 characters including " + suggest.suffix, (name + suggest.suffix).length >= 8 && (name + suggest.suffix).length <= 18],
    ["Letters and numbers, at most one dot (.) and one underscore (_)", /^[A-Za-z0-9._]+$/.test(name) && (name.match(/\./g) || []).length <= 1 && (name.match(/_/g) || []).length <= 1],
    ["A dot or underscore cannot be first or last", name.length > 0 && !/^[._]|[._]$/.test(name)],
  ];
  const addrOk = rules.every((r) => r[1]);
  const createAddress = (chosen) => run(async () => {
    try {
      const r = await abdmAPI.createAddress(txn, chosen);
      const p = { ...profile, abhaAddress: r.data.abhaAddress, abhaNumber: profile.abhaNumber || r.data.abhaNumber };
      setProfile(p); await finish(txn, p);
    } catch (e) {
      if (e?.response?.data?.code === "EXISTS") { setExists(true); setErr(""); return; }
      throw e;
    }
  });

  // ---- result: profile, matches in our records, card ----
  const finish = async (id = txn, prof = profile) => {
    setStep("done"); setCard({ url: "", err: "" }); setMatch(null);
    let cur = prof || {};
    try { const p = (await abdmAPI.profile(id)).data; cur = { ...cur, ...p, abhaAddress: p.abhaAddress || cur.abhaAddress }; setProfile(cur); } catch { /* the earlier answer already holds the profile */ }
    try { setMatch((await abdmAPI.match({ abhaNumber: cur.abhaNumber, name: cur.name, gender: cur.gender, dob: cur.dob, mobile: phone || cur.mobile })).data); } catch { setMatch({ linked: null, similar: [] }); }
    try { const r = await api.get(`/abdm/card?txnId=${encodeURIComponent(id)}`, { responseType: "blob" }); setCard({ url: URL.createObjectURL(r.data), err: "" }); }
    catch (e) { let m = "The ABHA card is not available. A non KYC verified ABHA cannot download a card."; try { m = JSON.parse(await e.response.data.text()).message || m; } catch { /* keep default */ } setCard({ url: "", err: m }); }
  };

  const sendMobileUpdate = async () => !!(await run(async () => { const r = await abdmAPI.mobileUpdateOtp(txn, phone); setTxn(r.data.txnId); setMsg(r.data.message || ""); setMobTxn(true); return true; }));
  const verifyMobileUpdate = (otp) => run(async () => { const r = await abdmAPI.mobileUpdateConfirm(txn, otp); setProfile((p) => ({ ...p, ...r.data })); setMobAsked(true); setStep("done"); });

  const useInForm = () => {
    const iso = dobToInput(profile.dob);
    onDone({ ...profile, formFill: { FirstName: profile.name.split(" ")[0] || "", LastName: profile.name.split(" ").slice(1).join(" "), Gender: genderOf(profile.gender), DateOfBirth: iso, Age: ageOf(iso), AddressLine1: profile.address, PostalCode: profile.pincode, State: profile.state, District: profile.district } });
    close();
  };
  const sameBlocked = !!match?.linked;
  const linkExisting = (p) => run(async () => { await abdmAPI.link(p.patient_id, profile.abhaNumber); close(); navigate("/patients"); });
  const mobileDiffers = flow === "login" && !mobAsked && phone.length === 10 && profile?.mobile && last4(profile.mobile) !== last4(phone);

  const Footer = () => (
    <ModalFooter gap="2">
      <Button variant="ghost" onClick={close}>Close</Button>
      {step === "start" && tab === 0 && <Button colorScheme="blue" onClick={() => toConsent("create")} isLoading={busy}>Continue</Button>}
      {step === "start" && tab === 1 && <Button colorScheme="blue" onClick={startLogin} isLoading={busy} isDisabled={(lm === "abha" && abhaNo.replace(/\D/g, "").length !== 14) || (lm === "find" && !findMobile) || (lm === "address" && !addrLogin)}>{lm === "find" ? "Search" : lm === "aadhaar" ? "Continue" : "Send OTP"}</Button>}
      {step === "consent" && <Button colorScheme="blue" onClick={agree} isLoading={busy} isDisabled={!["d1", "d3", "d4", "d5", "worker", "patient"].every((k) => ticks[k]) || ticks.d2}>I agree</Button>}
      {step === "aadhaar" && <Button colorScheme="blue" onClick={sendAadhaarOtp} isLoading={busy} isDisabled={!aadhaar}>Send OTP</Button>}
      {step === "pick" && <Button colorScheme="blue" onClick={sendPicked} isLoading={busy}>Send OTP</Button>}
      {step === "done" && <Button colorScheme="blue" onClick={useInForm} isDisabled={sameBlocked}>Use this ABHA in the form</Button>}
    </ModalFooter>
  );

  return (
    <Modal isOpen={isOpen} onClose={close} isCentered size="lg" scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent mx="3">
        <ModalHeader>ABHA (Ayushman Bharat Health Account)</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {step === "start" && (
            <Tabs index={tab} onChange={(i) => { setTab(i); setErr(""); }} isFitted size="sm">
              <TabList><Tab>Create new ABHA</Tab><Tab>Log in / find ABHA</Tab><Tab>Scan and share</Tab></TabList>
              <TabPanels>
                <TabPanel px="0">
                  <VStack align="stretch" spacing="3">
                    <Text fontSize="sm">Create an ABHA with Aadhaar OTP. First the patient reads and agrees to the consent.</Text>
                    <Input placeholder="Patient's full name" value={patientName} onChange={(e) => setPatientName(e.target.value)} />
                    <Input placeholder="Patient's mobile number" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(-10))} />
                  </VStack>
                </TabPanel>
                <TabPanel px="0">
                  <VStack align="stretch" spacing="3">
                    <Select aria-label="How to find the ABHA" value={lm} onChange={(e) => { setLm(e.target.value); setErr(""); }}>
                      <option value="abha">With the ABHA number</option>
                      <option value="aadhaar">With the Aadhaar number</option>
                      <option value="find">Find by mobile number (forgotten ABHA)</option>
                      <option value="address">With the ABHA address</option>
                    </Select>
                    {lm === "abha" && <Input placeholder="14-digit ABHA number" inputMode="numeric" maxLength={17} value={abhaNo} onChange={(e) => setAbhaNo(e.target.value)} />}
                    {lm === "address" && <Input placeholder="name@abdm" value={addrLogin} onChange={(e) => setAddrLogin(e.target.value)} />}
                    {lm === "find" && <Input placeholder="10-digit mobile number" inputMode="numeric" maxLength={10} value={findMobile} onChange={(e) => setFindMobile(e.target.value.replace(/\D/g, ""))} />}
                    {lm === "aadhaar" && <><Text fontSize="sm">The patient first reads and agrees to the consent, then the Aadhaar number is asked.</Text><Input placeholder="Patient's full name" value={patientName} onChange={(e) => setPatientName(e.target.value)} /></>}
                    {(lm === "abha" || lm === "address") && (
                      <RadioGroup value={via} onChange={setVia}><HStack spacing="5"><Radio value="abdm">OTP to ABHA mobile</Radio><Radio value="aadhaar">OTP to Aadhaar mobile</Radio></HStack></RadioGroup>
                    )}
                    <Input placeholder="Patient's mobile number in our record (optional)" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(-10))} />
                  </VStack>
                </TabPanel>
                <TabPanel px="0">{tab === 2 && <AbhaShare />}</TabPanel>
              </TabPanels>
            </Tabs>
          )}

          {step === "consent" && (
            <VStack align="stretch" spacing="3">
              <Text fontWeight="700">Terms and Conditions</Text>
              <Box maxH="150px" overflowY="auto" p="3" borderWidth="1px" borderRadius="md" fontSize="xs">{TERMS}</Box>
              <Text fontWeight="700">I hereby declare that:</Text>
              {DECL.map(([k, t]) => <Checkbox key={k} alignItems="flex-start" isChecked={!!ticks[k]} onChange={(e) => setTicks({ ...ticks, [k]: e.target.checked })}><Text fontSize="xs">{t}</Text></Checkbox>)}
              <Checkbox alignItems="flex-start" isChecked={!!ticks.worker} onChange={(e) => setTicks({ ...ticks, worker: e.target.checked })}><Text fontSize="xs">I, {worker || "(staff name)"}, confirm that I have duly informed and explained the beneficiary of the contents of consent for aforementioned purposes.</Text></Checkbox>
              <Checkbox alignItems="flex-start" isChecked={!!ticks.patient} onChange={(e) => setTicks({ ...ticks, patient: e.target.checked })}><Text fontSize="xs">I, {patientName}, have been explained about the consent as stated above and hereby provide my consent for the aforementioned purposes.</Text></Checkbox>
            </VStack>
          )}

          {step === "aadhaar" && (
            <VStack align="stretch" spacing="3">
              <Text fontSize="sm">Enter the patient's 12-digit Aadhaar number. An OTP goes to the mobile linked with Aadhaar. We do not save the Aadhaar number.</Text>
              <Input type="password" autoComplete="off" placeholder="Aadhaar number" inputMode="numeric" value={aadhaar} onChange={(e) => setAadhaar(e.target.value)} />
            </VStack>
          )}

          {step === "pick" && (
            <VStack align="stretch" spacing="3">
              <Text fontSize="sm" fontWeight="600">ABHA accounts on this mobile. Pick the patient's:</Text>
              <RadioGroup value={found.pick} onChange={(v) => setFound({ ...found, pick: v })}>
                <VStack align="stretch" spacing="2">{found.list.map((a) => <Radio key={a.index} value={String(a.index)}><Text fontSize="sm"><b>{a.name || "(no name)"}</b> · {a.abhaNumber} {a.abhaAddress && `· ${a.abhaAddress}`}</Text></Radio>)}</VStack>
              </RadioGroup>
              <Text fontSize="xs" color="gray.600">The OTP goes only to the account you pick.</Text>
            </VStack>
          )}

          {step === "notfound" && (
            <VStack align="stretch" spacing="3">
              <Alert status="warning" borderRadius="md" fontSize="sm"><AlertIcon />{notFound}</Alert>
              {lm === "aadhaar" && flow === "login" && <Button colorScheme="blue" onClick={createInstead} isLoading={busy}>Create an ABHA for this Aadhaar</Button>}
              {lm === "find" && <Button colorScheme="blue" onClick={() => { reset(); setTab(0); }}>Create a new ABHA</Button>}
            </VStack>
          )}

          {step === "otp" && (
            <OtpBox message={msg} busy={busy} onVerify={flow === "create" ? verifyCreate : verifyLogin} onResend={resendOtp} verifyLabel={flow === "create" ? "Verify and create ABHA" : "Verify"} />
          )}

          {step === "choose" && (
            <VStack align="stretch" spacing="2">
              <Text fontSize="sm" fontWeight="600">Which ABHA is the patient's?</Text>
              {accounts.map((a) => <Button key={a.abhaNumber} variant="outline" justifyContent="flex-start" onClick={() => choose(a)} isLoading={busy}>{a.name} · {a.abhaNumber} {a.abhaAddress && `· ${a.abhaAddress}`}</Button>)}
            </VStack>
          )}

          {step === "mobile" && (
            <VStack align="stretch" spacing="3">
              <Alert status="info" borderRadius="md" fontSize="sm"><AlertIcon />The mobile number given is not the one linked with Aadhaar, so it needs its own OTP.</Alert>
              {!mobTxn
                ? <><Input placeholder="Patient's mobile number" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(-10))} /><Button colorScheme="blue" onClick={sendMobileOtp} isLoading={busy}>Send OTP to this mobile</Button></>
                : <OtpBox message={msg} busy={busy} onVerify={verifyMobile} onResend={sendMobileOtp} />}
            </VStack>
          )}

          {step === "updMobile" && (
            <VStack align="stretch" spacing="3">
              {!mobTxn ? <Button colorScheme="blue" onClick={sendMobileUpdate} isLoading={busy}>Send OTP to {phone}</Button>
                : <OtpBox message={msg} busy={busy} onVerify={verifyMobileUpdate} onResend={sendMobileUpdate} verifyLabel="Update ABHA mobile" />}
            </VStack>
          )}

          {step === "address" && (
            <VStack align="stretch" spacing="3">
              {!profile?.isNew && <Alert status="info" fontSize="sm" borderRadius="md"><AlertIcon />{msg || "This Aadhaar already has an ABHA."} You can still add another ABHA address.</Alert>}
              <Text fontWeight="700">ABHA number: {profile?.abhaNumber}</Text>
              <Text fontSize="sm">Pick an ABHA address:</Text>
              <Wrap>{suggest.list.map((s) => <Button key={s} size="sm" variant={name === s ? "solid" : "outline"} onClick={() => { setAddr(s); setExists(false); }}>{s}{suggest.suffix}</Button>)}</Wrap>
              <Text fontSize="sm">Or type your own:</Text>
              <HStack><Input placeholder="your.name" value={name} onChange={(e) => { setAddr(e.target.value); setExists(false); }} /><Text>{suggest.suffix}</Text></HStack>
              {rules.map(([t, ok]) => <Text key={t} fontSize="xs" color={name ? (ok ? "green.600" : "red.600") : "gray.600"}>{ok && name ? "✓ " : "• "}{t}</Text>)}
              {exists && (
                <Alert status="warning" flexDirection="column" alignItems="stretch" borderRadius="md" fontSize="sm">
                  <HStack><AlertIcon />ABHA address already exists.</HStack>
                  <HStack mt="2"><Button size="sm" onClick={() => finish()}>Proceed with the existing ABHA address</Button><Button size="sm" variant="outline" onClick={() => { setAddr(""); setExists(false); }}>Create a new one</Button></HStack>
                </Alert>
              )}
              <Button colorScheme="blue" onClick={() => createAddress(name)} isLoading={busy} isDisabled={!addrOk}>Create ABHA address</Button>
            </VStack>
          )}

          {step === "done" && profile && (
            <VStack align="stretch" spacing="3">
              <HStack><Text fontWeight="800" fontSize="lg">{profile.abhaNumber}</Text>{profile.kycVerified && <Badge colorScheme="green">KYC verified</Badge>}</HStack>
              <SimpleGrid columns={2} spacing="1" fontSize="sm">
                <Text>ABHA address</Text><Text fontWeight="600">{profile.abhaAddress || "-"}</Text>
                <Text>Name</Text><Text fontWeight="600">{profile.name}</Text>
                <Text>Date of birth</Text><Text fontWeight="600">{profile.dob}</Text>
                <Text>Gender</Text><Text fontWeight="600">{profile.gender}</Text>
                <Text>Mobile</Text><Text fontWeight="600">{profile.mobile}</Text>
              </SimpleGrid>
              {mobileDiffers && (
                <Alert status="info" flexDirection="column" alignItems="stretch" borderRadius="md" fontSize="sm">
                  <Text>The mobile on this ABHA ({profile.mobile}) is different from the one in our record ({phone}). Update the ABHA mobile to {phone}?</Text>
                  <HStack mt="2"><Button size="sm" colorScheme="blue" onClick={() => { setMobTxn(false); setMsg(""); setStep("updMobile"); }}>Yes, update</Button><Button size="sm" variant="outline" onClick={() => setMobAsked(true)}>No</Button></HStack>
                </Alert>
              )}
              {match?.linked && <Alert status="error" borderRadius="md" fontSize="sm"><AlertIcon />This ABHA profile is already linked to HMS beneficiary {match.linked.umr_no} ({match.linked.first_name} {match.linked.last_name}). Open that patient instead of registering again.</Alert>}
              {match?.linked && (
                <SimpleGrid columns={3} spacing="1" fontSize="xs" borderWidth="1px" borderRadius="md" p="2">
                  <Text fontWeight="700"> </Text><Text fontWeight="700">From the ABHA</Text><Text fontWeight="700">In our record</Text>
                  <Text>Name</Text><Text>{profile.name}</Text><Text>{match.linked.first_name} {match.linked.last_name}</Text>
                  <Text>Gender</Text><Text>{profile.gender}</Text><Text>{match.linked.gender || "-"}</Text>
                  <Text>Date of birth</Text><Text>{profile.dob}</Text><Text>{match.linked.date_of_birth ? String(match.linked.date_of_birth).slice(0, 10) : "-"}</Text>
                </SimpleGrid>
              )}
              {!match?.linked && match?.similar?.length > 0 && (
                <Alert status="warning" flexDirection="column" alignItems="stretch" borderRadius="md" fontSize="sm">
                  <Text fontWeight="600">A patient with the same name, mobile, gender and age is already registered:</Text>
                  {match.similar.map((p) => <HStack key={p.patient_id} mt="2" justify="space-between"><Text>{p.umr_no} · {p.first_name} {p.last_name}</Text><Button size="sm" onClick={() => linkExisting(p)} isLoading={busy}>Same person: link ABHA to this patient</Button></HStack>)}
                  <Text mt="2" fontSize="xs">If it is a different person, use the button below to register a new patient.</Text>
                </Alert>
              )}
              {card.url ? <><Image src={card.url} alt="ABHA card" maxH="260px" objectFit="contain" borderWidth="1px" borderRadius="md" /><Button as="a" href={card.url} download={`ABHA-${profile.abhaNumber}.png`} size="sm" variant="outline">Download ABHA card</Button></>
                : card.err && <Text fontSize="xs" color="gray.600">{card.err}</Text>}
            </VStack>
          )}

          {err && <Alert status="error" mt="3" borderRadius="md" fontSize="sm"><AlertIcon />{err}</Alert>}
        </ModalBody>
        <Footer />
      </ModalContent>
    </Modal>
  );
}
