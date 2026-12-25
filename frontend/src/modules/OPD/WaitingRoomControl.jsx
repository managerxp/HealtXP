import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Table, Thead, Tbody, Tr, Th, Td, Text, Badge, useToast } from "@chakra-ui/react";
import { api } from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

// Staff side of the waiting-room TV: press Call and the token appears on the screen with a chime.
export default function WaitingRoomControl() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]), [busy, setBusy] = useState("");
  const toast = useToast();
  const load = useCallback(() => api.get("/waiting-room/today").then((r) => setRows(r.data.data)).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  const call = async (r) => {
    setBusy(r.visitId);
    try { await api.post("/waiting-room/call", { visitId: r.visitId }); toast({ status: "success", title: `Token ${r.token} is on the screen`, duration: 2000 }); load(); }
    catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not call" }); }
    setBusy("");
  };
  const tv = `${window.location.origin}/waiting-room?h=${user?.hospital_id}`;
  return (
    <Box p={6}>
      <HStack justify="space-between" mb={4} flexWrap="wrap">
        <Heading size="md">Waiting room screen</Heading>
        <Button as="a" href={tv} target="_blank" rel="noreferrer" colorScheme="blue" variant="outline">Open the TV screen</Button>
      </HStack>
      <Text color="gray.600" mb={4} fontSize="sm">Open the TV screen on the waiting-room television and press F11. Then press Call here for each patient: their token shows on the TV with a chime. Patients' names are never shown.</Text>
      <Table size="sm" bg="white" borderRadius="md">
        <Thead><Tr><Th>Token</Th><Th>Patient</Th><Th>Waiting for</Th><Th /></Tr></Thead>
        <Tbody>
          {rows.map((r) => (
            <Tr key={r.visitId}>
              <Td fontWeight="700" fontSize="lg">{r.token}</Td>
              <Td>{r.patient}</Td>
              <Td>{r.stage === "nurse_queue" ? "Nurse (vitals)" : r.doctor || "Doctor"}</Td>
              <Td isNumeric>{r.calledAt && <Badge mr={2} colorScheme="green">called</Badge>}<Button size="sm" colorScheme="green" isLoading={busy === r.visitId} onClick={() => call(r)}>{r.calledAt ? "Call again" : "Call"}</Button></Td>
            </Tr>
          ))}
          {!rows.length && <Tr><Td colSpan={4}><Text color="gray.500">No one is waiting right now.</Text></Td></Tr>}
        </Tbody>
      </Table>
    </Box>
  );
}
