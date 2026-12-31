import { useState, useEffect } from "react";
import {
  Box, Heading, SimpleGrid, Stat, StatLabel, StatNumber, StatHelpText,
  Text, Spinner, Flex, Table, Thead, Tbody, Tr, Th, Td,
  TableContainer, Select, HStack, useToast, Card, CardBody, Badge,
} from "@chakra-ui/react";
import { FiUsers, FiDollarSign, FiCheckCircle, FiClock } from "react-icons/fi";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "../../../components/rechartsCompat";
import { api } from "../../../utils/api";

const COLORS = ["var(--hx-ink, #111111)", "#A39AF5", "#A6E89B", "#666670", "#D4D0FA", "#D6F4D1"];
const MONTH_NAMES = ["January","February","March","April","May","June",
                     "July","August","September","October","November","December"];

export default function HRReportsPage() {
  const toast = useToast();
  const now   = new Date();
  const [stats,     setStats]     = useState(null);
  const [headcount, setHeadcount] = useState([]);
  const [attendSum, setAttendSum] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [month,     setMonth]     = useState(String(now.getMonth() + 1));
  const [year,      setYear]      = useState(String(now.getFullYear()));

  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i));

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [statsRes, hcRes, attRes] = await Promise.all([
        api.get("/payroll/stats"),
        api.get("/payroll/department-headcount"),
        api.get(`/attendance/summary?month=${month}&year=${year}`),
      ]);
      setStats(statsRes.data.data);
      setHeadcount(hcRes.data.data || []);
      setAttendSum(attRes.data.data || []);
    } catch {
      toast({ title: "Failed to load report data", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, [month, year]);

  if (loading) {
    return <Flex justify="center" py={20}><Spinner size="xl" /></Flex>;
  }

  return (
    <Box p={6}>
      <Heading size="md" mb={5}>HR Reports & Analytics</Heading>

      {/* KPI cards */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
        {[
          { label: "Total Employees",    value: stats?.total_employees || 0,                                      icon: FiUsers,       color: "blue.500",   help: "Active headcount" },
          { label: "Present Today",      value: stats?.present_today || 0,                                        icon: FiCheckCircle, color: "green.500",  help: "As of today" },
          { label: "Pending Leaves",     value: stats?.pending_leaves || 0,                                       icon: FiClock,       color: "orange.400", help: "Awaiting approval" },
          { label: "Payroll Paid (MTD)", value: `₹${(stats?.total_payroll_paid || 0).toLocaleString("en-IN")}`,  icon: FiDollarSign,  color: "purple.500", help: "This month" },
        ].map(kpi => (
          <Card key={kpi.label} shadow="sm" borderRadius="md">
            <CardBody>
              <Stat>
                <StatLabel fontSize="sm" color="gray.500">{kpi.label}</StatLabel>
                <StatNumber fontSize="2xl" color={kpi.color}>{kpi.value}</StatNumber>
                <StatHelpText fontSize="sm">{kpi.help}</StatHelpText>
              </Stat>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      {/* Department headcount chart + table */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5} mb={6}>
        <Card shadow="sm" borderRadius="md">
          <CardBody>
            <Text fontWeight="semibold" mb={4}>Headcount by Department</Text>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={headcount} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="headcount" radius={[4, 4, 0, 0]}>
                  {headcount.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card shadow="sm" borderRadius="md">
          <CardBody>
            <Text fontWeight="semibold" mb={4}>Department Breakdown</Text>
            <TableContainer>
              <Table size="sm">
                <Thead>
                  <Tr>
                    <Th>Department</Th>
                    <Th isNumeric>Headcount</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {headcount.map((row, i) => (
                    <Tr key={i}>
                      <Td>{row.department || "Not assigned"}</Td>
                      <Td isNumeric fontWeight="bold">{row.headcount}</Td>
                    </Tr>
                  ))}
                  {headcount.length === 0 && (
                    <Tr><Td colSpan={2} textAlign="center" color="gray.400">No data</Td></Tr>
                  )}
                </Tbody>
              </Table>
            </TableContainer>
          </CardBody>
        </Card>
      </SimpleGrid>

      {/* Monthly Attendance Summary */}
      <Card shadow="sm" borderRadius="md">
        <CardBody>
          <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={2}>
            <Text fontWeight="semibold">Monthly Attendance Summary</Text>
            <HStack>
              <Select value={month} onChange={e => setMonth(e.target.value)} size="sm" w="140px">
                {MONTH_NAMES.map((m, i) => <option key={i+1} value={String(i+1)}>{m}</option>)}
              </Select>
              <Select value={year} onChange={e => setYear(e.target.value)} size="sm" w="100px">
                {years.map(y => <option key={y} value={y}>{y}</option>)}
              </Select>
            </HStack>
          </Flex>
          <TableContainer>
            <Table size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>#</Th><Th>Employee</Th><Th>Dept</Th>
                  <Th isNumeric>Total</Th><Th isNumeric>Present</Th><Th isNumeric>Absent</Th>
                  <Th isNumeric>Late</Th><Th isNumeric>Half-day</Th><Th isNumeric>On-Leave</Th>
                  <Th isNumeric>Attendance%</Th>
                </Tr>
              </Thead>
              <Tbody>
                {attendSum.length === 0 ? (
                  <Tr>
                    <Td colSpan={10} textAlign="center" color="gray.400" py={6}>
                      No attendance data for this period
                    </Td>
                  </Tr>
                ) : attendSum.map((row, i) => {
                  const pct = row.total_days > 0
                    ? Math.round((Number(row.present) / Number(row.total_days)) * 100)
                    : 0;
                  return (
                    <Tr key={row.employee_id}>
                      <Td>{i + 1}</Td>
                      <Td fontWeight="medium">{row.first_name} {row.last_name}</Td>
                      <Td color="gray.500" fontSize="sm">{row.department || "—"}</Td>
                      <Td isNumeric>{row.total_days || 0}</Td>
                      <Td isNumeric color="green.600">{row.present || 0}</Td>
                      <Td isNumeric color="red.500">{row.absent || 0}</Td>
                      <Td isNumeric color="yellow.600">{row.late || 0}</Td>
                      <Td isNumeric color="orange.500">{row.half_days || 0}</Td>
                      <Td isNumeric color="blue.500">{row.on_leave || 0}</Td>
                      <Td isNumeric>
                        <Badge colorScheme={pct >= 80 ? "green" : pct >= 60 ? "yellow" : "red"}>
                          {pct}%
                        </Badge>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </TableContainer>
        </CardBody>
      </Card>
    </Box>
  );
}
