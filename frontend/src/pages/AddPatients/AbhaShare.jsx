import React, { useEffect, useState } from "react";
import { VStack, HStack, Input, Button, Text, Box, Alert, AlertIcon, Table, Thead, Tbody, Tr, Th, Td } from "@chakra-ui/react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../../utils/api";

// Scan and share: the clinic's facility ID, one QR code per counter, and today's check-ins that came from a scan.
export default function AbhaShare() {
  const [info, setInfo] = useState(null);
  const [hip, setHip] = useState("");
  const [counter, setCounter] = useState("OPD1");
  const [err, setErr] = useState("");
  const load = () => api.get("/abdm/share/info").then((r) => { setInfo(r.data); setHip(r.data.hipId); }).catch((e) => setErr(e?.response?.data?.message || "Could not load"));
  useEffect(() => { load(); }, []);
  const run = (p) => p.then(load).catch((e) => setErr(e?.response?.data?.message || "Could not save"));
  const okCounter = /^[A-Za-z0-9]{1,20}$/.test(counter);
  const link = info?.hipId && okCounter ? `${info.host}/share-profile?hip-id=${encodeURIComponent(info.hipId)}&counter-id=${encodeURIComponent(counter)}` : "";
  return (
    <VStack align="stretch" spacing="3">
      <Text fontSize="sm">Patients scan this code with their ABHA app. They are registered here by themselves and get a token number. Nobody types anything.</Text>
      <HStack>
        <Input aria-label="Facility ID" placeholder="Facility ID from the Health Facility Registry" value={hip} onChange={(e) => setHip(e.target.value)} />
        <Button onClick={() => run(api.put("/abdm/share/hip-id", { hipId: hip }))} isDisabled={hip === (info?.hipId || "")}>Save</Button>
      </HStack>
      <Input aria-label="Counter" placeholder="Counter name, like OPD1 (letters and numbers)" maxLength={20} value={counter} onChange={(e) => setCounter(e.target.value.replace(/[^A-Za-z0-9]/g, ""))} />
      {link ? (
        <VStack>
          <Box p="3" bg="white" borderRadius="md"><QRCodeSVG value={link} size={180} /></Box>
          <Text fontSize="xs" wordBreak="break-all">{link}</Text>
          <Text fontSize="xs" color="gray.600">Print one code per counter. Keep the counter name the same, a new name starts a new queue.</Text>
        </VStack>
      ) : <Alert status="info" fontSize="sm" borderRadius="md"><AlertIcon />Save the facility ID first to get the code.</Alert>}
      <Text fontWeight="700" fontSize="sm">Today's check-ins from scans</Text>
      {info?.queue?.length ? (
        <Table size="sm"><Thead><Tr><Th>Counter</Th><Th>Token</Th><Th>Patient</Th><Th /></Tr></Thead>
          <Tbody>{info.queue.map((q) => (
            <Tr key={q.queue_id}><Td>{q.counter_id}</Td><Td>{q.token_number}</Td><Td>{q.first_name} {q.last_name !== "-" && q.last_name} · {q.umr_no}</Td>
              <Td>{q.status === "open" ? <Button size="xs" onClick={() => run(api.post(`/abdm/share/queue/${q.queue_id}/close`))}>Done</Button> : "Done"}</Td></Tr>))}</Tbody></Table>
      ) : <Text fontSize="sm" color="gray.600">No scans yet today.</Text>}
      {err && <Alert status="error" fontSize="sm" borderRadius="md"><AlertIcon />{err}</Alert>}
    </VStack>
  );
}
