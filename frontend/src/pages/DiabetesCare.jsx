import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, SimpleGrid, VStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from "../components/rechartsCompat";
import { api } from "../utils/api";

const Diabetes3D = lazy(() => import("../components/Diabetes3D")); // the 3D code loads only when it is opened

const STATUS = { low: "red", "very high": "red", high: "orange", "in range": "green", "at target": "green", "above target": "orange", overdue: "red", never: "red", "due soon": "orange", ok: "green" };
const CONTEXT = { fasting: "Fasting", before_meal: "Before meal", post_meal: "After meal", bedtime: "Bedtime", random: "Random" };
const KIND = { glucose: "Blood sugar", hba1c: "HbA1c", insulin: "Insulin", foot: "Foot exam", screening: "Yearly check" };
const FOOT = [["sensation_right", "Feeling, right foot", ["normal", "reduced", "absent"]], ["sensation_left", "Feeling, left foot", ["normal", "reduced", "absent"]], ["pulses_right", "Pulses, right foot", ["present", "absent"]], ["pulses_left", "Pulses, left foot", ["present", "absent"]], ["ulcer", "Ulcer", ["none", "right", "left", "both"]], ["deformity", "Foot deformity", ["no", "yes"]], ["previous_ulcer", "Earlier ulcer or amputation", ["no", "yes"]]];
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const Stat = ({ label, children, sub }) => <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{label}</Text><Text fontSize="xl" fontWeight="700">{children}</Text>{sub}</Box>;

