import { API_ORIGIN } from "../utils/apiOrigin";
import React, { useEffect, useState } from "react";
import { Box, Button, Checkbox, FormControl, FormHelperText, FormLabel, HStack, Select, Text, Wrap, WrapItem, Badge, Collapse, VStack } from "@chakra-ui/react";
import { MASTER_LABELS } from "../pages/MasterTemplates";

const API = import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";
const post = (path, body) => fetch(`${API}/master-templates${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then((r) => r.json());

// Registration: pick the starting set, see what it will create, optionally untick items. value = { template, initialize, exclude }
export default function MasterDataBox({ facility, value, onChange }) {
  const [templates, setTemplates] = useState([]);
  const [prev, setPrev] = useState(null);
  const [custom, setCustom] = useState(false);
  const std = facility === "clinic" ? "general-clinic" : "general-hospital";

  // a bigger place can still have one speciality: it gets the general hospital lists and the speciality's own
  const fits = (t) => t.facility === facility || (facility === "hospital" && !["general-clinic", "multi-speciality-clinic"].includes(t.template_key));

  useEffect(() => { fetch(`${API}/master-templates`).then((r) => r.json()).then((j) => setTemplates((j.data || []).filter((t) => t.is_active))).catch(() => {}); }, []);
  // recommended template follows the facility type, unless the person picked one of the right kind
  useEffect(() => {
    const ok = templates.find((t) => t.template_key === value.template && fits(t));
    if (!ok) onChange({ ...value, template: std, exclude: {} });
  }, [facility, templates]); // eslint-disable-line
  useEffect(() => {
    if (!value.initialize || !value.template) { setPrev(null); return; }
    post("/preview", { template: value.template, facility, exclude: value.exclude }).then((j) => setPrev(j.success ? j.data : null)).catch(() => setPrev(null));
  }, [value.template, value.initialize, value.exclude, facility]);

  const own = templates.filter(fits);
  const untick = (m, name) => { const cur = value.exclude?.[m] || []; onChange({ ...value, exclude: { ...value.exclude, [m]: cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name] } }); };
  if (!templates.length) return null;

  return (
    <Box gridColumn={{ md: "span 2" }} borderWidth="1px" borderRadius="md" p={4}>
      <Text fontWeight="bold" mb={2}>Default master data</Text>
      <FormControl mb={2}>
        <FormLabel fontSize="sm">Speciality</FormLabel>
        <Select size="md" value={value.template} onChange={(e) => onChange({ ...value, template: e.target.value, exclude: {} })}>
          {own.map((t) => <option key={t.template_key} value={t.template_key}>{t.name}{t.template_key === std ? " (recommended)" : ""}</option>)}
        </Select>
        <FormHelperText>{own.find((t) => t.template_key === value.template)?.description}{facility === "hospital" && own.find((t) => t.template_key === value.template)?.facility === "clinic" && " The general ward, lab and pharmacy lists are added too."}</FormHelperText>
      </FormControl>
      <Checkbox isChecked={value.initialize} onChange={(e) => onChange({ ...value, initialize: e.target.checked })}>Automatically initialize default master data</Checkbox>
      {value.initialize && prev && (
        <Box mt={3}>
          <Wrap spacing={2}>{Object.keys(MASTER_LABELS).map((m) => <WrapItem key={m}><Badge px={2} py={1} borderRadius="md">{MASTER_LABELS[m]}: {prev.counts[m]}</Badge></WrapItem>)}</Wrap>
          <Text fontSize="xs" color="gray.500" mt={2}>Only names are created. No staff, patients, prices, rooms or stock. You can change everything later.</Text>
          <Button size="xs" mt={2} variant="outline" onClick={() => setCustom(!custom)}>{custom ? "Hide" : "Preview and customize"}</Button>
          <Collapse in={custom} animateOpacity>
            <VStack align="stretch" spacing={3} mt={3} maxH="320px" overflowY="auto">
              {Object.keys(MASTER_LABELS).map((m) => (
                <Box key={m}><Text fontSize="sm" fontWeight="semibold">{MASTER_LABELS[m]}</Text>
                  <Wrap spacing={3}>{[...prev.names[m], ...(value.exclude?.[m] || []).filter((x) => !prev.names[m].includes(x))].map((n) => <WrapItem key={n}><Checkbox size="sm" isChecked={!(value.exclude?.[m] || []).includes(n)} onChange={() => untick(m, n)}>{n}</Checkbox></WrapItem>)}</Wrap></Box>
              ))}
            </VStack>
          </Collapse>
        </Box>
      )}
    </Box>
  );
}
