import { useState, useEffect } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Button, Select,
  HStack, useToast, Spinner, Flex, TableContainer, Text, Input,
  AlertDialog, AlertDialogOverlay, AlertDialogContent, AlertDialogHeader,
  AlertDialogBody, AlertDialogFooter, useDisclosure,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, Switch, Textarea, FormControl, FormLabel,
} from "@chakra-ui/react";
import { FiPlay, FiCheckCircle, FiSearch, FiDownload, FiSettings } from "react-icons/fi";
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
  const [stat, setStat] = useState(null);
  const settingsModal = useDisclosure();
  const [cfg, setCfg] = useState(null);

  const openSettings = async () => {
    try {
      const c = (await api.get("/payroll/settings")).data.data;
      setCfg({ ...c, slabs: (c.pt_slabs || []).map((s) => `${s.from}:${s.amount}`).join("\n") });
      settingsModal.onOpen();
    } catch { toast({ title: "Could not load the settings", status: "error", duration: 2500 }); }
  };
  const saveSettings = async () => {
    const pt_slabs = (cfg.slabs || "").split(/\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const [from, amount] = l.split(":"); return { from: Number(from), amount: Number(amount) }; });
    if (pt_slabs.some((s) => !Number.isFinite(s.from) || !Number.isFinite(s.amount))) return toast({ title: "Professional tax lines must look like 15000:200", status: "error", duration: 3500 });
    try {
      await api.put("/payroll/settings", { ...cfg, pt_slabs });
      toast({ title: "Payroll settings saved. Generate the month again to apply them.", status: "success", duration: 3500 });
      settingsModal.onClose();
    } catch (err) { toast({ title: err?.response?.data?.message || "Could not save", status: "error", duration: 3000 }); }
  };
  const downloadBankFile = async () => {
    try {
      const r = await api.get(`/payroll/bank-file?month=${month}&year=${year}`, { responseType: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(r.data); a.download = `salary-${year}-${String(month).padStart(2, "0")}.csv`; a.click(); URL.revokeObjectURL(a.href);
      const missing = decodeURIComponent(r.headers["x-missing-bank-details"] || "");
      toast({ title: missing ? `Left out, no bank details: ${missing}` : "Bank file downloaded", status: missing ? "warning" : "success", duration: missing ? 8000 : 2500, isClosable: true });
    } catch { toast({ title: "Could not build the bank file", status: "error", duration: 3000 }); }
  };

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll?month=${month}&year=${year}`);
      setRecords(res.data.data || []);
      api.get(`/payroll/statutory?month=${month}&year=${year}`).then((s) => setStat(s.data.totals)).catch(() => setStat(null));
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
          <Button leftIcon={<FiDownload />} size="sm" variant="outline" onClick={downloadBankFile} isDisabled={!records.length}>Bank file</Button>
          <Button leftIcon={<FiSettings />} size="sm" variant="outline" onClick={openSettings}>PF, ESI and tax settings</Button>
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

      {stat && (Number(stat.pf_employee) + Number(stat.esi_employee) + Number(stat.professional_tax) > 0) && (
        <Text fontSize="sm" mb={3} color="gray.600">
          To pay to the government this month: PF {"\u20B9"}{(Number(stat.pf_employee) + Number(stat.pf_employer)).toLocaleString("en-IN")} (employee {Number(stat.pf_employee).toLocaleString("en-IN")} + employer {Number(stat.pf_employer).toLocaleString("en-IN")}),
          ESI {"\u20B9"}{(Number(stat.esi_employee) + Number(stat.esi_employer)).toLocaleString("en-IN")} (employee {Number(stat.esi_employee).toLocaleString("en-IN")} + employer {Number(stat.esi_employer).toLocaleString("en-IN")}),
          professional tax {"\u20B9"}{Number(stat.professional_tax).toLocaleString("en-IN")}.
        </Text>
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
                <Th isNumeric>Paid days</Th>
                <Th isNumeric>Basic</Th>
                <Th isNumeric>HRA</Th>
                <Th isNumeric>Allowances</Th>
                <Th isNumeric>Fee share</Th>
                <Th isNumeric>Other deductions</Th>
                <Th isNumeric>PF</Th>
                <Th isNumeric>ESI</Th>
                <Th isNumeric>Prof. tax</Th>
                <Th isNumeric>Gross</Th>
                <Th isNumeric>Net</Th>
                <Th>Status</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.length === 0 ? (
                <Tr>
                  <Td colSpan={17} textAlign="center" color="gray.400" py={8}>
                    {records.length === 0
                      ? "No payroll generated for this month. Click 'Generate Payroll' to create."
                      : "No matching records"}
                  </Td>
                </Tr>
              ) : filtered.map((r, i) => (
                <Tr key={r.payroll_id}>
                  <Td>{i + 1}</Td>
                  <Td fontWeight="medium">{r.first_name} {r.last_name}</Td>
                  <Td color="gray.600" fontSize="sm">{r.department || "—"}</Td>
                  <Td isNumeric>{r.working_days}</Td>
                  <Td isNumeric>{Number(r.paid_days) || r.present_days}</Td>
                  <Td isNumeric>₹{Number(r.basic).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(r.hra).toLocaleString("en-IN")}</Td>
                  <Td isNumeric>₹{Number(r.allowances).toLocaleString("en-IN")}</Td>
                  <Td isNumeric color="green.600">{Number(r.fee_share_amount) ? `₹${Number(r.fee_share_amount).toLocaleString("en-IN")}` : "—"}</Td>
                  <Td isNumeric color="red.500">₹{Number(r.deductions).toLocaleString("en-IN")}</Td>
                  <Td isNumeric color="red.500">{Number(r.pf_employee) ? `₹${Number(r.pf_employee).toLocaleString("en-IN")}` : "—"}</Td>
                  <Td isNumeric color="red.500">{Number(r.esi_employee) ? `₹${Number(r.esi_employee).toLocaleString("en-IN")}` : "—"}</Td>
                  <Td isNumeric color="red.500">{Number(r.professional_tax) ? `₹${Number(r.professional_tax).toLocaleString("en-IN")}` : "—"}</Td>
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

      <Modal isOpen={settingsModal.isOpen} onClose={settingsModal.onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>PF, ESI and professional tax</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {cfg && (
              <>
                <Text fontSize="sm" color="gray.600" mb={3}>Rates are rules set by the government and change from time to time. Check them with your accountant before you switch them on.</Text>
                <FormControl display="flex" alignItems="center" mb={2}><Switch id="pf-on" isChecked={cfg.pf_enabled} onChange={(e) => setCfg({ ...cfg, pf_enabled: e.target.checked })} /><FormLabel htmlFor="pf-on" ml={2} mb={0}>Provident fund (PF)</FormLabel></FormControl>
                <HStack mb={4}>
                  <FormControl><FormLabel fontSize="sm">Employee %</FormLabel><Input size="sm" type="number" value={cfg.pf_employee_pct} onChange={(e) => setCfg({ ...cfg, pf_employee_pct: e.target.value })} /></FormControl>
                  <FormControl><FormLabel fontSize="sm">Employer %</FormLabel><Input size="sm" type="number" value={cfg.pf_employer_pct} onChange={(e) => setCfg({ ...cfg, pf_employer_pct: e.target.value })} /></FormControl>
                  <FormControl><FormLabel fontSize="sm">Basic pay limit (₹)</FormLabel><Input size="sm" type="number" value={cfg.pf_wage_ceiling} onChange={(e) => setCfg({ ...cfg, pf_wage_ceiling: e.target.value })} /></FormControl>
                </HStack>
                <FormControl display="flex" alignItems="center" mb={2}><Switch id="esi-on" isChecked={cfg.esi_enabled} onChange={(e) => setCfg({ ...cfg, esi_enabled: e.target.checked })} /><FormLabel htmlFor="esi-on" ml={2} mb={0}>Employees' State Insurance (ESI)</FormLabel></FormControl>
                <HStack mb={4}>
                  <FormControl><FormLabel fontSize="sm">Employee %</FormLabel><Input size="sm" type="number" value={cfg.esi_employee_pct} onChange={(e) => setCfg({ ...cfg, esi_employee_pct: e.target.value })} /></FormControl>
                  <FormControl><FormLabel fontSize="sm">Employer %</FormLabel><Input size="sm" type="number" value={cfg.esi_employer_pct} onChange={(e) => setCfg({ ...cfg, esi_employer_pct: e.target.value })} /></FormControl>
                  <FormControl><FormLabel fontSize="sm">Monthly pay limit (₹)</FormLabel><Input size="sm" type="number" value={cfg.esi_wage_ceiling} onChange={(e) => setCfg({ ...cfg, esi_wage_ceiling: e.target.value })} /></FormControl>
                </HStack>
                <FormControl>
                  <FormLabel fontSize="sm">Professional tax (your state's slabs). One line each: monthly pay from : tax amount</FormLabel>
                  <Textarea size="sm" rows={4} placeholder={"15000:200"} value={cfg.slabs} onChange={(e) => setCfg({ ...cfg, slabs: e.target.value })} />
                </FormControl>
              </>
            )}
          </ModalBody>
          <ModalFooter><Button variant="ghost" mr={3} onClick={settingsModal.onClose}>Cancel</Button><Button colorScheme="purple" onClick={saveSettings}>Save</Button></ModalFooter>
        </ModalContent>
      </Modal>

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
