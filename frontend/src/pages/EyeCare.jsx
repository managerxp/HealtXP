import React, { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, SimpleGrid, VStack, Image,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { eyeCondition } from "../utils/explain";

const Eye3D = lazy(() => import("../components/Eye3D")); // the 3D code loads only when it is opened

const KIND = { acuity: "Vision and pressure", slitlamp: "Slit lamp and fundus", iol: "IOL calculation", plan: "Surgery plan", followup: "Follow-up" };
const label = (k) => k.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const today = () => new Date().toISOString().slice(0, 10);
const EYES = ["right", "left"];

function Search() {
  const [q, setQ] = useState(""), [rows, setRows] = useState([]), [fu, setFu] = useState([]), nav = useNavigate();
  useEffect(() => { api.get("/eye/followups").then((r) => setFu(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { if (q.trim().length < 3) return setRows([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setRows(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  return (
    <Box p={6} maxW="760px"><Heading size="md" mb={1}>Eye care</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Vision, eye pressure, slit lamp and fundus findings, images, lens (IOL) calculator, surgery plans and follow-ups. Search by name, hospital number or phone.</Text>
      <Input autoFocus placeholder="Search patient" value={q} onChange={(e) => setQ(e.target.value)} mb={3} />
      <VStack align="stretch" mb={6}>{rows.map((p) => <Button key={p.patient_id} justifyContent="space-between" variant="outline" onClick={() => nav(`/eye/${p.patient_id}`)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no} {p.phone_number}</Text></Button>)}
        {q.trim().length >= 3 && !rows.length && <Text color="gray.500">No patient found.</Text>}</VStack>
      <Text fontWeight="600" mb={1}>Follow-ups waiting</Text>
      <Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>For</Th><Th>Due</Th></Tr></Thead>
        <Tbody>{fu.map((x) => <Tr key={x.record_id} cursor="pointer" onClick={() => nav(`/eye/${x.patient_id}`)}><Td>{x.name} <Text as="span" fontSize="xs" color="gray.500">{x.umr_no}</Text></Td><Td>{x.reason} ({x.eye})</Td><Td>{day(x.due_date)} {x.overdue && <Badge colorScheme="red">overdue</Badge>}</Td></Tr>)}
          {!fu.length && <Tr><Td colSpan={3}><Text color="gray.500">None.</Text></Td></Tr>}</Tbody></Table></Box>
  );
}
export default function EyeCare() { const { patientId } = useParams(); return patientId ? <Patient id={patientId} /> : <Search />; }

function Thumb({ img, onDelete }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let url; api.get(`/eye/image/${img.image_id}`, { responseType: "blob" }).then((r) => { url = URL.createObjectURL(r.data); setSrc(url); }).catch(() => {}); return () => url && URL.revokeObjectURL(url); }, [img.image_id]);
  return <Box borderWidth="1px" borderRadius="md" p={2} bg="white" w="170px"><Box h="120px" bg="gray.100" borderRadius="sm" overflow="hidden" cursor="pointer" onClick={() => src && window.open(src, "_blank")}>{src && <Image src={src} alt={img.image_type} h="100%" w="100%" objectFit="cover" />}</Box>
    <Text fontSize="xs" mt={1}>{label(img.eye)} eye · {img.image_type}</Text><Text fontSize="xs" color="gray.500">{when(img.taken_at)}</Text><Button size="xs" variant="link" colorScheme="red" onClick={() => onDelete(img)}>Remove</Button></Box>;
}

function Patient({ id }) {
  const [d, setD] = useState(null), [forms, setForms] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("acuity"), [f, setF] = useState({}), [formErr, setFormErr] = useState(""), [file, setFile] = useState(null), [calc, setCalc] = useState(null);
  const add = useDisclosure(), show = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback(() => api.get(`/eye/patient/${id}`).then((r) => setD(r.data)).catch((e) => setErr(e.response?.data?.message || "Could not load this patient.")), [id]);
  useEffect(() => { load(); api.get("/eye/forms").then((r) => setForms(r.data)).catch(() => {}); }, [load]);
  const open = (k) => {
    setKind(k); setFormErr(""); setCalc(null); setFile(null);
    const first = (o) => Object.fromEntries(Object.entries(o).map(([key, v]) => [key, v[0]]));
    const details = k === "slitlamp" ? { right: { ...first(forms.exam), cdr: "" }, left: { ...first(forms.exam), cdr: "" } } : k === "plan" ? { eye: "right", procedure: forms.procedures[0], anaesthesia: forms.anaesthesia[0], planned_date: today() } : k === "followup" ? { eye: "both", due_date: today() } : k === "iol" ? { eye: "right", target: "0" } : k === "image" ? { eye: "right", image_type: "fundus" } : { right: {}, left: {} };
    setF({ recordedAt: nowLocal(), details }); add.onOpen();
  };
  const setDet = (k, v) => setF((x) => ({ ...x, details: { ...x.details, [k]: v } }));
  const setEye = (e, k, v) => setF((x) => ({ ...x, details: { ...x.details, [e]: { ...x.details[e], [k]: v } } }));
  const runCalc = async () => { setFormErr(""); try { setCalc((await api.post("/eye/iol", f.details)).data.data); } catch (e) { setCalc(null); setFormErr(e.response?.data?.message || "Could not calculate"); } };
  const save = async () => {
    try {
      if (kind === "image") { const fd = new FormData(); fd.append("file", file); fd.append("eye", f.details.eye); fd.append("image_type", f.details.image_type); fd.append("notes", f.notes || ""); await api.post(`/eye/patient/${id}/image`, fd); }
      else await api.post(`/eye/patient/${id}`, { kind, ...f, recordedAt: new Date(f.recordedAt).toISOString() });
      add.onClose(); toast({ status: "success", title: "Saved" }); load();
    } catch (e) { setFormErr(e.response?.data?.message || "Could not save"); }
  };
  const del = async (r) => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/eye/record/${r.record_id}`); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  const delImg = async (i) => { if (!window.confirm("Remove this image?")) return; try { await api.delete(`/eye/image/${i.image_id}`); load(); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not remove" }); } };
  const setStatus = async (recordId, status) => { await api.patch(`/eye/record/${recordId}/status`, { status }); load(); };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d || !forms) return <Box p={6}>Loading…</Box>;
  const { patient: p, summary: s, records, images } = d;
  const detail = (r) => { const x = r.details; return r.kind === "acuity" ? EYES.map((e) => `${label(e)}: ${x[e].unaided || "-"} unaided${x[e].glasses ? `, ${x[e].glasses} with glasses` : ""}${x[e].pinhole ? `, ${x[e].pinhole} pinhole` : ""}${x[e].iop !== null ? `, pressure ${x[e].iop}` : ""}`).join(" | ")
    : r.kind === "slitlamp" ? EYES.map((e) => `${label(e)}: lens ${x[e].lens}, cornea ${x[e].cornea}, retina ${x[e].retina}${x[e].cdr !== null ? `, CDR ${x[e].cdr}` : ""}`).join(" | ")
    : r.kind === "iol" ? `${label(x.eye)} eye: lens power ${x.result.power} D for target ${x.target} (${x.result.formula}, A ${x.a}, AL ${x.al}, K ${x.result.k})` : r.kind === "plan" ? `${x.procedure}, ${x.eye} eye, ${day(x.planned_date)}, ${x.anaesthesia}${x.iol_power !== null ? `, IOL ${x.iol_power} D` : ""} [${x.status}]` : `${x.reason} (${x.eye}) due ${day(x.due_date)} [${x.status}]`; };
  const Eye = ({ e }) => { const v = s[e]; return <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{label(e)} eye</Text>
    {v ? <><Text fontSize="xl" fontWeight="700">{v.best || v.unaided || "-"}</Text><Text fontSize="xs" color="gray.500">{v.best ? `best corrected. Unaided ${v.unaided || "-"}` : "unaided"}{v.near ? `. Near ${v.near}` : ""}</Text><Text fontSize="sm">Pressure {v.iop ?? "-"} mmHg</Text></> : <Text color="gray.500" fontSize="sm">Not recorded</Text>}</Box>; };

  return (
    <Box p={6}>
      <HStack justify="space-between" mb={3} flexWrap="wrap"><Box><Button size="xs" variant="link" onClick={() => nav("/eye")}>Back to search</Button><Heading size="md">{p.first_name} {p.last_name}</Heading><Text fontSize="sm" color="gray.600">{p.umr_no} · {p.age ? `${p.age} yrs` : ""} {p.gender || ""}</Text></Box>
        <HStack flexWrap="wrap"><Button size="sm" colorScheme="teal" variant="outline" onClick={show.onOpen}>Show eye in 3D</Button>{[...Object.entries(KIND), ["image", "Eye image"]].map(([k, l]) => <Button key={k} size="sm" colorScheme="blue" variant={k === "acuity" ? "solid" : "outline"} onClick={() => open(k)}>+ {l}</Button>)}</HStack></HStack>
      {s.flags.map((x) => <Alert key={x} status="warning" borderRadius="md" mb={2}><AlertIcon />{x}</Alert>)}

      <SimpleGrid columns={{ base: 1, md: 4 }} spacing={3} my={3}>
        <Eye e="right" /><Eye e="left" />
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">Next surgery</Text>{s.nextSurgery ? <><Text fontWeight="600">{s.nextSurgery.procedure}</Text><Text fontSize="sm">{label(s.nextSurgery.eye)} eye, {day(s.nextSurgery.planned_date)}</Text><HStack mt={1}><Button size="xs" onClick={() => setStatus(s.nextSurgery.record_id, "done")}>Mark done</Button><Button size="xs" variant="ghost" onClick={() => setStatus(s.nextSurgery.record_id, "cancelled")}>Cancel</Button></HStack></> : <Text color="gray.500" fontSize="sm">None planned</Text>}</Box>
        <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">Follow-ups</Text>{s.followups.length ? s.followups.map((x) => <HStack key={x.record_id} justify="space-between"><Text fontSize="sm">{x.reason}: {day(x.due_date)} {x.overdue && <Badge colorScheme="red">overdue</Badge>}</Text><Button size="xs" onClick={() => setStatus(x.record_id, "done")}>Done</Button></HStack>) : <Text color="gray.500" fontSize="sm">None open</Text>}</Box>
      </SimpleGrid>
      {s.exam && <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={1}>Last slit lamp and fundus exam <Text as="span" fontSize="xs" color="gray.500">({when(s.exam.at)})</Text></Text>
        <Table size="sm"><Thead><Tr><Th /><Th>Right</Th><Th>Left</Th></Tr></Thead><Tbody>{[...Object.keys(forms.exam), "cdr"].map((k) => <Tr key={k}><Td>{k === "cdr" ? "Cup to disc ratio" : label(k)}</Td><Td>{String(s.exam.right[k] ?? "-")}</Td><Td>{String(s.exam.left[k] ?? "-")}</Td></Tr>)}</Tbody></Table></Box>}

      {images.length > 0 && <><Text fontWeight="600" mb={1}>Images</Text><HStack align="start" flexWrap="wrap" spacing={3} mb={4}>{images.map((i) => <Thumb key={i.image_id} img={i} onDelete={delImg} />)}</HStack></>}

      <Text fontWeight="600" mb={1}>All entries</Text>
      <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Type</Th><Th>Details</Th><Th>By</Th><Th /></Tr></Thead>
        <Tbody>{records.map((r) => <Tr key={r.record_id}><Td whiteSpace="nowrap">{when(r.recorded_at)}</Td><Td>{KIND[r.kind]}</Td><Td maxW="520px">{detail(r)}{r.notes && <Text fontSize="xs" color="gray.500">{r.notes}</Text>}</Td><Td fontSize="xs">{r.recorded_by_name}</Td><Td><Button size="xs" variant="ghost" onClick={() => del(r)}>Remove</Button></Td></Tr>)}
          {!records.length && <Tr><Td colSpan={5}><Text color="gray.500">Nothing recorded yet.</Text></Td></Tr>}</Tbody></Table></Box>
      <Text fontSize="xs" color="gray.500" mt={2}>Flags are prompts for the doctor, not diagnoses. The lens calculator uses the SRK II formula: confirm every lens power against the biometer's own report before surgery.</Text>

      <Modal isOpen={show.isOpen} onClose={show.onClose} size="2xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>Explain to the patient</ModalHeader><ModalCloseButton />
        <ModalBody pb={5}>{show.isOpen && <Suspense fallback={<Text>Loading the 3D view…</Text>}><Eye3D start={eyeCondition(d.records)} /></Suspense>}</ModalBody></ModalContent></Modal>
      <Modal isOpen={add.isOpen} onClose={add.onClose} size="xl" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{kind === "image" ? "Eye image" : KIND[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody>{f.details && <VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          {kind !== "image" && <FormControl><FormLabel>When</FormLabel><Input type="datetime-local" max={nowLocal()} value={f.recordedAt || ""} onChange={(e) => setF({ ...f, recordedAt: e.target.value })} /></FormControl>}
          {kind === "acuity" && <SimpleGrid columns={2} spacing={4}>{EYES.map((e) => <VStack key={e} align="stretch" spacing={2}><Text fontWeight="600">{label(e)} eye</Text>
            {[["unaided", "Unaided"], ["glasses", "With glasses"], ["pinhole", "Pinhole"]].map(([k, l]) => <FormControl key={k}><FormLabel fontSize="sm" mb={0}>{l}</FormLabel><Select size="sm" placeholder="-" value={f.details[e][k] || ""} onChange={(ev) => setEye(e, k, ev.target.value)}>{forms.va.map((v) => <option key={v}>{v}</option>)}</Select></FormControl>)}
            <FormControl><FormLabel fontSize="sm" mb={0}>Near vision</FormLabel><Select size="sm" placeholder="-" value={f.details[e].near || ""} onChange={(ev) => setEye(e, "near", ev.target.value)}>{forms.near.map((v) => <option key={v}>{v}</option>)}</Select></FormControl>
            <FormControl><FormLabel fontSize="sm" mb={0}>Eye pressure (mmHg)</FormLabel><Input size="sm" type="number" value={f.details[e].iop ?? ""} onChange={(ev) => setEye(e, "iop", ev.target.value)} /></FormControl>
            <HStack>{["sph", "cyl", "axis"].map((k) => <FormControl key={k}><FormLabel fontSize="sm" mb={0}>{k}</FormLabel><Input size="sm" type="number" step="0.25" value={f.details[e][k] ?? ""} onChange={(ev) => setEye(e, k, ev.target.value)} /></FormControl>)}</HStack></VStack>)}</SimpleGrid>}
          {kind === "slitlamp" && <SimpleGrid columns={2} spacing={4}>{EYES.map((e) => <VStack key={e} align="stretch" spacing={2}><Text fontWeight="600">{label(e)} eye</Text>
            {Object.entries(forms.exam).map(([k, o]) => <FormControl key={k}><FormLabel fontSize="sm" mb={0}>{label(k)}</FormLabel><Select size="sm" value={f.details[e][k]} onChange={(ev) => setEye(e, k, ev.target.value)}>{o.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>)}
            <FormControl><FormLabel fontSize="sm" mb={0}>Cup to disc ratio (0 to 1)</FormLabel><Input size="sm" type="number" step="0.1" value={f.details[e].cdr ?? ""} onChange={(ev) => setEye(e, "cdr", ev.target.value)} /></FormControl></VStack>)}</SimpleGrid>}
          {kind === "iol" && <>
            <HStack><FormControl><FormLabel>Eye</FormLabel><Select value={f.details.eye} onChange={(e) => setDet("eye", e.target.value)}><option value="right">Right</option><option value="left">Left</option></Select></FormControl><FormControl><FormLabel>Lens model</FormLabel><Input value={f.details.lens || ""} onChange={(e) => setDet("lens", e.target.value)} /></FormControl></HStack>
            <HStack>{[["a", "A-constant"], ["al", "Axial length (mm)"], ["k1", "K1 (D)"], ["k2", "K2 (D)"], ["target", "Target refraction (D)"]].map(([k, l]) => <FormControl key={k}><FormLabel fontSize="sm">{l}</FormLabel><Input type="number" step="0.01" value={f.details[k] ?? ""} onChange={(e) => { setDet(k, e.target.value); setCalc(null); }} /></FormControl>)}</HStack>
            <Button size="sm" onClick={runCalc}>Calculate</Button>
            {calc && <Box borderWidth="1px" borderRadius="md" p={3}><Text>Average K {calc.k} D. Power for emmetropia: <b>{calc.emmetropia} D</b>. For your target: <b>{calc.power} D</b>.</Text>
              <Table size="sm" mt={2}><Thead><Tr><Th>Lens power</Th><Th>Expected refraction</Th></Tr></Thead><Tbody>{calc.options.map((o) => <Tr key={o.power}><Td>{o.power} D</Td><Td>{o.refraction > 0 ? "+" : ""}{o.refraction} D</Td></Tr>)}</Tbody></Table></Box>}</>}
          {kind === "plan" && <>
            <HStack><FormControl><FormLabel>Eye</FormLabel><Select value={f.details.eye} onChange={(e) => setDet("eye", e.target.value)}><option value="right">Right</option><option value="left">Left</option><option value="both">Both</option></Select></FormControl><FormControl><FormLabel>Planned date</FormLabel><Input type="date" value={f.details.planned_date} onChange={(e) => setDet("planned_date", e.target.value)} /></FormControl></HStack>
            <FormControl><FormLabel>Procedure</FormLabel><Select value={f.details.procedure} onChange={(e) => setDet("procedure", e.target.value)}>{forms.procedures.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
            <FormControl><FormLabel>Anaesthesia</FormLabel><Select value={f.details.anaesthesia} onChange={(e) => setDet("anaesthesia", e.target.value)}>{forms.anaesthesia.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
            <HStack><FormControl><FormLabel>IOL power (D)</FormLabel><Input type="number" step="0.5" value={f.details.iol_power ?? ""} onChange={(e) => setDet("iol_power", e.target.value)} /></FormControl><FormControl><FormLabel>IOL model</FormLabel><Input value={f.details.iol_model || ""} onChange={(e) => setDet("iol_model", e.target.value)} /></FormControl></HStack></>}
          {kind === "followup" && <>
            <HStack><FormControl><FormLabel>Eye</FormLabel><Select value={f.details.eye} onChange={(e) => setDet("eye", e.target.value)}><option value="both">Both</option><option value="right">Right</option><option value="left">Left</option></Select></FormControl><FormControl isRequired><FormLabel>Due date</FormLabel><Input type="date" value={f.details.due_date} onChange={(e) => setDet("due_date", e.target.value)} /></FormControl></HStack>
            <FormControl isRequired><FormLabel>What for</FormLabel><Input value={f.details.reason || ""} onChange={(e) => setDet("reason", e.target.value)} placeholder="Pressure check, post-op day 7..." /></FormControl></>}
          {kind === "image" && <>
            <HStack><FormControl><FormLabel>Eye</FormLabel><Select value={f.details.eye} onChange={(e) => setDet("eye", e.target.value)}><option value="right">Right</option><option value="left">Left</option></Select></FormControl><FormControl><FormLabel>Type</FormLabel><Select value={f.details.image_type} onChange={(e) => setDet("image_type", e.target.value)}>{forms.imageTypes.map((x) => <option key={x}>{x}</option>)}</Select></FormControl></HStack>
            <FormControl isRequired><FormLabel>Image (JPEG or PNG, up to 8 MB)</FormLabel><input type="file" accept="image/jpeg,image/png" onChange={(e) => setFile(e.target.files[0] || null)} /></FormControl></>}
          {kind !== "iol" && <FormControl><FormLabel>Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></FormControl>}
        </VStack>}</ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save} isDisabled={kind === "image" && !file}>{kind === "iol" ? "Save calculation" : "Save"}</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
