import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const inr = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const METHOD = { SLM: "Straight-line", WDV: "Written-down value" };
const errText = (e, f) => e.response?.data?.message || f;

export default function AssetDepreciation() {
  const [asOf, setAsOf] = useState(today()), [d, setD] = useState(null), [one, setOne] = useState(null), [form, setForm] = useState({}), [err, setErr] = useState(""), [defs, setDefs] = useState(null);
  const box = useDisclosure(), toast = useToast();
  const load = useCallback(() => api.get("/depreciation/register", { params: { asOf } }).then((r) => setD(r.data)).catch((e) => setD({ error: errText(e, "Could not load") })), [asOf]);
  useEffect(() => { load(); }, [load]);
  const open = async (r) => {
    setErr(""); const x = (await api.get(`/depreciation/asset/${r.assetId}`, { params: { asOf } })).data.data;
    setOne(x); setForm({ method: x.terms.method || "", life_years: x.terms.life_years || "", salvage_pct: x.terms.salvage_pct ?? "", start_date: x.terms.start_date || "" }); box.onOpen();
  };
  const save = async () => {
    try { await api.put(`/depreciation/asset/${one.assetId}`, form.method ? { ...form, life_years: Number(form.life_years), salvage_pct: Number(form.salvage_pct), start_date: form.start_date || null } : { start_date: form.start_date || null }); box.onClose(); toast({ status: "success", title: "Saved" }); load(); }
    catch (e) { setErr(errText(e, "Could not save")); }
  };
  const saveDefs = async () => { try { await api.put("/depreciation/settings", { ...defs, life_years: Number(defs.life_years), salvage_pct: Number(defs.salvage_pct) }); setBox2(false); } catch (e) { setErr(errText(e, "Could not save")); } };
  const setBox2 = (v) => { if (v) { setErr(""); setDefs({ ...d.defaults }); box.onOpen(); } else { box.onClose(); toast({ status: "success", title: "Saved" }); load(); } };
  if (!d) return <Box p={6}>Loading…</Box>;
  if (d.error) return <Box p={6}><Alert status="error"><AlertIcon />{d.error}</Alert></Box>;
  const t = d.totals;
  return (
    <Box p={6}>
      <HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Asset depreciation</Heading>
        <HStack><FormControl display="flex" alignItems="center" w="auto"><FormLabel mb={0} fontSize="sm">As on</FormLabel><Input size="sm" type="date" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} /></FormControl>
          <Button size="sm" variant="outline" onClick={() => setBox2(true)}>Default rates</Button></HStack></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Hospital default: {METHOD[d.defaults.method]}, {d.defaults.life_years} years, {d.defaults.salvage_pct}% scrap value. Depreciation starts the month an asset is installed (or bought).</Text>
      <HStack spacing={6} mb={3} flexWrap="wrap">{[["Total cost", t.cost], ["Depreciation so far", t.accumulated], ["Book value", t.bookValue]].map(([l, v]) => <Box key={l} borderWidth="1px" borderRadius="md" p={3} bg="white" minW="170px"><Text fontSize="xs" color="gray.500">{l}</Text><Text fontWeight="700" fontSize="lg">₹ {inr(v)}</Text></Box>)}</HStack>
      {t.incomplete > 0 && <Alert status="warning" borderRadius="md" mb={3}><AlertIcon />{t.incomplete} asset(s) have no cost or no purchase or install date, so they are not counted. Fill these in on the asset record.</Alert>}
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Asset</Th><Th>Method</Th><Th isNumeric>Cost</Th><Th isNumeric>Depreciation</Th><Th isNumeric>Book value</Th><Th /></Tr></Thead>
        <Tbody>{d.data.map((r) => <Tr key={r.assetId} cursor="pointer" onClick={() => open(r)} opacity={r.status === "Active" ? 1 : 0.55}>
          <Td>{r.name} <Text as="span" fontSize="xs" color="gray.500">{r.code}</Text></Td>
          <Td>{r.missing ? <Badge colorScheme="orange">no {r.missing}</Badge> : <>{r.method} · {r.life_years} yrs {r.customTerms && <Badge>own terms</Badge>}</>}</Td>
          <Td isNumeric>{inr(r.cost)}</Td><Td isNumeric>{inr(r.accumulated)}</Td><Td isNumeric fontWeight="600">{inr(r.bookValue)}</Td>
          <Td>{r.status !== "Active" ? <Badge>{r.status}</Badge> : r.fullyDepreciated ? <Badge colorScheme="gray">fully depreciated</Badge> : null}</Td></Tr>)}
          {!d.data.length && <Tr><Td colSpan={6}><Text color="gray.500">No assets yet.</Text></Td></Tr>}</Tbody></Table></Box>
      <Modal isOpen={box.isOpen} onClose={box.onClose} size="xl" scrollBehavior="inside"><ModalOverlay /><ModalContent>
        {defs ? <><ModalHeader>Default rates</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>{err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
          <Terms f={defs} set={setDefs} /></VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={() => { setDefs(null); box.onClose(); }}>Cancel</Button><Button colorScheme="blue" onClick={async () => { await saveDefs(); setDefs(null); }}>Save</Button></ModalFooter></>
        : one && <><ModalHeader>{one.name} <Text as="span" fontSize="sm" color="gray.500">{one.code}</Text></ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>
          {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
          <Text fontSize="sm">Book value as on {asOf}: <b>₹ {inr(one.now.bookValue)}</b> after ₹ {inr(one.now.accumulated)} depreciation ({one.now.months} months).</Text>
          <Table size="sm"><Thead><Tr><Th>Year</Th><Th isNumeric>Opening</Th><Th isNumeric>Depreciation</Th><Th isNumeric>Closing</Th></Tr></Thead><Tbody>{one.schedule.map((s) => <Tr key={s.year}><Td>{s.year}</Td><Td isNumeric>{inr(s.opening)}</Td><Td isNumeric>{inr(s.charge)}</Td><Td isNumeric>{inr(s.closing)}</Td></Tr>)}</Tbody></Table>
          <Text fontWeight="600" fontSize="sm">This asset's own terms (leave method empty to use the hospital default)</Text>
          <Terms f={form} set={setForm} optional /><FormControl><FormLabel>Start date (optional)</FormLabel><Input type="date" value={form.start_date || ""} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></FormControl>
        </VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Close</Button><Button colorScheme="blue" onClick={save}>Save terms</Button></ModalFooter></>}
      </ModalContent></Modal>
    </Box>
  );
}

function Terms({ f, set, optional }) {
  return (<HStack align="end" flexWrap="wrap"><FormControl maxW="200px"><FormLabel>Method</FormLabel><Select value={f.method || ""} onChange={(e) => set({ ...f, method: e.target.value })}>{optional && <option value="">Hospital default</option>}<option value="SLM">Straight-line</option><option value="WDV">Written-down value</option></Select></FormControl>
    <FormControl maxW="140px"><FormLabel>Life (years)</FormLabel><Input type="number" value={f.life_years ?? ""} onChange={(e) => set({ ...f, life_years: e.target.value })} /></FormControl>
    <FormControl maxW="160px"><FormLabel>Scrap value %</FormLabel><Input type="number" value={f.salvage_pct ?? ""} onChange={(e) => set({ ...f, salvage_pct: e.target.value })} /></FormControl></HStack>);
}
