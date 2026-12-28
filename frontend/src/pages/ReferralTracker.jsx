import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const COLOR = { requested: "blue", accepted: "cyan", seen: "purple", completed: "green", declined: "red", cancelled: "gray" };
const URG = { routine: "gray", urgent: "orange", emergency: "red" };
const NEXT = { requested: ["accepted", "declined", "cancelled"], accepted: ["seen", "cancelled"], seen: ["completed"] };
const LABEL = { accepted: "Accepted", declined: "Declined", cancelled: "Cancel referral", seen: "Patient seen", completed: "Complete with outcome" };
const errText = (e, f) => e.response?.data?.message || f;
const dest = (r) => [r.to_department, r.to_doctor && `Dr ${r.to_doctor}`, r.to_facility].filter(Boolean).join(", ");

function List() {
  const [rows, setRows] = useState(null), [counts, setCounts] = useState({}), [status, setStatus] = useState("open"), [kind, setKind] = useState(""), [q, setQ] = useState(""), [pts, setPts] = useState([]), [form, setForm] = useState({ kind: "internal", urgency: "routine" }), [formErr, setFormErr] = useState(""), [patient, setPatient] = useState(null);
  const nav = useNavigate(), add = useDisclosure(), toast = useToast();
  useEffect(() => { api.get("/referral-tracker", { params: { status: status || undefined, kind: kind || undefined } }).then((r) => { setRows(r.data.data); setCounts(r.data.counts); }).catch(() => setRows([])); }, [status, kind]);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const set = (k, v) => setForm((x) => ({ ...x, [k]: v }));
  const save = async () => { try { const r = await api.post(`/referral-tracker/patient/${patient.patient_id}`, form); toast({ status: "success", title: "Referral sent" }); add.onClose(); nav(`/referral-tracker/${r.data.data.referral_id}`); } catch (e) { setFormErr(errText(e, "Could not save")); } };
  return (
    <Box p={6}><HStack justify="space-between" mb={1} flexWrap="wrap"><Heading size="md">Referral tracker</Heading><Button size="sm" colorScheme="blue" onClick={() => { setPatient(null); setQ(""); setForm({ kind: "internal", urgency: "routine" }); setFormErr(""); add.onOpen(); }}>+ New referral</Button></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Send a patient to another department or hospital, then follow the referral until the outcome is back. {counts.open != null && `${counts.open} open, ${counts.overdue} overdue.`}</Text>
      <HStack mb={3}><Select size="sm" maxW="170px" value={status} onChange={(e) => setStatus(e.target.value)}><option value="open">Open</option><option value="">All</option>{["requested", "accepted", "seen", "completed", "declined", "cancelled"].map((s) => <option key={s}>{s}</option>)}</Select>
        <Select size="sm" maxW="150px" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Any kind</option><option value="internal">Internal</option><option value="external">External</option></Select></HStack>
      {!rows ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Referred to</Th><Th>Urgency</Th><Th>Status</Th><Th>Waiting</Th></Tr></Thead>
        <Tbody>{rows.map((r) => <Tr key={r.referral_id} cursor="pointer" onClick={() => nav(`/referral-tracker/${r.referral_id}`)}><Td>{r.patient} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td><Td>{dest(r)} <Badge ml={1}>{r.kind}</Badge></Td><Td><Badge colorScheme={URG[r.urgency]}>{r.urgency}</Badge></Td>
          <Td><Badge colorScheme={COLOR[r.status]}>{r.status}</Badge> {r.overdue && <Badge colorScheme="red">overdue</Badge>}</Td><Td>{r.waitDays} days</Td></Tr>)}
          {!rows.length && <Tr><Td colSpan={5}><Text color="gray.500">No referrals.</Text></Td></Tr>}</Tbody></Table></Box>}
      <Modal isOpen={add.isOpen} onClose={add.onClose} size="lg" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>New referral</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          {!patient ? <><Input autoFocus placeholder="Search patient (name, number or phone)" value={q} onChange={(e) => setQ(e.target.value)} />{pts.map((p) => <Button key={p.patient_id} variant="outline" justifyContent="space-between" onClick={() => setPatient(p)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no}</Text></Button>)}</>
            : <><HStack justify="space-between"><Text fontWeight="600">{patient.first_name} {patient.last_name} <Text as="span" fontSize="xs" color="gray.500">{patient.umr_no}</Text></Text><Button size="xs" variant="link" onClick={() => setPatient(null)}>Change</Button></HStack>
              <HStack><FormControl><FormLabel>Where</FormLabel><Select value={form.kind} onChange={(e) => set("kind", e.target.value)}><option value="internal">Inside this hospital</option><option value="external">Another hospital or clinic</option></Select></FormControl><FormControl><FormLabel>Urgency</FormLabel><Select value={form.urgency} onChange={(e) => set("urgency", e.target.value)}><option>routine</option><option>urgent</option><option>emergency</option></Select></FormControl></HStack>
              {form.kind === "external" && <FormControl isRequired><FormLabel>Hospital or clinic</FormLabel><Input value={form.to_facility || ""} onChange={(e) => set("to_facility", e.target.value)} /></FormControl>}
              <HStack><FormControl><FormLabel>Department</FormLabel><Input value={form.to_department || ""} onChange={(e) => set("to_department", e.target.value)} placeholder="Cardiology" /></FormControl><FormControl><FormLabel>Doctor (optional)</FormLabel><Input value={form.to_doctor || ""} onChange={(e) => set("to_doctor", e.target.value)} /></FormControl></HStack>
              <FormControl isRequired><FormLabel>Reason</FormLabel><Input value={form.reason || ""} onChange={(e) => set("reason", e.target.value)} /></FormControl>
              <FormControl><FormLabel>Clinical summary for the letter</FormLabel><Textarea rows={4} value={form.clinical_summary || ""} onChange={(e) => set("clinical_summary", e.target.value)} placeholder="History, findings, tests done, treatment so far" /></FormControl></>}
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save} isDisabled={!patient}>Send referral</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
export default function ReferralTracker() { const { id } = useParams(); return id ? <Detail id={id} /> : <List />; }

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function printLetter(r) {
  const w = window.open("", "_blank"); if (!w) return;
  w.document.write(`<!doctype html><title>Referral letter</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.5;color:#111}h2{margin:0}hr{margin:16px 0}.m{color:#555;font-size:13px}</style>
  <h2>${esc(r.hospital_name)}</h2><div class="m">Referral letter, ${new Date(r.created_at).toLocaleDateString("en-IN")}</div><hr>
  <p><b>To:</b> ${esc(dest(r))}<br><b>Urgency:</b> ${esc(r.urgency)}</p>
  <p>Dear Colleague,</p><p>Please see <b>${esc(r.patient)}</b> (${esc(r.umr_no)}${r.age ? `, ${esc(r.age)} years` : ""}${r.gender ? `, ${esc(r.gender)}` : ""}${r.blood_group ? `, blood group ${esc(r.blood_group)}` : ""}).</p>
  <p><b>Reason for referral:</b> ${esc(r.reason)}</p>${r.clinical_summary ? `<p><b>Clinical summary:</b><br>${esc(r.clinical_summary).replace(/\n/g, "<br>")}</p>` : ""}
  <p><b>Allergies:</b> ${esc(r.allergies || "none recorded")}</p><p>Thank you. Kindly send your findings and advice back to us.</p>
  <p style="margin-top:60px">${esc(r.referred_by_name || "")}<br><span class="m">Referring clinician, ${esc(r.hospital_name)}</span></p><script>window.onload=()=>window.print()<\/script>`);
  w.document.close();
}

function Detail({ id }) {
  const [r, setR] = useState(null), [err, setErr] = useState(""), [to, setTo] = useState(null), [note, setNote] = useState(""), [formErr, setFormErr] = useState(""), nav = useNavigate(), box = useDisclosure(), toast = useToast();
  const load = useCallback(() => api.get(`/referral-tracker/${id}`).then((x) => setR(x.data.data)).catch((e) => setErr(errText(e, "Could not load"))), [id]);
  useEffect(() => { load(); }, [load]);
  const go = (s) => { setTo(s); setNote(""); setFormErr(""); box.onOpen(); };
  const save = async () => { try { await api.patch(`/referral-tracker/${id}/status`, { status: to, note }); box.onClose(); toast({ status: "success", title: "Updated" }); load(); } catch (e) { setFormErr(errText(e, "Could not update")); } };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!r) return <Box p={6}>Loading…</Box>;
  const needNote = ["declined", "cancelled", "completed"].includes(to);
  return (
    <Box p={6} maxW="860px"><Button size="xs" variant="link" onClick={() => nav("/referral-tracker")}>Back to referrals</Button>
      <HStack justify="space-between" flexWrap="wrap" mb={2}><Box><Heading size="md">{r.patient}</Heading><Text fontSize="sm" color="gray.600">{r.umr_no}{r.age ? ` · ${r.age} yrs` : ""}</Text></Box>
        <HStack><Badge fontSize="md" colorScheme={COLOR[r.status]}>{r.status}</Badge>{r.overdue && <Badge fontSize="md" colorScheme="red">overdue</Badge>}<Button size="sm" variant="outline" onClick={() => printLetter(r)}>Print letter</Button></HStack></HStack>
      <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={3}><Text><b>Referred to:</b> {dest(r)} <Badge>{r.kind}</Badge> <Badge colorScheme={URG[r.urgency]}>{r.urgency}</Badge></Text>
        <Text><b>Reason:</b> {r.reason}</Text>{r.clinical_summary && <Text whiteSpace="pre-wrap"><b>Summary:</b> {r.clinical_summary}</Text>}{r.outcome && <Alert status="success" mt={2} borderRadius="md"><AlertIcon /><span><b>Outcome:</b> {r.outcome}</span></Alert>}</Box>
      {(NEXT[r.status] || []).length > 0 && <HStack mb={3} flexWrap="wrap">{NEXT[r.status].map((s) => <Button key={s} size="sm" colorScheme={s === "declined" || s === "cancelled" ? undefined : "blue"} variant={s === "declined" || s === "cancelled" ? "outline" : "solid"} onClick={() => go(s)}>{LABEL[s]}</Button>)}</HStack>}
      <Text fontWeight="600" mb={1}>History</Text>
      <VStack align="stretch" spacing={1}>{[...r.history].reverse().map((h, i) => <Box key={i} borderLeftWidth="3px" borderColor={`${COLOR[h.status]}.400`} pl={3} py={1}><Text><Badge colorScheme={COLOR[h.status]}>{h.status}</Badge> <Text as="span" fontSize="sm" color="gray.600">{h.by || "-"}, {when(h.at)}</Text></Text>{h.note && <Text fontSize="sm">{h.note}</Text>}</Box>)}</VStack>
      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{LABEL[to]}</ModalHeader><ModalCloseButton />
        <ModalBody>{formErr && <Alert status="error" borderRadius="md" mb={2}><AlertIcon />{formErr}</Alert>}<FormControl isRequired={needNote}><FormLabel>{to === "completed" ? "Outcome or advice received" : needNote ? "Reason" : "Note (optional)"}</FormLabel><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></FormControl></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Back</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
