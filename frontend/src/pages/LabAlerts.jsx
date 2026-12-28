import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, Tabs, TabList, TabPanels, Tab, TabPanel, VStack, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const errText = (e, fallback) => e.response?.data?.message || fallback;

function Critical() {
  const [rows, setRows] = useState(null), [who, setWho] = useState({}), [note, setNote] = useState({}), [all, setAll] = useState(false), toast = useToast();
  const load = useCallback(() => api.get("/lab-flags/critical", { params: { status: all ? "all" : "open" } }).then((r) => setRows(r.data.data)).catch((e) => toast({ status: "error", title: errText(e, "Could not load") })), [all, toast]);
  useEffect(() => { load(); }, [load]);
  const close = async (a) => { try { await api.post(`/lab-flags/critical/${a.alert_id}/acknowledge`, { informed_to: who[a.alert_id], note: note[a.alert_id] }); toast({ status: "success", title: "Closed" }); load(); } catch (e) { toast({ status: "error", title: errText(e, "Could not close") }); } };
  if (!rows) return <Text>Loading…</Text>;
  return (<Box><HStack mb={2} justify="space-between"><Text fontSize="sm" color="gray.600">A critical value must be phoned to the doctor or ward. Write who was told, then close it. Results from the last 30 days are checked.</Text><Button size="xs" variant="outline" onClick={() => setAll(!all)}>{all ? "Show open only" : "Show closed too"}</Button></HStack>
    <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Test</Th><Th>Value</Th><Th>Raised</Th><Th>Who was told</Th></Tr></Thead>
      <Tbody>{rows.map((a) => <Tr key={a.alert_id}><Td>{a.patient} <Text as="span" fontSize="xs" color="gray.500">{a.umr_no}</Text></Td><Td>{a.test_name}: {a.param}</Td>
        <Td><Badge colorScheme="red">{a.value} {a.unit} ({a.direction})</Badge></Td><Td whiteSpace="nowrap">{when(a.created_at)}</Td>
        <Td>{a.acknowledged_at ? <Text fontSize="sm">{a.informed_to}, closed by {a.acknowledged_by} {when(a.acknowledged_at)}{a.note ? `. ${a.note}` : ""}</Text>
          : <HStack><Input size="sm" placeholder="Name and role" value={who[a.alert_id] || ""} onChange={(e) => setWho({ ...who, [a.alert_id]: e.target.value })} /><Input size="sm" placeholder="Note (optional)" value={note[a.alert_id] || ""} onChange={(e) => setNote({ ...note, [a.alert_id]: e.target.value })} /><Button size="sm" colorScheme="blue" onClick={() => close(a)}>Close</Button></HStack>}</Td></Tr>)}
        {!rows.length && <Tr><Td colSpan={5}><Text color="gray.500">No critical values waiting.</Text></Td></Tr>}</Tbody></Table></Box></Box>);
}

function Review() {
  const [rows, setRows] = useState(null);
  useEffect(() => { api.get("/lab-flags/review").then((r) => setRows(r.data.data)).catch(() => setRows([])); }, []);
  if (!rows) return <Text>Loading…</Text>;
  return (<Box><Text fontSize="sm" color="gray.600" mb={2}>Results waiting to be interpreted, most urgent first. “Nothing unusual” means every value is inside its range, no critical value, no big change since last time and nothing left for a person to read. It is a hint: a person still interprets and signs.</Text>
    <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Test</Th><Th>Entered</Th><Th>Check</Th><Th>Why</Th></Tr></Thead>
      <Tbody>{rows.map((r) => <Tr key={r.result_id}><Td>{r.patient} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td><Td>{r.test_name}</Td><Td whiteSpace="nowrap">{when(r.at)}</Td>
        <Td>{r.critical.length ? <Badge colorScheme="red">critical</Badge> : r.autoValidatable ? <Badge colorScheme="green">nothing unusual</Badge> : <Badge colorScheme="orange">needs a look</Badge>}</Td>
        <Td fontSize="sm">{r.reasons.join("; ") || "-"}</Td></Tr>)}
        {!rows.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing waiting.</Text></Td></Tr>}</Tbody></Table></Box></Box>);
}

function Limits() {
  const [d, setD] = useState(null), [f, setF] = useState({ name: "", low: "", high: "", unit: "" }), toast = useToast();
  const load = useCallback(() => api.get("/lab-flags/limits").then((r) => setD(r.data)), []);
  useEffect(() => { load(); }, [load]);
  const act = async (fn, ok) => { try { await fn(); if (ok) toast({ status: "success", title: ok }); setF({ name: "", low: "", high: "", unit: "" }); load(); } catch (e) { toast({ status: "error", title: errText(e, "Not allowed. Only an admin can change limits.") }); } };
  if (!d) return <Text>Loading…</Text>;
  return (<Box><Alert status="info" borderRadius="md" mb={3}><AlertIcon />A critical limit applies when the parameter name matches the test form and the unit matches the reference range. Use the exact names from your lab tests. Your pathologist should approve every limit.</Alert>
    <HStack mb={3} align="end" flexWrap="wrap">
      {[["name", "Parameter name", "200px"], ["low", "Critical low", "110px"], ["high", "Critical high", "110px"], ["unit", "Unit", "100px"]].map(([k, l, w]) => <FormControl key={k} maxW={w}><FormLabel fontSize="sm" mb={0}>{l}</FormLabel><Input size="sm" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></FormControl>)}
      <Button size="sm" colorScheme="blue" onClick={() => act(() => api.post("/lab-flags/limits", f), "Saved")}>Save limit</Button>
      <Button size="sm" variant="outline" onClick={() => act(() => api.post("/lab-flags/limits/defaults"), "Common limits added")}>Add common adult limits</Button></HStack>
    <Table size="sm" bg="white"><Thead><Tr><Th>Parameter</Th><Th>Low</Th><Th>High</Th><Th>Unit</Th><Th /></Tr></Thead>
      <Tbody>{d.data.map((x) => <Tr key={x.limit_id}><Td>{x.name}</Td><Td>{x.low ?? "-"}</Td><Td>{x.high ?? "-"}</Td><Td>{x.unit || "-"}</Td><Td><Button size="xs" variant="ghost" onClick={() => act(() => api.delete(`/lab-flags/limits/${x.limit_id}`))}>Remove</Button></Td></Tr>)}
        {!d.data.length && <Tr><Td colSpan={5}><Text color="gray.500">No limits yet, so no value is marked critical. Add the common ones to start.</Text></Td></Tr>}</Tbody></Table></Box>);
}

export default function LabAlerts() {
  return (<Box p={6}><Heading size="md" mb={3}>Lab alerts</Heading>
    <Tabs variant="enclosed" isLazy><TabList><Tab>Critical values</Tab><Tab>Review queue</Tab><Tab>Critical limits</Tab></TabList>
      <TabPanels><TabPanel px={0}><Critical /></TabPanel><TabPanel px={0}><Review /></TabPanel><TabPanel px={0}><Limits /></TabPanel></TabPanels></Tabs></Box>);
}
