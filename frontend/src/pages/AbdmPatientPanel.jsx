import React, { useCallback, useEffect, useState } from "react";
import { Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody, DrawerCloseButton, Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalCloseButton,
  Tabs, TabList, Tab, TabPanels, TabPanel, Button, Text, Box, VStack, HStack, Badge, Alert, AlertIcon, Checkbox, Wrap, Select, Input, FormControl, FormLabel, Link, useToast } from "@chakra-ui/react";
import { abdmAPI } from "../utils/api";

// ABDM staff panel for one patient. Tab 1: make this patient's visits findable by other hospitals (M2).
// Tab 2: ask other hospitals for this patient's records, follow the answer and read what comes back (M3).
// Messages from ABDM are shown as ABDM wrote them.
const errMsg = (e) => e?.response?.data?.message || "Something went wrong. Try again.";
const KINDS = { OPConsultation: "Doctor visit notes", Prescription: "Prescriptions", DiagnosticReport: "Lab and scan reports", DischargeSummary: "Discharge summaries", ImmunizationRecord: "Vaccinations", HealthDocumentRecord: "Other health documents", WellnessRecord: "Wellness records", Invoice: "Bills" };
const PURPOSES = { CAREMGT: "Treating this patient", HPAYMT: "Payment or insurance", DSRCH: "Research on a disease" };
const STATUS = { REQUESTED: ["yellow", "Waiting for the patient"], GRANTED: ["green", "Allowed"], DENIED: ["red", "Refused"], EXPIRED: ["gray", "Expired"], REVOKED: ["red", "Withdrawn"], ERROR: ["red", "ABDM said no"] };
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const iso = (d) => d.toISOString().slice(0, 10);
const Status = ({ s }) => { const [c, t] = STATUS[s] || ["gray", s || "—"]; return <Badge colorScheme={c}>{t}</Badge>; };

