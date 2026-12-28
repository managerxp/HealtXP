import React, { useCallback, useEffect, useState } from "react";
import { Alert, AlertIcon, Badge, Box, Button, Code, Heading, HStack, Input, Table, Tbody, Td, Text, Th, Thead, Tr, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (x) => (x ? new Date(x).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never");
const base = `${(import.meta.env.VITE_API_URL || "").replace(/\/api\/?$/, "")}/fhir`;

// Admin screen: give another system (a lab, an insurer, a partner app) a key to read this hospital's records in FHIR format.
export default function FhirKeys() {
  const toast = useToast();
  const [rows, setRows] = useState([]), [name, setName] = useState(""), [fresh, setFresh] = useState(null), [e, setE] = useState("");
  const load = useCallback(() => api.get("/fhir-keys").then((r) => setRows(r.data.data)).catch((x) => setE(x.response?.data?.message || "Could not load keys")), []);
  useEffect(() => { load(); }, [load]);
  const make = async () => {
    try { const r = await api.post("/fhir-keys", { name }); setFresh(r.data.data.key); setName(""); setE(""); load(); }
    catch (x) { setE(x.response?.data?.message || "Could not create the key"); }
  };
  const revoke = async (id) => { try { await api.delete(`/fhir-keys/${id}`); toast({ status: "success", title: "Key revoked" }); load(); } catch (x) { setE(x.response?.data?.message || "Could not revoke"); } };
  return (
    <Box p={6} maxW="860px">
      <Heading size="md">Connect other systems</Heading>
      <Text fontSize="sm" color="gray.600" mb={4}>Give a lab, insurer or partner app a key. With it they can read this hospital's patients, visits, vitals, lab results, medicines and diagnoses in the standard FHIR format. They can only read, and only your hospital's data.</Text>
      {e && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{e}</Alert>}
      {fresh && <Alert status="success" borderRadius="md" mb={3} flexDirection="column" alignItems="flex-start"><Text fontWeight="600">Copy this key now. It will not be shown again.</Text><Code p={2} mt={1} wordBreak="break-all">{fresh}</Code></Alert>}
      <HStack mb={5}>
        <Input placeholder="Who is this key for? e.g. City Lab" value={name} onChange={(x) => setName(x.target.value)} maxW="360px" />
        <Button colorScheme="blue" onClick={make} isDisabled={name.trim().length < 2}>Create key</Button>
      </HStack>
      <Table size="sm"><Thead><Tr><Th>For</Th><Th>Key ends in</Th><Th>Made</Th><Th>Last used</Th><Th /></Tr></Thead>
        <Tbody>{rows.map((k) => (
          <Tr key={k.key_id}><Td>{k.name}</Td><Td><Code>…{k.key_hint}</Code></Td><Td>{when(k.created_at)}</Td><Td>{when(k.last_used_at)}</Td>
            <Td>{k.revoked_at ? <Badge>Revoked</Badge> : <Button size="xs" colorScheme="red" variant="outline" onClick={() => revoke(k.key_id)}>Revoke</Button>}</Td></Tr>))}
          {!rows.length && <Tr><Td colSpan={5}><Text color="gray.500">No keys yet.</Text></Td></Tr>}</Tbody></Table>
      <Text fontSize="sm" mt={5}>Address for the other system: <Code>{base}</Code>. Send the key as <Code>Authorization: Bearer your-key</Code>. The list of what is offered is at <Code>{base}/metadata</Code>.</Text>
    </Box>
  );
}
