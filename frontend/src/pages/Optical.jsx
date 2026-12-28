import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Tabs, TabList, Tab, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const err = (e, f) => e.response?.data?.message || f;
const ST = { ordered: ["Ordered", "blue"], at_lab: ["At lab", "purple"], ready: ["Ready", "green"], delivered: ["Delivered", "gray"], cancelled: ["Cancelled", "red"] };
const NEXT = { ordered: ["at_lab", "Send to lab"], at_lab: ["ready", "Mark ready"], ready: ["delivered", "Hand over"] };
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const sg = (v) => (v === null || v === undefined ? "-" : (v > 0 ? "+" : "") + Number(v).toFixed(2));

// Optical shop: spectacle prescriptions, frame stock, orders (job cards) and follow-ups.
export default function Optical() {
  const toast = useToast(), box = useDisclosure();
  const [tab, setTab] = useState(0), [orders, setOrders] = useState(null), [frames, setFrames] = useState([]), [fups, setFups] = useState([]);
  const [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState(""), [q, setQ] = useState(""), [pts, setPts] = useState([]), [rxs, setRxs] = useState([]);
  const load = useCallback(() => {
    api.get("/optical/orders").then((r) => setOrders(r.data.data)).catch(() => setOrders([]));
    api.get("/optical/frames").then((r) => setFrames(r.data.data)).catch(() => {});
    api.get("/optical/followups").then((r) => setFups(r.data.data)).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => { if (mode === "order" && f.patient_id) api.get(`/optical/patient/${f.patient_id}/prescriptions`).then((r) => setRxs(r.data.data)).catch(() => setRxs([])); }, [mode, f.patient_id]);
  const open = (m, init = {}) => { setMode(m); setF(init); setE(""); setQ(""); box.onOpen(); };
  const send = async (fn, ok) => { try { await fn(); box.onClose(); toast({ status: "success", title: ok }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const move = async (o, status, extra) => { try { await api.put(`/optical/orders/${o.order_id}/status`, { status, ...extra }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not change") }); } };
  const eye = (k) => ({ ...(f[k] || {}) }), setEye = (k, field, v) => setF({ ...f, [k]: { ...(f[k] || {}), [field]: v } });
  const picker = <FormControl isRequired><FormLabel>Patient</FormLabel><Input placeholder="Type 3 letters of the name or phone" value={q} onChange={(x) => { setQ(x.target.value); setF({ ...f, patient_id: "" }); }} />
    {pts.length > 0 && !f.patient_id && <Box borderWidth="1px" borderRadius="md" mt={1} maxH="140px" overflowY="auto">{pts.map((p) => <Box key={p.patient_id} px={3} py={1} cursor="pointer" _hover={{ bg: "gray.100" }} onClick={() => { setF({ ...f, patient_id: p.patient_id }); setQ(`${p.first_name} ${p.last_name}`); setPts([]); }}>{p.first_name} {p.last_name} <Text as="span" fontSize="xs" color="gray.500">{p.umr_no}</Text></Box>)}</Box>}</FormControl>;
  const eyeRow = (k, label) => <HStack key={k}><Text w="70px" fontSize="sm">{label}</Text>{[["sph", "Sphere"], ["cyl", "Cyl"], ["axis", "Axis"], ["add", "Add"]].map(([n, l]) => <Input key={n} size="sm" placeholder={l} aria-label={`${label} ${l}`} value={eye(k)[n] ?? ""} onChange={(x) => setEye(k, n, x.target.value)} />)}</HStack>;
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Optical shop</Heading>
      <HStack><Button size="sm" variant="outline" onClick={() => open("rx")}>New spectacle prescription</Button><Button size="sm" variant="outline" onClick={() => open("frame")}>Add frame stock</Button><Button size="sm" colorScheme="blue" onClick={() => open("order", { lens_type: "Single vision" })}>New order</Button></HStack></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Record the spectacle power, pick a frame from stock, and follow the order from lab to hand-over.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Open orders</Tab><Tab>Frames</Tab><Tab>Follow-ups {fups.length ? <Badge ml={1} colorScheme="orange">{fups.length}</Badge> : null}</Tab></TabList></Tabs>
      {tab === 0 && (!orders ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Job</Th><Th>Patient</Th><Th>Frame and lens</Th><Th isNumeric>Total</Th><Th isNumeric>Balance</Th><Th>Status</Th><Th /></Tr></Thead><Tbody>
        {orders.map((o) => <Tr key={o.order_id}><Td>#{o.order_id}</Td><Td>{o.patient} <Text as="span" fontSize="xs" color="gray.500">{o.umr_no}</Text></Td><Td>{[o.brand, o.model].filter(Boolean).join(" ") || "No frame"}<Text fontSize="xs" color="gray.500">{o.lens_type}</Text></Td><Td isNumeric>{inr(o.total)}</Td><Td isNumeric>{inr(o.balance)}</Td>
          <Td><Badge colorScheme={ST[o.status][1]}>{ST[o.status][0]}</Badge></Td>
          <Td><HStack spacing={1}>{NEXT[o.status] && <Button size="xs" colorScheme="blue" onClick={() => (o.status === "ready" && o.balance > 0 ? (window.confirm(`Collect the balance of ${inr(o.balance)} and hand over?`) && move(o, "delivered", { collect: true })) : move(o, NEXT[o.status][0]))}>{NEXT[o.status][1]}</Button>}<Button size="xs" variant="ghost" onClick={() => window.confirm("Cancel this order? The frame goes back to stock.") && move(o, "cancelled")}>Cancel</Button></HStack></Td></Tr>)}
        {!orders.length && <Tr><Td colSpan={7}><Text color="gray.500">No open orders.</Text></Td></Tr>}</Tbody></Table></Box>)}
      {tab === 1 && <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Code</Th><Th>Brand and model</Th><Th>Colour</Th><Th isNumeric>Price</Th><Th isNumeric>In stock</Th></Tr></Thead><Tbody>
        {frames.map((r) => <Tr key={r.frame_id}><Td>{r.sku}</Td><Td>{r.brand} {r.model}</Td><Td>{r.colour}</Td><Td isNumeric>{inr(r.price)}</Td><Td isNumeric><Badge colorScheme={r.qty ? "green" : "red"}>{r.qty}</Badge></Td></Tr>)}
        {!frames.length && <Tr><Td colSpan={5}><Text color="gray.500">No frames yet. Use Add frame stock.</Text></Td></Tr>}</Tbody></Table></Box>}
      {tab === 2 && <VStack align="stretch">{fups.map((x, i) => <Box key={i} bg="white" borderWidth="1px" borderRadius="md" p={3}><b>{x.patient}</b> <Text as="span" fontSize="xs" color="gray.500">{x.umr_no}</Text><Text fontSize="sm">{x.text}</Text></Box>)}{!fups.length && <Text color="gray.500">Nobody to call today. Ready spectacles not collected after 3 days, and patients whose spectacles are a year old, appear here.</Text>}</VStack>}

      <Modal isOpen={box.isOpen} onClose={box.onClose} size="lg"><ModalOverlay /><ModalContent><ModalHeader>{{ rx: "Spectacle prescription", frame: "Add frame stock", order: "New optical order" }[mode]}</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
          {mode === "rx" && <>{picker}{eyeRow("od", "Right eye")}{eyeRow("os", "Left eye")}<FormControl><FormLabel>Pupil distance (mm)</FormLabel><Input w="120px" value={f.pd ?? ""} onChange={(x) => setF({ ...f, pd: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">Powers go in steps of 0.25, for example -2.25. Axis is needed when there is a cylinder.</Text></>}
          {mode === "frame" && <><SimpleGrid columns={2} spacing={3}>{[["sku", "Code"], ["brand", "Brand"], ["model", "Model"], ["colour", "Colour"], ["price", "Price"], ["qty", "Quantity"]].map(([k, l]) => <FormControl key={k}><FormLabel>{l}</FormLabel><Input value={f[k] ?? ""} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></FormControl>)}</SimpleGrid><Text fontSize="xs" color="gray.500">Using an existing code adds to its stock.</Text></>}
          {mode === "order" && <>{picker}
            <FormControl><FormLabel>Prescription</FormLabel><Select placeholder="None" value={f.prescription_id || ""} onChange={(x) => setF({ ...f, prescription_id: x.target.value })}>{rxs.map((r) => <option key={r.rx_id} value={r.rx_id}>{r.issued_on}: R {sg(r.rx.od.sph)} / L {sg(r.rx.os.sph)}</option>)}</Select></FormControl>
            <FormControl><FormLabel>Frame</FormLabel><Select placeholder="No frame (patient's own)" value={f.frame_id || ""} onChange={(x) => setF({ ...f, frame_id: x.target.value })}>{frames.filter((r) => r.qty > 0).map((r) => <option key={r.frame_id} value={r.frame_id}>{r.brand} {r.model} {r.colour} - {inr(r.price)} ({r.qty} left)</option>)}</Select></FormControl>
            <SimpleGrid columns={3} spacing={3}><FormControl isRequired><FormLabel>Lens type</FormLabel><Input value={f.lens_type ?? ""} onChange={(x) => setF({ ...f, lens_type: x.target.value })} /></FormControl><FormControl><FormLabel>Lens price</FormLabel><Input value={f.lens_price ?? ""} onChange={(x) => setF({ ...f, lens_price: x.target.value })} /></FormControl><FormControl><FormLabel>Advance paid</FormLabel><Input value={f.advance ?? ""} onChange={(x) => setF({ ...f, advance: x.target.value })} /></FormControl></SimpleGrid></>}
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="blue" onClick={() => send(() => mode === "rx" ? api.post(`/optical/patient/${f.patient_id}/prescriptions`, { od: f.od, os: f.os, pd: f.pd }) : mode === "frame" ? api.post("/optical/frames", f) : api.post("/optical/orders", f), "Saved")}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
