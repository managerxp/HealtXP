// "Forms" tab of the consultation: the hospital's own forms (built in Custom Forms), filled for this patient.
// Filling opens the existing form page in a new tab so the consultation stays as it is.
import React, { useEffect, useState } from "react";
import { Box, Button, HStack, Text, VStack } from "@chakra-ui/react";
import { api } from "../../utils/api";

export default function FormsPanel({ patientId }) {
  const [forms, setForms] = useState(null), [done, setDone] = useState([]);
  const load = () => {
    api.get("/custom-forms").then((r) => setForms(r.data.data.filter((f) => f.status === "published"))).catch(() => setForms([]));
    api.get(`/custom-forms/patient/${patientId}/entries`).then((r) => setDone(r.data.data)).catch(() => setDone([]));
  };
  useEffect(load, [patientId]);
  const go = (path) => window.open(path, "_blank", "noopener");
  if (!forms) return <Text fontSize="sm">Loading…</Text>;
  return (
    <Box>
      <Text fontSize="sm" fontWeight="600" mb={1}>Fill a form for this patient</Text>
      <VStack align="stretch" spacing={1} mb={4}>
        {forms.map((f) => <HStack key={f.form_id} justify="space-between" borderWidth="1px" borderRadius="md" px={3} py={2}><Text fontSize="sm">{f.name}</Text><Button size="xs" colorScheme="teal" onClick={() => go(`/custom-forms/fill/${f.form_id}/${patientId}`)}>Fill</Button></HStack>)}
        {!forms.length && <Text fontSize="sm" color="gray.500">No published forms yet. An admin can design them under Custom Forms.</Text>}
      </VStack>
      <HStack justify="space-between" mb={1}><Text fontSize="sm" fontWeight="600">Already filled</Text><Button size="xs" variant="ghost" onClick={load}>Refresh</Button></HStack>
      <VStack align="stretch" spacing={1}>
        {done.map((e) => <HStack key={e.entry_id} justify="space-between" borderWidth="1px" borderRadius="md" px={3} py={2}><Text fontSize="sm">{e.form_name} <Text as="span" fontSize="xs" color="gray.500">{new Date(e.filled_at).toLocaleDateString("en-IN")} · {e.filled_by_name}</Text></Text><Button size="xs" variant="outline" onClick={() => go(`/custom-forms/entry/${e.entry_id}`)}>Open</Button></HStack>)}
        {!done.length && <Text fontSize="sm" color="gray.500">Nothing filled yet.</Text>}
      </VStack>
    </Box>
  );
}
