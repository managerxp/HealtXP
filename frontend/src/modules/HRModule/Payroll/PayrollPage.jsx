import { useState, useEffect } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Button, Select,
  HStack, useToast, Spinner, Flex, TableContainer, Text, Input,
  AlertDialog, AlertDialogOverlay, AlertDialogContent, AlertDialogHeader,
  AlertDialogBody, AlertDialogFooter, useDisclosure,
} from "@chakra-ui/react";
import { FiPlay, FiCheckCircle, FiSearch } from "react-icons/fi";
import { useRef } from "react";
import { api } from "../../../utils/api";

const STATUS_COLOR = { pending: "gray", processed: "blue", paid: "green" };

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

export default function PayrollPage() {
  const toast    = useToast();
  const cancelRef = useRef();
  const { isOpen, onOpen, onClose } = useDisclosure();

  const now = new Date();
  const [month,     setMonth]     = useState(String(now.getMonth() + 1));
  const [year,      setYear]      = useState(String(now.getFullYear()));
  const [records,   setRecords]   = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [generating,setGenerating]= useState(false);
  const [search,    setSearch]    = useState("");
  const [markingId, setMarkingId] = useState(null);

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll?month=${month}&year=${year}`);
      setRecords(res.data.data || []);
    } catch {
      toast({ title: "Failed to load payroll", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPayroll(); }, [month, year]);

  const generatePayroll = async () => {
    setGenerating(true);
    onClose();
    try {
      const res = await api.post("/payroll/generate", { month: Number(month), year: Number(year) });
      toast({ title: `Payroll generated for ${res.data.count} employee(s)`, status: "success", duration: 3000 });
      fetchPayroll();
    } catch (err) {
      const msg = err?.response?.data?.message || "Payroll generation failed";
      toast({ title: "Generation Failed", description: msg, status: "error", duration: 4000, isClosable: true });
    } finally {
      setGenerating(false);
    }
  };

  const markPaid = async (payroll_id) => {
    setMarkingId(payroll_id);
    try {
      await api.patch(`/payroll/${payroll_id}/paid`);
      toast({ title: "Marked as paid", status: "success", duration: 2000 });
      setRecords(prev => prev.map(r => r.payroll_id === payroll_id ? { ...r, status: "paid" } : r));
    } catch {
      toast({ title: "Failed to update", status: "error", duration: 2000 });
    } finally {
      setMarkingId(null);
    }
  };

  const filtered = records.filter(r =>
    `${r.first_name} ${r.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
    (r.department || "").toLowerCase().includes(search.toLowerCase())
  );

  const totals = records.reduce(
    (acc, r) => {
      acc.gross += Number(r.gross_salary);
      acc.net   += Number(r.net_salary);
      acc.paid  += r.status === "paid" ? Number(r.net_salary) : 0;
      return acc;
    },
    { gross: 0, net: 0, paid: 0 }
  );

  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i));

  return (
    <Box p={6}>
      <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={3}>
        <Heading size="md">Payroll — {MONTHS[Number(month)-1]} {year}</Heading>
        <HStack flexWrap="wrap" gap={2}>
          <Select value={month} onChange={e => setMonth(e.target.value)} w="150px" size="sm">
            {MONTHS.map((m, i) => <option key={i+1} value={String(i+1)}>{m}</option>)}
          </Select>
          <Select value={year} onChange={e => setYear(e.target.value)} w="100px" size="sm">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </Select>
          <Input
            placeholder="Search..."
            size="sm"
            w="200px"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <Button
            leftIcon={<FiPlay />}
            colorScheme="purple"
            size="sm"
            onClick={onOpen}
            isLoading={generating}
          >
            Generate Payroll
          </Button>
        </HStack>
      </Flex>

      {/* Totals bar */}
      {records.length > 0 && (
        <HStack mb={4} spacing={6} bg="gray.50" p={3} borderRadius="md" flexWrap="wrap">
          <Text fontSize="sm">
            <Text as="span" color="gray.500">Employees: </Text>
            <Text as="span" fontWeight="bold">{records.length}</Text>
          </Text>
          <Text fontSize="sm">
            <Text as="span" color="gray.500">Total Gross: </Text>
            <Text as="span" fontWeight="bold">₹{totals.gross.toLocaleString("en-IN")}</Text>
          </Text>
          <Text fontSize="sm">
            <Text as="span" color="gray.500">Total Net: </Text>
            <Text as="span" fontWeight="bold">₹{totals.net.toLocaleString("en-IN")}</Text>
          </Text>
          <Text fontSize="sm">
            <Text as="span" color="gray.500">Paid Out: </Text>
            <Text as="span" fontWeight="bold" color="green.600">₹{totals.paid.toLocaleString("en-IN")}</Text>
          </Text>
        </HStack>
      )}

      {loading ? (
        <Flex justify="center" py={10}><Spinner size="lg" /></Flex>
      ) : (
        <TableContainer borderRadius="md" border="1px solid" borderColor="gray.200" shadow="sm">
          <Table size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>#</Th>
                <Th>Employee</Th>
                <Th>Dept</Th>
                <Th isNumeric>Working Days</Th>
                <Th isNumeric>Present</Th>
                <Th isNumeric>Basic</Th>
                <Th isNumeric>HRA</Th>
                <Th isNumeric>Allowances</Th>
                <Th isNumeric>Deductions</Th>
                <Th isNumeric>Gross</Th>
                <Th isNumeric>Net</Th>
                <Th>Status</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.length === 0 ? (
                <Tr>
                  <Td colSpan={13} textAlign="center" color="gray.400" py={8}>
                    {records.length === 0
                      ? "No payroll generated for this month. Click 'Generate Payroll' to create."
                      : "No matching records"}
                  </Td>
                </Tr>
              ) : filtered.map((r, i) => (
                <Tr key={r.payroll_id}>
                  <Td>{i + 1}</Td>
                  <Td fontWeight="medium">{r.first_name} {r.last_name}</Td>
                  <Td color="gray.600" fontSize="xs">{r.department || "—"}</Td>
                  <Td isNumeric>{r.working_days}</Td>
                  <Td isNumeric>{r.present_days}</Td>
                  <Td isNumeric>₹{Number(r.basic).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(r.hra).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(r.allowances).toLocaleString("en-IN")}</Td>
                  <Td isNumeric color="red.500">₹{Number(r.deductions).toLocaleString("en-IN")}</Td>
                  <Td isNumeric fontWeight="medium">₹{Number(r.gross_salary).toLocaleString("en-IN")}</Td>
                  <Td isNumeric fontWeight="bold" color="green.600">₹{Number(r.net_salary).toLocaleString("en-IN")}</Td>
                  <Td>
                    <Badge colorScheme={STATUS_COLOR[r.status]}>{r.status}</Badge>
                  </Td>
                  <Td>
                    {r.status !== "paid" && (
                      <Button
                        size="xs"
                        colorScheme="green"
                        leftIcon={<FiCheckCircle />}
                        isLoading={markingId === r.payroll_id}
                        onClick={() => markPaid(r.payroll_id)}
                      >
                        Mark Paid
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      {/* Confirm dialog */}
      <AlertDialog isOpen={isOpen} leastDestructiveRef={cancelRef} onClose={onClose}>
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              Generate Payroll
            </AlertDialogHeader>
            <AlertDialogBody>
              Generate payroll for all employees for <strong>{MONTHS[Number(month)-1]} {year}</strong>?
              Attendance data will be used to compute earned salaries.
              Existing records for this month will be recalculated.
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onClose}>Cancel</Button>
              <Button colorScheme="purple" onClick={generatePayroll} ml={3}>
                Generate
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  );
}
