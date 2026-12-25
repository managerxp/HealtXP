import React, { useCallback, useEffect, useState } from "react";
import { Box, Button, Heading, HStack, Select, Input, Switch, FormControl, FormLabel, Table, Thead, Tbody, Tr, Th, Td, Text, Alert, AlertIcon, VStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useToast } from "@chakra-ui/react";
import { api } from "../utils/api";

const inr = (n) => (n === null || n === undefined ? "-" : Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 }));
const startYear = () => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };

// TDS on salary: settings, quarter totals, and a printable yearly salary-and-tax statement per employee.
export default function TdsForm16() {
  const [set, setSet] = useState(null), [fy, setFy] = useState(startYear()), [rows, setRows] = useState([]), [st, setSt] = useState(null), [err, setErr] = useState("");
  const toast = useToast();
  useEffect(() => { api.get("/tds/settings").then((r) => setSet(r.data.data)).catch(() => setErr("Could not load settings.")); }, []);
  const load = useCallback(() => api.get("/tds/quarterly", { params: { fy } }).then((r) => setRows(r.data.data)).catch(() => setErr("Could not load the year.")), [fy]);
  useEffect(() => { load(); }, [load]);

  const save = async () => { try { await api.put("/tds/settings", set); toast({ status: "success", title: "Saved" }); } catch (e) { toast({ status: "error", title: e.response?.data?.message || "Could not save" }); } };
  const open = (id) => api.get("/tds/statement", { params: { fy, employee_id: id } }).then((r) => setSt(r.data.data)).catch(() => toast({ status: "error", title: "Could not build the statement" }));
  const sum = (k) => rows.reduce((t, r) => t + Number(r[k] || 0), 0);
  if (!set) return <Box p={6}>{err || "Loading…"}</Box>;

  return (
    <Box p={6} maxW="980px">
      <Heading size="md" mb={1}>TDS on salary and tax statement</Heading>
      <Text color="gray.600" fontSize="sm" mb={4}>Works out income tax on each salary, deducts it in payroll, and gives each employee a yearly statement. Uses the new tax regime only.</Text>
      {err && <Alert status="error" mb={3} borderRadius="md"><AlertIcon />{err}</Alert>}

      <Box borderWidth="1px" borderRadius="md" p={4} mb={6} bg="white">
        <Text fontWeight="600" mb={2}>Settings</Text>
        <HStack spacing={5} align="end" flexWrap="wrap">
          <FormControl w="auto"><FormLabel mb={1}>Deduct TDS in payroll</FormLabel><Switch isChecked={set.tds_enabled} onChange={(e) => setSet({ ...set, tds_enabled: e.target.checked })} /></FormControl>
          <FormControl w="190px"><FormLabel mb={1}>Your TAN</FormLabel><Input value={set.tan} maxLength={10} placeholder="ABCD12345E" onChange={(e) => setSet({ ...set, tan: e.target.value.toUpperCase() })} /></FormControl>
          <FormControl w="190px"><FormLabel mb={1}>Hospital PAN</FormLabel><Input value={set.employer_pan} maxLength={10} placeholder="ABCDE1234F" onChange={(e) => setSet({ ...set, employer_pan: e.target.value.toUpperCase() })} /></FormControl>
          <Button colorScheme="blue" onClick={save}>Save</Button>
        </HStack>
        <Text fontSize="xs" color="gray.500" mt={2}>When on, every new payroll run takes TDS from salary. Months already generated are not changed: generate them again to add TDS. Each employee's PAN goes on their salary page.</Text>
      </Box>

      <HStack mb={3} justify="space-between"><Text fontWeight="600">Tax deducted by quarter</Text>
        <Select w="170px" size="sm" value={fy} onChange={(e) => setFy(Number(e.target.value))}>{[0, 1, 2].map((i) => <option key={i} value={startYear() - i}>{startYear() - i}-{String(startYear() - i + 1).slice(2)}</option>)}</Select></HStack>
      <Box overflowX="auto"><Table size="sm" bg="white">
        <Thead><Tr><Th>Employee</Th><Th>PAN</Th><Th isNumeric>Salary</Th><Th isNumeric>Apr-Jun</Th><Th isNumeric>Jul-Sep</Th><Th isNumeric>Oct-Dec</Th><Th isNumeric>Jan-Mar</Th><Th isNumeric>Total TDS</Th><Th /></Tr></Thead>
        <Tbody>
          {rows.map((r) => (
            <Tr key={r.employee_id}><Td>{r.name}</Td><Td>{r.pan || <Text color="red.500">missing</Text>}</Td><Td isNumeric>{inr(r.gross)}</Td>
              {["q1", "q2", "q3", "q4"].map((q) => <Td key={q} isNumeric>{inr(r[q])}</Td>)}<Td isNumeric fontWeight="600">{inr(r.tds)}</Td>
              <Td><Button size="xs" onClick={() => open(r.employee_id)}>Statement</Button></Td></Tr>
          ))}
          {!rows.length && <Tr><Td colSpan={9}><Text color="gray.500">No payroll for this year yet.</Text></Td></Tr>}
          {rows.length > 0 && <Tr fontWeight="600"><Td colSpan={2}>Total</Td><Td isNumeric>{inr(sum("gross"))}</Td>{["q1", "q2", "q3", "q4"].map((q) => <Td key={q} isNumeric>{inr(sum(q))}</Td>)}<Td isNumeric>{inr(sum("tds"))}</Td><Td /></Tr>}
        </Tbody>
      </Table></Box>
      <Text fontSize="xs" color="gray.500" mt={3}>Paying the tax to the government (challan), filing the quarterly return (24Q) and the official Form 16 Part A still happen on the income-tax portal and TRACES. These totals are what you enter there.</Text>

      <style>{`@media print { body * { visibility: hidden !important; } #tds-statement, #tds-statement * { visibility: visible !important; } #tds-statement { position: absolute; inset: 0; padding: 16px; background: #fff; color: #000; } .no-print { display: none !important; } }`}</style>
      <Modal isOpen={!!st} onClose={() => setSt(null)} size="3xl" scrollBehavior="inside">
        <ModalOverlay /><ModalContent><ModalHeader className="no-print">Salary and tax statement</ModalHeader><ModalCloseButton className="no-print" />
          <ModalBody>{st && (
            <Box id="tds-statement" fontSize="sm">
              <Heading size="sm" mb={1}>Annual salary and tax statement</Heading>
              <Text color="gray.600" mb={3}>Financial year {st.fy} (assessment year {st.ay}) · {st.regime}. Layout follows Form 16 Part B. It is not the official Form 16: that needs Part A from TRACES.</Text>
              {st.warnings.length > 0 && <VStack className="no-print" align="stretch" mb={3}>{st.warnings.map((w) => <Alert key={w} status="warning" borderRadius="md" py={1}><AlertIcon />{w}</Alert>)}</VStack>}
              <HStack align="start" spacing={8} mb={4}>
                <Box><Text fontWeight="600">Employer</Text><Text>{st.employer.name}</Text><Text>{st.employer.address}</Text><Text>TAN: {st.employer.tan || "-"} · PAN: {st.employer.pan || "-"}</Text></Box>
                <Box><Text fontWeight="600">Employee</Text><Text>{st.employee.name}</Text><Text>PAN: {st.employee.pan || "-"}</Text></Box>
              </HStack>
              <Table size="sm" mb={4}><Thead><Tr><Th>Month</Th><Th isNumeric>Salary</Th><Th isNumeric>Tax deducted</Th></Tr></Thead>
                <Tbody>{st.months.map((m) => <Tr key={m.label}><Td>{m.label}</Td><Td isNumeric>{inr(m.gross)}</Td><Td isNumeric>{inr(m.tds)}</Td></Tr>)}</Tbody></Table>
              <Table size="sm"><Tbody>
                {[["Gross salary", st.gross], ["Less: standard deduction", -st.standardDeduction], ["Taxable income", st.taxable], ["Tax on taxable income", st.taxOnIncome], ["Less: rebate", -st.rebate], ["Add: health and education cess (4%)", st.cess], ["Total tax for the year", st.totalTax], ["Tax deducted from salary", st.tdsDeducted], [st.balance >= 0 ? "Tax still to pay" : "Tax deducted in excess", Math.abs(st.balance)]]
                  .map(([k, v]) => <Tr key={k}><Td>{k}</Td><Td isNumeric>{inr(v)}</Td></Tr>)}
              </Tbody></Table>
            </Box>)}</ModalBody>
          <ModalFooter className="no-print"><Button variant="ghost" mr={3} onClick={() => setSt(null)}>Close</Button><Button colorScheme="blue" onClick={() => window.print()}>Print</Button></ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
