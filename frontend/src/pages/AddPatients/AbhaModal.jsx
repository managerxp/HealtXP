import React, { useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, Button, Input, Text, Tabs, TabList, Tab, TabPanels, TabPanel, VStack, Radio, RadioGroup, HStack, Alert, AlertIcon } from "@chakra-ui/react";
import { abdmAPI } from "../../utils/api";

// Create a new ABHA (Aadhaar OTP) or check an existing one (OTP). The Aadhaar number is only sent to ABDM, never saved here.
export default function AbhaModal({ isOpen, onClose, mobile, onDone }) {
  const [mode, setMode] = useState(0); // 0 = new, 1 = existing
  const [input, setInput] = useState(""); // aadhaar or ABHA number
  const [via, setVia] = useState("abdm");
  const [txn, setTxn] = useState(null);
  const [otp, setOtp] = useState("");
  const [phone, setPhone] = useState(String(mobile || "").replace(/\D/g, "").slice(-10));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const reset = () => { setTxn(null); setOtp(""); setErr(""); };
  const close = () => { reset(); setInput(""); onClose(); };

  const run = async (fn) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(e?.response?.data?.message || "Could not reach ABDM. Try again."); }
    setBusy(false);
  };
  const sendOtp = () => run(async () => {
    const r = mode === 0 ? await abdmAPI.createOtp(input) : await abdmAPI.verifyOtp(input, via);
    setTxn(r.data.txnId);
  });
  const confirm = () => run(async () => {
    const r = mode === 0 ? await abdmAPI.createConfirm({ txnId: txn, otp, mobile: phone }) : await abdmAPI.verifyConfirm({ txnId: txn, otp, via });
    onDone(r.data);
    close();
  });

  return (
    <Modal isOpen={isOpen} onClose={close} isCentered size="md">
      <ModalOverlay />
      <ModalContent mx="3">
        <ModalHeader>ABHA (Ayushman Bharat Health Account)</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Tabs index={mode} onChange={(i) => { setMode(i); reset(); setInput(""); }} isFitted size="sm">
            <TabList><Tab>Create new ABHA</Tab><Tab>Check existing ABHA</Tab></TabList>
            <TabPanels>
              <TabPanel px="0">
                <VStack align="stretch" spacing="3">
                  <Text fontSize="sm">Enter the patient's 12-digit Aadhaar number. An OTP goes to the mobile linked with Aadhaar. We do not save the Aadhaar number.</Text>
                  <Input placeholder="Aadhaar number" inputMode="numeric" maxLength={14} value={input} onChange={(e) => setInput(e.target.value)} isDisabled={!!txn} />
                  {txn && (<>
                    <Input placeholder="6-digit OTP" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} />
                    <Input placeholder="Patient's mobile number" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </>)}
                </VStack>
              </TabPanel>
              <TabPanel px="0">
                <VStack align="stretch" spacing="3">
                  <Input placeholder="14-digit ABHA number" inputMode="numeric" maxLength={17} value={input} onChange={(e) => setInput(e.target.value)} isDisabled={!!txn} />
                  <RadioGroup value={via} onChange={setVia} isDisabled={!!txn}>
                    <HStack spacing="5"><Radio value="abdm">OTP to ABHA mobile</Radio><Radio value="aadhaar">OTP to Aadhaar mobile</Radio></HStack>
                  </RadioGroup>
                  {txn && <Input placeholder="6-digit OTP" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} />}
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
          {err && <Alert status="error" mt="3" borderRadius="md" fontSize="sm"><AlertIcon />{err}</Alert>}
        </ModalBody>
        <ModalFooter gap="2">
          <Button variant="ghost" onClick={close}>Cancel</Button>
          {!txn
            ? <Button colorScheme="blue" onClick={sendOtp} isLoading={busy} isDisabled={!input.replace(/\D/g, "")}>Send OTP</Button>
            : <Button colorScheme="blue" onClick={confirm} isLoading={busy} isDisabled={otp.length !== 6}>{mode === 0 ? "Create ABHA" : "Verify"}</Button>}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
