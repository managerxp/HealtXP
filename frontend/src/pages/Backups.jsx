import React, { useEffect, useState } from "react";
import { Box, Button, Heading, Text, Table, Thead, Tbody, Tr, Th, Td, Alert, AlertIcon, VStack, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

// Platform administrator only: database backups for the whole server.
const mb = (b) => `${(b / 1048576).toFixed(1)} MB`;
const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never");

export default function Backups() {
  const [d, setD] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const toast = useToast();
  const load = () => api.get("/backups").then((r) => { setD(r.data); setErr(""); }).catch((e) => setErr(e.response?.data?.message || "Could not load backups."));
  useEffect(() => { load(); }, []);
  const run = async () => {
    setBusy(true);
    try { await api.post("/backups/run"); toast({ status: "success", title: "Backup finished" }); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Backup failed", duration: 8000 }); }
    setBusy(false); load();
  };
  const download = async (name) => {
    const r = await api.get(`/backups/download/${name}`, { responseType: "blob" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = name; a.click(); URL.revokeObjectURL(a.href);
  };
  const old = d?.lastOk && Date.now() - new Date(d.lastOk) > 36 * 3600 * 1000;
  return (
    <Box p={6} maxW="860px">
      <Heading size="md" mb={2}>Backups</Heading>
      <Text color="gray.600" fontSize="sm" mb={4}>A backup is a copy of the whole database, every clinic on this server. Keep a copy somewhere else too (another computer or cloud storage): a backup on the same machine does not help if the machine is lost.</Text>
      {err && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{err}</Alert>}
      {d && <VStack align="stretch" spacing={3}>
        {d.lastError && <Alert status="error" borderRadius="md"><AlertIcon />Last backup failed ({when(d.lastErrorAt)}): {d.lastError}</Alert>}
        {(!d.lastOk || old) && !d.lastError && <Alert status="warning" borderRadius="md"><AlertIcon />{d.lastOk ? "No backup in the last day and a half." : "No backup has been made yet."}</Alert>}
        <Text fontSize="sm">Last good backup: <b>{when(d.lastOk)}</b>. Automatic nightly backup: <b>{d.auto ? `on, after ${d.hour}:00` : "off (it runs only on the live server)"}</b>. Kept for {d.keepDays} days.</Text>
        <Box><Button colorScheme="blue" onClick={run} isLoading={busy} loadingText="Backing up…">Back up now</Button></Box>
        <Table size="sm" bg="white" borderRadius="md">
          <Thead><Tr><Th>File</Th><Th>Made</Th><Th isNumeric>Size</Th><Th /></Tr></Thead>
          <Tbody>
            {d.items.map((b) => <Tr key={b.name}><Td fontFamily="mono" fontSize="xs">{b.name}</Td><Td>{when(b.at)}</Td><Td isNumeric>{mb(b.bytes)}</Td><Td isNumeric><Button size="xs" onClick={() => download(b.name)}>Download</Button></Td></Tr>)}
            {!d.items.length && <Tr><Td colSpan={4}><Text color="gray.500">No backups yet.</Text></Td></Tr>}
          </Tbody>
        </Table>
        <Text fontSize="xs" color="gray.500">To restore, ask your technician to run pg_restore on a new database with a downloaded file. Restoring is never done from this screen, so it cannot happen by accident.</Text>
      </VStack>}
    </Box>
  );
}
