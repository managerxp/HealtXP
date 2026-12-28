import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Tabs, TabList, Tab, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const err = (e, f) => e.response?.data?.message || f;
const ST = { prepared: ["Awaiting quality check", "orange"], released: ["Released", "green"], rejected: ["Rejected", "red"] };

// Ayurveda pharmacy: classical formulations, herb stock, preparation batches with quality checks.
export default function Ayurveda() {
  const toast = useToast(), box = useDisclosure();
  const [tab, setTab] = useState(0), [batches, setBatches] = useState(null), [herbs, setHerbs] = useState([]), [forms, setForms] = useState([]), [opt, setOpt] = useState({ kinds: [], qcChecks: [] });
  const [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState("");
  const load = useCallback(() => {
    api.get("/ayurveda/batches").then((r) => setBatches(r.data.data)).catch(() => setBatches([]));
    api.get("/ayurveda/herbs").then((r) => setHerbs(r.data.data)).catch(() => {});
    api.get("/ayurveda/formulations").then((r) => setForms(r.data.data)).catch(() => {});
  }, []);
  useEffect(() => { load(); api.get("/ayurveda/options").then((r) => setOpt(r.data)).catch(() => {}); }, [load]);
  const open = (m, init = {}) => { setMode(m); setF(init); setE(""); box.onOpen(); };
  const save = async () => {
    try {
      if (mode === "herb") await api.post("/ayurveda/herbs", f);
      else if (mode === "batch") await api.post("/ayurveda/batches", f);
      else if (mode === "qc") await api.put(`/ayurveda/batches/${f.batch_id}/qc`, { qc: f.qc || {}, output_qty: f.output_qty });
      else await api.post("/ayurveda/formulations", { ...f, ingredients: String(f.ing || "").split("\n").map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(.*?)[\s,:-]+([\d.]+)\s*\w*$/); return m ? { herb: m[1], qty: Number(m[2]) } : { herb: l, qty: 0 }; }) });
      box.onClose(); toast({ status: "success", title: "Saved" }); load();
    } catch (x) { setE(err(x, "Could not save")); }
  };
  const qc = f.qc || {};
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Ayurveda pharmacy</Heading>
      <HStack><Button size="sm" variant="outline" onClick={() => open("form", { kind: "churna" })}>New formulation</Button><Button size="sm" variant="outline" onClick={() => open("herb", { unit: "g" })}>Receive herbs</Button><Button size="sm" colorScheme="green" onClick={() => open("batch", { times: 1 })}>Prepare a batch</Button></HStack></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Keep your classical recipes, track raw herb stock, and record each batch from herbs to released medicine.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Batches</Tab><Tab>Herb stock {herbs.some((h) => h.low) ? <Badge ml={1} colorScheme="red">low</Badge> : null}</Tab><Tab>Formulations</Tab></TabList></Tabs>
      {tab === 0 && (!batches ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Batch</Th><Th>Formulation</Th><Th>Made</Th><Th>Status</Th><Th isNumeric>Output</Th><Th /></Tr></Thead><Tbody>
        {batches.map((b) => <Tr key={b.batch_id}><Td>{b.batch_no}</Td><Td>{b.formulation}</Td><Td>{Number(b.times)}x recipe</Td><Td><Badge colorScheme={ST[b.status][1]}>{ST[b.status][0]}</Badge></Td><Td isNumeric>{b.output_qty ?? "-"}</Td>
          <Td>{b.status === "prepared" && <Button size="xs" colorScheme="blue" onClick={() => open("qc", { batch_id: b.batch_id, qc: {} })}>Quality check</Button>}</Td></Tr>)}
        {!batches.length && <Tr><Td colSpan={6}><Text color="gray.500">No batches yet.</Text></Td></Tr>}</Tbody></Table></Box>)}
      {tab === 1 && <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Herb</Th><Th isNumeric>In stock</Th><Th isNumeric>Reorder at</Th></Tr></Thead><Tbody>
        {herbs.map((h) => <Tr key={h.herb_id}><Td>{h.name}</Td><Td isNumeric><Badge colorScheme={h.low ? "red" : "green"}>{Number(h.qty)} {h.unit}</Badge></Td><Td isNumeric>{Number(h.reorder_level)} {h.unit}</Td></Tr>)}
        {!herbs.length && <Tr><Td colSpan={3}><Text color="gray.500">No herbs yet. Use Receive herbs.</Text></Td></Tr>}</Tbody></Table></Box>}
      {tab === 2 && <VStack align="stretch">{forms.map((x) => <Box key={x.formulation_id} bg="white" borderWidth="1px" borderRadius="md" p={3}><b>{x.name}</b> <Badge>{x.kind}</Badge>{x.source && <Text fontSize="xs" color="gray.500">{x.source}</Text>}<Text fontSize="sm">{x.ingredients.map((i) => `${i.herb} ${i.qty}`).join(", ")}</Text></Box>)}{!forms.length && <Text color="gray.500">No formulations yet. Add your classical recipes with New formulation.</Text>}</VStack>}

      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{{ form: "New formulation", herb: "Receive herbs", batch: "Prepare a batch", qc: "Quality check" }[mode]}</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
          {mode === "form" && <><FormControl isRequired><FormLabel>Name</FormLabel><Input value={f.name ?? ""} onChange={(x) => setF({ ...f, name: x.target.value })} /></FormControl>
            <HStack><FormControl><FormLabel>Type</FormLabel><Select value={f.kind} onChange={(x) => setF({ ...f, kind: x.target.value })}>{opt.kinds.map((k) => <option key={k}>{k}</option>)}</Select></FormControl><FormControl><FormLabel>Classical source</FormLabel><Input value={f.source ?? ""} onChange={(x) => setF({ ...f, source: x.target.value })} /></FormControl></HStack>
            <FormControl isRequired><FormLabel>Ingredients, one per line</FormLabel><Textarea rows={4} placeholder={"Amalaki 100\nHaritaki 100"} value={f.ing ?? ""} onChange={(x) => setF({ ...f, ing: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">Quantities are for one run of the recipe, in the same unit as your herb stock.</Text></>}
          {mode === "herb" && <><FormControl isRequired><FormLabel>Herb</FormLabel><Input value={f.name ?? ""} onChange={(x) => setF({ ...f, name: x.target.value })} /></FormControl><HStack><FormControl><FormLabel>Quantity received</FormLabel><Input value={f.qty ?? ""} onChange={(x) => setF({ ...f, qty: x.target.value })} /></FormControl><FormControl><FormLabel>Unit</FormLabel><Input value={f.unit ?? ""} onChange={(x) => setF({ ...f, unit: x.target.value })} /></FormControl><FormControl><FormLabel>Reorder at</FormLabel><Input value={f.reorder_level ?? ""} onChange={(x) => setF({ ...f, reorder_level: x.target.value })} /></FormControl></HStack><Text fontSize="xs" color="gray.500">A herb already in stock gets the quantity added.</Text></>}
          {mode === "batch" && <><FormControl isRequired><FormLabel>Formulation</FormLabel><Select placeholder="Choose" value={f.formulation_id || ""} onChange={(x) => setF({ ...f, formulation_id: x.target.value })}>{forms.map((x) => <option key={x.formulation_id} value={x.formulation_id}>{x.name}</option>)}</Select></FormControl><FormControl><FormLabel>How many times the recipe</FormLabel><Input value={f.times ?? ""} onChange={(x) => setF({ ...f, times: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">The herbs are taken out of stock now.</Text></>}
          {mode === "qc" && <>{opt.qcChecks.map((c) => <HStack key={c} justify="space-between"><Text fontSize="sm">{c}</Text><Select size="sm" w="100px" placeholder="-" value={qc[c] === undefined ? "" : String(qc[c])} onChange={(x) => setF({ ...f, qc: { ...qc, [c]: x.target.value === "" ? undefined : x.target.value === "true" } })}><option value="true">Yes</option><option value="false">No</option></Select></HStack>)}
            <FormControl><FormLabel>Finished medicine obtained (needed to release)</FormLabel><Input value={f.output_qty ?? ""} onChange={(x) => setF({ ...f, output_qty: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">The batch is released only if every check is Yes. Otherwise it is rejected.</Text></>}
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="green" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
