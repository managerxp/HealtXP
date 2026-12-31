import React, { useEffect, useState } from "react";
import { Box, Heading, HStack, Input, FormControl, FormLabel, Text, Alert, AlertIcon, Progress, SimpleGrid } from "@chakra-ui/react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "../components/rechartsCompat";
import { api } from "../utils/api";

const inr = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });
const short = (n) => (n >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}k` : String(n));

function Tile({ label, value, note }) { return <Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontSize="xs" color="gray.500">{label}</Text><Text fontWeight="700" fontSize="lg">{value}</Text>{note && <Text fontSize="xs" color="gray.500">{note}</Text>}</Box>; }
function Ranked({ title, rows, unit }) {
  return (<Box borderWidth="1px" borderRadius="md" p={3} bg="white"><Text fontWeight="600" mb={2}>{title}</Text>
    {rows.length === 0 ? <Text fontSize="sm" color="gray.500">Nothing ordered in this period.</Text> : rows.map((r) => (
      <Box key={r.name} mb={2}><HStack justify="space-between"><Text fontSize="sm" noOfLines={1}>{r.name}</Text><Text fontSize="sm" fontWeight="600">₹ {inr(r.spend)}</Text></HStack>
        <Progress value={r.share} size="xs" borderRadius="full" colorScheme="blue" /><Text fontSize="xs" color="gray.500">{r.share}%{unit && r[unit.key] != null ? ` · ${r[unit.key]} ${unit.label}` : ""}</Text></Box>))}</Box>);
}

export default function PurchaseAnalytics() {
  const [from, setFrom] = useState(""), [to, setTo] = useState(""), [res, setRes] = useState(null);
  useEffect(() => { api.get("/purchase-analytics", { params: { from: from || undefined, to: to || undefined } }).then((r) => setRes(r.data)).catch((e) => setRes({ error: e.response?.data?.message || "Could not load" })); }, [from, to]);
  if (!res) return <Box p={6}>Loading…</Box>;
  if (res.error) return <Box p={6}><Alert status="error"><AlertIcon />{res.error}</Alert></Box>;
  const d = res.data, t = d.totals, days = (v) => (v == null ? "-" : `${v} days`);
  return (
    <Box p={6}>
      <HStack justify="space-between" flexWrap="wrap" mb={1}><Heading size="md">Purchase analytics</Heading>
        <HStack><FormControl display="flex" alignItems="center" w="auto"><FormLabel mb={0} fontSize="sm">From</FormLabel><Input size="sm" type="date" value={from || res.range.from} onChange={(e) => setFrom(e.target.value)} /></FormControl>
          <FormControl display="flex" alignItems="center" w="auto"><FormLabel mb={0} fontSize="sm">To</FormLabel><Input size="sm" type="date" value={to || res.range.to} onChange={(e) => setTo(e.target.value)} /></FormControl></HStack></HStack>
      <Text color="gray.600" fontSize="sm" mb={3}>Spend means approved purchase orders made in the period. Orders still waiting are shown separately.</Text>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={4}>
        <Tile label="Spend" value={`₹ ${inr(t.spend)}`} note={`${t.orders} orders, average ₹ ${inr(t.avgOrder)}`} />
        <Tile label="Waiting for approval" value={`₹ ${inr(t.pendingValue)}`} note={`${t.pendingOrders} orders, ${t.pendingRequisitions} requisitions`} />
        <Tile label="Time to approve" value={days(d.approvalDays.order)} note={`orders. Requisitions: ${days(d.approvalDays.requisition)}`} />
        <Tile label="Waiting over a week" value={d.waitingOverWeek.orders + d.waitingOverWeek.requisitions} note={`${d.waitingOverWeek.orders} orders, ${d.waitingOverWeek.requisitions} requisitions`} />
      </SimpleGrid>
      <Box borderWidth="1px" borderRadius="md" p={3} bg="white" mb={4}><Text fontWeight="600" mb={2}>Spend by month</Text>
        <Box h="220px"><ResponsiveContainer width="100%" height="100%"><BarChart data={d.byMonth}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis tickFormatter={short} tick={{ fontSize: 11 }} width={48} /><Tooltip formatter={(v) => [`₹ ${inr(v)}`, "Spend"]} /><Bar dataKey="spend" fill="#2b6cb0" radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></Box></Box>
      <SimpleGrid columns={{ base: 1, lg: 3 }} spacing={3}>
        <Ranked title="By supplier (top 10)" rows={d.bySupplier} unit={{ key: "orders", label: "orders" }} />
        <Ranked title="By department (top 10)" rows={d.byDepartment} unit={{ key: "orders", label: "orders" }} />
        <Ranked title="Top items" rows={d.topItems} unit={{ key: "qty", label: "units" }} />
      </SimpleGrid>
    </Box>
  );
}
