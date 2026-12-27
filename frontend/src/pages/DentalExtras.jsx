// Dental: the chair calendar, consent signing, and printing a quotation or a signed consent.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Box, Button, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useToast, SimpleGrid } from "@chakra-ui/react";
import { api } from "../utils/api";

const msg = (e, f) => e.response?.data?.message || f;
const safe = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// opens a clean page and the print box (which also saves as PDF)
function print(title, body) {
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) return false;
  w.document.write(`<!doctype html><title>${safe(title)}</title><style>body{font:14px system-ui,sans-serif;margin:32px;color:#111}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}.r{text-align:right}p{white-space:pre-wrap}</style>${body}`);
  w.document.close(); w.focus(); w.print();
  return true;
}
export const printQuote = (clinic, patient, q) => print(`Quotation ${q.quote_id}`, `<h2>${safe(clinic)}</h2><h3>Treatment quotation ${q.quote_id}</h3>
  <div>${safe(patient)}<br>Date: ${safe(q.made_on)}${q.valid_until ? `<br>Prices held until: ${safe(q.valid_until)}` : ""}</div>
  <table><tr><th>Tooth</th><th>Procedure</th><th class="r">Price</th></tr>${q.items.map((i) => `<tr><td>${safe(i.tooth ?? "Whole mouth")}</td><td>${safe(i.procedure)}</td><td class="r">${safe(inr(i.cost))}</td></tr>`).join("")}
  <tr><th colspan="2">Total</th><th class="r">${safe(inr(q.total))}</th></tr></table>`);
export const printConsent = (clinic, patient, c) => print("Consent", `<h2>${safe(clinic)}</h2><h3>Consent${c.procedure ? `: ${safe(c.procedure)}` : ""}</h3><div>${safe(patient)}</div>
  <p>${safe(c.consent_text)}</p><img alt="Signature" width="320" src="${/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.signature) ? c.signature : ""}">
  <div>${safe(c.signed_name)} (${safe(c.relation)}), signed ${safe(new Date(c.created_at).toLocaleString("en-IN"))}</div>`);

const CANAL = [["name", "Canal"], ["ref", "Reference point"], ["length", "Length (mm)"], ["file", "Final file"], ["note", "Note"]];
export const printRecord = (clinic, patient, item, def, sittings) => print("Treatment record", `<h2>${safe(clinic)}</h2><h3>${safe(item.procedure)} record${item.tooth ? `, tooth ${item.tooth}` : ""}</h3><div>${safe(patient)}</div>
  ${def.fields.filter(([k]) => item.details?.[k]).map(([k, l]) => `<p><b>${safe(l)}:</b> ${safe(item.details[k])}</p>`).join("")}
  ${item.details?.canals?.length ? `<table border="1" cellpadding="6" style="border-collapse:collapse"><tr>${CANAL.map(([, l]) => `<th>${l}</th>`).join("")}</tr>${item.details.canals.map((c) => `<tr>${CANAL.map(([k]) => `<td>${safe(c[k])}</td>`).join("")}</tr>`).join("")}</table>` : ""}
  ${sittings.length ? `<h4>Sittings</h4><ol>${sittings.map((x) => `<li>${safe([x.sitting_date, x.step, x.note].filter(Boolean).join(", "))}</li>`).join("")}</ol>` : ""}`);

