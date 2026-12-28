import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const METHOD = { phone: "Phone", in_person: "In person", message: "Message", other: "Other" };

// Critical radiology findings: stay open until someone records which doctor was told, how, and when.
export default function RadiologyAlerts() {
  const [rows, setRows] = useState(null), [counts, setCounts] = useState({}), [all, setAll] = useState(false), [cur, setCur] = useState(null), [f, setF] = useState({ method: "phone" }), [err, setErr] = useState("");
  const box = useDisclosure(), toast = useToast();
  const load = useCallback(() => api.get("/radiology-flags/critical", { params: { status: all ? "all" : undefined } }).then((r) => { setRows(r.data.data); setCounts(r.data.counts); }).catch(() => setRows([])), [all]);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const save = async () => { try { await api.post(`/radiology-flags/critical/${cur.orderId}/inform`, f); box.onClose(); toast({ status: "success", title: "Recorded" }); load(); } catch (e) { setErr(e.response?.data?.message || "Could not save"); } };
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Radiology alerts</Heading><Button size="sm" variant="outline" onClick={() => setAll(!all)}>{all ? "Show open only" : "Show closed too"}</Button></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Critical findings the radiologist flagged when signing a report. An alert stays open until you record which doctor was told. {counts.open != null && `${counts.open} open, ${counts.overdue} not told within an hour.`}</Text>
      {!rows ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Study</Th><Th>Critical finding</Th><Th>Flagged</Th><Th>Told</Th><Th /></Tr></Thead>
        <Tbody>{rows.map((r) => <Tr key={r.orderId}><Td>{r.patient} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text>{r.orderedBy && <Text fontSize="xs" color="gray.500">Ordered by {r.orderedBy}</Text>}</Td><Td>{r.study}</Td><Td fontWeight="600" color="red.600">{r.finding}</Td>
          <Td>{when(r.flaggedAt)}{r.overdue && <Badge ml={1} colorScheme="red">over an hour</Badge>}</Td>
          <Td>{r.informedAt ? <>{r.informedTo}<Text fontSize="xs" color="gray.500">{METHOD[r.method]}, {when(r.informedAt)}, by {r.informedBy}</Text>{r.note && <Text fontSize="xs">{r.note}</Text>}</> : <Badge colorScheme="orange">not told yet</Badge>}</Td>
          <Td>{!r.informedAt && <Button size="xs" colorScheme="red" onClick={() => { setCur(r); setF({ method: "phone" }); setErr(""); box.onOpen(); }}>Record who was told</Button>}</Td></Tr>)}
          {!rows.length && <Tr><Td colSpan={6}><Text color="gray.500">No open critical findings.</Text></Td></Tr>}</Tbody></Table></Box>}
      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>Who was told?</ModalHeader><ModalCloseButton /><ModalBody>{cur && <VStack align="stretch" spacing={3}>
        {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
        <Text fontSize="sm">{cur.patient}: <b>{cur.finding}</b></Text>
        <FormControl isRequired><FormLabel>Doctor told (name and role)</FormLabel><Input value={f.informed_to || ""} onChange={(e) => setF({ ...f, informed_to: e.target.value })} /></FormControl>
        <FormControl><FormLabel>How</FormLabel><Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{Object.entries(METHOD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FormControl>
        <FormControl><FormLabel>Note (optional)</FormLabel><Textarea rows={2} value={f.note || ""} onChange={(e) => setF({ ...f, note: e.target.value })} /></FormControl></VStack>}</ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="red" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
