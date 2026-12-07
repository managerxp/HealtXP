import { useState, useEffect } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Button,
  Select, HStack, Text, useToast, Spinner, Flex, TableContainer,
  Stat, StatLabel, StatNumber, SimpleGrid, Card, CardBody,
} from "@chakra-ui/react";
import { FiClock, FiLogIn, FiLogOut } from "react-icons/fi";
import { api } from "../../../utils/api";

const STATUS_COLOR = {
  Present:    "green",
  Absent:     "red",
  Late:       "yellow",
  "Half-day": "orange",
  "On-Leave": "blue",
};

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

export default function MyAttendancePage() {
  const toast = useToast();
  const now   = new Date();
  const [month,    setMonth]    = useState(String(now.getMonth() + 1));
  const [year,     setYear]     = useState(String(now.getFullYear()));
  const [records,  setRecords]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [checking, setChecking] = useState(false);
  const [todayRec, setTodayRec] = useState(null);

  const fetchRecords = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/attendance/my?month=${month}&year=${year}`);
      setRecords(res.data.data || []);
    } catch {
      toast({ title: "Failed to load attendance", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  const fetchToday = async () => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const res   = await api.get(`/attendance/my?from=${today}&to=${today}`);
      setTodayRec((res.data.data || [])[0] || null);
    } catch {}
  };

  useEffect(() => { fetchRecords(); }, [month, year]);
  useEffect(() => { fetchToday(); }, []);

  const handleCheckIn = async () => {
    setChecking(true);
    try {
      await api.post("/attendance/checkin", { source: "manual" });
      toast({ title: "Checked in successfully", status: "success", duration: 2000 });
      fetchToday();
      fetchRecords();
    } catch (err) {
      toast({ title: err.response?.data?.message || "Check-in failed", status: "error", duration: 2000 });
    } finally {
      setChecking(false);
    }
  };

  const handleCheckOut = async () => {
    setChecking(true);
    try {
      await api.post("/attendance/checkout", { source: "manual" });
      toast({ title: "Checked out successfully", status: "success", duration: 2000 });
      fetchToday();
      fetchRecords();
    } catch (err) {
      toast({ title: err.response?.data?.message || "Check-out failed", status: "error", duration: 2000 });
    } finally {
      setChecking(false);
    }
  };

  const summary = records.reduce(
    (acc, r) => {
      if (r.status === "Present")  acc.present++;
      if (r.status === "Absent")   acc.absent++;
      if (r.status === "Late")     acc.late++;
      if (r.status === "On-Leave") acc.leave++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, leave: 0 }
  );

  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i));

  return (
    <Box p={6}>
      <Heading size="md" mb={4}>My Attendance</Heading>

      {/* Today card + check-in/out */}
      <Card mb={5} shadow="sm" borderRadius="md">
        <CardBody>
          <Flex justify="space-between" align="center" flexWrap="wrap" gap={3}>
            <HStack spacing={4}>
              <FiClock size={22} />
              <Box>
                <Text fontWeight="bold">Today — {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</Text>
                {todayRec ? (
                  <HStack spacing={3} mt={1}>
                    <Badge colorScheme={STATUS_COLOR[todayRec.status]}>{todayRec.status}</Badge>
                    {todayRec.check_in  && <Text fontSize="sm" color="gray.600">In: {todayRec.check_in}</Text>}
                    {todayRec.check_out && <Text fontSize="sm" color="gray.600">Out: {todayRec.check_out}</Text>}
                  </HStack>
                ) : (
                  <Text fontSize="sm" color="gray.400" mt={1}>No record yet</Text>
                )}
              </Box>
            </HStack>
            <HStack>
              <Button
                leftIcon={<FiLogIn />}
                colorScheme="green"
                size="sm"
                onClick={handleCheckIn}
                isLoading={checking}
                isDisabled={!!todayRec?.check_in}
              >
                Check In
              </Button>
              <Button
                leftIcon={<FiLogOut />}
                colorScheme="orange"
                size="sm"
                onClick={handleCheckOut}
                isLoading={checking}
                isDisabled={!todayRec?.check_in || !!todayRec?.check_out}
              >
                Check Out
              </Button>
            </HStack>
          </Flex>
        </CardBody>
      </Card>

      {/* Month filter */}
      <HStack mb={4}>
        <Select value={month} onChange={e => setMonth(e.target.value)} w="160px" size="sm">
          {MONTHS.map((m, i) => <option key={i+1} value={String(i+1)}>{m}</option>)}
        </Select>
        <Select value={year} onChange={e => setYear(e.target.value)} w="100px" size="sm">
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </Select>
      </HStack>

      {/* Summary stats */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={5}>
        {[
          { label: "Present", value: summary.present, color: "green.500" },
          { label: "Absent",  value: summary.absent,  color: "red.500"   },
          { label: "Late",    value: summary.late,    color: "yellow.500" },
          { label: "On Leave",value: summary.leave,   color: "blue.500"  },
        ].map(s => (
          <Card key={s.label} shadow="sm" borderRadius="md">
            <CardBody py={3} px={4}>
              <Stat>
                <StatLabel fontSize="xs" color="gray.500">{s.label}</StatLabel>
                <StatNumber fontSize="2xl" color={s.color}>{s.value}</StatNumber>
              </Stat>
            </CardBody>
          </Card>
        ))}
      </SimpleGrid>

      {/* Records table */}
      {loading ? (
        <Flex justify="center" py={10}><Spinner size="lg" /></Flex>
      ) : (
        <TableContainer borderRadius="md" border="1px solid" borderColor="gray.200" shadow="sm">
          <Table size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>Date</Th>
                <Th>Day</Th>
                <Th>Status</Th>
                <Th>Check In</Th>
                <Th>Check Out</Th>
                <Th>Source</Th>
                <Th>Notes</Th>
              </Tr>
            </Thead>
            <Tbody>
              {records.length === 0 ? (
                <Tr>
                  <Td colSpan={7} textAlign="center" color="gray.400" py={8}>
                    No attendance records for this period
                  </Td>
                </Tr>
              ) : records.map(r => (
                <Tr key={r.attendance_id}>
                  <Td fontFamily="mono" fontSize="xs">{r.date}</Td>
                  <Td color="gray.600" fontSize="xs">
                    {new Date(r.date).toLocaleDateString("en-IN", { weekday: "short" })}
                  </Td>
                  <Td>
                    <Badge colorScheme={STATUS_COLOR[r.status] || "gray"}>{r.status}</Badge>
                  </Td>
                  <Td fontFamily="mono" fontSize="xs">{r.check_in || "—"}</Td>
                  <Td fontFamily="mono" fontSize="xs">{r.check_out || "—"}</Td>
                  <Td>
                    <Badge variant="outline" colorScheme={r.source === "biometric" ? "purple" : "gray"} fontSize="xs">
                      {r.source || "manual"}
                    </Badge>
                  </Td>
                  <Td fontSize="xs" color="gray.500">{r.notes || "—"}</Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
