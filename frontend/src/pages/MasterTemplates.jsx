import { API_ORIGIN } from "../utils/apiOrigin";
import React, { useCallback, useEffect, useState } from "react";
import {
  Badge, Box, Button, Checkbox, FormControl, FormLabel, HStack, Input, Modal, ModalBody, ModalCloseButton, ModalContent, ModalFooter, ModalHeader, ModalOverlay,
  Select, SimpleGrid, Table, Tbody, Td, Text, Textarea, Th, Thead, Tr, useDisclosure, useToast, VStack, Tabs, TabList, Tab, TabPanels, TabPanel, Alert, AlertIcon,
} from "@chakra-ui/react";
import AdminLayout from "../components/ui/Layout/AdminLayout";
import { PageHeader, SurfacePanel } from "../components/hims";

const API = import.meta.env.VITE_API_URL || (import.meta.env.VITE_API_BASE_URL || API_ORIGIN) + "/api";
const call = async (method, path, body) => {
  const res = await fetch(`${API}/master-templates${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.success === false) throw new Error(j.message || "Something went wrong");
  return j.data;
};
export const MASTER_LABELS = { roles: "Roles", designations: "Designations", departments: "Departments", specializations: "Specializations", qualifications: "Qualifications", leave_types: "Leave types", uoms: "Units of measure" };
const MASTERS = Object.keys(MASTER_LABELS);
const HINT = { leave_types: "One per line: Name | days | yes/no (carry forward)", uoms: "One per line: Name | unit" };

// one line per record, so a non-technical admin can edit a master like a list
const toText = (m, list = []) => list.map((i) => (m === "leave_types" ? `${i.name} | ${i.days ?? 0} | ${i.carry ? "yes" : "no"}` : m === "uoms" ? `${i.name} | ${i.unit || i.name}` : i.name)).join("\n");
const fromText = (m, text, old = []) => text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
  const [name, a, b] = l.split("|").map((x) => x.trim());
  const keep = old.find((o) => o.name.toLowerCase() === name.toLowerCase()) || {}; // keeps a module tag the editor does not show
  return m === "leave_types" ? { ...keep, name, days: Number(a) || 0, carry: /^y/i.test(b || "") } : m === "uoms" ? { ...keep, name, unit: a || name } : { ...keep, name };
});
const permText = (p = {}) => Object.entries(p).map(([r, c]) => `${r}: ${c.join(", ")}`).join("\n");
const permFrom = (t) => Object.fromEntries(t.split("\n").map((l) => l.split(":")).filter((x) => x[0].trim() && x[1]).map(([r, c]) => [r.trim().toLowerCase(), c.split(",").map((x) => x.trim()).filter(Boolean)]));

export default function MasterTemplates() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const [edit, setEdit] = useState(null); // { key|null, name, facility, description, modules, text:{}, perms }
  const [versions, setVersions] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [hid, setHid] = useState("");
  const [tpl, setTpl] = useState("");
  const [prev, setPrev] = useState(null);
  const [busy, setBusy] = useState(false);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const oops = (e) => toast({ status: "error", title: e.message, duration: 5000, isClosable: true });
  const load = useCallback(() => call("GET", "").then(setList).catch(oops), []); // eslint-disable-line
  useEffect(() => { load(); fetch(`${API}/hospital-info`).then((r) => r.json()).then((j) => setHospitals(j.data || [])).catch(() => {}); }, [load]);

  const open = async (key, copy) => {
    try {
      const t = key ? await call("GET", `/${key}`) : { name: "", facility: "clinic", description: "", modules: [], items: {}, permissions: {} };
      setVersions(t.versions || []);
      setEdit({ key: copy ? null : key, name: copy ? "" : t.name, facility: t.facility, description: t.description || "", modules: (t.modules || []).join(", "), items: t.items || {}, text: Object.fromEntries(MASTERS.map((m) => [m, toText(m, t.items?.[m])])), perms: permText(t.permissions), builtin: t.is_builtin });
      onOpen();
    } catch (e) { oops(e); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const body = { name: edit.name, facility: edit.facility, description: edit.description, modules: edit.modules.split(",").map((x) => x.trim()).filter(Boolean), items: Object.fromEntries(MASTERS.map((m) => [m, fromText(m, edit.text[m], edit.items[m])])), permissions: permFrom(edit.perms) };
      await (edit.key ? call("PUT", `/${edit.key}`, body) : call("POST", "", body));
      toast({ status: "success", title: edit.key ? "Saved as a new version. Hospitals already created are not changed." : "Template created" }); onClose(); load();
    } catch (e) { oops(e); } finally { setBusy(false); }
  };
  const dup = (k) => call("POST", `/${k}/duplicate`, {}).then(() => { toast({ status: "success", title: "Copy created" }); load(); }).catch(oops);
  const toggle = (t) => call("PATCH", `/${t.template_key}/active`, { is_active: !t.is_active }).then(load).catch(oops);
  const showVersion = (v) => call("GET", `/${edit.key}/versions/${v}`).then((s) => toast({ title: `Version ${v}: ${s.name}`, description: `${MASTERS.map((m) => `${MASTER_LABELS[m]} ${s.items?.[m]?.length || 0}`).join(", ")}`, duration: 9000, isClosable: true })).catch(oops);

  const hospitalPreview = async () => { setBusy(true); try { setPrev(await call("GET", `/hospitals/${hid}/preview${tpl ? `?template=${tpl}` : ""}`)); } catch (e) { oops(e); setPrev(null); } finally { setBusy(false); } };
  const hospitalApply = async () => {
    setBusy(true);
    try { const r = await call("POST", `/hospitals/${hid}/apply`, tpl ? { template: tpl } : {}); setPrev(null); toast({ status: "success", title: `Added ${r.new}. Already there ${r.existing}, skipped ${r.skipped}, conflicts ${r.conflicting}, failed ${r.failed}.`, duration: 9000, isClosable: true }); }
    catch (e) { oops(e); } finally { setBusy(false); }
  };

  return (
    <AdminLayout>
      <PageHeader title="Default master templates" subtitle="The starting roles, departments and other lists a new hospital or clinic gets. Hospitals can change theirs freely afterwards." />
      <Tabs variant="enclosed" mt={4}>
        <TabList><Tab>Templates</Tab><Tab>Existing hospitals</Tab></TabList>
        <TabPanels>
          <TabPanel px={0}>
            <HStack mb={3} justify="flex-end"><Button colorScheme="blue" onClick={() => open(null)}>New template</Button></HStack>
            <SurfacePanel>
              <Box overflowX="auto"><Table size="sm">
                <Thead><Tr><Th>Template</Th><Th>For</Th><Th>Roles</Th><Th>Departments</Th><Th>Specializations</Th><Th>Version</Th><Th>Status</Th><Th /></Tr></Thead>
                <Tbody>{list.map((t) => (
                  <Tr key={t.template_key}>
                    <Td><Text fontWeight="semibold">{t.name}</Text><Text fontSize="xs" color="gray.500">{t.description}</Text>{t.is_builtin && <Badge>Built in</Badge>}</Td>
                    <Td>{t.facility === "clinic" ? "Clinic" : "Hospital"}</Td><Td>{t.counts.roles}</Td><Td>{t.counts.departments}</Td><Td>{t.counts.specializations}</Td><Td>{t.version}</Td>
                    <Td><Badge colorScheme={t.is_active ? "green" : "gray"}>{t.is_active ? "On" : "Off"}</Badge></Td>
                    <Td><HStack spacing={1}><Button size="xs" onClick={() => open(t.template_key)}>View / edit</Button><Button size="xs" variant="outline" onClick={() => dup(t.template_key)}>Duplicate</Button><Button size="xs" variant="outline" onClick={() => toggle(t)}>{t.is_active ? "Turn off" : "Turn on"}</Button></HStack></Td>
                  </Tr>))}</Tbody>
              </Table></Box>
            </SurfacePanel>
          </TabPanel>
          <TabPanel px={0}>
            <SurfacePanel>
              <VStack align="stretch" spacing={3}>
                <Text fontSize="sm">Adds only what is missing. Nothing the hospital renamed, switched off, deleted or set up is changed, and permissions are never overwritten. It never runs by itself.</Text>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                  <FormControl><FormLabel>Hospital</FormLabel><Select placeholder="Choose a hospital" value={hid} onChange={(e) => { setHid(e.target.value); setPrev(null); }}>{hospitals.map((h) => <option key={h.hospital_id} value={h.hospital_id}>{h.hospital_name}</option>)}</Select></FormControl>
                  <FormControl><FormLabel>Template</FormLabel><Select placeholder="Its own template, or the standard one" value={tpl} onChange={(e) => { setTpl(e.target.value); setPrev(null); }}>{list.filter((t) => t.is_active).map((t) => <option key={t.template_key} value={t.template_key}>{t.name}</option>)}</Select></FormControl>
                </SimpleGrid>
                <HStack><Button isDisabled={!hid} isLoading={busy} onClick={hospitalPreview}>Preview</Button></HStack>
                {prev && (
                  <Box borderWidth="1px" borderRadius="md" p={3}>
                    <Text fontWeight="semibold" mb={2}>{prev.hospital}: {prev.template.name}</Text>
                    <Table size="sm"><Thead><Tr><Th>List</Th><Th>Will add</Th><Th>Already there</Th><Th>Skipped</Th><Th>Conflict</Th></Tr></Thead>
                      <Tbody>{MASTERS.map((m) => <Tr key={m}><Td>{MASTER_LABELS[m]}</Td><Td>{prev.masters[m].new}</Td><Td>{prev.masters[m].existing}</Td><Td>{prev.masters[m].skipped}</Td><Td>{prev.masters[m].conflicting}</Td></Tr>)}</Tbody></Table>
                    <Text fontSize="sm" mt={2}>Permissions: {prev.permissions.filter((p) => p.tabs).map((p) => `${p.role} (${p.tabs})`).join(", ") || "none to add"}. Roles that already have access settings are left alone.</Text>
                    <Button mt={3} colorScheme="blue" isDisabled={!prev.totals.new && !prev.permissions.some((p) => p.tabs)} isLoading={busy} onClick={hospitalApply}>Initialize missing default masters ({prev.totals.new} to add)</Button>
                  </Box>)}
              </VStack>
            </SurfacePanel>
          </TabPanel>
        </TabPanels>
      </Tabs>

      <Modal isOpen={isOpen} onClose={onClose} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        {edit && <ModalContent>
          <ModalHeader>{edit.key ? `Template: ${edit.name}` : "New template"}</ModalHeader><ModalCloseButton />
          <ModalBody>
            <VStack align="stretch" spacing={3}>
              {edit.key && <Alert status="info" fontSize="sm"><AlertIcon />Saving makes a new version. Hospitals that already used this template keep what they have.</Alert>}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                <FormControl isRequired><FormLabel>Name</FormLabel><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></FormControl>
                <FormControl><FormLabel>For</FormLabel><Select value={edit.facility} onChange={(e) => setEdit({ ...edit, facility: e.target.value })}><option value="clinic">Clinic</option><option value="hospital">Hospital</option></Select></FormControl>
              </SimpleGrid>
              <FormControl><FormLabel>Description</FormLabel><Input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></FormControl>
              <FormControl><FormLabel>Modules this set assumes</FormLabel><Input value={edit.modules} onChange={(e) => setEdit({ ...edit, modules: e.target.value })} placeholder="e.g. pharmacy, lab" /></FormControl>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                {MASTERS.map((m) => <FormControl key={m}><FormLabel>{MASTER_LABELS[m]} ({edit.text[m].split("\n").filter((x) => x.trim()).length})</FormLabel><Textarea rows={7} fontSize="sm" value={edit.text[m]} onChange={(e) => setEdit({ ...edit, text: { ...edit.text, [m]: e.target.value } })} />{HINT[m] && <Text fontSize="xs" color="gray.500">{HINT[m]}</Text>}</FormControl>)}
              </SimpleGrid>
              <FormControl><FormLabel>Starting permissions</FormLabel><Textarea rows={6} fontSize="sm" value={edit.perms} onChange={(e) => setEdit({ ...edit, perms: e.target.value })} /><Text fontSize="xs" color="gray.500">One role per line: role: menu codes. Only menu codes that exist are used. Admin roles cannot be added here.</Text></FormControl>
              {edit.key && versions.length > 0 && <HStack wrap="wrap"><Text fontSize="sm">Earlier versions:</Text>{versions.map((v) => <Button key={v.version} size="xs" variant="outline" onClick={() => showVersion(v.version)}>v{v.version}</Button>)}</HStack>}
            </VStack>
          </ModalBody>
          <ModalFooter><Button variant="ghost" mr={2} onClick={onClose}>Cancel</Button><Button colorScheme="blue" isLoading={busy} onClick={save} isDisabled={!edit.name.trim()}>Save</Button></ModalFooter>
        </ModalContent>}
      </Modal>
    </AdminLayout>
  );
}