// what was done, in detail: the fields depend on the procedure (canals for a root canal)
// the usual canals of a permanent tooth, filled in to save typing; the dentist changes them as found
export const canalNames = (tooth) => {
  const q = Math.floor(tooth / 10), p = tooth % 10, upper = q === 1 || q === 2;
  if (p >= 6) return upper ? ["MB", "DB", "P"] : ["MB", "ML", "D"];
  return upper && p === 4 ? ["B", "P"] : ["Single"];
};
// what is usually the same from patient to patient
const USUAL = ["anaesthesia", "irrigation", "medicine", "filling", "material", "advice", "type", "stitches", "appliance", "lab", "graft"];
export function RecordModal({ item, def, onClose, onSaved, onPrint }) {
  const [f, setF] = useState(() => ({ ...item.details, canals: item.details?.canals?.length ? item.details.canals : def.canals && item.tooth ? canalNames(item.tooth).map((name) => ({ name })) : [{}] })), [e, setE] = useState("");
  const sameAsLast = async () => {
    try {
      const last = (await api.get("/dental/last-record", { params: { procedure: item.procedure, not: item.item_id } })).data.data;
      if (!last) return setE(`No earlier ${item.procedure.toLowerCase()} record to copy yet.`);
      setE(USUAL.some((k) => last[k]) ? "" : "The last record has no usual details to copy yet."); setF((now) => ({ ...now, ...Object.fromEntries(USUAL.filter((k) => last[k] && !now[k]).map((k) => [k, last[k]])) }));
    } catch (x) { setE(msg(x, "Could not copy")); }
  };
  const canal = (i, k, v) => setF({ ...f, canals: f.canals.map((c, n) => (n === i ? { ...c, [k]: v } : c)) });
  const save = async () => { try { await api.put(`/dental/plan/${item.item_id}/record`, f); onSaved(); } catch (x) { setE(msg(x, "Could not save")); } };
  return (
    <Modal isOpen onClose={onClose} size="3xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{item.procedure} record{item.tooth ? `, tooth ${item.tooth}` : ""}</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>
      {e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
      <Button size="sm" variant="outline" colorScheme="teal" alignSelf="flex-start" onClick={sameAsLast}>Same as last time</Button>
      {def.canals && <Box overflowX="auto"><Table size="sm"><Thead><Tr>{CANAL.map(([k, l]) => <Th key={k} px={1}>{l}</Th>)}</Tr></Thead><Tbody>{f.canals.map((c, i) => <Tr key={i}>{CANAL.map(([k, l]) => <Td key={k} px={1}><Input size="sm" minW={k === "note" || k === "ref" ? "130px" : "70px"} aria-label={`${l}, canal ${i + 1}`} inputMode={k === "length" ? "decimal" : undefined} value={c[k] ?? ""} onChange={(x) => canal(i, k, x.target.value)} /></Td>)}</Tr>)}</Tbody></Table>
        {f.canals.length < 8 && <Button size="xs" variant="outline" mt={2} onClick={() => setF({ ...f, canals: [...f.canals, {}] })}>Add a canal</Button>}</Box>}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>{def.fields.map(([k, l]) => <FormControl key={k}><FormLabel fontSize="sm">{l}</FormLabel><Input value={f[k] ?? ""} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></FormControl>)}</SimpleGrid>
    </VStack></ModalBody><ModalFooter>{item.details && <Button variant="outline" mr="auto" onClick={onPrint}>Print saved record</Button>}<Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button><Button colorScheme="teal" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
  );
}

export function ConsentModal({ patientId, item, patientName, onClose, onSaved }) {
  const [f, setF] = useState({ consent_text: "", signed_name: patientName, relation: "Patient" });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const pad = useRef(null), drawing = useRef(false), signed = useRef(false);
  useEffect(() => { api.get("/dental/consent-text", { params: { procedure: item.procedure } }).then((r) => r.data.data && setF((x) => ({ ...x, consent_text: x.consent_text || r.data.data }))).catch(() => {}); }, [item]);
  const at = (e) => { const r = pad.current.getBoundingClientRect(); return [(e.clientX - r.left) * (pad.current.width / r.width), (e.clientY - r.top) * (pad.current.height / r.height)]; };
  const down = (e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const c = pad.current.getContext("2d"); c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(...at(e)); };
  const move = (e) => { if (!drawing.current) return; const c = pad.current.getContext("2d"); c.lineTo(...at(e)); c.stroke(); signed.current = true; };
  const clear = () => { pad.current.getContext("2d").clearRect(0, 0, pad.current.width, pad.current.height); signed.current = false; };
  const save = async () => {
    if (!signed.current) return setError("Please sign in the box.");
    setBusy(true); setError("");
    try { await api.post(`/dental/patient/${patientId}/consents`, { ...f, item_id: item.item_id, signature: pad.current.toDataURL("image/png") }); onSaved(); }
    catch (e) { setError(msg(e, "Could not save")); setBusy(false); }
  };
  return (
    <Modal isOpen onClose={onClose} size="lg" closeOnOverlayClick={false}><ModalOverlay /><ModalContent><ModalHeader>Consent: {item.procedure} {item.tooth ?? ""}</ModalHeader><ModalCloseButton />
      <ModalBody><VStack align="stretch" spacing={3}>
        {error && <Alert status="error" borderRadius="md"><AlertIcon />{error}</Alert>}
        <FormControl><FormLabel>What the patient agrees to</FormLabel><Textarea rows={6} value={f.consent_text} onChange={(e) => setF({ ...f, consent_text: e.target.value })} placeholder="Write your clinic's consent wording for this procedure. It is offered again next time." /></FormControl>
        <HStack><FormControl><FormLabel>Name of the person signing</FormLabel><Input value={f.signed_name} onChange={(e) => setF({ ...f, signed_name: e.target.value })} /></FormControl>
          <FormControl maxW="160px"><FormLabel>They are the</FormLabel><Select value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })}>{["Patient", "Parent", "Guardian", "Relative"].map((r) => <option key={r}>{r}</option>)}</Select></FormControl></HStack>
        <Box><HStack justify="space-between"><Text fontWeight="medium">Signature</Text><Button size="xs" variant="ghost" onClick={clear}>Clear</Button></HStack>
          <canvas ref={pad} width={460} height={150} aria-label="Signature box" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} style={{ width: "100%", border: "1px dashed #9ca3af", borderRadius: 8, touchAction: "none", background: "#fff" }} /></Box>
        <Text fontSize="xs" color="gray.500">A signed consent cannot be edited or deleted.</Text>
      </VStack></ModalBody>
      <ModalFooter><Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button><Button colorScheme="teal" isLoading={busy} onClick={save}>Save signed consent</Button></ModalFooter>
    </ModalContent></Modal>
  );
}

