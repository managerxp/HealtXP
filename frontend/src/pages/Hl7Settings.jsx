import React, { useCallback, useEffect, useState } from "react";
import { Alert, AlertIcon, Badge, Box, Button, Code, FormControl, FormHelperText, FormLabel, Heading, HStack, Input, Table, Tbody, Td, Text, Th, Thead, Tr, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (x) => new Date(x).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const COLOR = { sent: "green", filed: "green", failed: "red", refused: "orange" };

// Admin screen: the hospital's HL7 name, where to send patient / admission / lab-order messages, and what went in and out.
export default function Hl7Settings() {
  const toast = useToast();
  const [f, setF] = useState({ facility: "", out_host: "", out_port: "" }), [port, setPort] = useState(null), [log, setLog] = useState([]), [e, setE] = useState("");
  const load = useCallback(async () => {
    try {
      const s = await api.get("/hl7/settings"); setF({ facility: s.data.data.facility || "", out_host: s.data.data.out_host || "", out_port: s.data.data.out_port || "" }); setPort(s.data.listener_port);
      setLog((await api.get("/hl7/log")).data.data);
    } catch (x) { setE(x.response?.data?.message || "Could not load"); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { try { const r = await fn(); setE(""); toast({ status: "success", title: typeof ok === "function" ? ok(r) : ok }); load(); } catch (x) { setE(x.response?.data?.message || "Something went wrong"); } };
  const set = (k) => (x) => setF({ ...f, [k]: x.target.value });
  return (
    <Box p={6} maxW="900px">
      <Heading size="md">HL7 messages</Heading>
      <Text fontSize="sm" color="gray.600" mb={4}>HL7 is how lab machines and hospital systems talk to each other. HealthXP sends new patients, admissions, discharges and lab orders to the address below, and files lab results sent back to it.</Text>
      {e && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{e}</Alert>}
      <FormControl mb={3} maxW="360px"><FormLabel>Our name in HL7 (facility)</FormLabel><Input value={f.facility} onChange={set("facility")} placeholder="e.g. CITY_HOSPITAL" />
        <FormHelperText>The other system must put this name in the sending facility field (MSH-4) of every result it sends us.</FormHelperText></FormControl>
      <HStack mb={3} align="flex-end"><FormControl maxW="260px"><FormLabel>Send to: address</FormLabel><Input value={f.out_host} onChange={set("out_host")} placeholder="e.g. 192.168.1.50" /></FormControl>
        <FormControl maxW="120px"><FormLabel>Port</FormLabel><Input value={f.out_port} onChange={set("out_port")} placeholder="2575" /></FormControl></HStack>
      <Text fontSize="xs" color="gray.500" mb={3}>Leave the address empty to stop sending. Sending starts from the moment you first save an address; older records are not sent.</Text>
      <HStack mb={4}>
        <Button colorScheme="blue" onClick={() => run(() => api.put("/hl7/settings", f), "Saved")}>Save</Button>
        <Button variant="outline" onClick={() => run(() => api.post("/hl7/sync"), (r) => `Sent ${r.data.data.sent}, failed ${r.data.data.failed}`)} isDisabled={!f.out_host}>Send new records now</Button>
      </HStack>
      <Text fontSize="sm" mb={4}>{port ? <>Receiving lab results on port <Code>{port}</Code> of this server.</> : "Receiving is switched off on this server. The server owner turns it on by setting HL7_PORT."}</Text>
      <Heading size="sm" mb={2}>Latest messages</Heading>
      <Table size="sm"><Thead><Tr><Th>Time</Th><Th>Way</Th><Th>Type</Th><Th>Result</Th><Th>Detail</Th></Tr></Thead>
        <Tbody>{log.map((l) => <Tr key={l.log_id}><Td whiteSpace="nowrap">{when(l.created_at)}</Td><Td>{l.direction === "out" ? "Sent" : "Received"}</Td><Td>{l.message_type}</Td><Td><Badge colorScheme={COLOR[l.status]}>{l.status}</Badge></Td><Td>{l.detail}</Td></Tr>)}
          {!log.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing yet.</Text></Td></Tr>}</Tbody></Table>
    </Box>
  );
}
