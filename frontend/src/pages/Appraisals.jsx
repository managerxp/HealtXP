import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Textarea, Tabs, TabList, Tab, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const err = (e, f) => e.response?.data?.message || f;
const ST = { assigned: ["Waiting for self review", "orange"], self_done: ["Waiting for manager", "blue"], reviewed: ["Waiting for HR", "purple"], final: ["Final", "green"] };
const d = (x) => (x ? new Date(x).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "");

// One appraisal: the employee fills their part, the reviewer fills theirs, both read the result after it is final.
function Detail({ id, onBack, user }) {
  const toast = useToast();
  const [a, setA] = useState(null), [goals, setGoals] = useState([]), [self, setSelf] = useState({}), [mgr, setMgr] = useState({}), [cmt, setCmt] = useState(""), [mc, setMc] = useState(""), [e, setE] = useState("");
  const load = useCallback(() => api.get(`/appraisals/${id}`).then((r) => { const x = r.data.data; setA(x); setGoals(x.goals || []); setSelf(x.self_ratings || {}); setMgr(x.mgr_ratings || {}); setCmt(x.self_comment || ""); setMc(x.mgr_comment || ""); }), [id]);
  useEffect(() => { load(); }, [load]);
  if (!a) return <Text p={6}>Loading…</Text>;
  const mineSelf = a.employee_id === Number(user.id), canSelf = mineSelf && a.status === "assigned" && a.cycle_status === "open";
  const canReview = a.reviewer_id === Number(user.id) && a.employee_id !== Number(user.id) && a.status === "self_done" && a.cycle_status === "open";
  const run = async (fn, ok) => { try { await fn(); setE(""); toast({ status: "success", title: ok }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const grid = (vals, set, editable) => a.criteria.map((c) => <HStack key={c.name} justify="space-between"><Text fontSize="sm">{c.name} <Text as="span" color="gray.500">({c.weight}%)</Text></Text>
    {editable ? <Select size="sm" w="90px" placeholder="-" value={vals[c.name] ?? ""} onChange={(x) => set({ ...vals, [c.name]: x.target.value === "" ? undefined : Number(x.target.value) })}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Select> : <Badge>{vals[c.name] ?? "-"}</Badge>}</HStack>);
  const goalList = (editable) => <VStack align="stretch">{goals.map((g, i) => <HStack key={i}>{editable ? <Input size="sm" value={g.text} onChange={(x) => setGoals(goals.map((y, j) => (j === i ? { ...y, text: x.target.value } : y)))} /> : <Text fontSize="sm" flex="1">{g.text}</Text>}
    <Checkbox isChecked={g.done} isDisabled={!editable && !canReview} onChange={(x) => setGoals(goals.map((y, j) => (j === i ? { ...y, done: x.target.checked } : y)))}>done</Checkbox></HStack>)}
    {editable && <Button size="xs" alignSelf="flex-start" onClick={() => setGoals([...goals, { text: "", done: false }])}>Add a goal</Button>}</VStack>;
  return (
    <Box p={6} maxW="760px"><Button size="sm" variant="ghost" onClick={onBack}>Back</Button>
      <Heading size="md" mt={2}>{a.employee}: {a.cycle}</Heading><Text fontSize="sm" color="gray.600" mb={3}>{d(a.period_start)} to {d(a.period_end)}. Reviewer: {a.reviewer}. <Badge colorScheme={ST[a.status][1]}>{ST[a.status][0]}</Badge></Text>
      {e && <Alert status="error" borderRadius="md" mb={3}><AlertIcon />{e}</Alert>}
      <Heading size="xs" mb={1}>Goals for the year</Heading>{goalList(canSelf)}
      <Heading size="xs" mt={4} mb={1}>Self review</Heading><VStack align="stretch">{grid(self, setSelf, canSelf)}</VStack>
      {canSelf ? <Textarea mt={2} rows={2} placeholder="Your comment" value={cmt} onChange={(x) => setCmt(x.target.value)} /> : a.self_comment && <Text fontSize="sm" mt={2}>"{a.self_comment}"</Text>}
      {canSelf && <HStack mt={3}><Button size="sm" variant="outline" onClick={() => run(() => api.put(`/appraisals/${id}/self`, { goals, ratings: self, comment: cmt }), "Draft saved")}>Save draft</Button><Button size="sm" colorScheme="blue" onClick={() => window.confirm("Submit your self review? You cannot change it after.") && run(() => api.put(`/appraisals/${id}/self`, { goals, ratings: self, comment: cmt, submit: true }), "Submitted")}>Submit</Button></HStack>}
      {(canReview || a.mgr_ratings) && <><Heading size="xs" mt={5} mb={1}>Manager review</Heading><VStack align="stretch">{grid(mgr, setMgr, canReview)}</VStack>
        {canReview ? <Textarea mt={2} rows={2} placeholder="Your comment" value={mc} onChange={(x) => setMc(x.target.value)} /> : a.mgr_comment && <Text fontSize="sm" mt={2}>"{a.mgr_comment}"</Text>}
        {canReview && <Button mt={3} size="sm" colorScheme="blue" onClick={() => run(() => api.put(`/appraisals/${id}/review`, { ratings: mgr, comment: mc, goals }), "Review saved")}>Save review</Button>}
        {a.score != null && <Text mt={3}><b>Score {Number(a.score).toFixed(2)} of 5: {a.grade}</b></Text>}</>}
      {a.status === "final" && mineSelf && !a.acknowledged_at && <Button mt={4} size="sm" colorScheme="green" onClick={() => run(() => api.put(`/appraisals/${id}/acknowledge`, {}), "Acknowledged")}>I have read this appraisal</Button>}
      {a.acknowledged_at && <Text mt={3} fontSize="sm" color="green.700">Acknowledged on {d(a.acknowledged_at)}.</Text>}
    </Box>
  );
}

export default function Appraisals() {
  const { user } = useAuth(), toast = useToast(), box = useDisclosure(), hr = /admin|hr|manager/i.test(user?.role || "");
  const [tab, setTab] = useState(0), [open, setOpen] = useState(null), [mine, setMine] = useState(null), [rev, setRev] = useState(null), [cycles, setCycles] = useState([]), [cur, setCur] = useState(null), [sum, setSum] = useState(null), [staff, setStaff] = useState([]);
  const [mode, setMode] = useState(""), [f, setF] = useState({}), [e, setE] = useState("");
  const load = useCallback(() => {
    api.get("/appraisals/mine").then((r) => setMine(r.data.data)).catch(() => setMine([]));
    api.get("/appraisals/to-review").then((r) => setRev(r.data.data)).catch(() => setRev([]));
    if (hr) { api.get("/appraisals/cycles").then((r) => setCycles(r.data.data)).catch(() => {}); api.get("/appraisals/staff").then((r) => setStaff(r.data.data)).catch(() => {}); }
  }, [hr]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (cur) api.get(`/appraisals/cycles/${cur}/summary`).then((r) => setSum(r.data)).catch(() => setSum(null)); }, [cur, cycles]);
  if (open) return <Detail id={open} user={user} onBack={() => { setOpen(null); load(); }} />;
  const go = async (fn, ok) => { try { await fn(); box.onClose(); toast({ status: "success", title: ok }); load(); } catch (x) { setE(err(x, "Could not save")); } };
  const row = (a) => <Tr key={a.appraisal_id}><Td>{a.employee}</Td><Td>{a.cycle}</Td><Td><Badge colorScheme={ST[a.status][1]}>{ST[a.status][0]}</Badge></Td><Td><Button size="xs" colorScheme="blue" onClick={() => setOpen(a.appraisal_id)}>Open</Button></Td></Tr>;
  const table = (list, empty) => !list ? <Text>Loading…</Text> : <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Person</Th><Th>Cycle</Th><Th>Status</Th><Th /></Tr></Thead><Tbody>{list.map(row)}{!list.length && <Tr><Td colSpan={4}><Text color="gray.500">{empty}</Text></Td></Tr>}</Tbody></Table></Box>;
  const toggle = (id) => setF({ ...f, ids: (f.ids || []).includes(id) ? f.ids.filter((i) => i !== id) : [...(f.ids || []), id] });
  return (
    <Box p={6}><HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Appraisals</Heading>{hr && <Button size="sm" colorScheme="blue" onClick={() => { setMode("cycle"); setF({}); setE(""); box.onOpen(); }}>New appraisal cycle</Button>}</HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Each person rates themselves, their reviewer rates them, and HR makes it final. The reviewer's rating stays hidden from the person until it is final.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>My appraisal</Tab><Tab>To review {rev?.length ? <Badge ml={1} colorScheme="orange">{rev.length}</Badge> : null}</Tab>{hr && <Tab>Cycles (HR)</Tab>}</TabList></Tabs>
      {tab === 0 && table(mine, "You have no appraisal yet.")}{tab === 1 && table(rev, "Nobody is waiting for your review.")}
      {tab === 2 && hr && <VStack align="stretch" spacing={3}>
        {cycles.map((c) => <Box key={c.cycle_id} bg="white" borderWidth="1px" borderRadius="md" p={3}><HStack justify="space-between" flexWrap="wrap"><Box><b>{c.name}</b> <Badge colorScheme={c.status === "open" ? "green" : "gray"}>{c.status}</Badge><Text fontSize="xs" color="gray.500">{c.finished} of {c.people} final</Text></Box>
          <HStack>{c.status === "open" && <Button size="xs" onClick={() => { setMode("assign"); setF({ cycle: c.cycle_id, ids: [] }); setE(""); box.onOpen(); }}>Add people</Button>}<Button size="xs" variant="outline" onClick={() => setCur(cur === c.cycle_id ? null : c.cycle_id)}>{cur === c.cycle_id ? "Hide" : "Results"}</Button>
            {c.status === "open" && <Button size="xs" variant="ghost" onClick={async () => { try { await api.put(`/appraisals/cycles/${c.cycle_id}/close`, {}); load(); } catch (x) { if (x.response?.status === 409 && window.confirm(x.response.data.message)) { await api.put(`/appraisals/cycles/${c.cycle_id}/close`, { force: true }); load(); } else toast({ status: "error", title: err(x, "Could not close") }); } }}>Close</Button>}</HStack></HStack>
          {cur === c.cycle_id && sum && <Box mt={2} overflowX="auto"><Table size="sm"><Thead><Tr><Th>Person</Th><Th>Reviewer</Th><Th>Status</Th><Th isNumeric>Score</Th><Th>Grade</Th><Th /></Tr></Thead><Tbody>{sum.data.map((a) => <Tr key={a.appraisal_id}><Td>{a.employee}</Td><Td>{a.reviewer}</Td><Td><Badge colorScheme={ST[a.status][1]}>{ST[a.status][0]}</Badge></Td><Td isNumeric>{a.score != null ? Number(a.score).toFixed(2) : "-"}</Td><Td>{a.grade}</Td>
            <Td><HStack spacing={1}><Button size="xs" variant="outline" onClick={() => setOpen(a.appraisal_id)}>View</Button>{a.status === "reviewed" && <Button size="xs" colorScheme="green" onClick={async () => { try { await api.put(`/appraisals/${a.appraisal_id}/finalize`); load(); setCur(null); setTimeout(() => setCur(c.cycle_id)); } catch (x) { toast({ status: "error", title: err(x, "Could not finalise") }); } }}>Make final</Button>}</HStack></Td></Tr>)}</Tbody></Table></Box>}</Box>)}
        {!cycles.length && <Text color="gray.500">No cycles yet. Start one with New appraisal cycle.</Text>}</VStack>}

      <Modal isOpen={box.isOpen} onClose={box.onClose}><ModalOverlay /><ModalContent><ModalHeader>{mode === "cycle" ? "New appraisal cycle" : "Add people to the cycle"}</ModalHeader><ModalCloseButton /><ModalBody><VStack align="stretch" spacing={3}>{e && <Alert status="error" borderRadius="md"><AlertIcon />{e}</Alert>}
        {mode === "cycle" && <><FormControl isRequired><FormLabel>Name</FormLabel><Input placeholder="April 2026 to March 2027" value={f.name ?? ""} onChange={(x) => setF({ ...f, name: x.target.value })} /></FormControl><HStack><FormControl isRequired><FormLabel>From</FormLabel><Input type="date" value={f.period_start ?? ""} onChange={(x) => setF({ ...f, period_start: x.target.value })} /></FormControl><FormControl isRequired><FormLabel>To</FormLabel><Input type="date" value={f.period_end ?? ""} onChange={(x) => setF({ ...f, period_end: x.target.value })} /></FormControl></HStack><Text fontSize="xs" color="gray.500">Rated on: quality of work (30), patient care and service (25), teamwork (15), punctuality and attendance (15), learning and initiative (15).</Text></>}
        {mode === "assign" && <><FormControl isRequired><FormLabel>Reviewer</FormLabel><Select placeholder="Choose" value={f.reviewer_id || ""} onChange={(x) => setF({ ...f, reviewer_id: x.target.value })}>{staff.map((s) => <option key={s.employee_id} value={s.employee_id}>{s.name}</option>)}</Select></FormControl>
          <Text fontSize="sm">People to be appraised by this reviewer:</Text><Box maxH="200px" overflowY="auto" borderWidth="1px" borderRadius="md" p={2}>{staff.filter((s) => String(s.employee_id) !== String(f.reviewer_id)).map((s) => <Checkbox key={s.employee_id} display="flex" isChecked={(f.ids || []).includes(s.employee_id)} onChange={() => toggle(s.employee_id)}>{s.name} <Text as="span" fontSize="xs" color="gray.500">{s.role}</Text></Checkbox>)}</Box></>}
      </VStack></ModalBody><ModalFooter><Button variant="ghost" mr={3} onClick={box.onClose}>Cancel</Button><Button colorScheme="blue" onClick={() => go(() => (mode === "cycle" ? api.post("/appraisals/cycles", f) : api.post(`/appraisals/cycles/${f.cycle}/assign`, { employee_ids: f.ids, reviewer_id: f.reviewer_id })), "Saved")}>Save</Button></ModalFooter></ModalContent></Modal>
    </Box>
  );
}