function Search() {
  const [q, setQ] = useState(""), [rows, setRows] = useState([]), nav = useNavigate();
  useEffect(() => { if (q.trim().length < 3) return setRows([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setRows(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  return (
    <Box p={6} maxW="720px"><Heading size="md" mb={1}>Diabetes care</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Blood sugar log, HbA1c, insulin, foot exams and yearly checks for each patient. Search by name, hospital number or phone (3 letters or more).</Text>
      <Input autoFocus placeholder="Search patient" value={q} onChange={(e) => setQ(e.target.value)} mb={3} />
      <VStack align="stretch">{rows.map((p) => <Button key={p.patient_id} justifyContent="space-between" variant="outline" onClick={() => nav(`/diabetes/${p.patient_id}`)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no} {p.phone_number}</Text></Button>)}
        {q.trim().length >= 3 && !rows.length && <Text color="gray.500">No patient found.</Text>}</VStack></Box>
  );
}

export default function DiabetesCare() {
  const { patientId } = useParams();
  if (!patientId) return <Search />;
  return <Patient id={patientId} />;
}

function Patient({ id }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("glucose"), [f, setF] = useState({}), [formErr, setFormErr] = useState("");
  const add = useDisclosure(), show = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback(() => api.get(`/diabetes/patient/${id}`).then((r) => setD(r.data)).catch(() => setErr("Could not load this patient.")), [id]);
  useEffect(() => { load(); }, [load]);
  const open = (k) => { setKind(k); setF({ recordedAt: nowLocal(), details: k === "foot" ? Object.fromEntries(FOOT.map(([key, , o]) => [key, o[0]])) : k === "insulin" ? { action: "start" } : {} }); setFormErr(""); add.onOpen(); };
  const setDet = (k, v) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));
  const save = async () => {
    try { await api.post(`/diabetes/patient/${id}`, { kind, ...f, recordedAt: new Date(f.recordedAt).toISOString() }); add.onClose(); toast({ status: "success", title: "Saved" }); load(); }
    catch (e) { setFormErr(e.response?.data?.message || "Could not save"); }
  };
  const del = async (r) => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/diabetes/record/${r.record_id}`); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d) return <Box p={6}>Loading…</Box>;
  const { patient: p, summary: s, records } = d;
  const sugar = [...records].filter((r) => r.kind === "glucose" && Date.now() - new Date(r.recorded_at) < 30 * 864e5).reverse().map((r) => ({ t: new Date(r.recorded_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }), v: Number(r.value) }));
  const a1c = [...records].filter((r) => r.kind === "hba1c").reverse().map((r) => ({ t: new Date(r.recorded_at).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }), v: Number(r.value) }));
  const detail = (r) => r.kind === "glucose" ? `${r.value} mg/dL, ${CONTEXT[r.context]}` : r.kind === "hba1c" ? `${r.value} %` : r.kind === "insulin" ? `${r.details.name}: ${r.details.action === "stop" ? "stopped" : `${r.value} units ${r.details.timing || ""} (${r.details.action})`}` : r.kind === "foot" ? r.details.risk.label : `${{ eye: "Eye", kidney: "Kidney", nerve: "Nerve" }[r.details.test]}: ${r.details.result || "done"}`;

  return (
    <Box p={6}>
      <HStack justify="space-between" mb={3} flexWrap="wrap"><Box><Button size="xs" variant="link" onClick={() => nav("/diabetes")}>Back to search</Button><Heading size="md">{p.first_name} {p.last_name}</Heading>
        <Text fontSize="sm" color="gray.600">{p.umr_no} · {p.age ? `${p.age} yrs` : ""} {p.gender || ""}{p.allergies ? ` · Allergies: ${p.allergies}` : ""}</Text></Box>
        <HStack flexWrap="wrap"><Button size="sm" colorScheme="teal" variant="outline" onClick={show.onOpen}>Show effects in 3D</Button>{Object.entries(KIND).map(([k, l]) => <Button key={k} size="sm" colorScheme="blue" variant={k === "glucose" ? "solid" : "outline"} onClick={() => open(k)}>+ {l}</Button>)}</HStack></HStack>

      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
        <Stat label="Last blood sugar" sub={s.glucose.last && <Badge colorScheme={STATUS[s.glucose.last.status]}>{s.glucose.last.status}</Badge>}>{s.glucose.last ? s.glucose.last.value : "-"}</Stat>
        <Stat label="Average, 14 / 30 days" sub={<Text fontSize="xs" color="gray.500">{s.glucose.readings30} readings in 30 days</Text>}>{s.glucose.avg14 ?? "-"} / {s.glucose.avg30 ?? "-"}</Stat>
        <Stat label="In range, last 30 days" sub={<Text fontSize="xs" color={s.glucose.lows30 ? "red.500" : "gray.500"}>{s.glucose.lows30} low readings</Text>}>{s.glucose.inRangePct30 === null ? "-" : `${s.glucose.inRangePct30}%`}</Stat>
        <Stat label="HbA1c" sub={s.hba1c && <HStack><Badge colorScheme={STATUS[s.hba1c.status]}>{s.hba1c.status}</Badge>{s.hba1c.change !== null && <Text fontSize="xs">{s.hba1c.change > 0 ? "+" : ""}{s.hba1c.change} since last</Text>}</HStack>}>{s.hba1c ? `${s.hba1c.value}%` : "-"}</Stat>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={1}>Blood sugar, last 30 days</Text>
          {sugar.length ? <ResponsiveContainer width="100%" height={200}><LineChart data={sugar}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="t" fontSize={11} /><YAxis domain={[40, "dataMax + 20"]} fontSize={11} /><Tooltip /><ReferenceLine y={70} stroke="#e53e3e" strokeDasharray="4 4" /><ReferenceLine y={180} stroke="#dd6b20" strokeDasharray="4 4" /><Line type="monotone" dataKey="v" stroke="#2b6cb0" dot /></LineChart></ResponsiveContainer> : <Text color="gray.500" fontSize="sm">No readings in the last 30 days.</Text>}
          <Text fontSize="xs" color="gray.500">Dotted lines: 70 (low) and 180.</Text></Box>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={1}>HbA1c trend</Text>
          {a1c.length ? <ResponsiveContainer width="100%" height={200}><LineChart data={a1c}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="t" fontSize={11} /><YAxis domain={[5, "dataMax + 1"]} fontSize={11} /><Tooltip /><ReferenceLine y={7} stroke="#38a169" strokeDasharray="4 4" /><Line type="monotone" dataKey="v" stroke="#2b6cb0" dot /></LineChart></ResponsiveContainer> : <Text color="gray.500" fontSize="sm">No HbA1c recorded yet.</Text>}
          <Text fontSize="xs" color="gray.500">Dotted line: 7% (usual target).</Text></Box>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={1}>Checks due</Text>
          {s.due.map((x) => <HStack key={x.key} justify="space-between" py={1}><Text fontSize="sm">{x.label}</Text><Badge colorScheme={STATUS[x.status]}>{x.status === "never" ? "never done" : x.status === "ok" ? `due ${x.due}` : x.status === "overdue" ? `overdue (${x.due})` : `due ${x.due}`}</Badge></HStack>)}</Box>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={1}>Insulin now</Text>
          {s.insulin.length ? s.insulin.map((i) => <Text key={i.name} fontSize="sm">{i.name}: {i.dose} units {i.timing} <Text as="span" color="gray.500">(since {i.since})</Text></Text>) : <Text color="gray.500" fontSize="sm">None recorded.</Text>}</Box>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={1}>Foot risk</Text>
          {s.foot ? <><Badge colorScheme={s.foot.level >= 3 ? "red" : s.foot.level >= 1 ? "orange" : "green"}>{s.foot.label}</Badge><Text fontSize="xs" color="gray.500" mt={1}>Examined {when(s.foot.at)}</Text></> : <Text color="gray.500" fontSize="sm">No foot exam yet.</Text>}</Box>
      </SimpleGrid>

      <Text fontWeight="600" mb={1}>All entries</Text>
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>By</Th><Th /></Tr></Thead>
        <Tbody>{records.map((r) => <Tr key={r.record_id}><Td whiteSpace="nowrap">{when(r.recorded_at)}</Td><Td>{KIND[r.kind]}</Td><Td>{detail(r)}{r.notes && <Text fontSize="xs" color="gray.500">{r.notes}</Text>}</Td><Td fontSize="xs">{r.recorded_by_name}</Td><Td><Button size="xs" variant="ghost" onClick={() => del(r)}>Remove</Button></Td></Tr>)}
          {!records.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}</Tbody></Table></Box>
      <Text fontSize="xs" color="gray.500" mt={2}>Labels use general adult targets (fasting and before meals up to 130, after meals up to 180, low below 70, HbA1c under 7%). Your doctor sets each patient's own targets.</Text>

      <Modal isOpen={show.isOpen} onClose={show.onClose} size="2xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>What high sugar harms</ModalHeader><ModalCloseButton />
        <ModalBody pb={5}>{show.isOpen && <Suspense fallback={<Text>Loading the 3D view…</Text>}><Diabetes3D gender={p.gender} /></Suspense>}</ModalBody></ModalContent></Modal>
      <Modal isOpen={add.isOpen} onClose={add.onClose} scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{KIND[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          <FormControl><FormLabel>When</FormLabel><Input type="datetime-local" max={nowLocal()} value={f.recordedAt || ""} onChange={(e) => setF({ ...f, recordedAt: e.target.value })} /></FormControl>
          {(kind === "glucose" || kind === "hba1c") && <FormControl isRequired><FormLabel>{kind === "glucose" ? "Blood sugar (mg/dL)" : "HbA1c (%)"}</FormLabel><Input type="number" step="any" value={f.value ?? ""} onChange={(e) => setF({ ...f, value: e.target.value })} /></FormControl>}
          {kind === "glucose" && <FormControl isRequired><FormLabel>Taken</FormLabel><Select placeholder="Choose" value={f.context || ""} onChange={(e) => setF({ ...f, context: e.target.value })}>{Object.entries(CONTEXT).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FormControl>}
          {kind === "insulin" && <>
            <FormControl isRequired><FormLabel>Insulin name</FormLabel><Input value={f.details?.name || ""} onChange={(e) => setDet("name", e.target.value)} /></FormControl>
            <FormControl isRequired><FormLabel>What changed</FormLabel><Select value={f.details?.action} onChange={(e) => setDet("action", e.target.value)}><option value="start">Started</option><option value="change">Dose changed</option><option value="stop">Stopped</option></Select></FormControl>
            {f.details?.action !== "stop" && <FormControl isRequired><FormLabel>Dose (units)</FormLabel><Input type="number" value={f.details?.dose ?? ""} onChange={(e) => setDet("dose", e.target.value)} /></FormControl>}
            <FormControl><FormLabel>When taken (for example: night, before meals)</FormLabel><Input value={f.details?.timing || ""} onChange={(e) => setDet("timing", e.target.value)} /></FormControl></>}
          {kind === "foot" && FOOT.map(([k, label, opts]) => <FormControl key={k}><FormLabel>{label}</FormLabel><Select value={f.details?.[k] || opts[0]} onChange={(e) => setDet(k, e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</Select></FormControl>)}
          {kind === "screening" && <><FormControl isRequired><FormLabel>Which check</FormLabel><Select placeholder="Choose" value={f.details?.test || ""} onChange={(e) => setDet("test", e.target.value)}><option value="eye">Dilated eye exam</option><option value="kidney">Kidney check (urine albumin and eGFR)</option><option value="nerve">Nerve (neuropathy) check</option></Select></FormControl>
            <FormControl><FormLabel>Result</FormLabel><Input value={f.details?.result || ""} onChange={(e) => setDet("result", e.target.value)} /></FormControl></>}
          <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></FormControl>
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