function Share({ patient }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [check, setCheck] = useState(null);
  const toast = useToast();
  const load = useCallback(() => abdmAPI.careContexts(patient.patient_id).then((r) => { setD(r.data); setErr(""); }).catch((e) => setErr(errMsg(e))), [patient.patient_id]);
  useEffect(() => { load(); }, [load]);
  const link = async () => { setBusy(true); try { const r = await abdmAPI.linkVisits(patient.patient_id); toast({ status: "info", title: r.data.message }); setTimeout(load, 3000); } catch (e) { setErr(errMsg(e)); } setBusy(false); };
  const verify = async (c) => { try { setCheck({ c, ...(await abdmAPI.checkRecord(c.care_context_id)).data }); } catch (e) { setErr(errMsg(e)); } };
  return (
    <VStack align="stretch" spacing={3}>
      <Text fontSize="sm" color="gray.600">Other hospitals can only find this patient's records once their visits are shared with ABDM. Visits with nothing recorded are never shared.</Text>
      {!patient.abha_address && <Alert status="warning" borderRadius="md"><AlertIcon />This patient has no ABHA number and address yet. Create or link one first.</Alert>}
      {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
      {d && <Text fontSize="sm"><b>{d.linkedCount}</b> shared · <b>{d.notFindable}</b> ready to share · <b>{d.nothingRecorded}</b> with nothing recorded</Text>}
      {(d?.careContexts || []).map((c) => (
        <HStack key={c.care_context_id} justify="space-between" borderWidth="1px" borderRadius="md" p={2}>
          <Box><Text fontSize="sm" fontWeight="600">{c.display}</Text><Text fontSize="xs" color="gray.500">{KINDS[c.hi_type] || c.hi_type}</Text></Box>
          <HStack>
            {c.linked_at ? <Badge colorScheme="green">Shared</Badge> : c.hasRecord ? <Badge colorScheme="blue">Ready</Badge> : <Badge>Nothing recorded</Badge>}
            {c.hasRecord && <Button size="xs" variant="outline" onClick={() => verify(c)}>Check</Button>}
          </HStack>
        </HStack>
      ))}
      {d && !d.careContexts.length && <Text fontSize="sm" color="gray.500">No visits yet.</Text>}
      <Button colorScheme="blue" onClick={link} isLoading={busy} isDisabled={!patient.abha_address || !d?.notFindable}>Share {d?.notFindable || ""} ready visit{d?.notFindable === 1 ? "" : "s"} with ABDM</Button>
      <Modal isOpen={!!check} onClose={() => setCheck(null)} size="lg" scrollBehavior="inside">
        <ModalOverlay /><ModalContent><ModalHeader>{check?.c.display}</ModalHeader><ModalCloseButton />
          <ModalBody pb={5}>
            {check?.ok ? <Alert status="success" borderRadius="md"><AlertIcon />This record is complete and ready to send.</Alert>
              : <Alert status="warning" borderRadius="md"><AlertIcon /><VStack align="start" spacing={1}>{(check?.problems || []).map((p) => <Text key={p} fontSize="sm">{p}</Text>)}</VStack></Alert>}
          </ModalBody></ModalContent>
      </Modal>
    </VStack>
  );
}

function Read({ id, onClose }) {
  const [r, setR] = useState(null), [err, setErr] = useState("");
  useEffect(() => { if (id) { setR(null); setErr(""); abdmAPI.receivedRecord(id).then((x) => setR(x.data)).catch((e) => setErr(errMsg(e))); } }, [id]);
  const s = r?.summary;
  return (
    <Modal isOpen={!!id} onClose={onClose} size="xl" scrollBehavior="inside">
      <ModalOverlay /><ModalContent><ModalHeader>{s?.title || "Record"}</ModalHeader><ModalCloseButton />
        <ModalBody pb={5}>
          {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
          {s && <VStack align="stretch" spacing={4}>
            <Text fontSize="sm" color="gray.600">{[s.patient, s.author && `by ${s.author}`, s.date && day(s.date)].filter(Boolean).join(" · ")}</Text>
            {s.sections.map((x, i) => <Box key={i}><Text fontWeight="700" fontSize="sm">{x.title}</Text>{x.lines.length ? x.lines.map((l, j) => <Text key={j} fontSize="sm">• {l}</Text>) : <Text fontSize="sm" color="gray.500">Nothing listed</Text>}</Box>)}
            {s.files.map((f, i) => <Link key={i} color="blue.600" download={`${f.title}.pdf`} href={`data:${f.contentType};base64,${f.data}`}>Download {f.title}</Link>)}
          </VStack>}
        </ModalBody></ModalContent>
    </Modal>
  );
}

function Others({ patient }) {
  const today = new Date(), back = new Date(); back.setFullYear(today.getFullYear() - 5);
  const [ready, setReady] = useState(null), [reqs, setReqs] = useState([]), [recs, setRecs] = useState([]), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [open, setOpen] = useState(null);
  const [f, setF] = useState({ purpose: "CAREMGT", hiTypes: ["OPConsultation", "DiagnosticReport", "DischargeSummary"], from: iso(back), to: iso(today), keepDays: 30 });
  const toast = useToast();
  const load = useCallback(async () => {
    try { setReady((await abdmAPI.hiuReady()).data); setReqs((await abdmAPI.recordRequests(patient.patient_id)).data.requests); setRecs((await abdmAPI.receivedRecords(patient.patient_id)).data.records); } catch (e) { setErr(errMsg(e)); }
  }, [patient.patient_id]);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);
  const ask = async () => { setBusy(true); setErr(""); try { await abdmAPI.askRecords({ patientId: patient.patient_id, ...f }); toast({ status: "success", title: "Request sent. The patient will see it in their ABHA app." }); load(); } catch (e) { setErr(errMsg(e)); } setBusy(false); };
  const refresh = async (id) => { try { await abdmAPI.refreshRequest(id); setTimeout(load, 2500); } catch (e) { setErr(errMsg(e)); } };
  const tick = (k) => setF((x) => ({ ...x, hiTypes: x.hiTypes.includes(k) ? x.hiTypes.filter((y) => y !== k) : [...x.hiTypes, k] }));
  return (
    <VStack align="stretch" spacing={4}>
      <Text fontSize="sm" color="gray.600">Ask the patient's permission through ABDM to see records held by other hospitals. The patient decides in their ABHA app. Records are kept only while the permission lasts.</Text>
      {ready && !ready.ok && <Alert status="warning" borderRadius="md"><AlertIcon /><VStack align="start" spacing={0}><Text fontSize="sm" fontWeight="600">Not ready yet. Still to set up:</Text>{ready.missing.map((m) => <Text key={m} fontSize="sm">• {m}</Text>)}</VStack></Alert>}
      {!patient.abha_address && <Alert status="warning" borderRadius="md"><AlertIcon />This patient has no ABHA address yet.</Alert>}
      {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
      <Box borderWidth="1px" borderRadius="md" p={3}>
        <VStack align="stretch" spacing={3}>
          <FormControl><FormLabel fontSize="sm">Why do you need them?</FormLabel>
            <Select size="sm" value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })}>{Object.entries(PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></FormControl>
          <FormControl><FormLabel fontSize="sm">Which records?</FormLabel>
            <Wrap spacing={3}>{Object.entries(KINDS).map(([k, v]) => <Checkbox key={k} size="sm" isChecked={f.hiTypes.includes(k)} onChange={() => tick(k)}>{v}</Checkbox>)}</Wrap></FormControl>
          <HStack>
            <FormControl><FormLabel fontSize="sm">Records from</FormLabel><Input size="sm" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></FormControl>
            <FormControl><FormLabel fontSize="sm">to</FormLabel><Input size="sm" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></FormControl>
            <FormControl><FormLabel fontSize="sm">Keep for (days)</FormLabel><Input size="sm" type="number" min={1} max={365} value={f.keepDays} onChange={(e) => setF({ ...f, keepDays: e.target.value })} /></FormControl>
          </HStack>
          <Button colorScheme="blue" onClick={ask} isLoading={busy} isDisabled={!patient.abha_address || !ready?.ok || !f.hiTypes.length}>Ask the patient</Button>
        </VStack>
      </Box>
      <Text fontWeight="700">Requests</Text>
      {!reqs.length && <Text fontSize="sm" color="gray.500">None yet.</Text>}
      {reqs.map((r) => (
        <Box key={r.request_row_id} borderWidth="1px" borderRadius="md" p={2}>
          <HStack justify="space-between"><Text fontSize="sm" fontWeight="600">{PURPOSES[r.purpose]} · {day(r.created_at)}</Text><HStack><Status s={r.status} />{r.abdm_request_id && r.status === "REQUESTED" && <Button size="xs" variant="outline" onClick={() => refresh(r.request_row_id)}>Check now</Button>}</HStack></HStack>
          <Text fontSize="xs" color="gray.500">{(r.hi_types || []).map((k) => KINDS[k] || k).join(", ")} · changed {day(r.status_at)}</Text>
          {r.message && <Text fontSize="sm" color="red.600">{r.message}</Text>}
          {(r.artefacts || []).map((a) => <Text key={a.consent_id} fontSize="xs">Permission from one hospital: <Status s={a.status} /> · {a.records} record{a.records === 1 ? "" : "s"}{a.note ? ` · ${a.note}` : ""}</Text>)}
        </Box>
      ))}
      <Text fontWeight="700">Records received</Text>
      {!recs.length && <Text fontSize="sm" color="gray.500">Nothing received yet.</Text>}
      {recs.map((x) => (
        <HStack key={x.received_id} justify="space-between" borderWidth="1px" borderRadius="md" p={2}>
          <Box><Text fontSize="sm" fontWeight="600">{KINDS[x.hi_type] || x.hi_type || "Record"}</Text><Text fontSize="xs" color="gray.500">Received {day(x.received_at)}{x.erase_at ? ` · kept until ${day(x.erase_at)}` : ""}</Text></Box>
          {x.erased_at ? <Badge>Access ended</Badge> : <Button size="xs" colorScheme="blue" onClick={() => setOpen(x.received_id)}>Open</Button>}
        </HStack>
      ))}
      <Read id={open} onClose={() => { setOpen(null); load(); }} />
    </VStack>
  );
}

export default function AbdmPatientPanel({ patient, onClose }) {
  const name = [patient.first_name, patient.last_name !== "-" && patient.last_name].filter(Boolean).join(" ");
  return (
    <Drawer isOpen onClose={onClose} size="lg" placement="right">
      <DrawerOverlay /><DrawerContent><DrawerCloseButton /><DrawerHeader>ABDM records · {name}</DrawerHeader>
        <DrawerBody pb={6}>
          <Tabs isFitted size="sm"><TabList><Tab>Share our records</Tab><Tab>Records from other hospitals</Tab></TabList>
            <TabPanels><TabPanel px={0}><Share patient={patient} /></TabPanel><TabPanel px={0}><Others patient={patient} /></TabPanel></TabPanels></Tabs>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
