import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Tabs, TabList, Tab, SimpleGrid, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { ivfStep } from "../utils/explain";

const Ivf3D = lazy(() => import("../components/Ivf3D")); // the 3D code loads only when it is opened

const err = (e, f) => e.response?.data?.message || f;
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "");
const FATE = { culture: "orange", frozen: "blue", thawed: "purple", transferred: "green", discarded: "gray" };
const loc = (e) => (e.tank ? `${e.tank} / ${e.canister} / ${e.straw} / ${e.position}` : "");

// IVF: cycles per patient, stimulation monitoring, retrieval, embryos, cryobank with a two-person check, transfer and outcome.
export default function IvfCare() {
  const toast = useToast(), box = useDisclosure(), show = useDisclosure();
  const [tab, setTab] = useState(0), [q, setQ] = useState(""), [pts, setPts] = useState([]), [pat, setPat] = useState(null), [cycles, setCycles] = useState([]), [open, setOpen] = useState(null), [d, setD] = useState(null);
  const [bank, setBank] = useState([]), [wit, setWit] = useState([]), [types, setTypes] = useState([]), [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState("");
  useEffect(() => { api.get("/ivf/options").then((r) => setTypes(r.data.cycleTypes)).catch(() => {}); api.get("/ivf/witnesses").then((r) => setWit(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const loadBank = useCallback(() => api.get("/ivf/cryobank").then((r) => setBank(r.data.data)).catch(() => {}), []);
  const loadCycles = useCallback((p = pat) => p && api.get(`/ivf/patient/${p.patient_id}/cycles`).then((r) => setCycles(r.data.data)).catch(() => setCycles([])), [pat]);
  const loadCycle = useCallback((id = open) => id && api.get(`/ivf/cycles/${id}`).then((r) => setD(r.data.data)).catch(() => setD(null)), [open]);
  useEffect(() => { loadBank(); }, [loadBank]); useEffect(() => { loadCycles(); }, [loadCycles]); useEffect(() => { loadCycle(); }, [loadCycle]);
  const openBox = (m, init = {}) => { setMode(m); setF(init); setE(""); box.onOpen(); };
  const go = async (fn, ok) => { try { await fn(); box.onClose(); toast({ status: "success", title: ok }); loadCycle(); loadCycles(); loadBank(); } catch (x) { setE(err(x, "Could not save")); } };
  const W = <FormControl isRequired><FormLabel>Witness (a different staff member)</FormLabel><Select placeholder="Choose" value={f.witness_id || ""} onChange={(x) => setF({ ...f, witness_id: x.target.value })}>{wit.map((w) => <option key={w.employee_id} value={w.employee_id}>{w.name}</option>)}</Select></FormControl>;
  const inp = (k, l, ph) => <FormControl key={k}><FormLabel>{l}</FormLabel><Input placeholder={ph} value={f[k] ?? ""} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></FormControl>;
  const submit = () => {
    const c = d?.cycle?.cycle_id;
    if (mode === "cycle") return go(() => api.post(`/ivf/patient/${pat.patient_id}/cycles`, f), "Cycle started");
    if (mode === "monitor") return go(() => api.post(`/ivf/cycles/${c}/monitor`, f), "Visit recorded");
    if (mode === "retrieval") return go(() => api.post(`/ivf/cycles/${c}/retrieval`, f), "Retrieval recorded");
    if (mode === "outcome") return go(() => api.post(`/ivf/cycles/${c}/outcome`, f), "Outcome recorded");
    if (mode === "embryo") return go(() => api.post(`/ivf/cycles/${c}/embryos`, f), "Embryo added");
    if (mode === "freeze") return go(() => api.put(`/ivf/embryos/${f.id}/freeze`, f), "Frozen and logged");
    if (mode === "thaw") return go(() => api.put(`/ivf/embryos/${f.id}/thaw`, f), "Thawed and logged");
    if (mode === "discard") return go(() => api.put(`/ivf/embryos/${f.id}/discard`, f), "Discarded and logged");
    if (mode === "transfer") return go(() => api.post(`/ivf/cycles/${c}/transfer`, { embryo_ids: f.ids || [], witness_id: f.witness_id, note: f.note }), "Transfer recorded");
  };
  const TITLE = { cycle: "Start a cycle", monitor: "Stimulation visit", retrieval: "Egg retrieval", outcome: "Pregnancy test", embryo: "Add an embryo", freeze: "Freeze embryo", thaw: "Thaw embryo", discard: "Discard embryo", transfer: "Embryo transfer" };
  const ready = d ? [...d.embryos.filter((x) => x.status === "culture" || x.status === "thawed"), ...[]] : [];
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap"><Heading size="md" mb={1}>IVF and fertility</Heading><Button size="sm" colorScheme="teal" variant="outline" onClick={show.onOpen}>Show the journey in 3D</Button></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Cycles, stimulation scans, eggs and embryos, the freezer bank, and a two-person check for every freeze, thaw, discard and transfer.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Patient cycles</Tab><Tab>Cryobank {bank.length ? <Badge ml={1}>{bank.length}</Badge> : null}</Tab></TabList></Tabs>
      {tab === 1 && <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Tank / canister / straw / position</Th><Th>Patient</Th><Th>Embryo</Th><Th>Frozen</Th></Tr></Thead><Tbody>
        {bank.map((b) => <Tr key={b.embryo_id}><Td>{loc(b)}</Td><Td>{b.patient} <Text as="span" fontSize="xs" color="gray.500">{b.umr_no}</Text></Td><Td>{b.label} (day {b.day}{b.grade ? `, ${b.grade}` : ""})</Td><Td>{day(b.frozen_on)}</Td></Tr>)}
        {!bank.length && <Tr><Td colSpan={4}><Text color="gray.500">No frozen embryos.</Text></Td></Tr>}</Tbody></Table></Box>}
      {tab === 0 && !open && <VStack align="stretch" spacing={3} maxW="640px">
        <Input placeholder="Find the patient: type 3 letters of the name or phone" value={q} onChange={(x) => { setQ(x.target.value); setPat(null); }} />
        {pts.length > 0 && !pat && <Box borderWidth="1px" borderRadius="md" bg="white">{pts.map((p) => <Box key={p.patient_id} px={3} py={2} cursor="pointer" _hover={{ bg: "gray.100" }} onClick={() => { setPat(p); setPts([]); setQ(`${p.first_name} ${p.last_name}`); }}>{p.first_name} {p.last_name} <Text as="span" fontSize="xs" color="gray.500">{p.umr_no}</Text></Box>)}</Box>}
        {pat && <><HStack justify="space-between"><Text fontWeight="600">{pat.first_name} {pat.last_name}</Text><Button size="sm" colorScheme="pink" onClick={() => openBox("cycle", { cycle_type: "IVF", started_on: new Date().toISOString().slice(0, 10) })}>Start a cycle</Button></HStack>
          {cycles.map((c) => <Box key={c.cycle_id} bg="white" borderWidth="1px" borderRadius="md" p={3} cursor="pointer" onClick={() => setOpen(c.cycle_id)}><b>{c.cycle_type}</b> started {day(c.started_on)} <Badge ml={1} colorScheme={c.status === "active" ? "green" : "gray"}>{c.status}</Badge>{c.partner_name && <Text fontSize="xs" color="gray.500">Partner: {c.partner_name}</Text>}</Box>)}
          {!cycles.length && <Text color="gray.500">No cycles yet for this patient.</Text>}</>}
      </VStack>}
      {tab === 0 && open && d && <Box>
        <HStack mb={2} flexWrap="wrap"><Button size="sm" variant="ghost" onClick={() => { setOpen(null); setD(null); }}>Back</Button><Heading size="sm">{d.cycle.name}: {d.cycle.cycle_type} cycle from {day(d.cycle.started_on)}</Heading><Badge colorScheme={d.cycle.status === "active" ? "green" : "gray"}>{d.cycle.status}</Badge>
          {d.cycle.status === "active" && <Button size="xs" variant="outline" ml="auto" onClick={() => window.confirm("Close this cycle as completed?") && go(() => api.put(`/ivf/cycles/${d.cycle.cycle_id}/status`, { status: "completed" }), "Cycle closed")}>Close cycle</Button>}</HStack>
        {d.cycle.status === "active" && <HStack mb={3} flexWrap="wrap"><Button size="sm" onClick={() => openBox("monitor")}>Stimulation visit</Button><Button size="sm" onClick={() => openBox("retrieval")}>Egg retrieval</Button><Button size="sm" onClick={() => openBox("embryo", { day: 5 })}>Add embryo</Button><Button size="sm" colorScheme="pink" onClick={() => openBox("transfer", { ids: [] })}>Embryo transfer</Button><Button size="sm" onClick={() => openBox("outcome", { on: new Date().toISOString().slice(0, 10) })}>Pregnancy test</Button></HStack>}
        <Heading size="xs" mb={1}>Embryos</Heading>
        <Box overflowX="auto" mb={4}><Table size="sm" bg="white"><Thead><Tr><Th>Label</Th><Th>Day</Th><Th>Grade</Th><Th>Status</Th><Th>Freezer position</Th><Th /></Tr></Thead><Tbody>
          {d.embryos.map((x) => <Tr key={x.embryo_id}><Td>{x.label}</Td><Td>{x.day}</Td><Td>{x.grade}</Td><Td><Badge colorScheme={FATE[x.status]}>{x.status}</Badge></Td><Td>{loc(x)}</Td>
            <Td><HStack spacing={1}>{x.status === "culture" && <Button size="xs" onClick={() => openBox("freeze", { id: x.embryo_id })}>Freeze</Button>}{x.status === "frozen" && <Button size="xs" onClick={() => openBox("thaw", { id: x.embryo_id })}>Thaw</Button>}{["culture", "frozen", "thawed"].includes(x.status) && <Button size="xs" variant="ghost" onClick={() => openBox("discard", { id: x.embryo_id })}>Discard</Button>}</HStack></Td></Tr>)}
          {!d.embryos.length && <Tr><Td colSpan={6}><Text color="gray.500">No embryos yet.</Text></Td></Tr>}</Tbody></Table></Box>
        <Heading size="xs" mb={1}>Timeline</Heading>
        <VStack align="stretch" mb={4}>{d.events.map((v) => <Box key={v.event_id} bg="white" borderWidth="1px" borderRadius="md" p={2} fontSize="sm"><b>{day(v.recorded_at)}</b> {v.kind === "monitor" && <>Day {v.details.day}: right {v.details.right.join(", ") || "-"} mm, left {v.details.left.join(", ") || "-"} mm{v.details.e2 != null ? `, E2 ${v.details.e2}` : ""}{v.details.endometrium != null ? `, endometrium ${v.details.endometrium} mm` : ""}{v.hints?.hints.map((h) => <Text key={h} color="orange.600">{h}</Text>)}</>}
          {v.kind === "retrieval" && <>Retrieval: {v.details.retrieved} eggs, {v.details.mii} mature, {v.details.fertilised} fertilised</>}{v.kind === "transfer" && <>Transfer: {v.details.embryos.join(", ")}</>}{v.kind === "outcome" && <>Beta hCG {v.details.beta_hcg}: <Badge colorScheme={v.details.result === "positive" ? "green" : v.details.result === "negative" ? "red" : "orange"}>{v.details.result}</Badge></>}</Box>)}
          {!d.events.length && <Text color="gray.500" fontSize="sm">Nothing recorded yet.</Text>}</VStack>
        <Heading size="xs" mb={1}>Witness log</Heading>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Action</Th><Th>Done by</Th><Th>Witness</Th></Tr></Thead><Tbody>{d.log.map((l, i) => <Tr key={i}><Td>{new Date(l.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</Td><Td>{l.action} {d.embryos.find((x) => x.embryo_id === l.embryo_id)?.label}</Td><Td>{l.by_name}</Td><Td>{l.witness_name || "-"}</Td></Tr>)}</Tbody></Table></Box>
      </Box>}

      <Modal isOpen={show.isOpen} onClose={show.onClose} size="2xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>The IVF journey</ModalHeader><ModalCloseButton />
        <ModalBody pb={5}>{show.isOpen && <Suspense fallback={<Text>Loading the 3D view…</Text>}><Ivf3D start={ivfStep(open ? d : null)} /></Suspense>}</ModalBody></ModalContent></Modal>
      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{TITLE[mode]}</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        {mode === "cycle" && <><FormControl><FormLabel>Type</FormLabel><Select value={f.cycle_type} onChange={(x) => setF({ ...f, cycle_type: x.target.value })}>{types.map((t) => <option key={t}>{t}</option>)}</Select></FormControl>{inp("started_on", "Start date")}{inp("partner_name", "Partner name (optional)")}{inp("protocol", "Protocol (optional)")}</>}
        {mode === "monitor" && <><SimpleGrid columns={2} spacing={3}>{inp("day", "Cycle day")}{inp("e2", "Oestradiol (pg/mL)")}{inp("right", "Right follicles (mm)", "18 17 12")}{inp("left", "Left follicles (mm)", "19 10")}{inp("endometrium", "Endometrium (mm)")}{inp("drugs", "Drugs and doses")}</SimpleGrid></>}
        {mode === "retrieval" && <SimpleGrid columns={3} spacing={3}>{inp("retrieved", "Eggs retrieved")}{inp("mii", "Mature (MII)")}{inp("fertilised", "Fertilised")}</SimpleGrid>}
        {mode === "outcome" && <>{inp("beta_hcg", "Beta hCG (mIU/mL)")}{inp("on", "Test date")}<Checkbox isChecked={!!f.clinical} onChange={(x) => setF({ ...f, clinical: x.target.checked })}>Clinical pregnancy confirmed on scan</Checkbox></>}
        {mode === "embryo" && <SimpleGrid columns={3} spacing={3}>{inp("label", "Label", "E1")}{inp("day", "Day")}{inp("grade", "Grade", "4AA")}</SimpleGrid>}
        {mode === "freeze" && <><SimpleGrid columns={2} spacing={3}>{inp("tank", "Tank")}{inp("canister", "Canister")}{inp("straw", "Straw")}{inp("position", "Position")}</SimpleGrid>{W}</>}
        {(mode === "thaw") && W}
        {mode === "discard" && <>{inp("reason", "Reason")}{W}</>}
        {mode === "transfer" && <><Text fontSize="sm">Choose up to 3 embryos. Frozen ones must be thawed first.</Text>{[...(ready || []), ...(d?.banked || []).map((b) => ({ ...b, status: "frozen", from: true }))].map((x) => <Checkbox key={x.embryo_id} isDisabled={x.status === "frozen"} isChecked={(f.ids || []).includes(x.embryo_id)} onChange={(ev) => setF({ ...f, ids: ev.target.checked ? [...(f.ids || []), x.embryo_id] : (f.ids || []).filter((i) => i !== x.embryo_id) })}>{x.label} (day {x.day}{x.grade ? `, ${x.grade}` : ""}) {x.status === "frozen" ? "- frozen, thaw first" : x.status}</Checkbox>)}{inp("note", "Note (optional)")}{W}</>}
      </VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="pink" onClick={submit}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
