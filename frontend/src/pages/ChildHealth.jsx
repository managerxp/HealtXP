import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, SimpleGrid, VStack, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const KIND = { growth: "Growth", vaccine: "Vaccine", nicu: "Newborn unit" };
const day = (d) => new Date(String(d).slice(0, 10) + "T00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const today = () => nowLocal().slice(0, 10);
const COLOR = { given: "green", due: "orange", overdue: "red", upcoming: "gray" };

function DoseCalc({ drugs, weight }) {
  const [drug, setDrug] = useState("paracetamol"), [w, setW] = useState(weight || ""), [dob, setDob] = useState(""), [res, setRes] = useState(null), [err, setErr] = useState("");
  const run = async () => { setErr(""); try { setRes((await api.post("/paeds/dose", { drug, weight: w, dob: dob || undefined })).data.data); } catch (e) { setRes(null); setErr(e.response?.data?.message || "Could not calculate"); } };
  return (
    <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={2}>Medicine dose by weight</Text>
      <HStack align="end" flexWrap="wrap"><FormControl maxW="200px"><FormLabel fontSize="sm" mb={0}>Medicine</FormLabel><Select size="sm" value={drug} onChange={(e) => { setDrug(e.target.value); setRes(null); }}>{drugs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></FormControl>
        <FormControl maxW="130px"><FormLabel fontSize="sm" mb={0}>Weight (kg)</FormLabel><Input size="sm" type="number" step="0.1" value={w} onChange={(e) => { setW(e.target.value); setRes(null); }} /></FormControl>
        <FormControl maxW="170px"><FormLabel fontSize="sm" mb={0}>Birth date (age check)</FormLabel><Input size="sm" type="date" max={today()} value={dob} onChange={(e) => setDob(e.target.value)} /></FormControl>
        <Button size="sm" colorScheme="blue" onClick={run}>Calculate</Button></HStack>
      {err && <Alert status="error" mt={2} borderRadius="md"><AlertIcon />{err}</Alert>}
      {res && <Box mt={2}><Text><b>{res.perDoseMg} mg</b> per dose, {res.dosesPerDay} time{res.dosesPerDay > 1 ? "s" : ""} a day (up to {res.perDayMg} mg a day){res.capped ? ", capped at the maximum dose" : ""}.</Text>
        <Text fontSize="sm">{res.syrup.map((s) => `${s.ml} ml of ${s.strength}`).join("  or  ")}</Text><Text fontSize="xs" color="gray.500">{res.note} Check against your formulary before prescribing.</Text></Box>}
    </Box>
  );
}

function Search() {
  const [q, setQ] = useState(""), [rows, setRows] = useState([]), [od, setOd] = useState([]), [forms, setForms] = useState(null), nav = useNavigate();
  useEffect(() => { api.get("/paeds/overdue").then((r) => setOd(r.data.data)).catch(() => {}); api.get("/paeds/forms").then((r) => setForms(r.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setRows([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setRows(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  return (
    <Box p={6} maxW="760px"><Heading size="md" mb={1}>Child health</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Vaccination schedule, growth readings, newborn unit stays and a medicine dose calculator by weight. Search by name, hospital number or phone.</Text>
      <Input autoFocus placeholder="Search child" value={q} onChange={(e) => setQ(e.target.value)} mb={3} />
      <VStack align="stretch" mb={5}>{rows.map((p) => <Button key={p.patient_id} justifyContent="space-between" variant="outline" onClick={() => nav(`/child-health/${p.patient_id}`)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no} {p.phone_number}</Text></Button>)}
        {q.trim().length >= 3 && !rows.length && <Text color="gray.500">No patient found.</Text>}</VStack>
      {forms && <DoseCalc drugs={forms.drugs} />}
      <Text fontWeight="600" mb={1}>Children under 6 with vaccines overdue</Text>
      <Table size="sm" bg="white"><Thead><Tr><Th>Child</Th><Th>Age</Th><Th>Overdue</Th></Tr></Thead>
        <Tbody>{od.map((x) => <Tr key={x.patient_id} cursor="pointer" onClick={() => nav(`/child-health/${x.patient_id}`)}><Td>{x.name} <Text as="span" fontSize="xs" color="gray.500">{x.umr_no}</Text></Td><Td>{x.age}</Td><Td>{x.overdue} (from {x.first})</Td></Tr>)}
          {!od.length && <Tr><Td colSpan={3}><Text color="gray.500">None.</Text></Td></Tr>}</Tbody></Table></Box>
  );
}
export default function ChildHealth() { const { patientId } = useParams(); return patientId ? <Patient id={patientId} /> : <Search />; }

const num = (label, v, set, step) => <FormControl key={label}><FormLabel fontSize="sm" mb={0}>{label}</FormLabel><Input size="sm" type="number" step={step || "any"} value={v ?? ""} onChange={(e) => set(e.target.value)} /></FormControl>;

function Patient({ id }) {
  const [d, setD] = useState(null), [forms, setForms] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("growth"), [f, setF] = useState({}), [formErr, setFormErr] = useState("");
  const add = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback(() => api.get(`/paeds/patient/${id}`).then((r) => setD(r.data)).catch((e) => setErr(e.response?.data?.message || "Could not load this patient.")), [id]);
  useEffect(() => { load(); api.get("/paeds/forms").then((r) => setForms(r.data)).catch(() => {}); }, [load]);
  const open = (k, code) => {
    setKind(k); setFormErr("");
    const det = k === "vaccine" ? { code: code || forms.schedule[0].code, date: today() } : k === "nicu" ? { admitted: today(), respiratory: "none" } : {};
    setF({ recordedAt: nowLocal(), details: det, notes: "" }); add.onOpen();
  };
  const set = (k, v) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));
  const save = async () => {
    try { await api.post(`/paeds/patient/${id}`, { kind, details: f.details, notes: f.notes, recordedAt: new Date(f.recordedAt).toISOString() }); add.onClose(); toast({ status: "success", title: "Saved" }); load(); }
    catch (e) { setFormErr(e.response?.data?.message || "Could not save"); }
  };
  const del = async (r) => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/paeds/record/${r.record_id}`); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d || !forms) return <Box p={6}>Loading…</Box>;
  const { patient: p, summary: s, records } = d;
  const head = <Box><Button size="xs" variant="link" onClick={() => nav("/child-health")}>Back to search</Button><Heading size="md">{p.first_name} {p.last_name}</Heading><Text fontSize="sm" color="gray.600">{p.umr_no}{s ? ` · ${s.age}` : ""}</Text></Box>;
  if (d.needsDob) return <Box p={6}>{head}<Alert status="info" mt={3} borderRadius="md"><AlertIcon />This patient has no date of birth. Add it to the patient record to use the vaccine schedule and growth tracking.</Alert></Box>;
  const detail = (r) => { const x = r.details; return r.kind === "growth" ? [x.weight !== null && `${x.weight} kg`, x.height !== null && `${x.height} cm`, x.head !== null && `head ${x.head} cm`].filter(Boolean).join(", ")
    : r.kind === "vaccine" ? `${x.name}, given ${day(x.date)}${x.batch ? `, batch ${x.batch}` : ""}` : `${x.reason}. Born at ${x.gestation_weeks} weeks, ${x.birth_weight} kg. ${day(x.admitted)} to ${x.discharged ? `${day(x.discharged)} (${x.outcome})` : "still admitted"}. Breathing support: ${x.respiratory}${x.phototherapy ? ", phototherapy" : ""}`; };
  const lg = s.lastGrowth;

  return (
    <Box p={6}>
      <HStack justify="space-between" mb={3} flexWrap="wrap">{head}<HStack><Button size="sm" colorScheme="blue" onClick={() => open("growth")}>+ Growth reading</Button><Button size="sm" variant="outline" onClick={() => open("vaccine")}>+ Vaccine</Button><Button size="sm" variant="outline" onClick={() => open("nicu")}>+ Newborn unit stay</Button></HStack></HStack>
      {s.inNicu && <Alert status="info" borderRadius="md" mb={2}><AlertIcon />Currently in the newborn unit.</Alert>}
      {s.flags.map((x) => <Alert key={x} status="warning" borderRadius="md" mb={2}><AlertIcon />{x}</Alert>)}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} my={3}>
        {[["Age", s.age, ""], ["Weight", lg?.weight != null ? `${lg.weight} kg` : "-", lg ? when(lg.at) : "not recorded"], ["Height or length", lg?.height != null ? `${lg.height} cm` : "-", lg?.head != null ? `Head ${lg.head} cm` : ""], ["Vaccines", `${s.vaccines.given} of ${s.vaccines.items.length}`, `${s.vaccines.overdue} overdue, ${s.vaccines.due} due now`]].map(([t, v, sub]) =>
          <Box key={t} borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{t}</Text><Text fontSize="xl" fontWeight="700">{v}</Text><Text fontSize="xs" color="gray.500">{sub}</Text></Box>)}
      </SimpleGrid>
      <DoseCalc drugs={forms.drugs} weight={lg?.weight ?? ""} />
      <Text fontWeight="600" mb={1}>Vaccination schedule</Text>
      <Box overflowX="auto" mb={2}><Table size="sm" bg="white"><Thead><Tr><Th>Vaccine</Th><Th>Age</Th><Th>Due date</Th><Th>Status</Th><Th /></Tr></Thead>
        <Tbody>{s.vaccines.items.map((v) => <Tr key={v.code}><Td>{v.name}</Td><Td>{v.label}</Td><Td>{day(v.dueDate)}</Td><Td><Badge colorScheme={COLOR[v.status]}>{v.status === "given" ? `given ${day(v.givenOn)}` : v.status}</Badge></Td><Td>{v.status !== "given" && <Button size="xs" onClick={() => open("vaccine", v.code)}>Record</Button>}</Td></Tr>)}</Tbody></Table></Box>
      <Text fontSize="xs" color="gray.500" mb={4}>Based on India's national schedule. Typhoid, varicella, hepatitis A, MMR and other IAP vaccines are not listed here.</Text>
      <Text fontWeight="600" mb={1}>Growth and newborn unit entries</Text>
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>By</Th><Th /></Tr></Thead>
        <Tbody>{records.map((r) => <Tr key={r.record_id}><Td whiteSpace="nowrap">{when(r.recorded_at)}</Td><Td>{KIND[r.kind]}</Td><Td maxW="520px">{detail(r)}{r.notes && <Text fontSize="xs" color="gray.500">{r.notes}</Text>}</Td><Td fontSize="xs">{r.recorded_by_name}</Td><Td><Button size="xs" variant="ghost" onClick={() => del(r)}>Remove</Button></Td></Tr>)}
          {!records.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}</Tbody></Table></Box>
      <Text fontSize="xs" color="gray.500" mt={2}>Growth readings are stored and checked for weight loss or no gain, but not plotted against WHO growth charts yet.</Text>

      <Modal isOpen={add.isOpen} onClose={add.onClose} size="lg" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{KIND[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody>{f.details && <VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          {kind !== "vaccine" && <FormControl><FormLabel>When</FormLabel><Input type="datetime-local" max={nowLocal()} value={f.recordedAt || ""} onChange={(e) => setF({ ...f, recordedAt: e.target.value })} /></FormControl>}
          {kind === "growth" && <HStack>{num("Weight (kg)", f.details.weight, (v) => set("weight", v), 0.01)}{num("Height or length (cm)", f.details.height, (v) => set("height", v), 0.1)}{num("Head circumference (cm)", f.details.head, (v) => set("head", v), 0.1)}</HStack>}
          {kind === "vaccine" && <><HStack><FormControl><FormLabel>Vaccine</FormLabel><Select value={f.details.code} onChange={(e) => set("code", e.target.value)}>{forms.schedule.map((x) => <option key={x.code} value={x.code}>{x.name} ({x.label})</option>)}</Select></FormControl><FormControl><FormLabel>Date given</FormLabel><Input type="date" max={today()} value={f.details.date} onChange={(e) => set("date", e.target.value)} /></FormControl></HStack>
            <FormControl><FormLabel>Batch number</FormLabel><Input value={f.details.batch || ""} onChange={(e) => set("batch", e.target.value)} /></FormControl></>}
          {kind === "nicu" && <>
            <HStack><FormControl isRequired><FormLabel>Admitted</FormLabel><Input type="date" max={today()} value={f.details.admitted} onChange={(e) => set("admitted", e.target.value)} /></FormControl><FormControl><FormLabel>Discharged</FormLabel><Input type="date" max={today()} value={f.details.discharged || ""} onChange={(e) => set("discharged", e.target.value)} /></FormControl></HStack>
            <FormControl isRequired><FormLabel>Reason</FormLabel><Input value={f.details.reason || ""} onChange={(e) => set("reason", e.target.value)} placeholder="Prematurity, jaundice, breathing trouble..." /></FormControl>
            <HStack>{num("Birth weight (kg)", f.details.birth_weight, (v) => set("birth_weight", v), 0.01)}{num("Weeks at birth", f.details.gestation_weeks, (v) => set("gestation_weeks", v), 1)}</HStack>
            <HStack><FormControl><FormLabel fontSize="sm" mb={0}>Breathing support</FormLabel><Select size="sm" value={f.details.respiratory} onChange={(e) => set("respiratory", e.target.value)}><option>none</option><option>oxygen</option><option>CPAP</option><option>ventilator</option></Select></FormControl>
              {f.details.discharged && <FormControl><FormLabel fontSize="sm" mb={0}>Outcome</FormLabel><Select size="sm" value={f.details.outcome || "discharged home"} onChange={(e) => set("outcome", e.target.value)}><option>discharged home</option><option>transferred</option><option>died</option></Select></FormControl>}</HStack>
            <Checkbox isChecked={!!f.details.phototherapy} onChange={(e) => set("phototherapy", e.target.checked)}>Phototherapy given</Checkbox></>}
          <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></FormControl>
        </VStack>}</ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
