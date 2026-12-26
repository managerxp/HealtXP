import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Checkbox, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import ToothChart from "../components/ToothChart";
import { ChairDay, ConsentModal, printQuote, printConsent } from "./DentalExtras";

const err = (e, f) => e.response?.data?.message || f;
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const COL = { healthy: "#fff", caries: "#fca5a5", filled: "#93c5fd", root_canal: "#fcd34d", crown: "#c4b5fd", bridge: "#c4b5fd", implant: "#86efac", fractured: "#fdba74", mobile: "#fdba74", impacted: "#e5e7eb", missing: "#d1d5db", extracted: "#d1d5db" };
const ST = { planned: ["Offered", "blue"], accepted: ["Accepted", "green"], declined: ["Declined", "gray"], done: ["Done", "purple"] };
const nice = (c) => String(c).replace("_", " ");
// Dental: tooth chart (FDI numbers), treatment plan with costs, visit notes that complete plan items.
export default function DentalCare() {
  const toast = useToast(), box = useDisclosure();
  const [q, setQ] = useState(""), [pts, setPts] = useState([]), [pat, setPat] = useState(null), [d, setD] = useState(null), [opt, setOpt] = useState({ conditions: [], procedures: [] }), [milk, setMilk] = useState(false);
  const [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState(""), [sel, setSel] = useState([]);
  const { user } = useAuth() || {};
  const [view, setView] = useState("patient"), [consent, setConsent] = useState(null);
  useEffect(() => { api.get("/dental/options").then((r) => setOpt(r.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const load = useCallback(() => pat && api.get(`/dental/patient/${pat.patient_id}`).then((r) => setD(r.data.data)).catch(() => setD(null)), [pat]);
  useEffect(() => { load(); }, [load]);
  const open = (m, init = {}) => { setMode(m); setF(init); setE(""); box.onOpen(); };
  const go = async (fn, ok) => { try { await fn(); box.onClose(); toast({ status: "success", title: ok }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const setStatus = async (id, status) => { try { await api.put(`/dental/plan/${id}/status`, { status }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not change") }); } };
  const pid = pat?.patient_id, accepted = d?.plan.filter((p) => p.status === "accepted") || [];
  const patientName = pat ? `${pat.first_name} ${pat.last_name}` : "", today = () => new Date().toLocaleDateString("en-CA");
  const chosen = d?.plan.filter((p) => sel.includes(p.item_id)) || [], chosenCost = chosen.reduce((a, p) => a + Number(p.cost), 0);
  const act = async (fn, ok) => { try { await fn(); toast({ status: "success", title: ok }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not save") }); } };
  const save = () => {
    if (mode === "sitting") return go(() => api.post(`/dental/plan/${f.item_id}/sittings`, f), "Sitting recorded");
    if (mode === "tooth") return go(() => api.put(`/dental/patient/${pid}/teeth`, f), "Chart updated");
    if (mode === "plan") return go(() => api.post(`/dental/patient/${pid}/plan`, f), "Added to the plan");
    return go(() => api.post(`/dental/patient/${pid}/visits`, { ...f, done_item_ids: f.ids || [] }), "Visit saved");
  };
  return (
    <Box p={6}><Heading size="md" mb={1}>Dental</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Tooth chart, treatment plan with costs, and visit notes. Tooth numbers follow the FDI system (for example 36 is the lower left first molar).</Text>
      <HStack mb={4}>{[["patient", "Patient record"], ["chairs", "Chair calendar"]].map(([k, l]) => <Button key={k} size="sm" variant={view === k ? "solid" : "outline"} aria-pressed={view === k} onClick={() => setView(k)}>{l}</Button>)}</HStack>
      {view === "chairs" && <ChairDay />}
      <Box display={view === "patient" ? "block" : "none"}>
      <VStack align="stretch" spacing={2} maxW="560px" mb={4}><Input placeholder="Find the patient: type 3 letters of the name or phone" value={q} onChange={(x) => { setQ(x.target.value); setPat(null); setD(null); }} />
        {pts.length > 0 && !pat && <Box borderWidth="1px" borderRadius="md" bg="white">{pts.map((p) => <Box key={p.patient_id} px={3} py={2} cursor="pointer" _hover={{ bg: "gray.100" }} onClick={() => { setPat(p); setPts([]); setQ(`${p.first_name} ${p.last_name}`); }}>{p.first_name} {p.last_name} <Text as="span" fontSize="xs" color="gray.500">{p.umr_no}</Text></Box>)}</Box>}</VStack>
      {d && <Box>
        <HStack mb={2}><Heading size="sm">Tooth chart</Heading><Button size="xs" variant="outline" onClick={() => setMilk(!milk)}>{milk ? "Show adult teeth" : "Show milk teeth"}</Button></HStack>
        <Box bg="white" borderWidth="1px" borderRadius="md" p={2} mb={2}><ToothChart milk={milk} teeth={d.teeth} colours={COL} label={nice} onPick={(t, c) => open("tooth", { tooth: t, condition: c?.condition || "healthy", note: c?.note || "" })} /></Box>
        <HStack spacing={2} flexWrap="wrap" mb={4}>{opt.conditions.map((c) => <HStack key={c} spacing={1}><Box w="12px" h="12px" borderWidth="1px" bg={COL[c]} /><Text fontSize="xs">{nice(c)}</Text></HStack>)}</HStack>

        <HStack justify="space-between" mb={1}><Heading size="sm">Treatment plan</Heading><Button size="xs" colorScheme="teal" onClick={() => open("plan", { procedure: "Filling" })}>Add a procedure</Button></HStack>
        <Box overflowX="auto" mb={2}><Table size="sm" bg="white"><Thead><Tr><Th /><Th>Tooth</Th><Th>Procedure</Th><Th isNumeric>Cost</Th><Th>Status</Th><Th /></Tr></Thead><Tbody>
          {d.plan.map((p) => <Tr key={p.item_id}><Td>{["planned", "accepted", "done"].includes(p.status) && !p.invoice_id && Number(p.cost) > 0 && <Checkbox aria-label={`Choose ${p.procedure}`} isChecked={sel.includes(p.item_id)} onChange={(x) => setSel(x.target.checked ? [...sel, p.item_id] : sel.filter((i) => i !== p.item_id))} />}</Td><Td>{p.tooth ?? "Whole mouth"}</Td><Td>{p.procedure}{p.note && <Text fontSize="xs" color="gray.500">{p.note}</Text>}{d.sittings.filter((x) => x.item_id === p.item_id).map((x, n) => <Text key={x.sitting_id} fontSize="xs" color="gray.600">Sitting {n + 1}: {x.sitting_date}{x.note ? `, ${x.note}` : ""}</Text>)}{d.consents.some((c) => c.item_id === p.item_id) && <Badge colorScheme="teal">Consent signed</Badge>}</Td><Td isNumeric>{inr(p.cost)}</Td><Td><Badge colorScheme={ST[p.status][1]}>{ST[p.status][0]}</Badge>{p.done_on && <Text as="span" fontSize="xs" ml={1}>{p.done_on}</Text>}{p.invoice_number && <Badge ml={1} colorScheme={p.is_paid ? "green" : "orange"}>{p.invoice_number}{p.is_paid ? " paid" : " unpaid"}</Badge>}</Td>
            <Td><HStack spacing={1} flexWrap="wrap">{p.status === "accepted" && <Button size="xs" variant="outline" onClick={() => open("sitting", { item_id: p.item_id, sitting_date: today(), note: "" })}>Add sitting</Button>}{["planned", "accepted"].includes(p.status) && <Button size="xs" variant="outline" onClick={() => setConsent(p)}>Take consent</Button>}{p.status === "planned" && <Button size="xs" colorScheme="green" onClick={() => setStatus(p.item_id, "accepted")}>Patient accepts</Button>}{["planned", "accepted"].includes(p.status) && <Button size="xs" variant="ghost" onClick={() => setStatus(p.item_id, "declined")}>Declined</Button>}{p.status === "declined" && <Button size="xs" variant="ghost" onClick={() => setStatus(p.item_id, "planned")}>Offer again</Button>}</HStack></Td></Tr>)}
          {!d.plan.length && <Tr><Td colSpan={6}><Text color="gray.500">No procedures planned.</Text></Td></Tr>}</Tbody></Table></Box>
        {sel.length > 0 && <HStack mb={2} flexWrap="wrap">
          {chosen.every((p) => ["planned", "accepted"].includes(p.status)) && <Button size="sm" colorScheme="teal" onClick={() => act(async () => { await api.post(`/dental/patient/${pid}/quotes`, { item_ids: sel, valid_until: new Date(Date.now() + 30 * 864e5).toLocaleDateString("en-CA") }); setSel([]); }, "Quotation made. Print it below.")}>Make quotation ({inr(chosenCost)})</Button>}
          {chosen.every((p) => ["accepted", "done"].includes(p.status)) && <Button size="sm" colorScheme="green" onClick={async () => { try { const r = await api.post(`/dental/patient/${pid}/invoice`, { item_ids: sel }); setSel([]); toast({ status: "success", title: `Invoice ${r.data.data.invoice_number} made: ${inr(r.data.data.total)}` }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not make the invoice") }); } }}>Create invoice for {sel.length} selected ({inr(chosenCost)})</Button>}
        </HStack>}
        <Text fontSize="sm" mb={4}>To do (accepted): <b>{inr(d.totals.toDo)}</b>. Done: <b>{inr(d.totals.done)}</b>. Offered, waiting: {inr(d.totals.planned)}. Declined: {inr(d.totals.declined)}.</Text>

        {d.quotes.length > 0 && <Box mb={4}><Heading size="sm" mb={1}>Quotations</Heading>{d.quotes.map((qu) => <HStack key={qu.quote_id} bg="white" borderWidth="1px" borderRadius="md" p={2} mb={1} fontSize="sm" flexWrap="wrap"><Text flex="1">No. {qu.quote_id}, {qu.made_on}, {qu.items.length} procedure(s), <b>{inr(qu.total)}</b></Text>{qu.accepted_at ? <Badge colorScheme="green">Accepted</Badge> : <Button size="xs" colorScheme="green" onClick={() => act(() => api.post(`/dental/quotes/${qu.quote_id}/accept`), "Marked accepted")}>Patient accepts</Button>}<Button size="xs" variant="outline" onClick={() => printQuote(user?.hospital_name, patientName, qu) || toast({ status: "warning", title: "Allow pop-ups to print" })}>Print</Button></HStack>)}</Box>}
        {d.consents.length > 0 && <Box mb={4}><Heading size="sm" mb={1}>Signed consents</Heading>{d.consents.map((c) => <HStack key={c.consent_id} bg="white" borderWidth="1px" borderRadius="md" p={2} mb={1} fontSize="sm"><Text flex="1">{c.procedure || "General"}: signed by {c.signed_name} ({c.relation}) on {new Date(c.created_at).toLocaleDateString("en-IN")}</Text><Button size="xs" variant="outline" onClick={() => printConsent(user?.hospital_name, patientName, c) || toast({ status: "warning", title: "Allow pop-ups to print" })}>Print</Button></HStack>)}</Box>}

        <HStack justify="space-between" mb={1}><Heading size="sm">Visits</Heading><Button size="xs" colorScheme="teal" onClick={() => open("visit", { visit_date: new Date().toISOString().slice(0, 10), ids: [] })}>Add visit note</Button></HStack>
        <VStack align="stretch">{d.visits.map((v) => <Box key={v.visit_id} bg="white" borderWidth="1px" borderRadius="md" p={3} fontSize="sm"><b>{v.visit_date}</b>{v.complaint && <Text>Complaint: {v.complaint}</Text>}{v.findings && <Text>Findings: {v.findings}</Text>}{v.procedure_notes && <Text>Done: {v.procedure_notes}</Text>}{v.next_visit_on && <Text color="teal.700">Next visit: {v.next_visit_on}</Text>}</Box>)}{!d.visits.length && <Text color="gray.500">No visits recorded.</Text>}</VStack>
      </Box>}
      </Box>
      {consent && <ConsentModal patientId={pid} item={consent} patientName={patientName} onClose={() => setConsent(null)} onSaved={() => { setConsent(null); toast({ status: "success", title: "Consent saved" }); load(); }} />}

      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{{ tooth: `Tooth ${f.tooth}`, plan: "Add a procedure", visit: "Visit note", sitting: "Record a sitting" }[mode]}</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        {mode === "tooth" && <><FormControl><FormLabel>Condition</FormLabel><Select value={f.condition} onChange={(x) => setF({ ...f, condition: x.target.value })}>{opt.conditions.map((c) => <option key={c} value={c}>{nice(c)}</option>)}</Select></FormControl><FormControl><FormLabel>Note (optional)</FormLabel><Input value={f.note ?? ""} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl></>}
        {mode === "plan" && <><FormControl><FormLabel>Procedure</FormLabel><Select value={f.procedure} onChange={(x) => setF({ ...f, procedure: x.target.value })}>{opt.procedures.map((p) => <option key={p.name}>{p.name}</option>)}</Select></FormControl>
          <HStack><FormControl><FormLabel>Tooth {opt.procedures.find((p) => p.name === f.procedure)?.wholeMouth ? "(not needed)" : ""}</FormLabel><Input value={f.tooth ?? ""} onChange={(x) => setF({ ...f, tooth: x.target.value })} placeholder="36" /></FormControl><FormControl><FormLabel>Cost</FormLabel><Input value={f.cost ?? ""} onChange={(x) => setF({ ...f, cost: x.target.value })} /></FormControl></HStack><FormControl><FormLabel>Note (optional)</FormLabel><Input value={f.note ?? ""} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl></>}
        {mode === "sitting" && <><FormControl><FormLabel>Day</FormLabel><Input type="date" value={f.sitting_date} max={today()} onChange={(x) => setF({ ...f, sitting_date: x.target.value })} /></FormControl><FormControl><FormLabel>What was done (optional)</FormLabel><Textarea rows={3} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">When the procedure is finished, mark it done in a visit note.</Text></>}
        {mode === "visit" && <><FormControl><FormLabel>Date</FormLabel><Input type="date" value={f.visit_date} max={new Date().toISOString().slice(0, 10)} onChange={(x) => setF({ ...f, visit_date: x.target.value })} /></FormControl>
          <FormControl><FormLabel>Complaint</FormLabel><Input value={f.complaint ?? ""} onChange={(x) => setF({ ...f, complaint: x.target.value })} /></FormControl><FormControl><FormLabel>Findings</FormLabel><Textarea rows={2} value={f.findings ?? ""} onChange={(x) => setF({ ...f, findings: x.target.value })} /></FormControl>
          {accepted.length > 0 && <Box><Text fontSize="sm" mb={1}>Procedures done today (ticking updates the chart):</Text>{accepted.map((p) => <Checkbox key={p.item_id} display="flex" isChecked={(f.ids || []).includes(p.item_id)} onChange={(x) => setF({ ...f, ids: x.target.checked ? [...(f.ids || []), p.item_id] : f.ids.filter((i) => i !== p.item_id) })}>{p.procedure} {p.tooth ?? ""}</Checkbox>)}</Box>}
          <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.procedure_notes ?? ""} onChange={(x) => setF({ ...f, procedure_notes: x.target.value })} /></FormControl><FormControl><FormLabel>Next visit (optional)</FormLabel><Input type="date" value={f.next_visit_on ?? ""} onChange={(x) => setF({ ...f, next_visit_on: x.target.value })} /></FormControl></>}
      </VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="teal" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
