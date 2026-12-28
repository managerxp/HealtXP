import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, SimpleGrid, VStack, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const Pregnancy3D = lazy(() => import("../components/Pregnancy3D")); // the 3D code loads only when it is opened

const KIND = { visit: "Antenatal visit", scan: "Scan", vaccine: "Vaccine", delivery: "Delivery", postnatal: "Postnatal check", labour: "Labour reading" };
const day = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const today = () => nowLocal().slice(0, 10);

function Births() {
  const [rows, setRows] = useState(null), nav = useNavigate();
  useEffect(() => { api.get("/ob/births").then((r) => setRows(r.data.data)).catch(() => setRows([])); }, []);
  const download = async () => {
    const r = await api.get("/ob/births.csv", { responseType: "blob" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = "birth-register.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  if (!rows) return <Text>Loading…</Text>;
  return (
    <Box mt={6}><HStack justify="space-between" mb={1}><Text fontWeight="600">Birth register</Text><Button size="xs" variant="outline" onClick={download}>Download for Excel</Button></HStack>
      <Text fontSize="xs" color="gray.500" mb={2}>Filled from the delivery entries. The government birth certificate is registered separately.</Text>
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Born</Th><Th>Mother</Th><Th>Baby</Th><Th>How</Th></Tr></Thead>
        <Tbody>{rows.map(({ details: d, ...r }) => <Tr key={r.record_id} cursor="pointer" onClick={() => nav(`/pregnancy/${r.patient_id}`)}><Td whiteSpace="nowrap">{day(d.date)} {d.birth_time}</Td><Td>{r.first_name} {r.last_name} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td><Td>{d.baby_sex === "male" ? "Boy" : "Girl"}{d.baby_weight !== null ? `, ${d.baby_weight} kg` : ""}{d.outcome === "stillbirth" ? ", stillbirth" : ""}</Td><Td>{d.mode}</Td></Tr>)}
          {!rows.length && <Tr><Td colSpan={4}><Text color="gray.500">No births recorded yet.</Text></Td></Tr>}</Tbody></Table></Box></Box>
  );
}

// the labour chart: cervix opening against hours, with the alert line and the action line 4 hours after it
function Partograph({ points }) {
  const hours = Math.max(12, Math.ceil(points.at(-1).x)), X = (h) => 36 + (h / hours) * 560, Y = (cm) => 16 + ((10 - cm) / 6) * 210;
  return (
    <Box mb={4} borderWidth="1px" borderRadius="md" bg="white" p={3}><Text fontWeight="600" mb={1}>Partograph (labour chart)</Text>
      <svg viewBox="0 0 620 260" width="100%" style={{ maxWidth: 760 }} role="img" aria-label={`Cervix opening over time. Latest ${points.at(-1).cm} cm.`}>
        {[4, 5, 6, 7, 8, 9, 10].map((c) => <g key={c}><line x1={X(0)} x2={X(hours)} y1={Y(c)} y2={Y(c)} stroke="#e2e8f0" /><text x="28" y={Y(c) + 4} fontSize="11" textAnchor="end" fill="#4a5568">{c}</text></g>)}
        {Array.from({ length: hours + 1 }, (_, h) => <g key={h}><line x1={X(h)} x2={X(h)} y1={Y(10)} y2={Y(4)} stroke="#e2e8f0" /><text x={X(h)} y={Y(4) + 14} fontSize="11" textAnchor="middle" fill="#4a5568">{h}</text></g>)}
        <line x1={X(0)} y1={Y(4)} x2={X(6)} y2={Y(10)} stroke="#dd6b20" strokeWidth="2" /><text x={X(6) - 4} y={Y(10) - 4} fontSize="11" textAnchor="end" fill="#c05621">Alert line</text>
        <line x1={X(4)} y1={Y(4)} x2={X(10)} y2={Y(10)} stroke="#c53030" strokeWidth="2" /><text x={X(10) + 4} y={Y(10) - 4} fontSize="11" fill="#c53030">Action line</text>
        <polyline fill="none" stroke="#2b6cb0" strokeWidth="2" points={points.map((p) => `${X(p.x)},${Y(Math.max(4, p.cm))}`).join(" ")} />
        {points.map((p) => <circle key={p.at} cx={X(p.x)} cy={Y(Math.max(4, p.cm))} r="4" fill="#2b6cb0"><title>{`${when(p.at)}: ${p.cm} cm`}</title></circle>)}
        <text x={X(hours / 2)} y="256" fontSize="11" textAnchor="middle" fill="#4a5568">Hours (cervix opening in cm on the left)</text>
      </svg></Box>
  );
}

function Search() {
  const [q, setQ] = useState(""), [rows, setRows] = useState([]), [act, setAct] = useState([]), nav = useNavigate();
  useEffect(() => { api.get("/ob/active").then((r) => setAct(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setRows([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setRows(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  return (
    <Box p={6} maxW="760px"><Heading size="md" mb={1}>Pregnancy care</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Due date, antenatal visits, scans, vaccines, delivery and postnatal checks, with warnings for blood pressure, anaemia and other risks. Search by name, hospital number or phone.</Text>
      <Input autoFocus placeholder="Search patient" value={q} onChange={(e) => setQ(e.target.value)} mb={3} />
      <VStack align="stretch" mb={6}>{rows.map((p) => <Button key={p.patient_id} justifyContent="space-between" variant="outline" onClick={() => nav(`/pregnancy/${p.patient_id}`)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no} {p.phone_number}</Text></Button>)}
        {q.trim().length >= 3 && !rows.length && <Text color="gray.500">No patient found.</Text>}</VStack>
      <Text fontWeight="600" mb={1}>Pregnant now, soonest due first</Text>
      <Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Weeks</Th><Th>Due</Th><Th>Next visit</Th></Tr></Thead>
        <Tbody>{act.map((x) => <Tr key={x.pregnancy_id} cursor="pointer" onClick={() => nav(`/pregnancy/${x.patient_id}`)}><Td>{x.first_name} {x.last_name} <Text as="span" fontSize="xs" color="gray.500">{x.umr_no}</Text></Td><Td>{x.weeks}</Td><Td>{day(x.edd)}</Td><Td>{day(x.nextVisit)} {x.nextOverdue && <Badge colorScheme="red">overdue</Badge>}</Td></Tr>)}
          {!act.length && <Tr><Td colSpan={4}><Text color="gray.500">None.</Text></Td></Tr>}</Tbody></Table><Births /></Box>
  );
}
export default function PregnancyCare() { const { patientId } = useParams(); return patientId ? <Patient id={patientId} /> : <Search />; }

const num = (label, v, set, step) => <FormControl key={label}><FormLabel fontSize="sm" mb={0}>{label}</FormLabel><Input size="sm" type="number" step={step || "any"} value={v ?? ""} onChange={(e) => set(e.target.value)} /></FormControl>;

function Patient({ id }) {
  const [d, setD] = useState(null), [forms, setForms] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("visit"), [f, setF] = useState({}), [formErr, setFormErr] = useState("");
  const add = useDisclosure(), show = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback((pregnancy) => api.get(`/ob/patient/${id}`, { params: pregnancy ? { pregnancy } : {} }).then((r) => setD(r.data)).catch((e) => setErr(e.response?.data?.message || "Could not load this patient.")), [id]);
  useEffect(() => { load(); api.get("/ob/forms").then((r) => setForms(r.data)).catch(() => {}); }, [load]);
  const open = (k) => {
    setKind(k); setFormErr("");
    const det = k === "preg" ? { gravida: 1, para: 0, abortions: 0, living: 0 } : k === "visit" ? { presentation: "not assessed", urine_protein: "nil", movements: "normal" } : k === "vaccine" ? { vaccine: forms.vaccines[0] } : k === "delivery" ? { mode: forms.deliveryModes[0], date: today(), baby_sex: "female", outcome: "live birth" } : k === "labour" ? { liquor: forms.liquor[0] } : k === "postnatal" ? { breastfeeding: "yes", bleeding: "normal", wound: "not applicable" } : {};
    setF({ recordedAt: nowLocal(), details: det, notes: "" }); add.onOpen();
  };
  const set = (k, v) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));
  const save = async () => {
    try {
      if (kind === "preg") await api.post(`/ob/patient/${id}/pregnancy`, { ...f.details, notes: f.notes });
      else await api.post(`/ob/pregnancy/${d.current.pregnancy_id}/record`, { kind, details: f.details, notes: f.notes, recordedAt: new Date(f.recordedAt).toISOString() });
      add.onClose(); toast({ status: "success", title: "Saved" }); load(d?.current?.pregnancy_id);
    } catch (e) { setFormErr(e.response?.data?.message || "Could not save"); }
  };
  const del = async (r) => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/ob/record/${r.record_id}`); load(d.current.pregnancy_id); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  const close = async (status) => { if (!window.confirm(`Close this pregnancy as ${status}?`)) return; await api.patch(`/ob/pregnancy/${d.current.pregnancy_id}/close`, { status }); load(d.current.pregnancy_id); };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d || !forms) return <Box p={6}>Loading…</Box>;
  const { patient: p, current: c, summary: s, records, pregnancies } = d, active = c?.status === "active";
  const detail = (r) => { const x = r.details; return r.kind === "visit" ? `BP ${x.bp_sys}/${x.bp_dia}${x.weight !== null ? `, ${x.weight} kg` : ""}${x.fundal_height !== null ? `, fundus ${x.fundal_height} cm` : ""}${x.fhr !== null ? `, heart rate ${x.fhr}` : ""}${x.hb !== null ? `, Hb ${x.hb}` : ""}, urine protein ${x.urine_protein}, ${x.presentation}${x.oedema ? ", oedema" : ""}${x.movements === "reduced" ? ", movements reduced" : ""}`
    : r.kind === "scan" ? `${x.type}${x.ga_weeks !== null ? ` at ${x.ga_weeks} weeks` : ""}${x.efw !== null ? `, est. weight ${x.efw} g` : ""}${x.findings ? `: ${x.findings}` : ""}` : r.kind === "vaccine" ? x.vaccine
    : r.kind === "labour" ? [x.dilatation !== null && `cervix ${x.dilatation} cm`, x.descent !== null && `head ${x.descent}/5`, x.fhr !== null && `baby's heart ${x.fhr}`, x.contractions !== null && `${x.contractions} contractions in 10 min${x.duration !== null ? ` of ${x.duration} s` : ""}`, x.liquor, x.pulse !== null && `pulse ${x.pulse}`, x.bp_sys !== null && `BP ${x.bp_sys}/${x.bp_dia ?? "-"}`, x.temperature !== null && `${x.temperature} C`, x.drugs].filter(Boolean).join(", ")
    : r.kind === "delivery" ? `${x.outcome}, ${x.mode}, ${day(x.date)}, ${x.baby_sex}${x.baby_weight !== null ? `, ${x.baby_weight} kg` : ""}${x.apgar1 !== null ? `, Apgar ${x.apgar1}/${x.apgar5 ?? "-"}` : ""}${x.complications ? `. ${x.complications}` : ""}` : `BP ${x.bp_sys}/${x.bp_dia}, bleeding ${x.bleeding}, wound ${x.wound}, breastfeeding ${x.breastfeeding}`; };
  const Card = ({ t, v, sub }) => <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{t}</Text><Text fontSize="xl" fontWeight="700">{v}</Text>{sub && <Text fontSize="xs" color="gray.500">{sub}</Text>}</Box>;

  return (
    <Box p={6}>
      <HStack justify="space-between" mb={3} flexWrap="wrap"><Box><Button size="xs" variant="link" onClick={() => nav("/pregnancy")}>Back to search</Button><Heading size="md">{p.first_name} {p.last_name}</Heading><Text fontSize="sm" color="gray.600">{p.umr_no} {p.age ? `· ${p.age} yrs` : ""}</Text></Box>
        <HStack flexWrap="wrap"><Button size="sm" colorScheme="teal" variant="outline" onClick={show.onOpen}>Show baby in 3D</Button>{active ? [["visit", "Visit"], ["scan", "Scan"], ["vaccine", "Vaccine"], ["labour", "Labour reading"], ["delivery", "Delivery"]].map(([k, l]) => <Button key={k} size="sm" colorScheme="blue" variant={k === "visit" ? "solid" : "outline"} onClick={() => open(k)}>+ {l}</Button>) : c ? <Button size="sm" colorScheme="blue" variant="outline" onClick={() => open("postnatal")} isDisabled={c.status !== "delivered"}>+ Postnatal check</Button> : null}
          {!active && <Button size="sm" colorScheme="blue" onClick={() => open("preg")}>+ New pregnancy</Button>}</HStack></HStack>
      {!c && <Alert status="info" borderRadius="md"><AlertIcon />No pregnancy recorded for this patient yet. Use “New pregnancy”.</Alert>}
      {pregnancies.length > 1 && <Select size="sm" maxW="320px" mb={3} value={c.pregnancy_id} onChange={(e) => load(Number(e.target.value))}>{pregnancies.map((g) => <option key={g.pregnancy_id} value={g.pregnancy_id}>Last period {day(g.lmp)} ({g.status})</option>)}</Select>}
      {c && <>
        {s.flags.map((x) => <Alert key={x} status="warning" borderRadius="md" mb={2}><AlertIcon />{x}</Alert>)}
        <SimpleGrid columns={{ base: 2, md: 5 }} spacing={3} my={3}>
          <Card t="Weeks pregnant" v={active ? s.ga.text : c.status} sub={active ? `Trimester ${s.ga.trimester}` : `Last period ${day(c.lmp)}`} />
          <Card t="Due date" v={day(c.edd)} sub={`${c.edd_source === "scan" ? "from scan" : "from last period"}${active ? `, ${s.daysToEdd >= 0 ? `${s.daysToEdd} days left` : `${-s.daysToEdd} days over`}` : ""}`} />
          <Card t="Next visit" v={s.nextVisit ? day(s.nextVisit) : "-"} sub={s.nextOverdue ? "overdue" : `${s.visitCount} visits so far`} />
          <Card t="Td/TT doses" v={`${s.tdDoses} of 2`} sub={s.tdDoses < 2 ? "tetanus course incomplete" : "complete"} />
          <Card t="Weight gain" v={s.weightGain !== null ? `${s.weightGain} kg` : "-"} sub={`G${c.gravida} P${c.para} A${c.abortions} L${c.living}${c.blood_group ? `, ${c.blood_group}` : ""}`} />
        </SimpleGrid>
        {active && <HStack mb={3}><Button size="xs" variant="outline" onClick={() => close("miscarriage")}>Close as miscarriage</Button><Button size="xs" variant="outline" onClick={() => close("termination")}>Close as termination</Button><Button size="xs" variant="outline" onClick={() => close("transferred")}>Close as transferred</Button></HStack>}
        {s.partograph.length > 0 && <Partograph points={s.partograph} />}
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>By</Th><Th /></Tr></Thead>
          <Tbody>{records.map((r) => <Tr key={r.record_id}><Td whiteSpace="nowrap">{when(r.recorded_at)}</Td><Td>{KIND[r.kind]}</Td><Td maxW="520px">{detail(r)}{r.notes && <Text fontSize="xs" color="gray.500">{r.notes}</Text>}</Td><Td fontSize="xs">{r.recorded_by_name}</Td><Td><Button size="xs" variant="ghost" onClick={() => del(r)}>Remove</Button></Td></Tr>)}
            {!records.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}</Tbody></Table></Box></>}
      <Text fontSize="xs" color="gray.500" mt={2}>Due date uses the last period plus 280 days (a 28-day cycle): an early scan date is more accurate and can be entered instead. Warnings are prompts for the doctor, not diagnoses.</Text>

      <Modal isOpen={show.isOpen} onClose={show.onClose} size="2xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>The baby, week by week</ModalHeader><ModalCloseButton />
        <ModalBody pb={5}>{show.isOpen && <Suspense fallback={<Text>Loading the 3D view…</Text>}><Pregnancy3D start={active ? s.ga.weeks : undefined} /></Suspense>}</ModalBody></ModalContent></Modal>
      <Modal isOpen={add.isOpen} onClose={add.onClose} size="lg" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{kind === "preg" ? "New pregnancy" : KIND[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody>{f.details && <VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          {kind === "preg" && <>
            <HStack><FormControl isRequired><FormLabel>First day of last period</FormLabel><Input type="date" max={today()} value={f.details.lmp || ""} onChange={(e) => set("lmp", e.target.value)} /></FormControl><FormControl><FormLabel>Due date from scan (optional)</FormLabel><Input type="date" value={f.details.edd_override || ""} onChange={(e) => set("edd_override", e.target.value)} /></FormControl></HStack>
            <HStack>{[["gravida", "Pregnancies (incl. this)"], ["para", "Births"], ["abortions", "Miscarriages"], ["living", "Living children"]].map(([k, l]) => num(l, f.details[k], (v) => set(k, v), 1))}</HStack>
            <HStack><FormControl><FormLabel>Blood group</FormLabel><Select placeholder="-" value={f.details.blood_group || ""} onChange={(e) => set("blood_group", e.target.value)}>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((x) => <option key={x}>{x}</option>)}</Select></FormControl><Checkbox mt={6} isChecked={!!f.details.previous_csection} onChange={(e) => set("previous_csection", e.target.checked)}>Previous caesarean</Checkbox></HStack></>}
          {kind !== "preg" && <FormControl><FormLabel>When</FormLabel><Input type="datetime-local" max={nowLocal()} value={f.recordedAt || ""} onChange={(e) => setF({ ...f, recordedAt: e.target.value })} /></FormControl>}
          {kind === "visit" && <>
            <HStack>{num("BP top", f.details.bp_sys, (v) => set("bp_sys", v), 1)}{num("BP bottom", f.details.bp_dia, (v) => set("bp_dia", v), 1)}{num("Weight (kg)", f.details.weight, (v) => set("weight", v), 0.1)}</HStack>
            <HStack>{num("Fundal height (cm)", f.details.fundal_height, (v) => set("fundal_height", v), 0.5)}{num("Baby heart rate", f.details.fhr, (v) => set("fhr", v), 1)}{num("Haemoglobin (g/dL)", f.details.hb, (v) => set("hb", v), 0.1)}</HStack>
            <HStack><FormControl><FormLabel fontSize="sm" mb={0}>Baby's position</FormLabel><Select size="sm" value={f.details.presentation} onChange={(e) => set("presentation", e.target.value)}>{forms.presentation.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
              <FormControl><FormLabel fontSize="sm" mb={0}>Urine protein</FormLabel><Select size="sm" value={f.details.urine_protein} onChange={(e) => set("urine_protein", e.target.value)}>{forms.protein.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
              <FormControl><FormLabel fontSize="sm" mb={0}>Movements</FormLabel><Select size="sm" value={f.details.movements} onChange={(e) => set("movements", e.target.value)}><option>normal</option><option>reduced</option></Select></FormControl></HStack>
            <Checkbox isChecked={!!f.details.oedema} onChange={(e) => set("oedema", e.target.checked)}>Swelling of face or hands</Checkbox></>}
          {kind === "scan" && <>
            <FormControl isRequired><FormLabel>Scan</FormLabel><Input value={f.details.type || ""} onChange={(e) => set("type", e.target.value)} placeholder="Dating, anomaly, growth..." /></FormControl>
            <HStack>{num("Weeks on scan", f.details.ga_weeks, (v) => set("ga_weeks", v), 1)}{num("Est. baby weight (g)", f.details.efw, (v) => set("efw", v), 1)}{num("Fluid index (cm)", f.details.afi, (v) => set("afi", v), 0.1)}</HStack>
            <FormControl><FormLabel>Findings</FormLabel><Textarea rows={2} value={f.details.findings || ""} onChange={(e) => set("findings", e.target.value)} /></FormControl></>}
          {kind === "vaccine" && <HStack><FormControl><FormLabel>Vaccine</FormLabel><Select value={f.details.vaccine} onChange={(e) => set("vaccine", e.target.value)}>{forms.vaccines.map((x) => <option key={x}>{x}</option>)}</Select></FormControl><FormControl><FormLabel>Batch</FormLabel><Input value={f.details.batch || ""} onChange={(e) => set("batch", e.target.value)} /></FormControl></HStack>}
          {kind === "delivery" && <>
            <HStack><FormControl><FormLabel>How</FormLabel><Select value={f.details.mode} onChange={(e) => set("mode", e.target.value)}>{forms.deliveryModes.map((x) => <option key={x}>{x}</option>)}</Select></FormControl><FormControl><FormLabel>Date of birth</FormLabel><Input type="date" max={today()} value={f.details.date} onChange={(e) => set("date", e.target.value)} /></FormControl></HStack>
            <HStack><FormControl><FormLabel>Baby</FormLabel><Select value={f.details.baby_sex} onChange={(e) => set("baby_sex", e.target.value)}><option value="female">Girl</option><option value="male">Boy</option></Select></FormControl><FormControl><FormLabel>Outcome</FormLabel><Select value={f.details.outcome} onChange={(e) => set("outcome", e.target.value)}><option>live birth</option><option>stillbirth</option></Select></FormControl></HStack>
            <HStack>{num("Baby weight (kg)", f.details.baby_weight, (v) => set("baby_weight", v), 0.01)}{num("Apgar 1 min", f.details.apgar1, (v) => set("apgar1", v), 1)}{num("Apgar 5 min", f.details.apgar5, (v) => set("apgar5", v), 1)}{num("Blood loss (ml)", f.details.blood_loss, (v) => set("blood_loss", v), 10)}</HStack>
            <HStack><FormControl><FormLabel>Time of birth</FormLabel><Input type="time" value={f.details.birth_time || ""} onChange={(e) => set("birth_time", e.target.value)} /></FormControl><FormControl><FormLabel>Father's name</FormLabel><Input value={f.details.father_name || ""} onChange={(e) => set("father_name", e.target.value)} /></FormControl><FormControl><FormLabel>Conducted by</FormLabel><Input value={f.details.conducted_by || ""} onChange={(e) => set("conducted_by", e.target.value)} /></FormControl></HStack>
            <FormControl><FormLabel>Complications</FormLabel><Input value={f.details.complications || ""} onChange={(e) => set("complications", e.target.value)} /></FormControl></>}
          {kind === "labour" && <>
            <Text fontSize="xs" color="gray.500">Fill what you checked now. The chart starts at the first reading of 4 cm or more.</Text>
            <HStack align="end">{num("Cervix opening (cm)", f.details.dilatation, (v) => set("dilatation", v), 0.5)}{num("Head above brim (fifths)", f.details.descent, (v) => set("descent", v), 1)}{num("Baby heart rate", f.details.fhr, (v) => set("fhr", v), 1)}</HStack>
            <HStack align="end">{num("Contractions in 10 min", f.details.contractions, (v) => set("contractions", v), 1)}{num("Each lasts (seconds)", f.details.duration, (v) => set("duration", v), 5)}<FormControl><FormLabel fontSize="sm" mb={0}>Waters</FormLabel><Select size="sm" value={f.details.liquor} onChange={(e) => set("liquor", e.target.value)}>{forms.liquor.map((x) => <option key={x}>{x}</option>)}</Select></FormControl></HStack>
            <HStack align="end">{num("Mother's pulse", f.details.pulse, (v) => set("pulse", v), 1)}{num("BP top", f.details.bp_sys, (v) => set("bp_sys", v), 1)}{num("BP bottom", f.details.bp_dia, (v) => set("bp_dia", v), 1)}{num("Temperature (C)", f.details.temperature, (v) => set("temperature", v), 0.1)}</HStack>
            <FormControl><FormLabel>Medicines and drip given</FormLabel><Input value={f.details.drugs || ""} onChange={(e) => set("drugs", e.target.value)} /></FormControl></>}
          {kind === "postnatal" && <>
            <HStack>{num("BP top", f.details.bp_sys, (v) => set("bp_sys", v), 1)}{num("BP bottom", f.details.bp_dia, (v) => set("bp_dia", v), 1)}{num("Temperature (C)", f.details.temperature, (v) => set("temperature", v), 0.1)}</HStack>
            <HStack><FormControl><FormLabel fontSize="sm" mb={0}>Bleeding</FormLabel><Select size="sm" value={f.details.bleeding} onChange={(e) => set("bleeding", e.target.value)}><option>normal</option><option>heavy</option><option>none</option></Select></FormControl>
              <FormControl><FormLabel fontSize="sm" mb={0}>Wound</FormLabel><Select size="sm" value={f.details.wound} onChange={(e) => set("wound", e.target.value)}><option>not applicable</option><option>healthy</option><option>infected</option></Select></FormControl>
              <FormControl><FormLabel fontSize="sm" mb={0}>Breastfeeding</FormLabel><Select size="sm" value={f.details.breastfeeding} onChange={(e) => set("breastfeeding", e.target.value)}><option>yes</option><option>no</option></Select></FormControl></HStack></>}
          <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></FormControl>
        </VStack>}</ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
