// Specialty tab of the consultation. Add a specialty by adding one entry to PANELS (key from backend/utils/specialty.js).
import React, { useEffect, useState } from "react";
import { Alert, AlertIcon, Badge, Box, Button, FormControl, FormLabel, HStack, Input, Select, SimpleGrid, Text, Textarea, useToast } from "@chakra-ui/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from "recharts";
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

export const PANELS = { paediatrics: Paediatrics, diabetology: Diabetology };

// who the doctor is and which specialty screen applies to this visit
export function useSpecialtyContext(visitId) {
  const [ctx, setCtx] = useState(null);
  useEffect(() => { if (visitId) api.get(`/consultation/context/${visitId}`).then((r) => setCtx(r.data)).catch(() => setCtx(null)); }, [visitId]);
  return ctx;
}
