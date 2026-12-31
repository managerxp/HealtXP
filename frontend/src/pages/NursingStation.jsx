import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Box, Button, Heading, HStack, Input, Select, Textarea, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, Checkbox, Tabs, TabList, TabPanels, Tab, TabPanel,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid } from "../components/rechartsCompat";
import { api } from "../utils/api";

const TZ = new Date().getTimezoneOffset();
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const nowLocal = () => new Date(Date.now() - TZ * 60000).toISOString().slice(0, 16);
const todayStr = () => nowLocal().slice(0, 10);
const LEVEL = { high: "red", medium: "orange", "low-medium": "yellow", low: "green" };
const errText = (e, f) => e.response?.data?.message || f;
const News = ({ n }) => n ? <Badge colorScheme={LEVEL[n.level]} title={n.action}>NEWS {n.score}</Badge> : <Text as="span" color="gray.400" fontSize="sm">no score</Text>;

function Ward() {
  const [rows, setRows] = useState(null), nav = useNavigate();
  useEffect(() => { api.get("/nursing/ward", { params: { tz: TZ } }).then((r) => setRows(r.data.data)).catch(() => setRows([])); }, []);
  return (<Box p={6} maxW="900px"><Heading size="md" mb={1}>Nursing station</Heading>
    <Text color="gray.600" fontSize="sm" mb={3}>Admitted patients, sickest first (by early warning score). Open a patient for observations, the medicine round and care plans.</Text>
    {!rows ? <Text>Loading…</Text> : <Table size="sm" bg="white"><Thead><Tr><Th>Patient</Th><Th>Early warning</Th><Th>Medicines today</Th><Th>Admitted</Th></Tr></Thead>
      <Tbody>{rows.map((r) => <Tr key={r.admission_id} cursor="pointer" onClick={() => nav(`/nursing/${r.admission_id}`)}><Td>{r.first_name} {r.last_name} <Text as="span" fontSize="xs" color="gray.500">{r.umr_no}</Text></Td>
        <Td><News n={r.news} /> {r.news && <Text as="span" fontSize="xs" color="gray.500">{when(r.news.at)}</Text>}</Td><Td>{r.dosesToday} doses {r.overdue > 0 && <Badge colorScheme="red">{r.overdue} overdue</Badge>}</Td><Td>{when(r.admission_time)}</Td></Tr>)}
        {!rows.length && <Tr><Td colSpan={4}><Text color="gray.500">No patients admitted.</Text></Td></Tr>}</Tbody></Table>}</Box>);
}
export default function NursingStation() { const { admissionId } = useParams(); return admissionId ? <Patient id={admissionId} /> : <Ward />; }

const num = (label, v, set, step) => <FormControl key={label}><FormLabel fontSize="sm" mb={0}>{label}</FormLabel><Input size="sm" type="number" step={step || "any"} value={v ?? ""} onChange={(e) => set(e.target.value)} /></FormControl>;

