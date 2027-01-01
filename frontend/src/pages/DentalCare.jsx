import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Slider, SliderTrack, SliderFilledTrack, SliderThumb, Spinner, Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Checkbox, SimpleGrid,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast, Menu, MenuButton, MenuList, MenuItem, Wrap } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";
import ToothChart from "../components/ToothChart";
import { ChairDay, ConsentModal, ImplantRegister, printQuote, printConsent, printRecord, RecordModal } from "./DentalExtras";
const Jaw3D = lazy(() => import("../components/Jaw3D")); // the 3D library loads only when the jaw is shown
const Tooth3D = lazy(() => import("../components/Tooth3D"));
const Procedure3D = lazy(() => import("../components/Procedure3D"));
const SHOWN = ["Root canal", "Implant", "Filling", "Crown", "Extraction"]; // the treatments that have a moving 3D explanation

const err = (e, f) => e.response?.data?.message || f;
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const COL = { healthy: "#fff", caries: "#fca5a5", filled: "#93c5fd", root_canal: "#fcd34d", crown: "#c4b5fd", bridge: "#c4b5fd", implant: "#86efac", fractured: "#fdba74", mobile: "#fdba74", impacted: "#e5e7eb", missing: "#d1d5db", extracted: "#d1d5db" };
const ST = { planned: ["Offered", "blue"], accepted: ["Accepted", "green"], declined: ["Declined", "gray"], done: ["Done", "purple"] };
const nice = (c) => String(c).replace("_", " ");
const TOOTH_WORK = ["Filling", "Root canal", "Crown", "Extraction", "Implant", "Bridge"], MOUTH_WORK = ["Scaling and polishing", "Whitening", "Orthodontic review"];
const FOUND = [["healthy", "Healthy"], ["caries", "Decay"], ["fractured", "Broken"], ["mobile", "Loose"], ["missing", "Missing"]];
// Dental: tooth chart (FDI numbers), treatment plan with costs, visit notes that complete plan items.
// `patient` opens the chart for that one person, for use inside the consultation
export default function DentalCare({ patient }) {
  const toast = useToast(), box = useDisclosure();
  const [q, setQ] = useState(""), [pts, setPts] = useState([]), [pat, setPat] = useState(patient || null), [d, setD] = useState(null), [opt, setOpt] = useState({ conditions: [], procedures: [] }), [milk, setMilk] = useState(false);
  const [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState(""), [sel, setSel] = useState([]);
  const { user } = useAuth() || {};
  const [flat, setFlat] = useState(() => localStorage.getItem("hx_dental_chart") !== "3d"), [tooth, setTooth] = useState(36), [apart, setApart] = useState(0), [gap, setGap] = useState(0.35), [arch, setArch] = useState("both"), [chewing, setChewing] = useState(false), [layer, setLayer] = useState("gums");
  const no3d = useCallback(() => setFlat(true), []);
  const no3dShow = useCallback(() => toast({ status: "warning", title: "This device cannot show 3D pictures" }), [toast]);
  const [view, setView] = useState("patient"), [consent, setConsent] = useState(null), [record, setRecord] = useState(null), [show, setShow] = useState("Root canal"), [todays, setTodays] = useState([]), [busy, setBusy] = useState(false);
  const loadOpt = useCallback(() => api.get("/dental/options").then((r) => setOpt(r.data)).catch(() => {}), []);
  useEffect(() => { loadOpt(); }, [loadOpt]);
  // today's patients: one tap instead of typing a name
  useEffect(() => { api.get("/dental/day", { params: { date: new Date().toLocaleDateString("en-CA") } }).then((r) => setTodays([...new Map([...r.data.data.appointments, ...(r.data.data.walkins || [])].map((a) => [a.patient_id, a])).values()])).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const load = useCallback(() => pat && api.get(`/dental/patient/${pat.patient_id}`).then((r) => setD(r.data.data)).catch(() => setD(null)), [pat]);
  useEffect(() => { load(); }, [load]);
  const open = (m, init = {}) => { setMode(m); setF(init); setE(""); box.onOpen(); };
  const go = async (fn, ok) => { try { await fn(); box.onClose(); toast({ status: "success", title: ok }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const setStatus = async (id, status) => { try { await api.put(`/dental/plan/${id}/status`, { status }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not change") }); } };
  const pid = pat?.patient_id, accepted = d?.plan.filter((p) => p.status === "accepted") || [];
  const recordDef = (procedure) => opt.records?.[procedure] || { steps: [], fields: [["notes", "Notes"]] };
  const patientName = pat ? `${pat.first_name} ${pat.last_name}` : "", today = () => new Date().toLocaleDateString("en-CA");
  const chosen = d?.plan.filter((p) => sel.includes(p.item_id)) || [], chosenCost = chosen.reduce((a, p) => a + Number(p.cost), 0);
  const act = async (fn, ok) => { try { await fn(); toast({ status: "success", title: ok }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not save") }); } };
  const save = () => {
    if (mode === "sitting") return go(() => api.post(`/dental/plan/${f.item_id}/sittings`, f), "Sitting recorded");
    if (mode === "implant") return go(() => api.post(`/dental/patient/${pid}/implants`, f), "Implant recorded");
    if (mode === "tooth") return go(() => api.put(`/dental/patient/${pid}/teeth`, f), "Chart updated");
    if (mode === "plan") return go(() => api.post(`/dental/patient/${pid}/plan`, f), "Added to the plan");
    return go(() => api.post(`/dental/patient/${pid}/visits`, { ...f, done_item_ids: f.ids || [] }), "Visit saved");
  };
  const choose = (p) => { setPat(p); setPts([]); setSel([]); setD(null); setQ(`${p.first_name} ${p.last_name}`); };
  // one tap: saved at once, with the price this clinic last charged
  const quick = async (fn, ok) => { if (busy) return; setBusy(true); await act(fn, ok); await loadOpt(); setBusy(false); };
  const add = (procedure, t) => quick(() => api.post(`/dental/patient/${pid}/plan`, { procedure, tooth: t ?? "", cost: opt.prices?.[procedure] ?? "" }), `${procedure} added${t ? ` to tooth ${t}` : ""}`);
  const doneToday = (p) => window.confirm(`Mark ${p.procedure}${p.tooth ? ` on tooth ${p.tooth}` : ""} as done today? This goes on the patient's record.`) && quick(() => api.post(`/dental/patient/${pid}/visits`, { done_item_ids: [p.item_id] }), "Marked done, chart updated");
  const bill = async (ids) => { try { const r = await api.post(`/dental/patient/${pid}/invoice`, { item_ids: ids }); setSel([]); toast({ status: "success", title: `Invoice ${r.data.data.invoice_number} made: ${inr(r.data.data.total)}` }); load(); } catch (x) { toast({ status: "error", title: err(x, "Could not make the invoice") }); } };
  const unbilled = d?.plan.filter((p) => p.status === "done" && !p.invoice_id && Number(p.cost) > 0) || [];
  // everything about the picked tooth, one tap each
  const toothPanel = () => {
    const now = d.teeth.find((t) => t.tooth === tooth), condition = now?.condition || "healthy", gone = ["missing", "extracted"].includes(condition);
    const implants = d.implants.filter((i) => i.tooth === tooth);
    return (
      <VStack align="stretch" spacing={3} bg="white" borderWidth="1px" borderRadius="md" p={3} fontSize="sm">
        <HStack justify="space-between"><Heading size="md">Tooth {tooth}</Heading><Select size="sm" w="90px" aria-label="Tooth number" value={tooth} onChange={(x) => { const n = Number(x.target.value); setTooth(n); setApart(0); if (arch !== "both") setArch(n < 30 ? "upper" : "lower"); }}>{(milk ? opt.milk : opt.permanent)?.map((n) => <option key={n} value={n}>{n}</option>)}</Select></HStack>
        <Box><Text fontWeight="600" mb={1}>What do you see?</Text><Wrap spacing={1}>{FOUND.map(([k, l]) => <Button key={k} size="sm" colorScheme="teal" variant={condition === k ? "solid" : "outline"} aria-pressed={condition === k} isDisabled={busy} onClick={() => quick(() => api.put(`/dental/patient/${pid}/teeth`, { tooth, condition: k }), `Tooth ${tooth}: ${l}`)}>{l}</Button>)}<Button size="sm" variant="ghost" onClick={() => open("tooth", { tooth, condition, note: now?.note || "" })}>Other / note</Button></Wrap>{!FOUND.some(([k]) => k === condition) && <Text mt={1} textTransform="capitalize">Now: {nice(condition)}</Text>}{now?.note && <Text color="gray.600">{now.note}</Text>}</Box>
        <Box><Text fontWeight="600" mb={1}>Treatment</Text><SimpleGrid columns={2} spacing={2}>{TOOTH_WORK.map((w) => <Button key={w} h="auto" py={2} variant="outline" colorScheme="teal" flexDirection="column" isDisabled={busy || (gone && !["Implant", "Bridge"].includes(w))} onClick={() => add(w, tooth)}><Text>{w}</Text><Text fontSize="xs" fontWeight="400">{opt.prices?.[w] ? inr(opt.prices[w]) : "set price after"}</Text></Button>)}</SimpleGrid></Box>
        {condition === "implant" && <HStack><Button size="xs" variant="outline" onClick={() => setApart(apart ? 0 : 1)}>{apart ? "Put implant together" : "Take implant apart"}</Button><Button size="xs" variant="outline" onClick={() => open("implant", { tooth, placed_on: new Date().toLocaleDateString("en-CA") })}>Lot and serial number</Button></HStack>}
        {implants.map((i) => <Box key={i.implant_id} borderTopWidth="1px" pt={2}><b>{[i.maker, i.model, i.size].filter(Boolean).join(", ") || "Implant"}</b><Text>Lot {i.lot_no || "not noted"}, serial {i.serial_no || "not noted"}</Text>{i.placed_on && <Text color="gray.600">Placed {i.placed_on}</Text>}<Button size="xs" variant="ghost" colorScheme="red" onClick={() => window.confirm("Remove this implant record?") && act(() => api.delete(`/dental/implants/${i.implant_id}`), "Record removed")}>Remove</Button></Box>)}
      </VStack>
    );
  };
  // each treatment shows one next step; the rest sits under More
  const planRow = (p) => {
    const sittings = d.sittings.filter((x) => x.item_id === p.item_id), last = sittings[sittings.length - 1];
    const open3d = () => { setShow(p.procedure); setView("show"); window.scrollTo(0, 0); };
    return (
      <HStack key={p.item_id} bg="white" borderWidth="1px" borderRadius="md" p={3} spacing={3} flexWrap="wrap" opacity={p.status === "declined" ? 0.6 : 1}>
        {["planned", "accepted", "done"].includes(p.status) && !p.invoice_id && Number(p.cost) > 0 ? <Checkbox aria-label={`Choose ${p.procedure}`} isChecked={sel.includes(p.item_id)} onChange={(x) => setSel(x.target.checked ? [...sel, p.item_id] : sel.filter((i) => i !== p.item_id))} /> : <Box w="16px" />}
        <Box flex="1" minW="180px"><Text fontWeight="700">{p.procedure} <Text as="span" fontWeight="400" color="gray.600">{p.tooth ? `tooth ${p.tooth}` : "whole mouth"}</Text></Text>
          <Text fontSize="xs" color="gray.600">{[p.done_on && `Done ${p.done_on}`, last && `Sitting ${sittings.length}${last.step ? `: ${last.step}` : ""}`, p.details?.canals && `Canals ${p.details.canals.map((c) => `${c.name}${c.length ? ` ${c.length} mm` : ""}`).join(", ")}`, p.note, d.consents.some((c) => c.item_id === p.item_id) && "Consent signed"].filter(Boolean).join(". ")}</Text></Box>
        {p.invoice_number ? <Text>{inr(p.cost)}</Text> : <HStack spacing={1}><Text>₹</Text><Input key={p.cost} size="sm" w="90px" inputMode="decimal" aria-label={`Price of ${p.procedure}`} defaultValue={Number(p.cost) || ""} placeholder="price" onKeyDown={(x) => x.key === "Enter" && x.target.blur()} onBlur={(x) => x.target.value !== "" && Number(x.target.value) !== Number(p.cost) && quick(() => api.put(`/dental/plan/${p.item_id}/cost`, { cost: x.target.value }), "Price saved")} /></HStack>}
        <Badge colorScheme={p.invoice_number ? (p.is_paid ? "green" : "orange") : ST[p.status][1]}>{p.invoice_number ? (p.is_paid ? "Paid" : "Billed") : ST[p.status][0]}</Badge>
        {p.status === "planned" && <Button size="sm" colorScheme="green" minW="130px" isDisabled={busy} onClick={() => setStatus(p.item_id, "accepted")}>Patient agrees</Button>}
        {p.status === "accepted" && <Button size="sm" colorScheme="teal" minW="130px" isDisabled={busy} onClick={() => doneToday(p)}>Done today</Button>}
        {p.status === "done" && <Button size="sm" variant="outline" colorScheme="teal" minW="130px" onClick={() => setRecord(p)}>{Object.keys(p.details || {}).length ? "Record" : "Add record"}</Button>}
        {p.status === "declined" && <Button size="sm" variant="outline" minW="130px" onClick={() => setStatus(p.item_id, "planned")}>Offer again</Button>}
        <Menu isLazy><MenuButton as={Button} size="sm" variant="ghost">More</MenuButton><MenuList>
          {["accepted", "done"].includes(p.status) && <MenuItem onClick={() => setRecord(p)}>Treatment record</MenuItem>}
          {p.status === "accepted" && <MenuItem onClick={() => open("sitting", { item_id: p.item_id, procedure: p.procedure, sitting_date: today(), step: "", note: "" })}>Add a sitting</MenuItem>}
          {["planned", "accepted"].includes(p.status) && <MenuItem onClick={() => setConsent(p)}>Take consent</MenuItem>}
          {SHOWN.includes(p.procedure) && <MenuItem onClick={open3d}>Show patient in 3D</MenuItem>}
          {["planned", "accepted"].includes(p.status) && <MenuItem onClick={() => setStatus(p.item_id, "declined")}>Patient declined</MenuItem>}
          {p.status === "planned" && <MenuItem color="red.500" onClick={() => quick(() => api.delete(`/dental/plan/${p.item_id}`), "Removed")}>Remove, added by mistake</MenuItem>}
        </MenuList></Menu>
      </HStack>
    );
  };
  return (
    <Box p={patient ? 0 : 6}>{!patient && <><Heading size="md" mb={1}>Dental</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Tooth chart, treatment plan with costs, and visit notes. Tooth numbers follow the FDI system (for example 36 is the lower left first molar).</Text>
      <HStack mb={4} flexWrap="wrap">{[["patient", "Patient record"], ["chairs", "Chair calendar"], ["implants", "Implant register"], ["show", "Explain to patient"]].map(([k, l]) => <Button flexShrink={0} key={k} size="sm" variant={view === k ? "solid" : "outline"} aria-pressed={view === k} onClick={() => setView(k)}>{l}</Button>)}</HStack></>}
      {patient && view !== "patient" && <Button size="sm" mb={3} onClick={() => setView("patient")}>Back to the chart</Button>}
      {view === "chairs" && <ChairDay />}
      {view === "show" && <Box maxW="900px"><Wrap mb={2}><Button size="sm" colorScheme="teal" variant={show === "problems" ? "solid" : "outline"} aria-pressed={show === "problems"} onClick={() => setShow("problems")}>What is wrong</Button>{SHOWN.map((k) => <Button key={k} size="sm" colorScheme="teal" variant={show === k ? "solid" : "outline"} aria-pressed={show === k} onClick={() => setShow(k)}>{k}</Button>)}</Wrap>
        <Suspense fallback={<HStack h="440px" justify="center"><Spinner /><Text>Loading the 3D view</Text></HStack>}>{show === "problems" ? <Tooth3D /> : <Procedure3D key={show} kind={show} onFail={no3dShow} />}</Suspense></Box>}
      {view === "implants" && <ImplantRegister onOpen={(p) => { setPat(p); setPts([]); setQ(`${p.first_name} ${p.last_name}`); setD(null); setTooth(p.tooth); setView("patient"); }} />}
      <Box display={view === "patient" ? "block" : "none"}>
      {!patient && <>
      <VStack align="stretch" spacing={2} maxW="560px" mb={4}><Input placeholder="Find the patient: type 3 letters of the name or phone" value={q} onChange={(x) => { setQ(x.target.value); setPat(null); setD(null); }} />
        {pts.length > 0 && !pat && <Box borderWidth="1px" borderRadius="md" bg="white">{pts.map((p) => <Box key={p.patient_id} px={3} py={2} cursor="pointer" _hover={{ bg: "gray.100" }} onClick={() => choose(p)}>{p.first_name} {p.last_name} <Text as="span" fontSize="xs" color="gray.500">{p.umr_no}</Text></Box>)}</Box>}</VStack>
      {todays.length > 0 && <Wrap mb={4} align="center"><Text fontSize="sm" fontWeight="600">Today:</Text>{todays.map((p) => <Button key={p.patient_id} size="sm" variant={pid === p.patient_id ? "solid" : "outline"} colorScheme="teal" onClick={() => choose(p)}>{p.first_name} {p.last_name}</Button>)}</Wrap>}</>}
      {d && <Box>
        <HStack mb={2} flexWrap="wrap"><Heading size="sm">Tooth chart</Heading>{[[false, "3D jaw"], [true, "Flat chart"]].map(([k, l]) => <Button key={l} size="xs" variant={flat === k ? "solid" : "outline"} aria-pressed={flat === k} onClick={() => { setFlat(k); localStorage.setItem("hx_dental_chart", k ? "flat" : "3d"); if (!k) setMilk(false); }}>{l}</Button>)}<Button size="xs" variant="outline" onClick={() => { setMilk(!milk); setFlat(true); setTooth(milk ? 36 : 75); }}>{milk ? "Show adult teeth" : "Show milk teeth"}</Button></HStack>
        <SimpleGrid templateColumns={{ base: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" }} spacing={3} mb={2} alignItems="start">
          {flat ? <Box bg="white" borderWidth="1px" borderRadius="md" p={2} minW={0}><ToothChart milk={milk} teeth={d.teeth} colours={COL} label={nice} selected={tooth} onPick={(t) => setTooth(t)} /><Text fontSize="xs" color="gray.500">Tap a tooth. The patient's right is on your left.</Text></Box>
            :
            <Box bg="white" borderWidth="1px" borderRadius="md" p={2} minW={0} overflow="hidden">
              <Suspense fallback={<HStack h="440px" justify="center"><Spinner /><Text>Loading the 3D jaw</Text></HStack>}><Jaw3D teeth={d.teeth} colours={COL} selected={tooth} apart={apart} mouthOpen={gap} arch={arch} chewing={chewing} layer={layer} onPick={(t) => { setTooth(t); setApart(0); }} onFail={no3d} /></Suspense>
              <HStack px={2} mt={2} mb={1} flexWrap="wrap">{[["both", "Both jaws"], ["upper", "Upper"], ["lower", "Lower"]].map(([k, l]) => <Button key={k} size="xs" variant={arch === k ? "solid" : "outline"} aria-pressed={arch === k} onClick={() => setArch(k)}>{l}</Button>)}{arch === "both" && <Button size="xs" variant={chewing ? "solid" : "outline"} aria-pressed={chewing} onClick={() => setChewing(!chewing)}>{chewing ? "Stop chewing" : "Show chewing"}</Button>}<Box w="1px" alignSelf="stretch" bg="gray.300" />{[["gums", "Gums"], ["bone", "Jaw bone"], ["roots", "Roots"]].map(([k, l]) => <Button key={k} size="xs" variant={layer === k ? "solid" : "outline"} aria-pressed={layer === k} onClick={() => setLayer(k)}>{l}</Button>)}</HStack>
              <HStack px={2} fontSize="xs" color="gray.600" display={arch === "both" ? "flex" : "none"}><Text flexShrink={0}>Open the mouth</Text><Slider aria-label="Open the mouth" value={gap} min={0} max={1} step={0.02} onChange={setGap}><SliderTrack><SliderFilledTrack /></SliderTrack><SliderThumb /></Slider></HStack>
              <Text px={2} fontSize="xs" color="gray.500">Drag to turn, scroll to zoom, tap a tooth. Choose Upper or Lower to see the tooth numbers. The patient's right is on your left. A typical adult mouth, not a scan of this patient. Anatomy: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), adapted.</Text>
            </Box>
          }
          {toothPanel()}
        </SimpleGrid>
        <Wrap mb={2} align="center"><Text fontSize="sm" fontWeight="600">Whole mouth:</Text>{MOUTH_WORK.map((w) => <Button key={w} size="sm" variant="outline" colorScheme="teal" isDisabled={busy} onClick={() => add(w)}>{w}{opt.prices?.[w] ? `, ${inr(opt.prices[w])}` : ""}</Button>)}</Wrap>
        <HStack spacing={2} flexWrap="wrap" mb={4}>{opt.conditions.map((c) => <HStack key={c} spacing={1}><Box w="12px" h="12px" borderWidth="1px" bg={COL[c]} /><Text fontSize="xs">{nice(c)}</Text></HStack>)}</HStack>

        <HStack justify="space-between" mb={2}><Heading size="sm">Treatments</Heading>{unbilled.length > 0 && <Button size="sm" colorScheme="green" onClick={() => bill(unbilled.map((p) => p.item_id))}>Bill finished work: {inr(unbilled.reduce((a, p) => a + Number(p.cost), 0))}</Button>}</HStack>
        <VStack align="stretch" spacing={2} mb={2}>{d.plan.map(planRow)}{!d.plan.length && <Text color="gray.500">Tap a tooth, then tap a treatment. It appears here.</Text>}</VStack>
        {sel.length > 0 && <HStack mb={2} flexWrap="wrap">
          {chosen.every((p) => ["planned", "accepted"].includes(p.status)) && <Button size="sm" colorScheme="teal" onClick={() => act(async () => { await api.post(`/dental/patient/${pid}/quotes`, { item_ids: sel, valid_until: new Date(Date.now() + 30 * 864e5).toLocaleDateString("en-CA") }); setSel([]); }, "Quotation made. Print it below.")}>Make quotation ({inr(chosenCost)})</Button>}
          {chosen.every((p) => ["accepted", "done"].includes(p.status)) && <Button size="sm" colorScheme="green" onClick={() => bill(sel)}>Create invoice for {sel.length} selected ({inr(chosenCost)})</Button>}
        </HStack>}
        <Text fontSize="sm" mb={4}>To do (accepted): <b>{inr(d.totals.toDo)}</b>. Done: <b>{inr(d.totals.done)}</b>. Offered, waiting: {inr(d.totals.planned)}. Declined: {inr(d.totals.declined)}.</Text>

        {d.quotes.length > 0 && <Box mb={4}><Heading size="sm" mb={1}>Quotations</Heading>{d.quotes.map((qu) => <HStack key={qu.quote_id} bg="white" borderWidth="1px" borderRadius="md" p={2} mb={1} fontSize="sm" flexWrap="wrap"><Text flex="1">No. {qu.quote_id}, {qu.made_on}, {qu.items.length} procedure(s), <b>{inr(qu.total)}</b></Text>{qu.accepted_at ? <Badge colorScheme="green">Accepted</Badge> : <Button size="xs" colorScheme="green" onClick={() => act(() => api.post(`/dental/quotes/${qu.quote_id}/accept`), "Marked accepted")}>Patient accepts</Button>}<Button size="xs" variant="outline" onClick={() => printQuote(user?.hospital_name, patientName, qu) || toast({ status: "warning", title: "Allow pop-ups to print" })}>Print</Button></HStack>)}</Box>}
        {d.consents.length > 0 && <Box mb={4}><Heading size="sm" mb={1}>Signed consents</Heading>{d.consents.map((c) => <HStack key={c.consent_id} bg="white" borderWidth="1px" borderRadius="md" p={2} mb={1} fontSize="sm"><Text flex="1">{c.procedure || "General"}: signed by {c.signed_name} ({c.relation}) on {new Date(c.created_at).toLocaleDateString("en-IN")}</Text><Button size="xs" variant="outline" onClick={() => printConsent(user?.hospital_name, patientName, c) || toast({ status: "warning", title: "Allow pop-ups to print" })}>Print</Button></HStack>)}</Box>}

        <HStack justify="space-between" mb={1}><Heading size="sm">Visits</Heading><Button size="xs" colorScheme="teal" onClick={() => open("visit", { visit_date: new Date().toISOString().slice(0, 10), ids: [] })}>Add visit note</Button></HStack>
        <VStack align="stretch">{d.visits.map((v) => <Box key={v.visit_id} bg="white" borderWidth="1px" borderRadius="md" p={3} fontSize="sm"><b>{v.visit_date}</b>{v.complaint && <Text>Complaint: {v.complaint}</Text>}{v.findings && <Text>Findings: {v.findings}</Text>}{v.procedure_notes && <Text>Done: {v.procedure_notes}</Text>}{v.next_visit_on && <Text color="teal.700">Next visit: {v.next_visit_on}</Text>}</Box>)}{!d.visits.length && <Text color="gray.500">No visits recorded.</Text>}</VStack>
      </Box>}
      </Box>
      {record && <RecordModal item={record} def={recordDef(record.procedure)} onClose={() => setRecord(null)} onSaved={() => { if (record.procedure === "Implant" && !d.implants.some((i) => i.tooth === record.tooth)) open("implant", { tooth: record.tooth, placed_on: new Date().toLocaleDateString("en-CA") }); setRecord(null); toast({ status: "success", title: "Record saved" }); load(); }} onPrint={() => printRecord(user?.hospital_name, patientName, record, recordDef(record.procedure), d.sittings.filter((x) => x.item_id === record.item_id)) || toast({ status: "warning", title: "Allow pop-ups to print" })} />}
      {consent && <ConsentModal patientId={pid} item={consent} patientName={patientName} onClose={() => setConsent(null)} onSaved={() => { setConsent(null); toast({ status: "success", title: "Consent saved" }); load(); }} />}

      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{{ implant: `Implant at tooth ${f.tooth}`, tooth: `Tooth ${f.tooth}`, plan: "Add a procedure", visit: "Visit note", sitting: "Record a sitting" }[mode]}</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        {mode === "tooth" && <><FormControl><FormLabel>Condition</FormLabel><Select value={f.condition} onChange={(x) => setF({ ...f, condition: x.target.value })}>{opt.conditions.map((c) => <option key={c} value={c}>{nice(c)}</option>)}</Select></FormControl><FormControl><FormLabel>Note (optional)</FormLabel><Input value={f.note ?? ""} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl></>}
        {mode === "implant" && <><SimpleGrid columns={2} spacing={3}>{[["maker", "Maker"], ["model", "Model"], ["size", "Size"], ["lot_no", "Lot number"], ["serial_no", "Serial number"]].map(([k, l]) => <FormControl key={k}><FormLabel>{l}</FormLabel><Input value={f[k] ?? ""} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></FormControl>)}<FormControl><FormLabel>Date placed</FormLabel><Input type="date" value={f.placed_on ?? ""} max={today()} onChange={(x) => setF({ ...f, placed_on: x.target.value })} /></FormControl></SimpleGrid><FormControl><FormLabel>Note (optional)</FormLabel><Input value={f.note ?? ""} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">Copy the lot or serial number from the label in the implant box.</Text></>}
        {mode === "plan" && <><FormControl><FormLabel>Procedure</FormLabel><Select value={f.procedure} onChange={(x) => setF({ ...f, procedure: x.target.value })}>{opt.procedures.map((p) => <option key={p.name}>{p.name}</option>)}</Select></FormControl>
          <HStack><FormControl><FormLabel>Tooth {opt.procedures.find((p) => p.name === f.procedure)?.wholeMouth ? "(not needed)" : ""}</FormLabel><Input value={f.tooth ?? ""} onChange={(x) => setF({ ...f, tooth: x.target.value })} placeholder="36" /></FormControl><FormControl><FormLabel>Cost</FormLabel><Input value={f.cost ?? ""} onChange={(x) => setF({ ...f, cost: x.target.value })} /></FormControl></HStack><FormControl><FormLabel>Note (optional)</FormLabel><Input value={f.note ?? ""} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl></>}
        {mode === "sitting" && <><FormControl><FormLabel>Day</FormLabel><Input type="date" value={f.sitting_date} max={today()} onChange={(x) => setF({ ...f, sitting_date: x.target.value })} /></FormControl>{recordDef(f.procedure).steps.length > 0 && <FormControl><FormLabel>Stage</FormLabel><Select value={f.step} placeholder="Choose the stage" onChange={(x) => setF({ ...f, step: x.target.value })}>{recordDef(f.procedure).steps.map((t) => <option key={t}>{t}</option>)}</Select></FormControl>}<FormControl><FormLabel>What was done (optional)</FormLabel><Textarea rows={3} value={f.note} onChange={(x) => setF({ ...f, note: x.target.value })} /></FormControl><Text fontSize="xs" color="gray.500">When the procedure is finished, mark it done in a visit note.</Text></>}
        {mode === "visit" && <><FormControl><FormLabel>Date</FormLabel><Input type="date" value={f.visit_date} max={new Date().toISOString().slice(0, 10)} onChange={(x) => setF({ ...f, visit_date: x.target.value })} /></FormControl>
          <FormControl><FormLabel>Complaint</FormLabel><Input value={f.complaint ?? ""} onChange={(x) => setF({ ...f, complaint: x.target.value })} /></FormControl><FormControl><FormLabel>Findings</FormLabel><Textarea rows={2} value={f.findings ?? ""} onChange={(x) => setF({ ...f, findings: x.target.value })} /></FormControl>
          {accepted.length > 0 && <Box><Text fontSize="sm" mb={1}>Procedures done today (ticking updates the chart):</Text>{accepted.map((p) => <Checkbox key={p.item_id} display="flex" isChecked={(f.ids || []).includes(p.item_id)} onChange={(x) => setF({ ...f, ids: x.target.checked ? [...(f.ids || []), p.item_id] : f.ids.filter((i) => i !== p.item_id) })}>{p.procedure} {p.tooth ?? ""}</Checkbox>)}</Box>}
          <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.procedure_notes ?? ""} onChange={(x) => setF({ ...f, procedure_notes: x.target.value })} /></FormControl><FormControl><FormLabel>Next visit (optional)</FormLabel><Input type="date" value={f.next_visit_on ?? ""} onChange={(x) => setF({ ...f, next_visit_on: x.target.value })} /></FormControl></>}
      </VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="teal" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
