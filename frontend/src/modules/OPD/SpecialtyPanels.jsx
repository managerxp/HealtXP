// Specialty tab of the consultation. Add a specialty by adding one entry to PANELS (key from backend/utils/specialty.js).
import React, { useEffect, useState } from "react";
import { Modal, ModalOverlay, ModalContent, ModalHeader, ModalCloseButton, ModalBody, Accordion, AccordionButton, AccordionItem, AccordionPanel, Alert, AlertIcon, Badge, Box, Button, Checkbox, FormControl, FormLabel, HStack, Input, Select, SimpleGrid, Spinner, Text, Textarea, useToast } from "@chakra-ui/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from "../../components/rechartsCompat";
import { api } from "../../utils/api";

const STAGES = ["not assessed", "on track", "concern"];
const AREAS = [["gross_motor", "Gross motor"], ["fine_motor", "Fine motor"], ["language", "Language"], ["social", "Social"]];

// load, draft-save and finalise one specialty record of a visit
function useRecord(key, visitId, empty) {
  const toast = useToast();
  const [f, setF] = useState(empty), [status, setStatus] = useState("draft"), [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/consultation/${visitId}/specialty/${key}`).then((r) => { const d = r.data.data; if (d) { setF((o) => ({ ...o, ...d.data })); setStatus(d.status); } }).catch(() => {}); }, [key, visitId]);
  const save = async (final) => {
    setBusy(true);
    try { await api.put(`/consultation/${visitId}/specialty/${key}`, { status: final ? "final" : "draft", data: f }); setStatus(final ? "final" : "draft"); toast({ title: final ? "Specialty record finalised" : "Draft saved", status: "success", duration: 2500 }); }
    catch (e) { toast({ title: e.response?.data?.message || "Could not save", status: "error" }); }
    setBusy(false);
  };
  return { f, setF, locked: status === "final", busy, save };
}
function Footer({ locked, busy, save, what }) {
  return (
    <HStack>
      {locked ? <Badge colorScheme="green">Final</Badge> : <><Button size="sm" variant="outline" isLoading={busy} onClick={() => save(false)}>Save draft</Button><Button size="sm" colorScheme="blue" isLoading={busy} onClick={() => save(true)}>Finalise</Button></>}
      {!locked && <Text fontSize="xs" color="gray.500">Finalising adds today's {what} to the patient's history and locks this record.</Text>}
    </HStack>
  );
}

function Paediatrics({ visitId, patientId }) {
  const { f, setF, locked, busy, save } = useRecord("paediatrics", visitId, { growth: { weight: "", height: "", head: "" }, development: {}, feeding: "", notes: "" });
  const [vax, setVax] = useState(null);
  useEffect(() => { api.get(`/paeds/patient/${patientId}`).then((r) => setVax(r.data)).catch(() => {}); }, [patientId]);
  const setG = (k, v) => setF((o) => ({ ...o, growth: { ...o.growth, [k]: v } }));
  const plan = vax?.summary?.vaccines;
  return (
    <Box>
      {vax?.needsDob && <Alert status="warning" mb={3} borderRadius="md" fontSize="sm"><AlertIcon />No date of birth on this patient, so vaccines are not shown.</Alert>}
      {plan && <Alert status={plan.overdue ? "warning" : "success"} mb={3} borderRadius="md" fontSize="sm"><AlertIcon />Age {plan.age}. {plan.overdue ? `${plan.overdue} vaccine${plan.overdue > 1 ? "s" : ""} overdue: ${plan.items.filter((i) => i.status === "overdue").slice(0, 4).map((i) => i.name).join(", ")}.` : "Vaccines are up to date."}</Alert>}
      <Text fontWeight="600" fontSize="sm" mb={2}>Growth today</Text>
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={3}>
        {[["weight", "Weight (kg)"], ["height", "Height or length (cm)"], ["head", "Head circumference (cm)"]].map(([k, l]) => (
          <FormControl key={k}><FormLabel fontSize="sm" mb={1}>{l}</FormLabel><Input size="sm" type="number" step="0.1" isDisabled={locked} value={f.growth[k] ?? ""} onChange={(e) => setG(k, e.target.value)} /></FormControl>))}
      </SimpleGrid>
      {vax?.summary?.lastGrowth && <Text fontSize="xs" color="gray.500" mb={3}>Last reading: {vax.summary.lastGrowth.weight ?? "-"} kg, {vax.summary.lastGrowth.height ?? "-"} cm, head {vax.summary.lastGrowth.head ?? "-"} cm</Text>}
      <Text fontWeight="600" fontSize="sm" mb={2}>Development</Text>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={3}>
        {AREAS.map(([k, l]) => (
          <FormControl key={k}><FormLabel fontSize="sm" mb={1}>{l}</FormLabel>
            <Select size="sm" isDisabled={locked} value={f.development[k] || "not assessed"} onChange={(e) => setF((o) => ({ ...o, development: { ...o.development, [k]: e.target.value } }))}>{STAGES.map((s) => <option key={s}>{s}</option>)}</Select></FormControl>))}
      </SimpleGrid>
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3} mb={3}>
        <FormControl><FormLabel fontSize="sm" mb={1}>Feeding</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.feeding} onChange={(e) => setF((o) => ({ ...o, feeding: e.target.value }))} /></FormControl>
        <FormControl><FormLabel fontSize="sm" mb={1}>Paediatric notes</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} /></FormControl>
      </SimpleGrid>
      <Footer locked={locked} busy={busy} save={save} what="growth" />
    </Box>
  );
}

const CONTEXTS = ["fasting", "before_meal", "post_meal", "bedtime", "random"];
const TONE = { low: "red", "very high": "red", high: "orange", "in range": "green", "at target": "green", "above target": "orange" };

function Diabetology({ visitId, patientId }) {
  const { f, setF, locked, busy, save } = useRecord("diabetology", visitId, { glucose: { value: "", context: "random" }, hba1c: "", notes: "" });
  const [d, setD] = useState(null);
  useEffect(() => { api.get(`/diabetes/patient/${patientId}`).then((r) => setD(r.data)).catch(() => {}); }, [patientId]);
  const sm = d?.summary, sugar = (d?.records || []).filter((r) => r.kind === "glucose" && Date.now() - new Date(r.recorded_at) < 30 * 864e5).reverse()
    .map((r) => ({ t: new Date(r.recorded_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }), v: Number(r.value) }));
  const overdue = (sm?.due || []).filter((x) => ["overdue", "never"].includes(x.status));
  return (
    <Box>
      {sm && <HStack spacing={2} mb={3} flexWrap="wrap">
        <Badge colorScheme={TONE[sm.glucose.last?.status] || "gray"}>Last sugar {sm.glucose.last ? `${sm.glucose.last.value} (${sm.glucose.last.status})` : "none"}</Badge>
        <Badge colorScheme={TONE[sm.hba1c?.status] || "gray"}>HbA1c {sm.hba1c ? `${sm.hba1c.value}% (${sm.hba1c.status})` : "none"}</Badge>
        {sm.glucose.inRangePct30 != null && <Badge>In range 30 days: {sm.glucose.inRangePct30}%</Badge>}
        {sm.foot && <Badge colorScheme={sm.foot.level >= 3 ? "red" : "gray"}>{sm.foot.label}</Badge>}
      </HStack>}
      {overdue.length > 0 && <Alert status="warning" mb={3} borderRadius="md" fontSize="sm"><AlertIcon />Due: {overdue.map((x) => x.label).join(", ")}.</Alert>}
      {sugar.length > 1 && <Box h="150px" mb={3}><ResponsiveContainer width="100%" height="100%"><LineChart data={sugar}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="t" fontSize={11} /><YAxis domain={[40, "dataMax + 20"]} fontSize={11} /><Tooltip /><ReferenceLine y={70} strokeDasharray="3 3" /><ReferenceLine y={180} strokeDasharray="3 3" /><Line dataKey="v" dot /></LineChart></ResponsiveContainer></Box>}
      <Text fontWeight="600" fontSize="sm" mb={2}>Today</Text>
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={3}>
        <FormControl><FormLabel fontSize="sm" mb={1}>Blood sugar (mg/dL)</FormLabel><Input size="sm" type="number" isDisabled={locked} value={f.glucose?.value ?? ""} onChange={(e) => setF((o) => ({ ...o, glucose: { ...o.glucose, value: e.target.value } }))} /></FormControl>
        <FormControl><FormLabel fontSize="sm" mb={1}>Taken</FormLabel><Select size="sm" isDisabled={locked} value={f.glucose?.context || "random"} onChange={(e) => setF((o) => ({ ...o, glucose: { ...o.glucose, context: e.target.value } }))}>{CONTEXTS.map((c) => <option key={c} value={c}>{c.replace("_", " ")}</option>)}</Select></FormControl>
        <FormControl><FormLabel fontSize="sm" mb={1}>HbA1c (%)</FormLabel><Input size="sm" type="number" step="0.1" isDisabled={locked} value={f.hba1c ?? ""} onChange={(e) => setF((o) => ({ ...o, hba1c: e.target.value }))} /></FormControl>
      </SimpleGrid>
      {sm?.insulin?.length > 0 && <Text fontSize="xs" color="gray.600" mb={2}>On insulin: {sm.insulin.map((i) => `${i.name} ${i.dose} units`).join(", ")}</Text>}
      <FormControl mb={3}><FormLabel fontSize="sm" mb={1}>Diabetes notes</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} /></FormControl>
      <Footer locked={locked} busy={busy} save={save} what="sugar and HbA1c" />
    </Box>
  );
}

// PHQ-9, GAD-7, mental status exam and risk checklist. Every part is optional; a started part must be complete (checked on the server).
function Psychiatry({ visitId, patientId }) {
  const { f, setF, locked, busy, save } = useRecord("psychiatry", visitId, { phq9: [], gad7: [], mse: {}, risk: {}, notes: "" });
  const [forms, setForms] = useState(null), [p, setP] = useState(null);
  useEffect(() => { api.get("/psychiatry/forms").then((r) => setForms(r.data)).catch(() => {}); api.get(`/psychiatry/patient/${patientId}`).then((r) => setP(r.data)).catch(() => {}); }, [patientId]);
  if (!forms) return <Spinner size="sm" />;
  const label = (k) => k.replaceAll("_", " ");
  const ans = (o, k) => (Array.isArray(o[k]) ? o[k] : o[k]?.answers || []); // a saved draft comes back as { answers, score, severity }
  const setAns = (k, i, v) => setF((o) => { const a = [...ans(o, k)]; a[i] = v; return { ...o, [k]: a }; });
  const setIn = (k, key, v) => setF((o) => ({ ...o, [k]: { ...o[k], [key]: v } }));
  const done = (k) => ans(f, k).filter((x) => x !== "" && x != null).length;
  const sel = (value, opts, on, ph) => <Select size="sm" isDisabled={locked} value={value ?? ""} placeholder={ph || "choose"} onChange={(e) => on(e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</Select>;
  return (
    <Box>
      {p?.summary?.alerts?.map((a) => <Alert key={a} status="warning" mb={2} borderRadius="md" fontSize="sm"><AlertIcon />{a}</Alert>)}
      {p?.summary && <HStack spacing={2} mb={3} flexWrap="wrap">
        <Badge>PHQ-9 {p.summary.phq9 ? `${p.summary.phq9.score} (${p.summary.phq9.severity}${p.summary.phq9.trend ? `, ${p.summary.phq9.trend}` : ""})` : "none"}</Badge>
        <Badge>GAD-7 {p.summary.gad7 ? `${p.summary.gad7.score} (${p.summary.gad7.severity})` : "none"}</Badge>
        {p.summary.risk && <Badge colorScheme={p.summary.risk.level === "high" ? "red" : p.summary.risk.level === "moderate" ? "orange" : "green"}>Risk {p.summary.risk.level}</Badge>}
        {p.summary.medicines.length > 0 && <Badge>On: {p.summary.medicines.map((m) => m.name).join(", ")}</Badge>}
      </HStack>}
      <Accordion allowMultiple mb={3}>
        {["phq9", "gad7"].map((k) => (
          <AccordionItem key={k}><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">{forms.scales[k].label}</Text><Badge>{done(k)}/{forms.scales[k].items.length}</Badge></AccordionButton>
            <AccordionPanel><Text fontSize="xs" color="gray.500" mb={2}>{forms.scales[k].intro}</Text>
              {forms.scales[k].items.map((it, i) => (
                <HStack key={i} mb={1} align="center"><Text flex="1" fontSize="sm">{i + 1}. {it}</Text>
                  <Select size="sm" w="190px" isDisabled={locked} value={ans(f, k)[i] ?? ""} onChange={(e) => setAns(k, i, e.target.value === "" ? "" : Number(e.target.value))}><option value="">not asked</option>{forms.answers.map((a, n) => <option key={n} value={n}>{a}</option>)}</Select></HStack>))}
            </AccordionPanel></AccordionItem>))}
        <AccordionItem><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">Mental status exam</Text></AccordionButton>
          <AccordionPanel><SimpleGrid columns={{ base: 1, md: 3 }} spacing={2}>
            {Object.entries(forms.mse).map(([k, opts]) => <FormControl key={k}><FormLabel fontSize="xs" mb={0}>{label(k)}</FormLabel>{sel(f.mse?.[k], opts, (v) => setIn("mse", k, v))}</FormControl>)}
            <FormControl><FormLabel fontSize="xs" mb={0}>mood (patient's words)</FormLabel><Input size="sm" isDisabled={locked} value={f.mse?.mood || ""} onChange={(e) => setIn("mse", "mood", e.target.value)} /></FormControl>
          </SimpleGrid></AccordionPanel></AccordionItem>
        <AccordionItem><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">Risk checklist</Text></AccordionButton>
          <AccordionPanel><SimpleGrid columns={{ base: 1, md: 3 }} spacing={2}>
            {Object.entries(forms.risk).map(([k, opts]) => <FormControl key={k}><FormLabel fontSize="xs" mb={0}>{label(k)}</FormLabel>{sel(f.risk?.[k], opts, (v) => setIn("risk", k, v))}</FormControl>)}
            <FormControl><FormLabel fontSize="xs" mb={0}>protective factors</FormLabel><Input size="sm" isDisabled={locked} value={f.risk?.protective || ""} onChange={(e) => setIn("risk", "protective", e.target.value)} /></FormControl>
          </SimpleGrid></AccordionPanel></AccordionItem>
      </Accordion>
      <FormControl mb={3}><FormLabel fontSize="sm" mb={1}>Psychiatry notes</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} /></FormControl>
      <Footer locked={locked} busy={busy} save={save} what="scales, exam and risk check" />
    </Box>
  );
}

// Vision and pressure, slit-lamp exam and a follow-up, per eye. IOL planning, surgery plans and images stay on the Eye Care page.
function Ophthalmology({ visitId, patientId }) {
  const { f, setF, locked, busy, save } = useRecord("ophthalmology", visitId, { acuity: { right: {}, left: {} }, slitlamp: { right: {}, left: {} }, followup: {}, notes: "" });
  const [forms, setForms] = useState(null), [p, setP] = useState(null);
  useEffect(() => { api.get("/eye/forms").then((r) => setForms(r.data)).catch(() => {}); api.get(`/eye/patient/${patientId}`).then((r) => setP(r.data)).catch(() => {}); }, [patientId]);
  if (!forms) return <Spinner size="sm" />;
  const set = (sec, eye, k, v) => setF((o) => ({ ...o, [sec]: { ...o[sec], [eye]: { ...(o[sec]?.[eye] || {}), [k]: v } } }));
  const val = (sec, eye, k) => f[sec]?.[eye]?.[k] ?? "";
  const pick = (sec, eye, k, opts) => <Select size="sm" isDisabled={locked} value={val(sec, eye, k)} placeholder="-" onChange={(e) => set(sec, eye, k, e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</Select>;
  const txt = (sec, eye, k, w) => <Input size="sm" w={w} type="number" step="any" isDisabled={locked} value={val(sec, eye, k)} onChange={(e) => set(sec, eye, k, e.target.value)} />;
  const eyes = [["right", "Right eye"], ["left", "Left eye"]];
  const cell = (label, node) => <FormControl><FormLabel fontSize="xs" mb={0}>{label}</FormLabel>{node}</FormControl>;
  const s = p?.summary;
  return (
    <Box>
      {s?.flags?.map((x) => <Alert key={x} status="warning" mb={2} borderRadius="md" fontSize="sm"><AlertIcon />{x}</Alert>)}
      {s && (s.right || s.left) && <HStack spacing={2} mb={3} flexWrap="wrap">
        {eyes.map(([e, l]) => s[e] && <Badge key={e}>{l}: {s[e].best || s[e].unaided || "-"}{s[e].iop != null ? `, IOP ${s[e].iop}` : ""}</Badge>)}
        {s.nextSurgery && <Badge colorScheme="blue">Surgery planned {s.nextSurgery.planned_date}: {s.nextSurgery.procedure}</Badge>}
        {s.followups.length > 0 && <Badge colorScheme={s.followups[0].overdue ? "red" : "gray"}>Follow-up {s.followups[0].due_date}</Badge>}
      </HStack>}
      <Accordion allowMultiple defaultIndex={[0]} mb={3}>
        <AccordionItem><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">Vision and eye pressure</Text></AccordionButton>
          <AccordionPanel><SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {eyes.map(([e, l]) => <Box key={e}><Text fontSize="sm" fontWeight="600" mb={1}>{l}</Text>
              <SimpleGrid columns={3} spacing={2}>
                {cell("Unaided", pick("acuity", e, "unaided", forms.va))}{cell("With glasses", pick("acuity", e, "glasses", forms.va))}{cell("Pinhole", pick("acuity", e, "pinhole", forms.va))}
                {cell("Near", pick("acuity", e, "near", forms.near))}{cell("Pressure (mmHg)", txt("acuity", e, "iop"))}<span />
                {cell("Sph", txt("acuity", e, "sph"))}{cell("Cyl", txt("acuity", e, "cyl"))}{cell("Axis", txt("acuity", e, "axis"))}
              </SimpleGrid></Box>)}
          </SimpleGrid></AccordionPanel></AccordionItem>
        <AccordionItem><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">Slit lamp and fundus</Text></AccordionButton>
          <AccordionPanel><SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            {eyes.map(([e, l]) => <Box key={e}><Text fontSize="sm" fontWeight="600" mb={1}>{l}</Text>
              <SimpleGrid columns={2} spacing={2}>
                {Object.entries(forms.exam).map(([k, opts]) => <React.Fragment key={k}>{cell(k.replaceAll("_", " "), pick("slitlamp", e, k, opts))}</React.Fragment>)}
                {cell("Cup to disc (0 to 1)", txt("slitlamp", e, "cdr"))}
              </SimpleGrid></Box>)}
          </SimpleGrid></AccordionPanel></AccordionItem>
        <AccordionItem><AccordionButton><Text flex="1" textAlign="left" fontSize="sm" fontWeight="600">Follow-up</Text></AccordionButton>
          <AccordionPanel><SimpleGrid columns={{ base: 1, md: 3 }} spacing={2}>
            <FormControl><FormLabel fontSize="xs" mb={0}>Eye</FormLabel><Select size="sm" isDisabled={locked} value={f.followup?.eye || "both"} onChange={(e) => setF((o) => ({ ...o, followup: { ...o.followup, eye: e.target.value } }))}>{["both", "right", "left"].map((x) => <option key={x}>{x}</option>)}</Select></FormControl>
            <FormControl><FormLabel fontSize="xs" mb={0}>Due on</FormLabel><Input size="sm" type="date" isDisabled={locked} value={f.followup?.due_date || ""} onChange={(e) => setF((o) => ({ ...o, followup: { ...o.followup, due_date: e.target.value } }))} /></FormControl>
            <FormControl><FormLabel fontSize="xs" mb={0}>For</FormLabel><Input size="sm" isDisabled={locked} value={f.followup?.reason || ""} onChange={(e) => setF((o) => ({ ...o, followup: { ...o.followup, reason: e.target.value } }))} /></FormControl>
          </SimpleGrid></AccordionPanel></AccordionItem>
      </Accordion>
      <FormControl mb={2}><FormLabel fontSize="sm" mb={1}>Eye notes</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} /></FormControl>
      <Text fontSize="xs" color="gray.500" mb={3}>Lens power calculation, surgery plans and eye images: <a href={`/eye/${patientId}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>open Eye Care</a>.</Text>
      <Footer locked={locked} busy={busy} save={save} what="eye findings" />
    </Box>
  );
}