function Patient({ id }) {
  const [d, setD] = useState(null), [forms, setForms] = useState(null), [sch, setSch] = useState(null), [err, setErr] = useState(""), [kind, setKind] = useState("vitals"), [f, setF] = useState({}), [formErr, setFormErr] = useState(""), [date, setDate] = useState(todayStr());
  const add = useDisclosure(), toast = useToast(), nav = useNavigate();
  const load = useCallback(() => api.get(`/nursing/admission/${id}`).then((r) => setD(r.data)).catch((e) => setErr(errText(e, "Could not load this patient."))), [id]);
  const loadSch = useCallback(() => api.get(`/nursing/admission/${id}/schedule`, { params: { tz: TZ, date } }).then((r) => setSch(r.data)).catch(() => {}), [id, date]);
  useEffect(() => { load(); api.get("/nursing/forms").then((r) => setForms(r.data)); }, [load]);
  useEffect(() => { loadSch(); }, [loadSch]);
  const refresh = () => { load(); loadSch(); };
  const open = (k, init) => { setKind(k); setFormErr(""); setF(init || (k === "vitals" ? { consciousness: "alert" } : k === "order" ? { route: "oral", start_date: todayStr(), times: "08:00, 20:00" } : {})); add.onOpen(); };
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    try {
      if (kind === "vitals") await api.post(`/nursing/admission/${id}/vitals`, f);
      else if (kind === "order") { const r = await api.post(`/nursing/admission/${id}/orders`, { ...f, times: String(f.times || "").split(/[,\s]+/).filter(Boolean) }); if (r.data.warning) toast({ status: "warning", title: r.data.warning, duration: 9000 }); }
      else if (kind === "plan") await api.post(`/nursing/admission/${id}/careplans`, f);
      else if (kind === "dose") { const r = await api.post(`/nursing/orders/${f.order_id}/dose`, { tz: TZ, status: f.status, reason: f.reason, scheduled_at: f.at }); if (r.data.warning) toast({ status: "warning", title: r.data.warning, duration: 9000 }); }
      else if (kind === "close") await api.patch(`/nursing/careplans/${f.plan_id}`, { status: f.status, evaluation: f.evaluation });
      add.onClose(); toast({ status: "success", title: "Saved" }); refresh();
    } catch (e) { setFormErr(errText(e, "Could not save")); }
  };
  const act = async (fn) => { try { await fn(); refresh(); } catch (e) { toast({ status: "error", title: errText(e, "Could not do that") }); } };
  if (err) return <Box p={6}><Alert status="error"><AlertIcon />{err}</Alert></Box>;
  if (!d || !forms) return <Box p={6}>Loading…</Box>;
  const { admission: a, vitals, orders, plans } = d, active = a.status === "admitted", last = vitals.find((v) => v.news);
  const chart = [...vitals].filter((v) => v.news).reverse().map((v) => ({ t: when(v.recorded_at), score: v.news.score, pulse: v.pulse_rate, sbp: v.blood_pressure_systolic, temp: Number(v.temperature), spo2: Number(v.spo2), rr: v.respiratory_rate }));

  return (
    <Box p={6}>
      <Box mb={3}><Button size="xs" variant="link" onClick={() => nav("/nursing")}>Back to ward</Button><Heading size="md">{a.first_name} {a.last_name}</Heading><Text fontSize="sm" color="gray.600">{a.umr_no}{a.diagnosis ? ` · ${a.diagnosis}` : ""}{a.allergies ? ` · Allergies: ${a.allergies}` : ""}</Text></Box>
      {!active && <Alert status="info" borderRadius="md" mb={3}><AlertIcon />This patient has been discharged. Records are read only.</Alert>}
      {last && last.news.level !== "low" && <Alert status={last.news.level === "high" ? "error" : "warning"} borderRadius="md" mb={3}><AlertIcon />NEWS {last.news.score} at {when(last.recorded_at)}. {last.news.action}</Alert>}
      <Tabs variant="enclosed" isLazy>
        <TabList><Tab>Observations</Tab><Tab>Medicine round</Tab><Tab>Care plans</Tab></TabList>
        <TabPanels>
          <TabPanel px={0}>
            {active && <Button size="sm" colorScheme="blue" mb={3} onClick={() => open("vitals")}>+ Record observations</Button>}
            {chart.length > 1 && <Box bg="white" borderWidth="1px" borderRadius="md" p={2} mb={3} h="230px"><ResponsiveContainer><LineChart data={chart}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="t" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 11 }} domain={[0, "dataMax + 2"]} /><Tooltip /><ReferenceLine y={5} stroke="orange" strokeDasharray="4 4" /><ReferenceLine y={7} stroke="red" strokeDasharray="4 4" /><Line type="monotone" dataKey="score" name="NEWS score" stroke="#2b6cb0" strokeWidth={2} /></LineChart></ResponsiveContainer></Box>}
            <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>When</Th><Th>Score</Th><Th>Temp</Th><Th>BP</Th><Th>Pulse</Th><Th>Breaths</Th><Th>SpO2</Th><Th>Alert</Th><Th /></Tr></Thead>
              <Tbody>{vitals.map((v) => <Tr key={v.vital_id}><Td whiteSpace="nowrap">{when(v.recorded_at)}</Td><Td><News n={v.news} /></Td><Td>{v.temperature}</Td><Td>{v.blood_pressure_systolic}/{v.blood_pressure_diastolic}</Td><Td>{v.pulse_rate}</Td><Td>{v.respiratory_rate}</Td><Td>{v.spo2}{v.on_oxygen ? " (O2)" : ""}</Td><Td>{v.consciousness || "-"}</Td><Td><Button size="xs" variant="ghost" onClick={() => window.confirm("Remove this reading?") && act(() => api.delete(`/nursing/vitals/${v.vital_id}`))}>Remove</Button></Td></Tr>)}
                {!vitals.length && <Tr><Td colSpan={9}><Text color="gray.500">No observations yet.</Text></Td></Tr>}</Tbody></Table></Box>
            <Text fontSize="xs" color="gray.500" mt={2}>Score is the NEWS2 early warning score (oxygen scale 1). It does not replace clinical judgement, and does not suit children or pregnant women.</Text>
          </TabPanel>
          <TabPanel px={0}>
            <HStack mb={3} flexWrap="wrap"><Input type="date" size="sm" maxW="170px" value={date} onChange={(e) => setDate(e.target.value)} />{active && <Button size="sm" colorScheme="blue" onClick={() => open("order")}>+ Medicine order</Button>}</HStack>
            <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Time</Th><Th>Medicine</Th><Th>Dose</Th><Th>Route</Th><Th>Status</Th><Th /></Tr></Thead>
              <Tbody>{(sch?.data || []).map((s) => <Tr key={s.order_id + s.at}><Td>{s.time}</Td><Td>{s.medicine}{s.instructions && <Text fontSize="xs" color="gray.500">{s.instructions}</Text>}</Td><Td>{s.dose}</Td><Td>{s.route}</Td>
                <Td><Badge colorScheme={{ given: "green", overdue: "red", due: "orange", upcoming: "gray" }[s.status] || "purple"}>{s.status.replace("_", " ")}</Badge>{s.by && <Text as="span" fontSize="xs" color="gray.500"> {s.by}</Text>}{s.reason && <Text fontSize="xs" color="gray.500">{s.reason}</Text>}</Td>
                <Td>{active && ["overdue", "due", "upcoming"].includes(s.status) && <HStack><Button size="xs" colorScheme="green" onClick={() => act(() => api.post(`/nursing/orders/${s.order_id}/dose`, { tz: TZ, status: "given", scheduled_at: s.at }).then((r) => r.data.warning && toast({ status: "warning", title: r.data.warning, duration: 9000 })))}>Give</Button><Button size="xs" variant="outline" onClick={() => open("dose", { order_id: s.order_id, at: s.at, status: "held", title: `${s.medicine} ${s.time}` })}>Not given</Button></HStack>}</Td></Tr>)}
                {sch && !sch.data.length && <Tr><Td colSpan={6}><Text color="gray.500">No scheduled doses on this day.</Text></Td></Tr>}</Tbody></Table></Box>
            {sch?.prn.length > 0 && <><Text fontWeight="600" mt={4} mb={1}>When needed</Text><Table size="sm" bg="white"><Tbody>{sch.prn.map((p) => <Tr key={p.order_id}><Td>{p.medicine} {p.dose} ({p.route})<Text fontSize="xs" color="gray.500">{p.last ? `Last given ${when(p.last.given_at)} by ${p.last.by_name}` : "Not given yet"}</Text></Td><Td>{active && <Button size="xs" colorScheme="green" onClick={() => act(() => api.post(`/nursing/orders/${p.order_id}/dose`, { tz: TZ, status: "given" }).then((r) => r.data.warning && toast({ status: "warning", title: r.data.warning, duration: 9000 })))}>Give now</Button>}</Td></Tr>)}</Tbody></Table></>}
            <Text fontWeight="600" mt={4} mb={1}>Orders</Text>
            <Table size="sm" bg="white"><Tbody>{orders.map((o) => <Tr key={o.order_id}><Td>{o.medicine} {o.dose} ({o.route}) {o.prn ? "only when needed" : (o.times || []).join(", ")}<Text fontSize="xs" color="gray.500">From {o.start_date}{o.end_date ? ` to ${o.end_date}` : ""}. Ordered by {o.ordered_by_name}</Text></Td><Td><Badge colorScheme={o.status === "active" ? "green" : "gray"}>{o.status}</Badge></Td><Td>{active && o.status === "active" && <Button size="xs" variant="outline" onClick={() => window.confirm("Stop this order?") && act(() => api.patch(`/nursing/orders/${o.order_id}/stop`))}>Stop</Button>}</Td></Tr>)}
              {!orders.length && <Tr><Td><Text color="gray.500">No medicine orders.</Text></Td></Tr>}</Tbody></Table>
            <Text fontSize="xs" color="gray.500" mt={2}>This is the nurses' round for orders typed here. Pharmacy dispensing tickets are separate. A dose is overdue one hour after its time.</Text>
          </TabPanel>
          <TabPanel px={0}>
            {active && <Button size="sm" colorScheme="blue" mb={3} onClick={() => open("plan")}>+ Care plan</Button>}
            <VStack align="stretch">{plans.map((p) => <Box key={p.plan_id} borderWidth="1px" borderRadius="md" p={3} bg="white"><HStack justify="space-between"><Text fontWeight="600">{p.problem}</Text><Badge colorScheme={{ active: "blue", met: "green", not_met: "red", cancelled: "gray" }[p.status]}>{p.status.replace("_", " ")}</Badge></HStack>
              <Text fontSize="sm"><b>Goal:</b> {p.goal}{p.target_date ? ` (by ${String(p.target_date).slice(0, 10)})` : ""}</Text><Text fontSize="sm"><b>Nursing actions:</b> {p.interventions}</Text>
              {p.evaluation && <Text fontSize="sm"><b>Outcome:</b> {p.evaluation} <Text as="span" fontSize="xs" color="gray.500">({p.reviewed_by_name})</Text></Text>}<Text fontSize="xs" color="gray.500">Started by {p.created_by_name}, {when(p.created_at)}</Text>
              {active && p.status === "active" && <HStack mt={2}><Button size="xs" onClick={() => open("close", { plan_id: p.plan_id, status: "met", title: p.problem })}>Close plan</Button></HStack>}</Box>)}
              {!plans.length && <Text color="gray.500">No care plans yet.</Text>}</VStack>
          </TabPanel>
        </TabPanels>
      </Tabs>

      <Modal isOpen={add.isOpen} onClose={add.onClose} size="lg" scrollBehavior="inside"><ModalOverlay /><ModalContent><ModalHeader>{{ vitals: "Observations", order: "Medicine order", plan: "Care plan", dose: `Not given: ${f.title || ""}`, close: `Close plan: ${f.title || ""}` }[kind]}</ModalHeader><ModalCloseButton />
        <ModalBody><VStack align="stretch" spacing={3}>
          {formErr && <Alert status="error" borderRadius="md"><AlertIcon />{formErr}</Alert>}
          {kind === "vitals" && <><HStack>{num("Temperature (C)", f.temperature, (v) => set("temperature", v), 0.1)}{num("BP top", f.sbp, (v) => set("sbp", v), 1)}{num("BP bottom", f.dbp, (v) => set("dbp", v), 1)}</HStack>
            <HStack>{num("Pulse", f.pulse, (v) => set("pulse", v), 1)}{num("Breaths a minute", f.rr, (v) => set("rr", v), 1)}{num("Oxygen saturation %", f.spo2, (v) => set("spo2", v), 1)}</HStack>
            <HStack><FormControl><FormLabel fontSize="sm" mb={0}>Alertness</FormLabel><Select size="sm" value={f.consciousness} onChange={(e) => set("consciousness", e.target.value)}>{forms.consciousness.map((x) => <option key={x}>{x}</option>)}</Select></FormControl>{num("Blood glucose", f.glucose, (v) => set("glucose", v))}{num("Pain 0-10", f.pain, (v) => set("pain", v), 1)}</HStack>
            <Checkbox isChecked={!!f.oxygen} onChange={(e) => set("oxygen", e.target.checked)}>Patient is on oxygen</Checkbox>
            <FormControl><FormLabel fontSize="sm">When</FormLabel><Input size="sm" type="datetime-local" max={nowLocal()} value={f.recordedAt || nowLocal()} onChange={(e) => set("recordedAt", e.target.value)} /></FormControl></>}
          {kind === "order" && <><FormControl isRequired><FormLabel>Medicine</FormLabel><Input value={f.medicine || ""} onChange={(e) => set("medicine", e.target.value)} /></FormControl>
            <HStack><FormControl isRequired><FormLabel>Dose</FormLabel><Input value={f.dose || ""} onChange={(e) => set("dose", e.target.value)} placeholder="500 mg" /></FormControl><FormControl><FormLabel>Route</FormLabel><Select value={f.route} onChange={(e) => set("route", e.target.value)}>{forms.routes.map((x) => <option key={x}>{x}</option>)}</Select></FormControl></HStack>
            <Checkbox isChecked={!!f.prn} onChange={(e) => set("prn", e.target.checked)}>Only when needed</Checkbox>
            {!f.prn && <FormControl><FormLabel>Dose times (24-hour, comma separated)</FormLabel><Input value={f.times || ""} onChange={(e) => set("times", e.target.value)} /></FormControl>}
            <HStack><FormControl><FormLabel>Start</FormLabel><Input type="date" value={f.start_date} onChange={(e) => set("start_date", e.target.value)} /></FormControl><FormControl><FormLabel>Stop after (optional)</FormLabel><Input type="date" value={f.end_date || ""} onChange={(e) => set("end_date", e.target.value)} /></FormControl></HStack>
            <FormControl><FormLabel>Instructions</FormLabel><Input value={f.instructions || ""} onChange={(e) => set("instructions", e.target.value)} placeholder="After food, over 30 minutes..." /></FormControl></>}
          {kind === "dose" && <><FormControl><FormLabel>What happened</FormLabel><Select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="held">Held on purpose</option><option value="refused">Patient refused</option><option value="not_available">Medicine not available</option></Select></FormControl>
            <FormControl isRequired><FormLabel>Reason</FormLabel><Input value={f.reason || ""} onChange={(e) => set("reason", e.target.value)} /></FormControl></>}
          {kind === "plan" && <><FormControl isRequired><FormLabel>Problem</FormLabel><Input value={f.problem || ""} onChange={(e) => set("problem", e.target.value)} placeholder="Risk of falls, pain, fever..." /></FormControl>
            <FormControl isRequired><FormLabel>Goal</FormLabel><Input value={f.goal || ""} onChange={(e) => set("goal", e.target.value)} /></FormControl>
            <FormControl isRequired><FormLabel>What the nurses will do</FormLabel><Textarea rows={3} value={f.interventions || ""} onChange={(e) => set("interventions", e.target.value)} /></FormControl>
            <FormControl><FormLabel>Review by</FormLabel><Input type="date" value={f.target_date || ""} onChange={(e) => set("target_date", e.target.value)} /></FormControl></>}
          {kind === "close" && <><FormControl><FormLabel>Outcome</FormLabel><Select value={f.status} onChange={(e) => set("status", e.target.value)}><option value="met">Goal met</option><option value="not_met">Goal not met</option><option value="cancelled">Cancelled</option></Select></FormControl>
            <FormControl isRequired><FormLabel>How it turned out</FormLabel><Textarea rows={2} value={f.evaluation || ""} onChange={(e) => set("evaluation", e.target.value)} /></FormControl></>}
          {kind === "vitals" && <FormControl><FormLabel fontSize="sm">Notes</FormLabel><Textarea rows={2} value={f.notes || ""} onChange={(e) => set("notes", e.target.value)} /></FormControl>}
        </VStack></ModalBody>
        <ModalFooter><Button variant="ghost" mr={3} onClick={add.onClose}>Cancel</Button><Button colorScheme="blue" onClick={save}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
