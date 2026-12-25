import { useState, useEffect } from "react";
import {
  Box, Heading, Table, Thead, Tbody, Tr, Th, Td, Badge, Button,
  useToast, Spinner, Flex, TableContainer, Text, HStack,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, Divider, VStack, SimpleGrid,
} from "@chakra-ui/react";
import { FiEye, FiPrinter } from "react-icons/fi";
import { api } from "../../../utils/api";

const STATUS_COLOR = { pending: "gray", processed: "blue", paid: "green" };

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

export default function MyPayslipPage() {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [payslips, setPayslips] = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [selected, setSelected] = useState(null);

  const fetchPayslips = async () => {
    setLoading(true);
    try {
      const res = await api.get("/payroll/my-payslips");
      setPayslips(res.data.data || []);
    } catch {
      toast({ title: "Failed to load payslips", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchPayslips(); }, []);

  const viewPayslip = (p) => { setSelected(p); onOpen(); };

  const handlePrint = () => {
    const content = document.getElementById("payslip-print");
    const win = window.open("", "_blank");
    win.document.write(`<html><head><title>Payslip</title>
      <style>body{font-family:Arial;padding:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:8px;font-size:13px}</style>
      </head><body>${content.innerHTML}</body></html>`);
    win.document.close();
    win.print();
  };

  return (
    <Box p={6}>
      <Heading size="md" mb={5}>My Payslips</Heading>

      {loading ? (
        <Flex justify="center" py={10}><Spinner size="lg" /></Flex>
      ) : (
        <TableContainer borderRadius="md" border="1px solid" borderColor="gray.200" shadow="sm">
          <Table size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>#</Th>
                <Th>Period</Th>
                <Th isNumeric>Working Days</Th>
                <Th isNumeric>Present Days</Th>
                <Th isNumeric>Gross</Th>
                <Th isNumeric>Deductions</Th>
                <Th isNumeric>Net Salary</Th>
                <Th>Status</Th>
                <Th>Paid On</Th>
                <Th></Th>
              </Tr>
            </Thead>
            <Tbody>
              {payslips.length === 0 ? (
                <Tr>
                  <Td colSpan={10} textAlign="center" color="gray.400" py={8}>
                    No payslips available yet
                  </Td>
                </Tr>
              ) : payslips.map((p, i) => (
                <Tr key={p.payroll_id}>
                  <Td>{i + 1}</Td>
                  <Td fontWeight="medium">{MONTHS[p.month - 1]} {p.year}</Td>
                  <Td isNumeric>{p.working_days}</Td>
                  <Td isNumeric>{p.present_days}</Td>
                  <Td isNumeric>₹{Number(p.gross_salary).toLocaleString("en-IN")}</Td>
                  <Td isNumeric color="red.500">₹{Number(p.deductions).toLocaleString("en-IN")}</Td>
                  <Td isNumeric fontWeight="bold" color="green.600">
                    ₹{Number(p.net_salary).toLocaleString("en-IN")}
                  </Td>
                  <Td><Badge colorScheme={STATUS_COLOR[p.status]}>{p.status}</Badge></Td>
                  <Td fontSize="xs" fontFamily="mono">
                    {p.paid_at ? new Date(p.paid_at).toLocaleDateString("en-IN") : "—"}
                  </Td>
                  <Td>
                    <Button size="xs" leftIcon={<FiEye />} variant="ghost" onClick={() => viewPayslip(p)}>
                      View
                    </Button>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}

      {/* Payslip modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            Payslip — {selected && `${MONTHS[selected.month - 1]} ${selected.year}`}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {selected && (
              <>
                <div id="payslip-print">
                  <Box mb={4}>
                    <Text fontWeight="bold" fontSize="lg">{selected.first_name} {selected.last_name}</Text>
                    <Text fontSize="sm" color="gray.500">{selected.designation} — {selected.department}</Text>
                  </Box>
                  <Divider mb={4} />
                  <SimpleGrid columns={2} spacing={4} mb={4}>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Text fontSize="xs" color="gray.500">Pay Period</Text>
                      <Text fontWeight="bold">{MONTHS[selected.month - 1]} {selected.year}</Text>
                    </Box>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Text fontSize="xs" color="gray.500">Status</Text>
                      <Badge colorScheme={STATUS_COLOR[selected.status]}>{selected.status}</Badge>
                    </Box>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Text fontSize="xs" color="gray.500">Working Days</Text>
                      <Text fontWeight="bold">{selected.working_days}</Text>
                    </Box>
                    <Box bg="gray.50" p={3} borderRadius="md">
                      <Text fontSize="xs" color="gray.500">Days Present</Text>
                      <Text fontWeight="bold">{selected.present_days}</Text>
                    </Box>
                  </SimpleGrid>

                  <Table size="sm" mb={4}>
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Earnings</Th>
                        <Th isNumeric>Amount</Th>
                        <Th>Deductions</Th>
                        <Th isNumeric>Amount</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      <Tr>
                        <Td>Basic Salary</Td>
                        <Td isNumeric>₹{Number(selected.basic).toLocaleString("en-IN")}</Td>
                        <Td>Deductions</Td>
                        <Td isNumeric color="red.500">₹{Number(selected.deductions).toLocaleString("en-IN")}</Td>
                      </Tr>
                      {[
                        ["HRA", selected.hra, "Provident fund (PF)", selected.pf_employee],
                        ["Allowances", selected.allowances, "ESI", selected.esi_employee],
                        ["Share of consultation fees", selected.fee_share_amount, "Professional tax", selected.professional_tax],
                        ["", 0, "Staff meals", selected.meal_deduction],
                      ].map(([a, av, b, bv]) => (
                        <Tr key={a}>
                          <Td>{a}</Td>
                          <Td isNumeric>{a ? `₹${Number(av || 0).toLocaleString("en-IN")}` : ""}</Td>
                          <Td>{b}</Td>
                          <Td isNumeric color="red.500">₹{Number(bv || 0).toLocaleString("en-IN")}</Td>
                        </Tr>
                      ))}
                      <Tr bg="blue.50">
                        <Td fontWeight="bold">Gross Salary</Td>
                        <Td isNumeric fontWeight="bold">₹{Number(selected.gross_salary).toLocaleString("en-IN")}</Td>
                        <Td fontWeight="bold" color="green.700">Net Salary</Td>
                        <Td isNumeric fontWeight="bold" color="green.700">
                          ₹{Number(selected.net_salary).toLocaleString("en-IN")}
                        </Td>
                      </Tr>
                    </Tbody>
                  </Table>

                  {selected.paid_at && (
                    <Text fontSize="xs" color="gray.500" textAlign="right">
                      Paid on: {new Date(selected.paid_at).toLocaleDateString("en-IN")}
                    </Text>
                  )}
                </div>
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button leftIcon={<FiPrinter />} colorScheme="blue" size="sm" onClick={handlePrint}>
              Print / Download
            </Button>
            <Button variant="ghost" ml={3} onClick={onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
