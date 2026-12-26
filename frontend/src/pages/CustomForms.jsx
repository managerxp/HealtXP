import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, FormHelperText, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, Checkbox, CheckboxGroup, Radio, RadioGroup, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const errText = (e, f) => e.response?.data?.message || f;
const TYPE = { heading: "Section heading", text: "Short text", longtext: "Long text", number: "Number", date: "Date", yesno: "Yes / No", select: "Choose one", multiselect: "Choose many" };
const ago = (v) => (Array.isArray(v) ? v.join(", ") : v === null || v === undefined || v === "" ? "-" : v === "yes" ? "Yes" : v === "no" ? "No" : String(v));

// one question; used when filling and in the designer's preview
function Field({ f, value, onChange }) {
  if (f.type === "heading") return <Heading size="sm" mt={3}>{f.label}</Heading>;
  const label = <FormLabel mb={1}>{f.label}{f.unit ? ` (${f.unit})` : ""}</FormLabel>;
  let input;
  if (f.type === "text") input = <Input value={value || ""} onChange={(e) => onChange(e.target.value)} />;
  else if (f.type === "longtext") input = <Textarea rows={3} value={value || ""} onChange={(e) => onChange(e.target.value)} />;
  else if (f.type === "number") input = <Input type="number" step="any" value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
  else if (f.type === "date") input = <Input type="date" value={value || ""} onChange={(e) => onChange(e.target.value)} />;
  else if (f.type === "yesno") input = <RadioGroup value={value || ""} onChange={onChange}><HStack spacing={5}><Radio value="yes">Yes</Radio><Radio value="no">No</Radio></HStack></RadioGroup>;
  else if (f.type === "select") input = <Select placeholder="Choose" value={value || ""} onChange={(e) => onChange(e.target.value)}>{f.options.map((o) => <option key={o}>{o}</option>)}</Select>;
  else input = <CheckboxGroup value={value || []} onChange={onChange}><HStack wrap="wrap" spacing={4}>{f.options.map((o) => <Checkbox key={o} value={o}>{o}</Checkbox>)}</HStack></CheckboxGroup>;
  return <FormControl isRequired={f.required}>{label}{input}{f.type === "number" && (f.min != null || f.max != null) && <FormHelperText>Between {f.min ?? "any"} and {f.max ?? "any"}</FormHelperText>}</FormControl>;
}

