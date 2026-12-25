import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Input, Select, Table, Thead, Tbody, Tr, Th, Td, Badge, Text, Alert, AlertIcon, VStack, FormControl, FormLabel, Tabs, TabList, Tab, SimpleGrid, Checkbox, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";
import { useAuth } from "../context/AuthContext";

const err = (e, f) => e.response?.data?.message || f;
const today = () => new Date().toISOString().slice(0, 10);
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Staff meals: tick who ate, see the month's totals, set prices. Payroll takes the month's total from salary.
export default function StaffMeals() {
  const toast = useToast(), { user } = useAuth();
  const canSet = /admin|manager|hr/i.test(user?.role || "");
  const [tab, setTab] = useState(0), [date, setDate] = useState(today()), [type, setType] = useState("lunch"), [staff, setStaff] = useState([]), [eaten, setEaten] = useState([]), [sel, setSel] = useState([]);
  const [month, setMonth] = useState(today().slice(0, 7)), [mon, setMon] = useState({ data: [], totalDeduction: 0 }), [cfg, setCfg] = useState({ prices: {}, monthly_cap: "" }), [types, setTypes] = useState([]), [msg, setMsg] = useState("");
  const loadDay = useCallback(() => api.get("/staff-meals/day", { params: { date } }).then((r) => { setStaff(r.data.staff); setEaten(r.data.eaten); setSel([]); }).catch(() => {}), [date]);
  const loadMonth = useCallback(() => api.get("/staff-meals/monthly", { params: { month } }).then((r) => setMon(r.data)).catch(() => setMon({ data: [], totalDeduction: 0 })), [month]);
  useEffect(() => { loadDay(); }, [loadDay]); useEffect(() => { loadMonth(); }, [loadMonth]);
  useEffect(() => { api.get("/staff-meals/settings").then((r) => { setCfg({ prices: r.data.data.prices, monthly_cap: r.data.data.monthly_cap ?? "" }); setTypes(r.data.mealTypes); }).catch(() => {}); }, []);
  const ate = (id) => eaten.find((x) => x.employee_id === id && x.meal_type === type);
  const mark = async () => { try { const r = await api.post("/staff-meals", { meal_date: date, meal_type: type, employee_ids: sel }); setMsg(`${r.data.added} recorded${r.data.alreadyRecorded ? `, ${r.data.alreadyRecorded} already had it` : ""}.`); loadDay(); loadMonth(); } catch (x) { setMsg(err(x, "Could not save")); } };
  const undo = async (m) => { try { await api.delete(`/staff-meals/${m.meal_id}`); loadDay(); loadMonth(); } catch (x) { toast({ status: "error", title: err(x, "Could not remove") }); } };
  const saveCfg = async () => { try { await api.put("/staff-meals/settings", cfg); toast({ status: "success", title: "Prices saved" }); } catch (x) { toast({ status: "error", title: err(x, "Could not save") }); } };
  return (
    <Box p={6}><Heading size="md" mb={1}>Staff meals</Heading>
      <Text color="gray.600" fontSize="sm" mb={3}>Tick who ate each meal. At payroll the month's total is taken from each person's salary. A month already in payroll is closed.</Text>
      <Tabs index={tab} onChange={setTab} size="sm" mb={3}><TabList><Tab>Today's meals</Tab><Tab>Month totals</Tab>{canSet && <Tab>Prices</Tab>}</TabList></Tabs>
      {tab === 0 && <Box>
        <HStack mb={3} flexWrap="wrap"><Input type="date" w="170px" value={date} max={today()} onChange={(e) => setDate(e.target.value)} aria-label="Date" /><Select w="150px" value={type} onChange={(e) => setType(e.target.value)} aria-label="Meal">{(types.length ? types : ["lunch"]).map((t) => <option key={t} value={t}>{t}{cfg.prices[t] !== undefined ? ` (${inr(cfg.prices[t])})` : ""}</option>)}</Select>
          <Button colorScheme="green" isDisabled={!sel.length} onClick={mark}>Record {sel.length || ""} {type}</Button><Text fontSize="sm">{msg}</Text></HStack>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th w="40px" /><Th>Staff</Th><Th>Role</Th><Th>Meals today</Th><Th /></Tr></Thead><Tbody>
          {staff.map((s) => { const m = ate(s.employee_id), all = eaten.filter((x) => x.employee_id === s.employee_id); return <Tr key={s.employee_id}><Td><Checkbox isDisabled={!!m} isChecked={!!m || sel.includes(s.employee_id)} onChange={(e) => setSel(e.target.checked ? [...sel, s.employee_id] : sel.filter((i) => i !== s.employee_id))} aria-label={`Ate ${type}: ${s.name}`} /></Td><Td>{s.name}</Td><Td>{s.role}</Td>
            <Td>{all.map((x) => <Badge key={x.meal_id} mr={1} colorScheme={x.waived ? "gray" : "green"}>{x.meal_type}</Badge>)}</Td><Td>{m && <Button size="xs" variant="ghost" onClick={() => window.confirm("Remove this meal entry?") && undo(m)}>Undo {type}</Button>}</Td></Tr>; })}
          {!staff.length && <Tr><Td colSpan={5}><Text color="gray.500">No staff found.</Text></Td></Tr>}</Tbody></Table></Box></Box>}
      {tab === 1 && <Box>
        <HStack mb={3}><Input type="month" w="180px" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" /><Text fontSize="sm">Total to deduct this month: <b>{inr(mon.totalDeduction)}</b></Text></HStack>
        <Box overflowX="auto"><Table size="sm" bg="white"><Thead><Tr><Th>Staff</Th><Th isNumeric>Meals</Th><Th isNumeric>Not charged</Th><Th isNumeric>Total</Th><Th isNumeric>Deduction</Th></Tr></Thead><Tbody>
          {mon.data.map((r) => <Tr key={r.employee_id}><Td>{r.name}</Td><Td isNumeric>{r.meals}</Td><Td isNumeric>{r.waived}</Td><Td isNumeric>{inr(r.total)}</Td><Td isNumeric>{inr(r.deduction)} {r.capped && <Badge colorScheme="orange">monthly limit</Badge>}</Td></Tr>)}
          {!mon.data.length && <Tr><Td colSpan={5}><Text color="gray.500">No meals recorded this month.</Text></Td></Tr>}</Tbody></Table></Box></Box>}
      {tab === 2 && canSet && <VStack align="stretch" maxW="420px" spacing={3}>
        <Text fontSize="sm" color="gray.600">What staff pay for each meal. Leave a meal empty if it is not served.</Text>
        <SimpleGrid columns={2} spacing={3}>{(types.length ? types : []).map((t) => <FormControl key={t}><FormLabel textTransform="capitalize">{t}</FormLabel><Input value={cfg.prices[t] ?? ""} onChange={(e) => setCfg({ ...cfg, prices: { ...cfg.prices, [t]: e.target.value } })} /></FormControl>)}</SimpleGrid>
        <FormControl><FormLabel>Monthly limit per person (optional)</FormLabel><Input value={cfg.monthly_cap ?? ""} onChange={(e) => setCfg({ ...cfg, monthly_cap: e.target.value })} /></FormControl>
        <Button colorScheme="green" alignSelf="flex-start" onClick={saveCfg}>Save prices</Button></VStack>}
    </Box>
  );
}
