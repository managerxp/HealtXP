// Specialty tab of the consultation. Add a specialty by adding one entry to PANELS (key from backend/utils/specialty.js).
import React, { useEffect, useState } from "react";
import { Alert, AlertIcon, Badge, Box, Button, FormControl, FormLabel, HStack, Input, Select, SimpleGrid, Text, Textarea, useToast } from "@chakra-ui/react";
import { api } from "../../utils/api";

const STAGES = ["not assessed", "on track", "concern"];
const AREAS = [["gross_motor", "Gross motor"], ["fine_motor", "Fine motor"], ["language", "Language"], ["social", "Social"]];

function Paediatrics({ visitId, patientId, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ growth: { weight: "", height: "", head: "" }, development: {}, feeding: "", notes: "" });
  const [status, setStatus] = useState("draft"), [vax, setVax] = useState(null), [busy, setBusy] = useState(false);
  const locked = status === "final";
  useEffect(() => {
    api.get(`/consultation/${visitId}/specialty/paediatrics`).then((r) => { const d = r.data.data; if (d) { setF((o) => ({ ...o, ...d.data, growth: { ...o.growth, ...(d.data.growth || {}) } })); setStatus(d.status); } }).catch(() => {});
    api.get(`/paeds/patient/${patientId}`).then((r) => setVax(r.data)).catch(() => {});
  }, [visitId, patientId]);
  const save = async (final) => {
    setBusy(true);
    try { await api.put(`/consultation/${visitId}/specialty/paediatrics`, { status: final ? "final" : "draft", data: f }); setStatus(final ? "final" : "draft"); toast({ title: final ? "Specialty record finalised" : "Draft saved", status: "success", duration: 2500 }); onSaved?.(); }
    catch (e) { toast({ title: e.response?.data?.message || "Could not save", status: "error" }); }
    setBusy(false);
  };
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
      <HStack>
        {locked ? <Badge colorScheme="green">Final</Badge> : <><Button size="sm" variant="outline" isLoading={busy} onClick={() => save(false)}>Save draft</Button><Button size="sm" colorScheme="blue" isLoading={busy} onClick={() => save(true)}>Finalise</Button></>}
        {!locked && <Text fontSize="xs" color="gray.500">Finalising adds today's growth to the child's growth history and locks this record.</Text>}
      </HStack>
    </Box>
  );
}

export const PANELS = { paediatrics: Paediatrics };

// who the doctor is and which specialty screen applies to this visit
export function useSpecialtyContext(visitId) {
  const [ctx, setCtx] = useState(null);
  useEffect(() => { if (visitId) api.get(`/consultation/context/${visitId}`).then((r) => setCtx(r.data)).catch(() => setCtx(null)); }, [visitId]);
  return ctx;
}