// Pregnancy status and an antenatal visit. Starting a pregnancy, scans, vaccines and delivery stay on the Pregnancy Care page.
function ObGyn({ visitId, patientId }) {
  const { f, setF, locked, busy, save } = useRecord("obgyn", visitId, { visit: {}, notes: "" });
  const [forms, setForms] = useState(null), [p, setP] = useState(undefined);
  useEffect(() => { api.get("/ob/forms").then((r) => setForms(r.data)).catch(() => {}); api.get(`/ob/patient/${patientId}`).then((r) => setP(r.data)).catch(() => setP(null)); }, [patientId]);
  if (!forms || p === undefined) return <Spinner size="sm" />;
  const cur = p?.current?.status === "active" ? p.current : null, sm = cur ? p.summary : null;
  const v = f.visit || {}, setV = (k, val) => setF((o) => ({ ...o, visit: { ...o.visit, [k]: val } }));
  const num = (k, label, step) => <FormControl><FormLabel fontSize="xs" mb={0}>{label}</FormLabel><Input size="sm" type="number" step={step || "any"} isDisabled={locked} value={v[k] ?? ""} onChange={(e) => setV(k, e.target.value)} /></FormControl>;
  const pick = (k, label, opts) => <FormControl><FormLabel fontSize="xs" mb={0}>{label}</FormLabel><Select size="sm" isDisabled={locked} value={v[k] || opts[0]} onChange={(e) => setV(k, e.target.value)}>{opts.map((o) => <option key={o}>{o}</option>)}</Select></FormControl>;
  return (
    <Box>
      {cur ? <>
        <HStack spacing={2} mb={2} flexWrap="wrap">
          <Badge colorScheme="pink">{sm.ga.text} pregnant (trimester {sm.ga.trimester})</Badge>
          <Badge>Due {sm.edd}{sm.daysToEdd >= 0 ? `, in ${sm.daysToEdd} days` : ""}</Badge>
          <Badge>G{cur.gravida} P{cur.para} A{cur.abortions} L{cur.living}</Badge>
          {sm.nextVisit && <Badge colorScheme={sm.nextOverdue ? "red" : "gray"}>Next visit due {sm.nextVisit}</Badge>}
        </HStack>
        {sm.flags.map((x) => <Alert key={x} status="warning" mb={2} borderRadius="md" fontSize="sm"><AlertIcon />{x}</Alert>)}
        <Text fontWeight="600" fontSize="sm" mb={2}>Antenatal visit today</Text>
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={2} mb={2}>
          {num("bp_sys", "BP top")}{num("bp_dia", "BP bottom")}{num("weight", "Weight (kg)")}{num("fundal_height", "Fundal height (cm)")}
          {num("fhr", "Baby's heart rate")}{num("hb", "Haemoglobin")}{pick("presentation", "Baby's position", forms.presentation)}{pick("urine_protein", "Urine protein", forms.protein)}
          {pick("movements", "Movements", ["normal", "reduced"])}
          <FormControl display="flex" alignItems="end"><Checkbox isDisabled={locked} isChecked={!!v.oedema} onChange={(e) => setV("oedema", e.target.checked)}>Swelling (oedema)</Checkbox></FormControl>
        </SimpleGrid>
      </> : <Alert status="info" mb={3} borderRadius="md" fontSize="sm"><AlertIcon />No active pregnancy for this patient. For a gynaecology visit, use the notes below. To record antenatal care, <a href={`/pregnancy/${patientId}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>start a pregnancy on Pregnancy Care</a> first.</Alert>}
      <FormControl mb={2}><FormLabel fontSize="sm" mb={1}>{cur ? "Obstetric notes" : "Gynaecology notes"}</FormLabel><Textarea size="sm" rows={2} isDisabled={locked} value={f.notes} onChange={(e) => setF((o) => ({ ...o, notes: e.target.value }))} /></FormControl>
      {cur && <Text fontSize="xs" color="gray.500" mb={3}>Scans, vaccines and delivery: <a href={`/pregnancy/${patientId}`} target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>open Pregnancy Care</a>.</Text>}
      <Footer locked={locked} busy={busy} save={save} what={cur ? "antenatal visit" : "notes"} />
    </Box>
  );
}

// Today's dental visit: chart changes, treatment advised and the visit note. The full chart, plan approval and billing stay on the Dental page.
const DentalCare = React.lazy(() => import("../../pages/DentalCare"));
function Dental({ visitId, patientId, patientName }) {
  const [chart, setChart] = useState(false);
  const { f, setF, locked, busy, save } = useRecord("dental", visitId, { complaint: "", findings: "", procedure_notes: "", next_visit_on: "", teeth: [], plan: [], done_item_ids: [] });
  const [opt, setOpt] = useState(null), [d, setD] = useState(null);
  useEffect(() => { api.get("/dental/options").then((r) => setOpt(r.data)).catch(() => {}); api.get(`/dental/patient/${patientId}`).then((r) => setD(r.data.data)).catch(() => {}); }, [patientId]);
  if (!opt) return <Spinner size="sm" />;
  const accepted = (d?.plan || []).filter((p) => p.status === "accepted"), counts = {};
  (d?.teeth || []).forEach((t) => { if (t.condition !== "healthy") counts[t.condition] = (counts[t.condition] || 0) + 1; });
  const nice = (c) => c.replaceAll("_", " ");
  const field = (k, label, props = {}) => <FormControl><FormLabel fontSize="xs" mb={0}>{label}</FormLabel><Input size="sm" isDisabled={locked} value={f[k] ?? ""} onChange={(e) => setF((o) => ({ ...o, [k]: e.target.value }))} {...props} /></FormControl>;
  const rowsOf = (k, blank, render) => (
    <Box mb={3}>
      {(f[k] || []).map((r, i) => <HStack key={i} mb={1} align="end">{render(r, (kk, v) => setF((o) => ({ ...o, [k]: o[k].map((x, j) => (j === i ? { ...x, [kk]: v } : x)) })))}
        {!locked && <Button size="xs" variant="ghost" onClick={() => setF((o) => ({ ...o, [k]: o[k].filter((_, j) => j !== i) }))}>Remove</Button>}</HStack>)}
      {!locked && <Button size="xs" variant="outline" onClick={() => setF((o) => ({ ...o, [k]: [...(o[k] || []), blank] }))}>Add</Button>}
    </Box>
  );
  const tick = (id) => setF((o) => ({ ...o, done_item_ids: o.done_item_ids?.includes(id) ? o.done_item_ids.filter((x) => x !== id) : [...(o.done_item_ids || []), id] }));
  return (
    <Box>
      <Button colorScheme="teal" size="sm" mb={3} onClick={() => setChart(true)}>Open tooth chart, 3D jaw and implants</Button>
      {chart && <Modal isOpen onClose={() => { setChart(false); api.get(`/dental/patient/${patientId}`).then((r) => setD(r.data.data)).catch(() => {}); }} size="full" scrollBehavior="inside">
        <ModalOverlay /><ModalContent><ModalHeader>Dental chart, {patientName}</ModalHeader><ModalCloseButton />
          <ModalBody pb={6}><React.Suspense fallback={<Spinner />}><DentalCare patient={{ patient_id: patientId, first_name: patientName || "", last_name: "" }} /></React.Suspense></ModalBody>
        </ModalContent></Modal>}
      {d && <HStack spacing={2} mb={3} flexWrap="wrap">
        {Object.entries(counts).map(([c, n]) => <Badge key={c} colorScheme={["caries", "fractured", "mobile"].includes(c) ? "red" : "gray"}>{n} {nice(c)}</Badge>)}
        {!Object.keys(counts).length && <Badge>Chart: nothing recorded</Badge>}
        {d.totals.toDo > 0 && <Badge colorScheme="blue">To do: {accepted.length} procedure{accepted.length > 1 ? "s" : ""}, Rs {d.totals.toDo}</Badge>}
      </HStack>}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2} mb={3}>{field("complaint", "Complaint")}{field("findings", "Findings")}</SimpleGrid>
      {accepted.length > 0 && <Box mb={3}><Text fontSize="sm" fontWeight="600" mb={1}>Procedures done today (updates the chart)</Text>
        {accepted.map((p) => <Checkbox key={p.item_id} display="flex" isDisabled={locked} isChecked={f.done_item_ids?.includes(p.item_id)} onChange={() => tick(p.item_id)}>{p.procedure}{p.tooth ? `, tooth ${p.tooth}` : ""}</Checkbox>)}</Box>}
      <Text fontSize="sm" fontWeight="600" mb={1}>Tooth findings</Text>
      {rowsOf("teeth", { tooth: "", condition: "caries" }, (r, set) => <><FormControl w="90px"><FormLabel fontSize="xs" mb={0}>Tooth</FormLabel><Input size="sm" isDisabled={locked} value={r.tooth} onChange={(e) => set("tooth", e.target.value)} /></FormControl>
        <FormControl><FormLabel fontSize="xs" mb={0}>Condition</FormLabel><Select size="sm" isDisabled={locked} value={r.condition} onChange={(e) => set("condition", e.target.value)}>{opt.conditions.map((c) => <option key={c} value={c}>{nice(c)}</option>)}</Select></FormControl></>)}
      <Text fontSize="sm" fontWeight="600" mb={1}>Treatment advised</Text>
      {rowsOf("plan", { procedure: "Filling", tooth: "", cost: "" }, (r, set) => <><FormControl><FormLabel fontSize="xs" mb={0}>Procedure</FormLabel><Select size="sm" isDisabled={locked} value={r.procedure} onChange={(e) => set("procedure", e.target.value)}>{opt.procedures.map((p) => <option key={p.name}>{p.name}</option>)}</Select></FormControl>
        <FormControl w="90px"><FormLabel fontSize="xs" mb={0}>Tooth</FormLabel><Input size="sm" isDisabled={locked} value={r.tooth ?? ""} onChange={(e) => set("tooth", e.target.value)} /></FormControl>
        <FormControl w="110px"><FormLabel fontSize="xs" mb={0}>Cost</FormLabel><Input size="sm" type="number" isDisabled={locked} value={r.cost ?? ""} onChange={(e) => set("cost", e.target.value)} /></FormControl></>)}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={2} mb={3}>{field("procedure_notes", "Procedure notes")}{field("next_visit_on", "Next visit", { type: "date" })}</SimpleGrid>
      <Text fontSize="xs" color="gray.500" mb={3}>Patient approval of the plan, implant lot numbers and billing are in the chart above.</Text>
      <Footer locked={locked} busy={busy} save={save} what="chart changes, advised treatment and visit note" />
    </Box>
  );
}

export const PANELS = { paediatrics: Paediatrics, diabetology: Diabetology, psychiatry: Psychiatry, ophthalmology: Ophthalmology, obgyn: ObGyn, dental: Dental };

// who the doctor is and which specialty screen applies to this visit
export function useSpecialtyContext(visitId) {
  const [ctx, setCtx] = useState(null);
  useEffect(() => { if (visitId) api.get(`/consultation/context/${visitId}`).then((r) => setCtx(r.data)).catch(() => setCtx(null)); }, [visitId]);
  return ctx;
}
