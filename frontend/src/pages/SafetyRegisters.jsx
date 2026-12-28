import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Select, Input, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, Tabs, TabList, Tab, VStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

// Safety registers (NABH) and legal records: deaths, medico-legal cases, controlled drugs.
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// a paper copy of one death summary or medico-legal entry, to sign
function printEntry(kind, r, hospital) {
  const w = window.open("", "_blank");
  if (!w) return false;
  const rows = [[kind.whenLabel, when(r.happened_at)], ["Place", r.location], ...kind.fields.map((f) => [f.label, r.details?.[f.key]])]
    .filter(([, v]) => v !== undefined && v !== null && v !== "").map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  w.document.write(`<!doctype html><title>${esc(kind.label)} ${r.log_id}</title><style>body{font:13px system-ui,sans-serif;margin:28px}h1{font-size:18px;margin:0}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #999;padding:6px;text-align:left;vertical-align:top;white-space:pre-wrap}th{width:34%}.s{margin-top:48px;display:flex;justify-content:space-between}</style>
<h1>${esc(hospital)}</h1><p>${esc(kind.label)}. Entry ${r.log_id}. Recorded by ${esc(r.reported_by_name)} on ${esc(when(r.created_at))}.</p><table>${rows}</table>
${kind.key === "death" ? "<p>This is the hospital's summary. It is not the government death certificate.</p>" : ""}<div class="s"><span>Signature of doctor</span><span>Hospital seal</span></div>`);
  w.document.close();
  w.focus();
  w.print();
  return true;
}

