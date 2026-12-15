import { useState, useEffect } from "react";
import {
  Box, Heading, Text, Card, CardBody, Flex, HStack, VStack,
  Select, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Badge, Spinner, SimpleGrid, Stat, StatLabel, StatNumber, StatHelpText,
  Divider, RadioGroup, Radio, Stack, useToast, Alert, AlertIcon,
} from "@chakra-ui/react";
import { FiDownload, FiPrinter, FiRefreshCw } from "react-icons/fi";
import { api } from "../../../utils/api";

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ── helpers ─────────────────────────────────────────────────────────────────
function fmt(n) {
  return Number(n || 0).toLocaleString("en-IN");
}

function exportCSV(rows, month, year, mode, empName) {
  const label = mode === "single" ? empName : "All_Employees";
  const headers = [
    "Emp ID","Name","Department","Designation",
    "Working Days","Present Days","Absent Days",
    "SL","EL","OH","LOP","Total Leave",
    "Basic","HRA","Allowances","Deductions","Gross","Net Salary","Payroll Status",
  ];
  const lines = rows.map(r => [
    r.employee_id,
    `"${r.first_name} ${r.last_name}"`,
    `"${r.department || ""}"`,
    `"${r.designation || ""}"`,
    r.working_days,
    r.present_days,
    Math.max(0, Number(r.working_days) - Number(r.present_days)),
    r.sl_days, r.el_days, r.oh_days, r.lop_days, r.total_leave_days,
    r.basic, r.hra, r.allowances, r.deductions, r.gross_salary, r.net_salary,
    r.payroll_status,
  ].join(","));
  const csv  = [headers.join(","), ...lines].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `LeaveReport_${label}_${MONTH_NAMES[Number(month)-1]}_${year}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function buildPrintHTML(rows, month, year, lopTotal, lopEmployees, totalNet) {
  const monthName = MONTH_NAMES[Number(month) - 1];
  const tableRows = rows.map((r, i) => {
    const hasLOP = Number(r.lop_days) > 0;
    return `
      <tr style="${hasLOP ? "background:#FFF5F5;" : ""}">
        <td>${i + 1}</td>
        <td>${r.employee_id}</td>
        <td>${r.first_name} ${r.last_name}</td>
        <td>${r.department || "—"}</td>
        <td>${r.designation || "—"}</td>
        <td>${r.working_days}</td>
        <td>${r.present_days}</td>
        <td>${r.sl_days}</td>
        <td>${r.el_days}</td>
        <td>${r.oh_days}</td>
        <td style="${hasLOP ? "color:red;font-weight:bold;" : ""}">${r.lop_days}</td>
        <td>${r.total_leave_days}</td>
        <td>₹${fmt(r.basic)}</td>
        <td>₹${fmt(r.hra)}</td>
        <td>₹${fmt(r.allowances)}</td>
        <td>₹${fmt(r.deductions)}</td>
        <td>₹${fmt(r.gross_salary)}</td>
        <td>₹${fmt(r.net_salary)}</td>
        <td>${r.payroll_status}</td>
      </tr>`;
  }).join("");

  return `<html><head><title>Leave Report — ${monthName} ${year}</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 12px; padding: 20px; }
      h2   { color: #2D3748; margin-bottom: 4px; font-size: 16px; }
      p    { color: #556072; margin: 0 0 12px; font-size: 12px; }
      table{ width: 100%; border-collapse: collapse; }
      th   { background: #EDF2F7; padding: 5px 6px; text-align: left; border: 1px solid #CBD5E0; font-size: 12px; }
      td   { padding: 4px 6px; border: 1px solid #E5E5E5; }
      tr:nth-child(even) { background: #F7FAFC; }
      .summary { margin-top: 16px; font-size: 12px; color: #4A5568; border-top: 1px solid #E5E5E5; padding-top: 10px; }
      .lop-note { color: red; font-weight: bold; }
    </style></head>
    <body>
      <h2>Monthly Leave Report — ${monthName} ${year}</h2>
      <p>Generated on ${new Date().toLocaleDateString("en-IN")} &nbsp;|&nbsp; Confidential — For Finance Department</p>
      <table>
        <thead><tr>
          <th>#</th><th>Emp ID</th><th>Name</th><th>Dept</th><th>Designation</th>
          <th>Working<br>Days</th><th>Present<br>Days</th>
          <th>SL</th><th>EL</th><th>OH</th><th>LOP</th><th>Total<br>Leave</th>
          <th>Basic</th><th>HRA</th><th>Allow.</th><th>Deduct.</th><th>Gross</th><th>Net Salary</th>
          <th>Status</th>
        </tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
      <div class="summary">
        <strong>Total Employees:</strong> ${rows.length} &nbsp;|&nbsp;
        <strong class="lop-note">Total LOP Days: ${lopTotal} (${lopEmployees} employee(s))</strong> &nbsp;|&nbsp;
        <strong>Total Net Payable: ₹${fmt(totalNet)}</strong>
      </div>
    </body></html>`;
}

// ── component ────────────────────────────────────────────────────────────────
export default function LeaveReportPage() {
  const toast  = useToast();
  const now    = new Date();

  const [mode,        setMode]        = useState("all");         // "all" | "single"
  const [month,       setMonth]       = useState(String(now.getMonth() + 1));
  const [year,        setYear]        = useState(String(now.getFullYear()));
  const [employees,   setEmployees]   = useState([]);
  const [selectedEmp, setSelectedEmp] = useState("");
  const [report,      setReport]      = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [generated,   setGenerated]   = useState(false);

  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i));

  // Load employee list for single-employee dropdown
  useEffect(() => {
    api.get("/employees")
      .then(res => setEmployees(res.data.employees || []))
      .catch(() => {});
  }, []);

  const generate = async () => {
    if (mode === "single" && !selectedEmp) {
      toast({ title: "Select an employee", status: "warning", duration: 2000 });
      return;
    }
    setLoading(true);
    setGenerated(false);
    try {
      const empParam = mode === "single" ? `&employee_id=${selectedEmp}` : "";
      const res = await api.get(`/payroll/leave-report?month=${month}&year=${year}${empParam}`);
      setReport(res.data.data || []);
      setGenerated(true);
    } catch {
      toast({ title: "Failed to generate report", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  // Totals
  const lopTotal      = report.reduce((s, r) => s + Number(r.lop_days), 0);
  const lopEmployees  = report.filter(r => Number(r.lop_days) > 0).length;
  const totalLeave    = report.reduce((s, r) => s + Number(r.total_leave_days), 0);
  const totalNet      = report.reduce((s, r) => s + Number(r.net_salary), 0);
  const totalGross    = report.reduce((s, r) => s + Number(r.gross_salary), 0);

  const selectedEmpName = employees.find(e => String(e.employee_id) === String(selectedEmp));
  const empLabel = selectedEmpName
    ? `${selectedEmpName.first_name} ${selectedEmpName.last_name}`
    : "";

  const handlePrint = () => {
    const html = buildPrintHTML(report, month, year, lopTotal, lopEmployees, totalNet);
    const w = window.open("", "_blank");
    w.document.write(html);
    w.document.close();
    w.print();
  };

  return (
    <Box p={6} maxW="100%">
      <Heading size="md" mb={1}>Leave Report Generator</Heading>
      <Text fontSize="sm" color="gray.500" mb={6}>
        Generate monthly leave reports for finance — single employee or all employees.
      </Text>

      {/* ── Controls card ── */}
      <Card shadow="sm" borderRadius="md" mb={6}>
        <CardBody>
          <VStack align="stretch" spacing={5}>
            {/* Report scope */}
            <Box>
              <Text fontWeight="semibold" fontSize="sm" mb={2}>Report Scope</Text>
              <RadioGroup value={mode} onChange={v => { setMode(v); setGenerated(false); setReport([]); }}>
                <Stack direction="row" spacing={6}>
                  <Radio value="all"    colorScheme="blue">All Employees</Radio>
                  <Radio value="single" colorScheme="blue">Single Employee</Radio>
                </Stack>
              </RadioGroup>
            </Box>

            <Divider />

            {/* Filters row */}
            <Flex flexWrap="wrap" gap={4} align="flex-end">
              <Box>
                <Text fontSize="sm" color="gray.500" mb={1}>Month</Text>
                <Select value={month} onChange={e => { setMonth(e.target.value); setGenerated(false); }} size="sm" w="160px">
                  {MONTH_NAMES.map((m, i) => (
                    <option key={i + 1} value={String(i + 1)}>{m}</option>
                  ))}
                </Select>
              </Box>

              <Box>
                <Text fontSize="sm" color="gray.500" mb={1}>Year</Text>
                <Select value={year} onChange={e => { setYear(e.target.value); setGenerated(false); }} size="sm" w="110px">
                  {years.map(y => <option key={y} value={y}>{y}</option>)}
                </Select>
              </Box>

              {mode === "single" && (
                <Box>
                  <Text fontSize="sm" color="gray.500" mb={1}>Employee</Text>
                  <Select
                    value={selectedEmp}
                    onChange={e => { setSelectedEmp(e.target.value); setGenerated(false); }}
                    size="sm" w="280px"
                    placeholder="Select employee..."
                  >
                    {employees.map(emp => (
                      <option key={emp.employee_id} value={emp.employee_id}>
                        {emp.first_name} {emp.last_name} — {emp.department || "No dept"}
                      </option>
                    ))}
                  </Select>
                </Box>
              )}

              <Button
                leftIcon={<FiRefreshCw />}
                colorScheme="blue"
                size="sm"
                onClick={generate}
                isLoading={loading}
                loadingText="Generating..."
                alignSelf="flex-end"
              >
                Generate Report
              </Button>
            </Flex>
          </VStack>
        </CardBody>
      </Card>

      {/* ── Results ── */}
      {loading && (
        <Flex justify="center" py={16}><Spinner size="xl" color="blue.500" /></Flex>
      )}

      {!loading && generated && report.length === 0 && (
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          No data found for {MONTH_NAMES[Number(month) - 1]} {year}
          {mode === "single" && empLabel ? ` for ${empLabel}` : ""}.
        </Alert>
      )}

      {!loading && generated && report.length > 0 && (
        <>
          {/* Summary cards */}
          <SimpleGrid columns={{ base: 2, md: mode === "single" ? 4 : 5 }} spacing={4} mb={5}>
            {mode === "all" && (
              <Card shadow="sm">
                <CardBody>
                  <Stat>
                    <StatLabel fontSize="sm" color="gray.500">Total Employees</StatLabel>
                    <StatNumber fontSize="xl">{report.length}</StatNumber>
                    <StatHelpText fontSize="sm">In this period</StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            )}
            <Card shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel fontSize="sm" color="gray.500">Total Leave Days</StatLabel>
                  <StatNumber fontSize="xl" color="blue.500">{totalLeave}</StatNumber>
                  <StatHelpText fontSize="sm">All types</StatHelpText>
                </Stat>
              </CardBody>
            </Card>
            <Card shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel fontSize="sm" color="gray.500">LOP Days</StatLabel>
                  <StatNumber fontSize="xl" color="red.500">{lopTotal}</StatNumber>
                  <StatHelpText fontSize="sm">
                    {mode === "all" ? `${lopEmployees} employee(s)` : "Salary deducted"}
                  </StatHelpText>
                </Stat>
              </CardBody>
            </Card>
            <Card shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel fontSize="sm" color="gray.500">Gross Salary</StatLabel>
                  <StatNumber fontSize="xl" color="purple.500">₹{fmt(totalGross)}</StatNumber>
                  <StatHelpText fontSize="sm">Before deductions</StatHelpText>
                </Stat>
              </CardBody>
            </Card>
            <Card shadow="sm">
              <CardBody>
                <Stat>
                  <StatLabel fontSize="sm" color="gray.500">Net Payable</StatLabel>
                  <StatNumber fontSize="xl" color="green.500">₹{fmt(totalNet)}</StatNumber>
                  <StatHelpText fontSize="sm">Processed payroll</StatHelpText>
                </Stat>
              </CardBody>
            </Card>
          </SimpleGrid>

          {/* Export bar */}
          <Flex justify="space-between" align="center" mb={3} flexWrap="wrap" gap={2}>
            <Text fontWeight="semibold" fontSize="sm">
              {mode === "single" && empLabel
                ? `Report for ${empLabel} — ${MONTH_NAMES[Number(month)-1]} ${year}`
                : `All Employees — ${MONTH_NAMES[Number(month)-1]} ${year}`}
              {" "}
              <Badge colorScheme="blue" ml={1}>{report.length} record(s)</Badge>
            </Text>
            <HStack>
              <Button
                size="sm" leftIcon={<FiDownload />} colorScheme="green" variant="outline"
                onClick={() => exportCSV(report, month, year, mode, empLabel.replace(/ /g, "_"))}
              >
                Export CSV
              </Button>
              <Button
                size="sm" leftIcon={<FiPrinter />} colorScheme="blue" variant="outline"
                onClick={handlePrint}
              >
                Print / PDF
              </Button>
            </HStack>
          </Flex>

          {/* Detail table */}
          <Card shadow="sm" borderRadius="md">
            <CardBody p={0}>
              <TableContainer>
                <Table size="sm">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th>#</Th>
                      <Th>Employee</Th>
                      <Th>Department</Th>
                      <Th>Designation</Th>
                      <Th isNumeric>Working Days</Th>
                      <Th isNumeric>Present Days</Th>
                      <Th isNumeric>Absent Days</Th>
                      <Th isNumeric color="orange.600">SL</Th>
                      <Th isNumeric color="green.600">EL</Th>
                      <Th isNumeric color="purple.600">OH</Th>
                      <Th isNumeric color="red.600">LOP</Th>
                      <Th isNumeric>Total Leave</Th>
                      <Th isNumeric>Basic</Th>
                      <Th isNumeric>HRA</Th>
                      <Th isNumeric>Allow.</Th>
                      <Th isNumeric>Deduct.</Th>
                      <Th isNumeric>Gross</Th>
                      <Th isNumeric>Net Salary</Th>
                      <Th>Status</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {report.map((row, i) => {
                      const hasLOP    = Number(row.lop_days) > 0;
                      const absentDays = Math.max(0, Number(row.working_days) - Number(row.present_days));
                      return (
                        <Tr key={row.employee_id} bg={hasLOP ? "red.50" : undefined}>
                          <Td>{i + 1}</Td>
                          <Td fontWeight="medium" whiteSpace="nowrap">
                            {row.first_name} {row.last_name}
                            {hasLOP && (
                              <Badge ml={2} colorScheme="red" fontSize="13px">LOP</Badge>
                            )}
                          </Td>
                          <Td fontSize="sm" color="gray.500">{row.department || "—"}</Td>
                          <Td fontSize="sm" color="gray.500">{row.designation || "—"}</Td>
                          <Td isNumeric>{row.working_days}</Td>
                          <Td isNumeric color="green.600">{row.present_days}</Td>
                          <Td isNumeric color={absentDays > 0 ? "red.500" : "gray.400"}>{absentDays}</Td>
                          <Td isNumeric color="orange.600">{row.sl_days}</Td>
                          <Td isNumeric color="green.700">{row.el_days}</Td>
                          <Td isNumeric color="purple.600">{row.oh_days}</Td>
                          <Td isNumeric fontWeight={hasLOP ? "bold" : "normal"} color={hasLOP ? "red.600" : "gray.400"}>
                            {row.lop_days}
                          </Td>
                          <Td isNumeric>{row.total_leave_days}</Td>
                          <Td isNumeric fontSize="sm">₹{fmt(row.basic)}</Td>
                          <Td isNumeric fontSize="sm">₹{fmt(row.hra)}</Td>
                          <Td isNumeric fontSize="sm">₹{fmt(row.allowances)}</Td>
                          <Td isNumeric fontSize="sm">₹{fmt(row.deductions)}</Td>
                          <Td isNumeric fontSize="sm">₹{fmt(row.gross_salary)}</Td>
                          <Td isNumeric fontWeight="semibold">
                            {Number(row.net_salary) > 0
                              ? `₹${fmt(row.net_salary)}`
                              : <Text as="span" color="gray.400">—</Text>}
                          </Td>
                          <Td>
                            <Badge
                              colorScheme={
                                row.payroll_status === "paid"      ? "green" :
                                row.payroll_status === "processed" ? "blue"  : "gray"
                              }
                              fontSize="sm"
                            >
                              {row.payroll_status}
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
        </>
      )}
    </Box>
  );
}
