import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, SimpleGrid, VStack, Radio, RadioGroup,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, ResponsiveContainer } from "../components/rechartsCompat";
import { api } from "../utils/api";

const KIND = { phq9: "PHQ-9", gad7: "GAD-7", mse: "Mental status exam", risk: "Risk checklist", session: "Therapy session", medication: "Medicine" };
const SEV = { minimal: "green", mild: "yellow", moderate: "orange", "moderately severe": "red", severe: "red", low: "green", high: "red" };
const TREND = { improving: ["green", "improving"], worsening: ["red", "worsening"], stable: ["gray", "stable"] };
const label = (k) => k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function Search() {
  const [q, setQ] = useState(""), [rows, setRows] = useState([]), nav = useNavigate();
  useEffect(() => { if (q.trim().length < 3) return setRows([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setRows(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  return (
    <Box p={6} maxW="720px"><Heading size="md" mb={1}>Psychiatry care</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Depression and anxiety scores, mental status exam, risk checklist, therapy notes and medicines. Only doctors and admins can open these records. Search by name, hospital number or phone.</Text>
      <Input autoFocus placeholder="Search patient" value={q} onChange={(e) => setQ(e.target.value)} mb={3} />
      <VStack align="stretch">{rows.map((p) => <Button key={p.patient_id} justifyContent="space-between" variant="outline" onClick={() => nav(`/psychiatry/${p.patient_id}`)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no} {p.phone_number}</Text></Button>)}
        {q.trim().length >= 3 && !rows.length && <Text color="gray.500">No patient found.</Text>}</VStack></Box>
  );
}
export default function PsychiatryCare() { const { patientId } = useParams(); return patientId ? <Patient id={patientId} /> : <Search />; }

function Patient({ id }) {
  const [d, setD] = useState(null), [forms, setForms] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("phq9"), [f, setF] = useState({}), [formErr, setFormErr] = useState("");
  const add = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback(() => api.get(`/psychiatry/patient/${id}`).then((r) => setD(r.data)).catch((e) => setErr(e.response?.data?.message || "Could not load this patient.")), [id]);
  useEffect(() => { load(); api.get("/psychiatry/forms").then((r) => setForms(r.data)).catch(() => {}); }, [load]);
  const open = (k) => {
    setKind(k); setFormErr("");
    const details = k === "mse" ? Object.fromEntries(Object.entries(forms.mse).map(([key, o]) => [key, o[0]])) : k === "risk" ? Object.fromEntries(Object.entries(forms.risk).map(([key, o]) => [key, o[0]])) : k === "medication" ? { action: "start" } : k === "session" ? { type: "Individual" } : {};
    setF({ recordedAt: nowLocal(), answers: k === "phq9" || k === "gad7" ? Array(forms.scales[k].items.length).fill(null) : undefined, details }); add.onOpen();
  };
  const setDet = (k, v) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));
  const save = async () => {
    try { await api.post(`/psychiatry/patient/${id}`, { kind, ...f, recordedAt: new Date(f.recordedAt).toISOString() }); add.onClose(); toast({ status: "success", title: "Saved" }); load(); }
    catch (e) { setFormErr(e.response?.data?.message || "Could not save"); }
  };
  const del = async (r) => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/psychiatry/record/${r.record_id}`); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d || !forms) return <Box p={6}>Loading…</Box>;
  const { patient: p, summary: s, records } = d;
  const pts = {}; [...records].filter((r) => r.kind === "phq9" || r.kind === "gad7").reverse().forEach((r) => { const t = new Date(r.recorded_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "2-digit" }); (pts[r.recorded_at] = { t, [r.kind]: r.score }); });
  const chart = Object.values(pts);
  const detail = (r) => r.kind === "phq9" || r.kind === "gad7" ? `Score ${r.score} (${r.details.severity})` : r.kind === "risk" ? `Risk: ${r.details.level}` : r.kind === "mse" ? `Affect ${r.details.affect}, thought content ${r.details.thought_content}, insight ${r.details.insight}${r.details.mood ? `, mood "${r.details.mood}"` : ""}` :
    r.kind === "medication" ? `${r.details.name}: ${r.details.action === "stop" ? "stopped" : `${r.details.dose} ${r.details.frequency || ""} (${r.details.action})`}${r.details.side_effects ? `. Side effects: ${r.details.side_effects}` : ""}` :
    r.details.confidential ? `${r.details.type}, ${r.details.minutes} min. Confidential: written by another doctor.` : `${r.details.type}, ${r.details.minutes} min. ${r.details.summary}${r.details.plan ? ` Plan: ${r.details.plan}` : ""}`;
  const Course = ({ k, c }) => (
    <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{forms.scales[k].label}</Text>
      {c ? <><Text fontSize="xl" fontWeight="700">{c.score} <Text as="span" fontSize="sm" color="gray.500">/ {forms.scales[k].max}</Text></Text>
        <HStack><Badge colorScheme={SEV[c.severity]}>{c.severity}</Badge>{c.trend && <Badge colorScheme={TREND[c.trend][0]}>{TREND[c.trend][1]} ({c.change > 0 ? "+" : ""}{c.change})</Badge>}</HStack>
        <Text fontSize="xs" color="gray.500" mt={1}>{c.count} forms. First score {c.baseline}{c.fromBaselinePct !== null ? `, ${c.fromBaselinePct}% lower than the first` : ""}</Text></> : <Text color="gray.500" fontSize="sm">Not done yet</Text>}</Box>
  );

  return (
    <Box p={6}>
      <HStack justify="space-between" mb={3} flexWrap="wrap"><Box><Button size="xs" variant="link" onClick={() => nav("/psychiatry")}>Back to search</Button><Heading size="md">{p.first_name} {p.last_name}</Heading>
        <Text fontSize="sm" color="gray.600">{p.umr_no} · {p.age ? `${p.age} yrs` : ""} {p.gender || ""}</Text></Box>
        <HStack flexWrap="wrap">{Object.entries(KIND).map(([k, l]) => <Button key={k} size="sm" colorScheme="blue" variant={k === "phq9" ? "solid" : "outline"} onClick={() => open(k)}>+ {l}</Button>)}</HStack></HStack>
      {s.alerts.map((a) => <Alert key={a} status="error" borderRadius="md" mb={2}><AlertIcon />{a}</Alert>)}

      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3} my={3}>
        <Course k="phq9" c={s.phq9} /><Course k="gad7" c={s.gad7} />
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">Risk checklist</Text>{s.risk ? <><Badge fontSize="md" colorScheme={SEV[s.risk.level] || "orange"}>{s.risk.level}</Badge><Text fontSize="xs" color="gray.500" mt={1}>{when(s.risk.at)}</Text></> : <Text color="gray.500" fontSize="sm">Not done yet</Text>}<Text fontSize="xs" color="gray.500" mt={1}>{s.sessions} therapy sessions</Text></Box>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">Medicines now</Text>{s.medicines.length ? s.medicines.map((m) => <Text key={m.name} fontSize="sm">{m.name} {m.dose} {m.frequency}</Text>) : <Text color="gray.500" fontSize="sm">None recorded</Text>}</Box>
      </SimpleGrid>

      <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={1}>Progress</Text>
        {chart.length > 1 ? <ResponsiveContainer width="100%" height={220}><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="t" fontSize={11} /><YAxis domain={[0, 27]} fontSize={11} /><Tooltip /><Legend /><Line type="monotone" dataKey="phq9" name="PHQ-9" stroke="#2b6cb0" connectNulls dot /><Line type="monotone" dataKey="gad7" name="GAD-7" stroke="#dd6b20" connectNulls dot /></LineChart></ResponsiveContainer> : <Text color="gray.500" fontSize="sm">A chart appears after two scores. A change of 5 points or more is usually meaningful.</Text>}</Box>

      <Text fontWeight="600" mb={1}>All entries</Text>
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>By</Th><Th /></Tr></Thead>
        <Tbody>{records.map((r) => <Tr key={r.record_id}><Td whiteSpace="nowrap">{when(r.recorded_at)}</Td><Td>{KIND[r.kind]}</Td><Td maxW="460px">{detail(r)}{r.notes && <Text fontSize="xs" color="gray.500">{r.notes}</Text>}</Td><Td fontSize="xs">{r.recorded_by_name}</Td><Td><Button size="xs" variant="ghost" onClick={() => del(r)}>Remove</Button></Td></Tr>)}
          {!records.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}</Tbody></Table></Box>
      <Text fontSize="xs" color="gray.500" mt={2}>Scores are worked out by the system. The risk level comes from a checklist and is an aid only: the doctor's judgement decides. Therapy notes can be read only by the doctor who wrote them and by admins.</Text>

      <Modal isOpen={add.isOpen} onClose={add.onClose} size="xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{KIND[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          <FormControl><FormLabel>When</FormLabel><Input type="datetime-local" max={nowLocal()} value={f.recordedAt || ""} onChange={(e) => setF({ ...f, recordedAt: e.target.value })} /></FormControl>
          {(kind === "phq9" || kind === "gad7") && f.answers && <><Text fontSize="sm" color="gray.600">{forms.scales[kind].intro}</Text>
            {forms.scales[kind].items.map((q, i) => (
              <FormControl key={q}><FormLabel fontSize="sm">{i + 1}. {q}</FormLabel>
                <RadioGroup value={f.answers[i] === null ? "" : String(f.answers[i])} onChange={(v) => setF({ ...f, answers: f.answers.map((a, j) => (j === i ? Number(v) : a)) })}>
                  <HStack flexWrap="wrap" spacing={4}>{forms.answers.map((a, n) => <Radio key={a} value={String(n)} size="sm">{a}</Radio>)}</HStack></RadioGroup></FormControl>))}
            <Text fontSize="sm" fontWeight="600">Score so far: {f.answers.reduce((t, x) => t + (x ?? 0), 0)}</Text></>}
          {kind === "mse" && <>{Object.entries(forms.mse).map(([k, o]) => <FormControl key={k}><FormLabel>{label(k)}</FormLabel><Select value={f.details[k]} onChange={(e) => setDet(k, e.target.value)}>{o.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>)}
            <FormControl><FormLabel>Mood, in the patient's words</FormLabel><Input value={f.details.mood || ""} onChange={(e) => setDet("mood", e.target.value)} /></FormControl></>}
          {kind === "risk" && <>{Object.entries(forms.risk).map(([k, o]) => <FormControl key={k}><FormLabel>{label(k)}</FormLabel><Select value={f.details[k]} onChange={(e) => setDet(k, e.target.value)}>{o.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>)}
            <FormControl><FormLabel>Protective factors (family, work, faith, future plans)</FormLabel><Input value={f.details.protective || ""} onChange={(e) => setDet("protective", e.target.value)} /></FormControl></>}
          {kind === "session" && <>
            <HStack><FormControl><FormLabel>Type</FormLabel><Select value={f.details.type} onChange={(e) => setDet("type", e.target.value)}>{["Individual", "CBT", "Family", "Group", "Couple", "Review"].map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
              <FormControl isRequired><FormLabel>Minutes</FormLabel><Input type="number" value={f.details.minutes ?? ""} onChange={(e) => setDet("minutes", e.target.value)} /></FormControl></HStack>
            <FormControl isRequired><FormLabel>Session summary</FormLabel><Textarea rows={5} value={f.details.summary || ""} onChange={(e) => setDet("summary", e.target.value)} /></FormControl>
            <FormControl><FormLabel>Plan for next time</FormLabel><Textarea rows={2} value={f.details.plan || ""} onChange={(e) => setDet("plan", e.target.value)} /></FormControl>
            <Text fontSize="xs" color="gray.500">Confidential: only you and admins can read this note.</Text></>}
          {kind === "medication" && <>
            <FormControl isRequired><FormLabel>Medicine</FormLabel><Input value={f.details.name || ""} onChange={(e) => setDet("name", e.target.value)} /></FormControl>
            <FormControl isRequired><FormLabel>What changed</FormLabel><Select value={f.details.action} onChange={(e) => setDet("action", e.target.value)}><option value="start">Started</option><option value="change">Dose changed</option><option value="stop">Stopped</option></Select></FormControl>
            {f.details.action !== "stop" && <HStack><FormControl isRequired><FormLabel>Dose</FormLabel><Input placeholder="50 mg" value={f.details.dose || ""} onChange={(e) => setDet("dose", e.target.value)} /></FormControl><FormControl><FormLabel>How often</FormLabel><Input placeholder="night" value={f.details.frequency || ""} onChange={(e) => setDet("frequency", e.target.value)} /></FormControl></HStack>}
            <FormControl><FormLabel>Side effects noticed</FormLabel><Input value={f.details.side_effects || ""} onChange={(e) => setDet("side_effects", e.target.value)} /></FormControl></>}
          {kind !== "session" && <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></FormControl>}
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
