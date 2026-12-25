import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Text, Badge, FormControl, FormLabel, Alert, AlertIcon, useToast } from "@chakra-ui/react";
import { api } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const PRI = { normal: "Normal", priority: "Priority", emergency: "Emergency" };
const COLOR = { normal: "gray", priority: "orange", emergency: "red" };

// Staff side of the waiting-room TV: set priority, press Call (optionally to a counter) and the token shows on the TV with a chime.
export default function WaitingRoomControl() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]), [cfg, setCfg] = useState({ minutes: 10, counters: [] }), [busy, setBusy] = useState(""), [counter, setCounter] = useState(""), [edit, setEdit] = useState(null), [err, setErr] = useState("");
  const toast = useToast(), isAdmin = /admin/i.test(String(user?.role));
  const load = useCallback(() => api.get("/waiting-room/today").then((r) => { setRows(r.data.data); setCfg(r.data.settings); }).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  const fail = (e, f) => toast({ status: "error", title: e.response?.data?.message || f });
  const call = async (r) => {
    setBusy(r.visitId);
    try { await api.post("/waiting-room/call", { visitId: r.visitId, counter: counter || undefined }); toast({ status: "success", title: `Token ${r.token} is on the screen`, duration: 2000 }); load(); }
    catch (e) { fail(e, "Could not call"); }
    setBusy("");
  };
  const setPriority = async (r, priority) => {
    let reason = "";
    if (priority !== "normal") { reason = window.prompt("Reason (for example senior citizen, pregnant, in pain):", r.reason || "") || ""; if (!reason.trim()) return; }
    try { await api.post("/waiting-room/priority", { visitId: r.visitId, priority, reason }); load(); } catch (e) { fail(e, "Could not change priority"); }
  };
  const saveCfg = async () => {
    setErr("");
    try { await api.put("/waiting-room/settings", { minutes: Number(edit.minutes), counters: edit.counters.split(",").map((c) => c.trim()).filter(Boolean) }); setEdit(null); toast({ status: "success", title: "Saved" }); load(); }
    catch (e) { setErr(e.response?.data?.message || "Could not save"); }
  };
  const tv = `${window.location.origin}/waiting-room?h=${user?.hospital_id}`;
  return (
    <Box p={6}>
      <HStack justify="space-between" mb={4} flexWrap="wrap">
        <Heading size="md">Waiting room screen</Heading>
        <HStack>{isAdmin && <Button size="sm" variant="ghost" onClick={() => setEdit({ minutes: cfg.minutes, counters: cfg.counters.join(", ") })}>Settings</Button>}<Button as="a" href={tv} target="_blank" rel="noreferrer" colorScheme="blue" variant="outline">Open the TV screen</Button></HStack>
      </HStack>
      <Text color="gray.600" mb={3} fontSize="sm">Open the TV screen on the waiting-room television and press F11. Then press Call here for each patient: their token shows on the TV with a chime. Patients' names and priority reasons are never shown. Emergency and priority patients move to the front.</Text>
      {edit && <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={3}>
        {err && <Alert status="error" borderRadius="md" mb={2}><AlertIcon />{err}</Alert>}
        <HStack align="end" flexWrap="wrap"><FormControl maxW="200px"><FormLabel mb={1}>Minutes per patient</FormLabel><Input type="number" value={edit.minutes} onChange={(e) => setEdit({ ...edit, minutes: e.target.value })} /></FormControl>
          <FormControl flex="1" minW="220px"><FormLabel mb={1}>Counters or rooms (separate with commas)</FormLabel><Input value={edit.counters} placeholder="Room 1, Room 2, Counter A" onChange={(e) => setEdit({ ...edit, counters: e.target.value })} /></FormControl>
          <Button colorScheme="blue" onClick={saveCfg}>Save</Button><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button></HStack></Box>}
      {cfg.counters.length > 0 && <HStack mb={3}><Text fontSize="sm">Call to:</Text><Select size="sm" maxW="200px" value={counter} onChange={(e) => setCounter(e.target.value)}><option value="">Doctor or nurse (default)</option>{cfg.counters.map((c) => <option key={c}>{c}</option>)}</Select></HStack>}
      <Box overflowX="auto"><Table size="sm" bg="white" borderRadius="md">
        <Thead><Tr><Th>Token</Th><Th>Patient</Th><Th>Waiting for</Th><Th>Priority</Th><Th>Waited</Th><Th>Estimate</Th><Th /></Tr></Thead>
        <Tbody>
          {rows.map((r) => (
            <Tr key={r.visitId}>
              <Td fontWeight="700" fontSize="lg">{r.token}</Td>
              <Td>{r.patient}</Td>
              <Td>{r.stage === "nurse_queue" ? "Nurse (vitals)" : r.doctor || "Doctor"}</Td>
              <Td><Select size="xs" w="115px" value={r.priority} onChange={(e) => setPriority(r, e.target.value)} aria-label="Priority">{Object.entries(PRI).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>{r.reason && <Text fontSize="xs" color={`${COLOR[r.priority]}.600`}>{r.reason}</Text>}</Td>
              <Td>{r.waitedMinutes} min</Td>
              <Td>{r.calledAt ? <Badge colorScheme="green">{r.counter ? `called to ${r.counter}` : "called"}</Badge> : r.estimateMinutes ? `about ${r.estimateMinutes} min` : "next"}</Td>
              <Td isNumeric><Button size="sm" colorScheme="green" isLoading={busy === r.visitId} onClick={() => call(r)}>{r.calledAt ? "Call again" : "Call"}</Button></Td>
            </Tr>
          ))}
          {!rows.length && <Tr><Td colSpan={7}><Text color="gray.500">No one is waiting right now.</Text></Td></Tr>}
        </Tbody>
      </Table></Box>
    </Box>
  );
}