export default function SafetyRegisters() {
  const { user } = useAuth();
  const isAdmin = String(user?.role || "").toLowerCase().split(",").map((r) => r.trim()).includes("admin");
  const [meta, setMeta] = useState(null), [tab, setTab] = useState(0), [rows, setRows] = useState([]), [sum, setSum] = useState(null), [status, setStatus] = useState("");
  const [form, setForm] = useState({}), [err, setErr] = useState(""), [closing, setClosing] = useState(null), [action, setAction] = useState("");
  const add = useDisclosure(), toast = useToast();
  const kind = meta?.kinds[tab];

  const load = useCallback(() => {
    if (!kind) return;
    api.get("/safety-logs", { params: { kind: kind.key, ...(status && { status }) } }).then((r) => setRows(r.data.data));
    api.get("/safety-logs/summary").then((r) => setSum(r.data));
  }, [kind, status]);
  useEffect(() => { api.get("/safety-logs/kinds").then((r) => setMeta(r.data)); }, []);
  useEffect(() => { load(); }, [load]);

  const open = () => { setForm({ happenedAt: nowLocal(), details: {} }); setErr(""); add.onOpen(); };
  const save = async () => {
    setErr("");
    try { await api.post("/safety-logs", { kind: kind.key, ...form, happenedAt: new Date(form.happenedAt).toISOString() }); add.onClose(); toast({ status: "success", title: "Entry saved" }); load(); }
    catch (e) { setErr(e.response?.data?.message || "Could not save"); }
  };
  const close = async () => { try { await api.put(`/safety-logs/${closing.log_id}/close`, { actionTaken: action }); setClosing(null); setAction(""); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not close" }); } };
  const exportCsv = async () => {
    const r = await api.get("/safety-logs/export.csv", { params: { kind: kind.key }, responseType: "blob" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = `${kind.key}-register.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  const setD = (k, v) => setForm((f) => ({ ...f, details: { ...f.details, [k]: v } }));
  if (!meta) return <Box p={6}>Loading…</Box>;
  const hh = kind.key === "hand_hygiene" && sum?.handHygiene?.[0];
  const openCount = sum?.byMonth.filter((x) => x.kind === kind.key).reduce((s, x) => s + x.open, 0) || 0;

  return (
    <Box p={6}>
      <Heading size="md" mb={1}>Safety and legal registers</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Records kept for NABH and the law. Entries cannot be changed or deleted; an admin closes each one with the action taken.</Text>
      <Tabs index={tab} onChange={setTab} variant="enclosed" size="sm" mb={3}><TabList flexWrap="wrap">{meta.kinds.map((k) => <Tab key={k.key} whiteSpace="nowrap">{k.label}</Tab>)}</TabList></Tabs>
      <HStack mb={3} flexWrap="wrap" spacing={3}>
        <Button colorScheme="blue" onClick={open}>{kind.auto ? "Add entry" : `Report ${kind.label.toLowerCase()}`}</Button>
        <Select w="170px" size="sm" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All entries</option><option value="open">Open only</option><option value="closed">Closed only</option></Select>
        <Button size="sm" variant="outline" onClick={exportCsv}>Download for Excel</Button>
        {openCount > 0 && <Badge colorScheme="orange">{openCount} open</Badge>}
        {hh && <Badge colorScheme={hh.percent >= 80 ? "green" : "red"} p={1}>Hand hygiene this month: {hh.percent}% ({hh.compliant} of {hh.observed})</Badge>}
      </HStack>
      <Box overflowX="auto"><Table size="sm" bg="white">
        <Thead><Tr><Th>No.</Th><Th>{kind.whenLabel ? "Date and time" : "When"}</Th><Th>Summary</Th>{kind.severity && <Th>How serious</Th>}<Th>Details</Th><Th>Status</Th><Th /></Tr></Thead>
        <Tbody>
          {rows.map((r) => (
            <Tr key={r.log_id}>
              <Td>{r.log_id}</Td><Td whiteSpace="nowrap">{when(r.happened_at)}{r.location && <Text fontSize="xs" color="gray.500">{r.location}</Text>}</Td><Td maxW="240px">{r.summary}</Td>
              {kind.severity && <Td>{r.severity}</Td>}
              <Td fontSize="xs" maxW="280px">{Object.entries(r.details || {}).map(([k, v]) => `${kind.fields.find((f) => f.key === k)?.label || k}: ${v}`).join("; ")}</Td>
              <Td>{r.status === "open" ? <Badge colorScheme="orange">Open</Badge> : <Box><Badge colorScheme="green">Closed</Badge><Text fontSize="xs" color="gray.500">{r.action_taken}</Text></Box>}</Td>
              <Td whiteSpace="nowrap">
                {kind.print && <Button size="xs" variant="outline" mr={2} onClick={() => printEntry(kind, r, user?.hospital_name || "") || toast({ status: "warning", title: "Allow pop-ups to print" })}>Print</Button>}
                {r.status === "open" && isAdmin && <Button size="xs" onClick={() => setClosing(r)}>Close</Button>}
              </Td>
            </Tr>
          ))}
          {!rows.length && <Tr><Td colSpan={7}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}
        </Tbody>
      </Table></Box>

      <Modal isOpen={add.isOpen} onClose={add.onClose} size="lg" scrollBehavior="inside">
        <ModalOverlay /><ModalContent><ModalHeader>{kind.label}</ModalHeader><ModalCloseButton />
          <ModalBody><VStack align="stretch" spacing={3}>
            {err && <Alert status="error" borderRadius="md"><AlertIcon />{err}</Alert>}
            <FormControl isRequired><FormLabel>{kind.whenLabel || "When did it happen"}</FormLabel><Input type="datetime-local" max={nowLocal()} value={form.happenedAt || ""} onChange={(e) => setForm({ ...form, happenedAt: e.target.value })} /></FormControl>
            <FormControl><FormLabel>Where (ward, room)</FormLabel><Input value={form.location || ""} onChange={(e) => setForm({ ...form, location: e.target.value })} /></FormControl>
            {!kind.auto && <FormControl isRequired><FormLabel>One-line summary</FormLabel><Input value={form.summary || ""} maxLength={300} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></FormControl>}
            {kind.severity && <FormControl isRequired><FormLabel>How serious was it</FormLabel><Select placeholder="Choose" value={form.severity || ""} onChange={(e) => setForm({ ...form, severity: e.target.value })}>{meta.severity.map((s) => <option key={s}>{s}</option>)}</Select></FormControl>}
            {kind.fields.filter((f) => !f.computed).map((f) => (
              <FormControl key={f.key} isRequired={f.required}><FormLabel>{f.label}</FormLabel>
                {f.type === "select" ? <Select placeholder="Choose" value={form.details?.[f.key] || ""} onChange={(e) => setD(f.key, e.target.value)}>{f.options.map((o) => <option key={o}>{o}</option>)}</Select>
                  : f.type === "textarea" ? <Textarea rows={3} value={form.details?.[f.key] || ""} onChange={(e) => setD(f.key, e.target.value)} />
                  : <Input type={f.type === "number" || f.type === "date" ? f.type : "text"} min={f.type === "number" ? 0 : undefined} list={f.key === "drug" ? "drugs-known" : undefined} value={form.details?.[f.key] ?? ""} onChange={(e) => setD(f.key, e.target.value)} />}
              </FormControl>
            ))}
            {kind.key === "controlled_drug" && <datalist id="drugs-known">{[...new Set(rows.map((r) => r.details?.drug))].map((d) => <option key={d} value={d} />)}</datalist>}
          </VStack></ModalBody>
          <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save entry</Button></ModalFooter>
        </ModalContent>
      </Modal>
      <Modal isOpen={!!closing} onClose={() => setClosing(null)}>
        <ModalOverlay /><ModalContent><ModalHeader>Close entry {closing?.log_id}</ModalHeader><ModalCloseButton />
          <ModalBody><FormControl isRequired><FormLabel>Action taken</FormLabel><Textarea rows={4} value={action} onChange={(e) => setAction(e.target.value)} placeholder="What was done to fix it or stop it happening again" /></FormControl></ModalBody>
          <ModalFooter><Button variant="ghost" mr={3} onClick={() => setClosing(null)}>Cancel</Button><Button colorScheme="green" isDisabled={!action.trim()} onClick={close}>Close entry</Button></ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
