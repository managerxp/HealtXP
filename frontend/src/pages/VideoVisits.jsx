import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Tabs, TabList, Tab,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const err = (e, f) => e.response?.data?.message || f;
const STATUS = { scheduled: ["Scheduled", "blue"], completed: ["Completed", "green"], no_show: ["No-show", "orange"], cancelled: ["Cancelled", "gray"] };
const meds = (m) => (Array.isArray(m) ? m : []).map((x) => x.drug_name).filter(Boolean).join(", ") || "-";

// Video visits (a private Jitsi room per visit) and the doctor's queue of patient refill requests.
export default function VideoVisits() {
  const { user } = useAuth(), toast = useToast(), add = useDisclosure(), decide = useDisclosure();
  const [tab, setTab] = useState(0), [rows, setRows] = useState(null), [refills, setRefills] = useState(null), [docs, setDocs] = useState([]);
  const [q, setQ] = useState(""), [pts, setPts] = useState([]), [f, setF] = useState({}), [e, setE] = useState(""), [cur, setCur] = useState(null), [reason, setReason] = useState("");
  const load = useCallback(() => {
    api.get("/video-visits").then((r) => setRows(r.data.data)).catch(() => setRows([]));
    api.get("/video-visits/refills/list").then((r) => setRefills(r.data.data)).catch(() => setRefills([]));
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  useEffect(() => { api.get("/video-visits/doctors").then((r) => setDocs(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const book = async () => { try { await api.post("/video-visits", { ...f, scheduled_at: f.at ? new Date(f.at).toISOString() : "" }); add.onClose(); toast({ status: "success", title: "Video visit booked" }); load(); } catch (x) { setE(err(x, "Could not book")); } };
  const join = async (v) => { try { window.open((await api.post(`/video-visits/${v.visit_id}/join`)).data.link, "_blank", "noopener"); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not join") }); } };
  const mark = async (v, status) => { try { await api.put(`/video-visits/${v.visit_id}/status`, { status }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not save") }); } };
  const decideNow = async (decision) => { try { await api.post(`/video-visits/refills/${cur.request_id}/decide`, { decision, reason }); decide.onClose(); toast({ status: "success", title: decision === "approve" ? "Refill approved: new prescription made" : "Refill declined" }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const canDecide = /doctor|consultant|admin/i.test(user?.role || "");
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Video visits and refills</Heading><Button size="sm" colorScheme="blue" onClick={() => { setF({ doctor_id: /doctor|consultant/i.test(user?.role || "") ? user.id : "" }); setQ(""); setE(""); add.onOpen(); }}>Book a video visit</Button></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Each visit gets its own private room. The Join button works from 10 minutes before the visit. Patients join from their portal after agreeing to a video consultation.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Video visits</Tab><Tab>Refill requests {refills?.length ? <Badge ml={1} colorScheme="orange">{refills.length}</Badge> : null}</Tab></TabList></Tabs>
      {tab === 0 && (!rows ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Patient</Th><Th>Doctor</Th><Th>Status</Th><Th /></Tr></Thead><Tbody>
        {rows.map((v) => <Tr key={v.visit_id}><Td>{when(v.scheduled_at)}</Td><Td>{v.patient} <Text as="span" fontSize="xs" color="gray.500">{v.umr_no}</Text>{v.reason && <Text fontSize="xs" color="gray.500">{v.reason}</Text>}</Td><Td>Dr {v.doctor}</Td>
          <Td><Badge colorScheme={STATUS[v.status][1]}>{STATUS[v.status][0]}</Badge>{v.patient_joined_at && v.status === "scheduled" && <Badge ml={1} colorScheme="green">patient is in</Badge>}</Td>
          <Td>{v.status === "scheduled" && <HStack spacing={1}><Button size="xs" colorScheme="blue" isDisabled={v.window !== "open"} onClick={() => join(v)}>Join</Button><Button size="xs" variant="outline" onClick={() => mark(v, "completed")}>Done</Button><Button size="xs" variant="outline" onClick={() => mark(v, "no_show")}>No-show</Button><Button size="xs" variant="ghost" onClick={() => mark(v, "cancelled")}>Cancel</Button></HStack>}</Td></Tr>)}
        {!rows.length && <Tr><Td colSpan={5}><Text color="gray.500">No video visits yet.</Text></Td></Tr>}</Tbody></Table></Box>)}
      {tab === 1 && (!refills ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Asked</Th><Th>Patient</Th><Th>Medicines</Th><Th>Note</Th><Th /></Tr></Thead><Tbody>
        {refills.map((r) => <Tr key={r.request_id}><Td>{when(r.created_at)}</Td><Td>{r.patient} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td><Td>{meds(r.medicine)}</Td><Td>{r.note}</Td>
          <Td>{canDecide ? <Button size="xs" colorScheme="blue" onClick={() => { setCur(r); setReason(""); setE(""); decide.onOpen(); }}>Review</Button> : <Text fontSize="xs" color="gray.500">Doctor decides</Text>}</Td></Tr>)}
        {!refills.length && <Tr><Td colSpan={5}><Text color="gray.500">No refill requests waiting.</Text></Td></Tr>}</Tbody></Table></Box>)}

      <Modal isOpen={add.isOpen} onClose={add.onClose}><ModalOverlay /><ModalContent><ModalHeader>Book a video visit</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>
        {e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        <FormControl isRequired><FormLabel>Patient</FormLabel><Input placeholder="Type 3 letters of the name or phone" value={q} onChange={(x) => { setQ(x.target.value); setF({ ...f, patient_id: "" }); }} />
          {pts.length > 0 && !f.patient_id && <Box borderWidth="1px" borderRadius="md" mt={1} maxH="140px" overflowY="auto">{pts.map((p) => <Box key={p.patient_id} px={3} py={1} cursor="pointer" _hover={{ bg: "gray.100" }} onClick={() => { setF({ ...f, patient_id: p.patient_id }); setQ(`${p.first_name} ${p.last_name}`); setPts([]); }}>{p.first_name} {p.last_name} <Text as="span" fontSize="xs" color="gray.500">{p.umr_no}</Text></Box>)}</Box>}</FormControl>
        <FormControl isRequired><FormLabel>Doctor</FormLabel><Select placeholder="Choose" value={f.doctor_id || ""} onChange={(x) => setF({ ...f, doctor_id: x.target.value })}>{docs.map((d) => <option key={d.employee_id} value={d.employee_id}>Dr {d.name}</option>)}</Select></FormControl>
        <FormControl isRequired><FormLabel>Date and time</FormLabel><Input type="datetime-local" value={f.at || ""} onChange={(x) => setF({ ...f, at: x.target.value })} /></FormControl>
        <FormControl><FormLabel>Reason (optional)</FormLabel><Input value={f.reason || ""} onChange={(x) => setF({ ...f, reason: x.target.value })} /></FormControl></VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={book}>Book</Button></ModalFooter></ModalContent></Modal>

      <Modal isOpen={decide.isOpen} onClose={decide.onClose}><ModalOverlay /><ModalContent><ModalHeader>Refill request</ModalHeader><ModalCloseButton /><ModalBody>{cur && <VStack align="stretch" spacing={3}>
        {e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        <Text fontSize="sm"><b>{cur.patient}</b> asks to refill: {meds(cur.medicine)}{cur.note ? `. "${cur.note}"` : ""}</Text>
        <Text fontSize="xs" color="gray.500">Approving makes a new prescription with the same medicines. The patient sees it in the portal.</Text>
        <FormControl><FormLabel>Reason (needed only to decline)</FormLabel><Textarea rows={2} value={reason} onChange={(x) => setReason(x.target.value)} /></FormControl></VStack>}</ModalBody>
        <ModalFooter><Button variant="outline" colorScheme="red" mr={3} onClick={() => decideNow("decline")}>Decline</Button><Button colorScheme="green" onClick={() => decideNow("approve")}>Approve</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