function List() {
  const [rows, setRows] = useState(null), [tpls, setTpls] = useState([]), [admin, setAdmin] = useState(false), [q, setQ] = useState(""), [pts, setPts] = useState([]), [patient, setPatient] = useState(null), nav = useNavigate(), toast = useToast();
  const load = useCallback(() => api.get("/custom-forms").then((r) => setRows(r.data.data)).catch(() => setRows([])), []);
  useEffect(() => { api.get("/custom-forms/templates").then((r) => setTpls(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { load(); try { setAdmin(/admin/i.test(JSON.parse(atob(localStorage.getItem("token").split(".")[1])).role || "")); } catch { /* not decodable */ } }, [load]);
  useEffect(() => { if (q.trim().length < 3) return setPts([]); const t = setTimeout(() => api.get("/diabetes/patients", { params: { q } }).then((r) => setPts(r.data.data)), 300); return () => clearTimeout(t); }, [q]);
  const act = async (fn) => { try { await fn(); load(); } catch (e) { toast({ status: "error", title: errText(e, "Could not do that") }); } };
  return (
    <Box p={6} maxW="900px"><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Custom forms</Heading>{admin && <Button size="sm" colorScheme="blue" onClick={() => nav("/custom-forms/design/new")}>+ Design a form</Button>}</HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Forms your hospital designs itself, such as consent, pre-anaesthesia check or nursing assessment. Pick a patient first, then fill a form for them.</Text>
      <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={1}>1. Patient</Text>
        {patient ? <HStack><Text>{patient.first_name} {patient.last_name} <Text as="span" fontSize="xs" color="gray.500">{patient.umr_no}</Text></Text><Button size="xs" variant="link" onClick={() => setPatient(null)}>Change</Button><Button size="xs" variant="outline" onClick={() => nav(`/custom-forms/patient/${patient.patient_id}`)}>Forms already filled</Button></HStack>
          : <><Input size="sm" placeholder="Search patient (name, number or phone)" value={q} onChange={(e) => setQ(e.target.value)} />{pts.map((p) => <Button key={p.patient_id} mt={1} size="sm" variant="outline" w="100%" justifyContent="space-between" onClick={() => setPatient(p)}><span>{p.first_name} {p.last_name}</span><Text fontSize="xs" color="gray.500">{p.umr_no}</Text></Button>)}</>}</Box>
      {admin && tpls.length > 0 && <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={1}>Start from a template</Text>
        <Text fontSize="xs" color="gray.600" mb={2}>Ready-made starting points. Each is copied as a draft: open it, change the questions with your doctors, then publish.</Text>
        <VStack align="stretch" spacing={1}>{tpls.map((t) => <HStack key={t.key} justify="space-between"><Box><Text fontSize="sm">{t.name} <Text as="span" fontSize="xs" color="gray.500">{t.questions} questions</Text></Text><Text fontSize="xs" color="gray.500">{t.description}</Text></Box>
          <Button size="xs" variant="outline" onClick={async () => { try { const r = await api.post(`/custom-forms/templates/${t.key}`); nav(`/custom-forms/design/${r.data.data.form_id}`); } catch (e) { toast({ status: "error", title: errText(e, "Could not copy") }); } }}>Use</Button></HStack>)}</VStack></Box>}
      <Text fontWeight="600" mb={1}>2. Form</Text>
      {!rows ? <Text>Loading…</Text> : <Table size="sm" bg="white"><Thead><Tr><Th>Form</Th><Th>Questions</Th>{admin && <Th>Status</Th>}<Th /></Tr></Thead>
        <Tbody>{rows.map((f) => <Tr key={f.form_id}><Td>{f.name}{f.description && <Text fontSize="xs" color="gray.500">{f.description}</Text>}</Td><Td>{f.field_count}</Td>
          {admin && <Td><Badge colorScheme={{ published: "green", draft: "gray", archived: "orange" }[f.status]}>{f.status}</Badge> <Text as="span" fontSize="xs" color="gray.500">v{f.version}, {f.entries} filled</Text></Td>}
          <Td><HStack justify="flex-end">{f.status === "published" && <Button size="xs" colorScheme="blue" isDisabled={!patient} onClick={() => nav(`/custom-forms/fill/${f.form_id}/${patient.patient_id}`)}>Fill</Button>}
            {admin && <><Button size="xs" variant="outline" onClick={() => nav(`/custom-forms/design/${f.form_id}`)}>Edit</Button>
              {f.status !== "published" ? <Button size="xs" variant="outline" onClick={() => act(() => api.patch(`/custom-forms/${f.form_id}/status`, { status: "published" }))}>Publish</Button> : <Button size="xs" variant="outline" onClick={() => act(() => api.patch(`/custom-forms/${f.form_id}/status`, { status: "archived" }))}>Archive</Button>}
              {!f.entries && <Button size="xs" variant="ghost" onClick={() => window.confirm("Delete this form?") && act(() => api.delete(`/custom-forms/${f.form_id}`))}>Delete</Button>}</>}</HStack></Td></Tr>)}
          {!rows.length && <Tr><Td colSpan={4}><Text color="gray.500">{admin ? "No forms yet. Design the first one." : "No forms are available yet. Ask an admin to publish one."}</Text></Td></Tr>}</Tbody></Table>}</Box>
  );
}

function Design({ id }) {
  const isNew = id === "new", [f, setF] = useState(isNew ? { name: "", description: "", fields: [] } : null), [err, setErr] = useState(""), nav = useNavigate(), toast = useToast();
  useEffect(() => { if (!isNew) api.get(`/custom-forms/${id}`).then((r) => setF({ ...r.data.data, fields: r.data.data.fields.map((x) => ({ ...x, options: (x.options || []).join(", ") })) })).catch((e) => setErr(errText(e, "Could not load"))); }, [id, isNew]);
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!f) return <Box p={6}>Loading…</Box>;
  const setField = (i, patch) => setF((x) => ({ ...x, fields: x.fields.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
  const move = (i, d) => setF((x) => { const a = [...x.fields], j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, fields: a }; });
  const save = async () => {
    setErr("");
    try { const body = { name: f.name, description: f.description, fields: f.fields }; if (isNew) { const r = await api.post("/custom-forms", body); toast({ status: "success", title: "Saved as a draft. Publish it from the list." }); nav(`/custom-forms/design/${r.data.data.form_id}`); } else { await api.put(`/custom-forms/${id}`, body); toast({ status: "success", title: f.status === "published" ? `Saved as version ${f.version + 1}` : "Saved" }); nav("/custom-forms"); } }
    catch (e) { setErr(errText(e, "Could not save")); }
  };
  return (
    <Box p={6} maxW="780px"><Button size="xs" variant="link" onClick={() => nav("/custom-forms")}>Back to forms</Button><Heading size="md" mb={2}>{isNew ? "Design a form" : `Edit: ${f.name}`}</Heading>
      {f.status === "published" && <Alert status="info" borderRadius="md" mb={3}><AlertIcon />This form is published. Saving changes creates a new version. Forms already filled keep the questions they were filled with.</Alert>}
      {err && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{err}</Alert>}
      <VStack align="stretch" spacing={3}>
        <FormControl isRequired><FormLabel>Form name</FormLabel><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></FormControl>
        <FormControl><FormLabel>Description</FormLabel><Input value={f.description || ""} onChange={(e) => setF({ ...f, description: e.target.value })} /></FormControl>
        {f.fields.map((x, i) => <Box key={i} borderWidth="1px" borderRadius="md" p={3} bg="white">
          <HStack align="end" flexWrap="wrap"><FormControl maxW="150px"><FormLabel fontSize="sm" mb={0}>Type</FormLabel><Select size="sm" value={x.type} onChange={(e) => setField(i, { type: e.target.value })}>{Object.entries(TYPE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></FormControl>
            <FormControl flex="1" minW="200px"><FormLabel fontSize="sm" mb={0}>{x.type === "heading" ? "Heading text" : "Question"}</FormLabel><Input size="sm" value={x.label} onChange={(e) => setField(i, { label: e.target.value })} /></FormControl>
            {x.type !== "heading" && <Checkbox isChecked={!!x.required} onChange={(e) => setField(i, { required: e.target.checked })}>Required</Checkbox>}
            <Button size="xs" variant="ghost" onClick={() => move(i, -1)} isDisabled={i === 0}>Up</Button><Button size="xs" variant="ghost" onClick={() => move(i, 1)} isDisabled={i === f.fields.length - 1}>Down</Button><Button size="xs" variant="ghost" colorScheme="red" onClick={() => setF({ ...f, fields: f.fields.filter((_, j) => j !== i) })}>Remove</Button></HStack>
          {["select", "multiselect"].includes(x.type) && <FormControl mt={2}><FormLabel fontSize="sm" mb={0}>Options (separate with commas)</FormLabel><Input size="sm" value={x.options || ""} onChange={(e) => setField(i, { options: e.target.value })} /></FormControl>}
          {x.type === "number" && <HStack mt={2}>{[["unit", "Unit"], ["min", "Smallest allowed"], ["max", "Largest allowed"]].map(([k, l]) => <FormControl key={k}><FormLabel fontSize="sm" mb={0}>{l}</FormLabel><Input size="sm" value={x[k] ?? ""} onChange={(e) => setField(i, { [k]: e.target.value })} /></FormControl>)}</HStack>}</Box>)}
        <Button alignSelf="flex-start" variant="outline" size="sm" onClick={() => setF({ ...f, fields: [...f.fields, { type: "text", label: "", required: false }] })}>+ Add a question</Button>
        {f.fields.length > 0 && <Box borderWidth="1px" borderRadius="md" p={3} bg="gray.50"><Text fontSize="sm" fontWeight="600" mb={2}>Preview</Text><VStack align="stretch" spacing={3}>{f.fields.map((x, i) => <Field key={i} f={{ ...x, label: x.label || "(question)", options: String(x.options || "").split(",").map((o) => o.trim()).filter(Boolean) }} value="" onChange={() => {}} />)}</VStack></Box>}
        <HStack><Button colorScheme="blue" onClick={save}>Save form</Button><Button variant="ghost" onClick={() => nav("/custom-forms")}>Cancel</Button></HStack></VStack></Box>
  );
}

function Fill({ id, patientId }) {
  const [form, setForm] = useState(null), [a, setA] = useState({}), [err, setErr] = useState(""), nav = useNavigate(), toast = useToast();
  useEffect(() => { api.get(`/custom-forms/${id}`).then((r) => setForm(r.data.data)).catch((e) => setErr(errText(e, "Could not load"))); }, [id]);
  if (!form) return <Box p={6}>{err ? <Alert status="error"><AlertIcon />{err}</Alert> : "Loading…"}</Box>;
  const save = async () => { setErr(""); try { const r = await api.post(`/custom-forms/${id}/fill/${patientId}`, { answers: a }); toast({ status: "success", title: "Saved" }); nav(`/custom-forms/entry/${r.data.data.entry_id}`); } catch (e) { setErr(errText(e, "Could not save")); } };
  return (<Box p={6} maxW="720px"><Button size="xs" variant="link" onClick={() => nav("/custom-forms")}>Back to forms</Button><Heading size="md" mb={3}>{form.name}</Heading>
    {err && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{err}</Alert>}
    <VStack align="stretch" spacing={4}>{form.fields.map((f) => <Field key={f.id} f={f} value={a[f.id]} onChange={(v) => setA((x) => ({ ...x, [f.id]: v }))} />)}<HStack><Button colorScheme="blue" onClick={save}>Save</Button><Button variant="ghost" onClick={() => nav("/custom-forms")}>Cancel</Button></HStack></VStack></Box>);
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function Entry({ id }) {
  const [e, setE] = useState(null), [err, setErr] = useState(""), nav = useNavigate();
  useEffect(() => { api.get(`/custom-forms/entry/${id}`).then((r) => setE(r.data.data)).catch((x) => setErr(errText(x, "Could not load"))); }, [id]);
  if (!e) return <Box p={6}>{err ? <Alert status="error"><AlertIcon />{err}</Alert> : "Loading…"}</Box>;
  const print = () => { const w = window.open("", "_blank"); if (!w) return; w.document.write(`<!doctype html><title>${esc(e.form_name)}</title><style>body{font-family:Georgia,serif;max-width:720px;margin:40px auto;line-height:1.5}h2{margin:0}h3{margin:18px 0 4px;border-bottom:1px solid #ccc}.m{color:#555;font-size:13px}.q{margin:6px 0}</style><h2>${esc(e.hospital_name)}</h2><div class="m">${esc(e.form_name)} (version ${e.version})</div><p><b>${esc(e.first_name)} ${esc(e.last_name)}</b> ${esc(e.umr_no)}</p>${e.fields.map((f) => f.type === "heading" ? `<h3>${esc(f.label)}</h3>` : `<div class="q"><b>${esc(f.label)}:</b> ${esc(ago(e.answers[f.id]))}${f.unit && e.answers[f.id] != null ? " " + esc(f.unit) : ""}</div>`).join("")}<p class="m" style="margin-top:40px">Filled by ${esc(e.filled_by_name)}, ${esc(when(e.filled_at))}</p><script>window.onload=()=>window.print()<\/script>`); w.document.close(); };
  return (<Box p={6} maxW="720px"><Button size="xs" variant="link" onClick={() => nav(`/custom-forms/patient/${e.patient_id}`)}>Back to this patient's forms</Button>
    <HStack justify="space-between" mb={1}><Heading size="md">{e.form_name}</Heading><Button size="sm" variant="outline" onClick={print}>Print</Button></HStack>
    <Text fontSize="sm" color="gray.600" mb={3}>{e.first_name} {e.last_name} · {e.umr_no} · version {e.version} · filled by {e.filled_by_name}, {when(e.filled_at)}</Text>
    <VStack align="stretch" spacing={2} bg="white" borderWidth="1px" borderRadius="md" p={3}>{e.fields.map((f) => f.type === "heading" ? <Heading key={f.id} size="sm" mt={2}>{f.label}</Heading> : <Box key={f.id}><Text fontSize="xs" color="gray.500">{f.label}</Text><Text whiteSpace="pre-wrap">{ago(e.answers[f.id])}{f.unit && e.answers[f.id] != null ? ` ${f.unit}` : ""}</Text></Box>)}</VStack></Box>);
}

function PatientEntries({ patientId }) {
  const [rows, setRows] = useState(null), nav = useNavigate(), toast = useToast();
  const load = useCallback(() => api.get(`/custom-forms/patient/${patientId}/entries`).then((r) => setRows(r.data.data)).catch(() => setRows([])), [patientId]);
  useEffect(() => { load(); }, [load]);
  return (<Box p={6} maxW="760px"><Button size="xs" variant="link" onClick={() => nav("/custom-forms")}>Back to forms</Button><Heading size="md" mb={3}>Forms filled for this patient</Heading>
    {!rows ? <Text>Loading…</Text> : <Table size="sm" bg="white"><Thead><Tr><Th>Form</Th><Th>Filled</Th><Th>By</Th><Th /></Tr></Thead><Tbody>{rows.map((r) => <Tr key={r.entry_id}><Td>{r.form_name} <Text as="span" fontSize="xs" color="gray.500">v{r.version}</Text></Td><Td>{when(r.filled_at)}</Td><Td>{r.filled_by_name}</Td>
      <Td><HStack><Button size="xs" onClick={() => nav(`/custom-forms/entry/${r.entry_id}`)}>Open</Button><Button size="xs" variant="ghost" onClick={async () => { if (!window.confirm("Remove this entry?")) return; try { await api.delete(`/custom-forms/entry/${r.entry_id}`); load(); } catch (e) { toast({ status: "error", title: errText(e, "Could not remove") }); } }}>Remove</Button></HStack></Td></Tr>)}
      {!rows.length && <Tr><Td colSpan={4}><Text color="gray.500">Nothing filled yet.</Text></Td></Tr>}</Tbody></Table>}</Box>);
}

export default function CustomForms() {
  const p = useParams();
  if (p.mode === "design") return <Design id={p.id} />;
  if (p.mode === "fill") return <Fill id={p.id} patientId={p.patientId} />;
  if (p.mode === "entry") return <Entry id={p.id} />;
  if (p.mode === "patient") return <PatientEntries patientId={p.id} />;
  return <List />;
}