export function ChairDay() {
  const toast = useToast();
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA")), [d, setD] = useState(null), [name, setName] = useState("");
  const load = useCallback(() => api.get("/dental/day", { params: { date } }).then((r) => setD(r.data.data)).catch((e) => toast({ status: "error", title: msg(e, "Could not load the day") })), [date, toast]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn) => { try { await fn(); } catch (e) { toast({ status: "error", title: msg(e, "Could not save") }); } load(); };
  const seat = (a, chair) => run(() => api.put(`/dental/appointments/${a.appointment_id}/chair`, { chair_id: chair || null }));
  const card = (a) => (
    <Box key={a.appointment_id} borderWidth="1px" borderRadius="md" p={2} bg="white" fontSize="sm">
      <b>{a.start ? `${a.start} to ${a.end}` : "No time"}</b><Text>{a.patient}</Text><Text color="gray.600" fontSize="xs">Dr {a.doctor}</Text>
      <Select size="xs" mt={1} aria-label={`Chair for ${a.patient}`} value={a.chair_id || ""} onChange={(e) => seat(a, e.target.value)}><option value="">No chair</option>{d.chairs.map((c) => <option key={c.chair_id} value={c.chair_id}>{c.name}</option>)}</Select>
    </Box>
  );
  if (!d) return <Text color="gray.500">Loading…</Text>;
  const unseated = d.appointments.filter((a) => !d.chairs.some((c) => c.chair_id === a.chair_id));
  return (
    <Box>
      <HStack mb={3} flexWrap="wrap"><Input type="date" w="180px" aria-label="Day" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <Input w="160px" placeholder="New chair name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button onClick={() => name.trim() && run(async () => { await api.post("/dental/chairs", { name }); setName(""); })}>Add chair</Button></HStack>
      {d.closed && <Alert status="warning" borderRadius="md" mb={3}><AlertIcon />On your holiday list: {d.closed}. Online booking is closed for this day.</Alert>}
      <Box overflowX="auto"><Table size="sm"><Thead><Tr><Th>Waiting for a chair</Th>{d.chairs.map((c) => <Th key={c.chair_id}>{c.name} <Button size="xs" variant="ghost" aria-label={`Remove ${c.name}`} onClick={() => window.confirm(`Remove ${c.name}?`) && run(() => api.delete(`/dental/chairs/${c.chair_id}`))}>Remove</Button></Th>)}</Tr></Thead>
        <Tbody><Tr verticalAlign="top"><Td minW="180px"><VStack align="stretch">{unseated.map(card)}{!unseated.length && <Text color="gray.500">Nobody</Text>}</VStack></Td>
          {d.chairs.map((c) => <Td key={c.chair_id} minW="180px"><VStack align="stretch">{d.appointments.filter((a) => a.chair_id === c.chair_id).map(card)}</VStack></Td>)}</Tr></Tbody></Table></Box>
      {!d.chairs.length && <Text color="gray.500" fontSize="sm" mt={2}>Add your chairs once, then give each appointment a chair.</Text>}
    </Box>
  );
}

// every implant recorded in this clinic; a recall is answered by typing the lot or serial number
export function ImplantRegister({ onOpen }) {
  const [q, setQ] = useState(""), [rows, setRows] = useState(null), [error, setError] = useState("");
  useEffect(() => {
    const t = setTimeout(() => api.get("/dental/implants", { params: { q } }).then((r) => { setRows(r.data.data); setError(""); }).catch((e) => setError(msg(e, "Could not load the register"))), 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Box>
      <Input maxW="560px" mb={3} bg="white" aria-label="Search implants" placeholder="Search by lot number, serial number, maker or model" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <Alert status="error" borderRadius="md" mb={2}><AlertIcon />{error}</Alert>}
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Phone</Th><Th>Tooth</Th><Th>Implant</Th><Th>Lot</Th><Th>Serial</Th><Th>Placed</Th></Tr></Thead><Tbody>
        {rows?.map((r) => <Tr key={r.implant_id}><Td><Button size="xs" variant="link" onClick={() => onOpen(r)}>{r.first_name} {r.last_name}</Button> <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td><Td>{r.phone_number}</Td><Td>{r.tooth}</Td><Td>{[r.maker, r.model, r.size].filter(Boolean).join(", ")}</Td><Td>{r.lot_no}</Td><Td>{r.serial_no}</Td><Td>{r.placed_on}</Td></Tr>)}
        {rows && !rows.length && <Tr><Td colSpan={7}><Text color="gray.500">{q ? "No implant matches that." : "No implants recorded yet. Choose a tooth on a patient's chart and press Record an implant."}</Text></Td></Tr>}
      </Tbody></Table></Box>
    </Box>
  );
}
