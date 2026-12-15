import React, { useEffect, useState } from "react";
import {
  Box,
  Text,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  FormControl,
  FormLabel,
  Input,
  Select,
  HStack,
  VStack,
  Textarea,
  useToast,
} from "@chakra-ui/react";
import { FiDollarSign, FiUsers, FiTruck, FiCheckCircle } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePost, formatINR } from "./financeApi";
import { CleanTh, EmptyStateCard, PageHeader, PageLoader, SearchFilterBar, StatusPill, TableCard } from "./financeUi";

const PayablesAndReceivables = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [supplierBills, setSupplierBills] = useState([]);
  const [supplierPayments, setSupplierPayments] = useState([]);
  const [patientReceivables, setPatientReceivables] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  const payModal = useDisclosure();
  const [submitting, setSubmitting] = useState(false);

  const [payForm, setPayForm] = useState({
    vendor_id: "",
    vendor_name: "",
    grn_id: "",
    payment_date: new Date().toLocaleDateString("en-CA"),
    payment_mode: "CASH",
    bank_account_id: "",
    payment_reference: "",
    amount: "",
    is_advance: false,
    remarks: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [supRes, spHistRes, recRes, bankRes] = await Promise.all([
        financeGet("/supplier-payables", { hospital_id: hospitalId }),
        financeGet("/supplier-payments", { hospital_id: hospitalId }),
        financeGet("/patient-receivables", { hospital_id: hospitalId }),
        financeGet("/bank-accounts", { hospital_id: hospitalId }),
      ]);

      if (supRes.success) setSupplierBills(supRes.data.bills || []);
      if (spHistRes.success) setSupplierPayments(spHistRes.data || []);
      if (recRes.success) setPatientReceivables(recRes.data || []);
      if (bankRes.success) setBankAccounts(bankRes.data || []);
    } catch (err) {
      toast({ title: "Error loading payables/receivables", description: err.message, status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) loadData();
  }, [hospitalId]);

  const openPayModalForBill = (bill) => {
    setPayForm({
      vendor_id: bill.vendor_id,
      vendor_name: bill.vendor_name,
      grn_id: bill.grn_id,
      payment_date: new Date().toLocaleDateString("en-CA"),
      payment_mode: "CASH",
      bank_account_id: bankAccounts[0]?.bank_account_id ? String(bankAccounts[0].bank_account_id) : "",
      payment_reference: "",
      amount: String(bill.outstanding_amount || ""),
      is_advance: false,
      remarks: `Payment against Invoice ${bill.invoice_number} (${bill.grn_id})`,
    });
    payModal.onOpen();
  };

  const handleSubmitSupplierPayment = async () => {
    if (!payForm.vendor_id || !payForm.amount || Number(payForm.amount) <= 0) {
      toast({ title: "Validation Error", description: "Vendor and positive amount required", status: "warning" });
      return;
    }
    if (payForm.payment_mode !== "CASH" && !payForm.bank_account_id) {
      toast({ title: "Bank Account Required", description: "Select a Hospital Bank Account for non-cash payments", status: "warning" });
      return;
    }

    try {
      setSubmitting(true);
      const res = await financePost("/supplier-payments", {
        hospital_id: hospitalId,
        vendor_id: parseInt(payForm.vendor_id, 10),
        grn_id: payForm.grn_id || null,
        payment_date: payForm.payment_date,
        payment_mode: payForm.payment_mode,
        bank_account_id: payForm.payment_mode !== "CASH" ? parseInt(payForm.bank_account_id, 10) : null,
        payment_reference: payForm.payment_reference || null,
        amount: Number(payForm.amount),
        is_advance: payForm.is_advance,
        remarks: payForm.remarks,
      });

      if (res.success) {
        toast({ title: res.message, status: "success", duration: 4000 });
        payModal.onClose();
        loadData();
      }
    } catch (err) {
      toast({ title: "Payment Failed", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader label="Loading payables & receivables…" />;

  const q = searchTerm.toLowerCase();
  const filteredBills = supplierBills.filter(
    (b) => !q || b.vendor_name?.toLowerCase().includes(q) || b.grn_id?.toLowerCase().includes(q) || b.invoice_number?.toLowerCase().includes(q)
  );
  const filteredReceivables = patientReceivables.filter(
    (r) => !q || r.patient_name?.toLowerCase().includes(q) || r.invoice_number?.toLowerCase().includes(q) || r.umr_no?.toLowerCase().includes(q)
  );

  return (
    <Box>
      <PageHeader
        title="Supplier Payables & Patient Receivables"
        count={supplierBills.length + patientReceivables.length}
        subtitle="Manage GRN vendor payables, supplier disbursements, and patient outstanding collections"
      />

      <SearchFilterBar
        value={searchTerm}
        onChange={setSearchTerm}
        placeholder="Filter by vendor name, GRN ID, patient name, UMR, or invoice number…"
      />

      <Tabs variant="line" colorScheme="blue">
        <TabList borderBottom="1px solid #EFEFEF" mb="16px">
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiTruck style={{ marginRight: 6 }} /> Supplier Bills & Payables ({filteredBills.length})
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiDollarSign style={{ marginRight: 6 }} /> Supplier Payment History ({supplierPayments.length})
          </Tab>
          <Tab fontSize="14px" fontWeight="500" color="var(--hx-ink-2)" _selected={{ color: "var(--hx-ink)", borderColor: "var(--hx-accent)", fontWeight: "600" }}>
            <FiUsers style={{ marginRight: 6 }} /> Patient Receivables ({filteredReceivables.length})
          </Tab>
        </TabList>

        <TabPanels>
          {/* TAB 1: Supplier Payables */}
          <TabPanel p="0">
            {filteredBills.length === 0 ? (
              <EmptyStateCard icon={FiTruck} title="No GRN bills found" />
            ) : (
              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh pl="16px">GRN ID</CleanTh>
                      <CleanTh>Supplier / Vendor</CleanTh>
                      <CleanTh>Supplier Invoice</CleanTh>
                      <CleanTh>Date & Ageing</CleanTh>
                      <CleanTh isNumeric>Bill Amount</CleanTh>
                      <CleanTh isNumeric>Paid</CleanTh>
                      <CleanTh isNumeric>Outstanding</CleanTh>
                      <CleanTh>Status</CleanTh>
                      <CleanTh pr="16px" textAlign="center">Action</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredBills.map((b) => (
                      <Tr key={b.grn_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="10px" pl="16px" fontSize="13px" fontWeight="500" color="var(--hx-ink)">{b.grn_id}</Td>
                        <Td py="10px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">{b.vendor_name}</Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">{b.invoice_number}</Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                          {new Date(b.invoice_date || b.grn_date).toLocaleDateString("en-IN")}{" "}
                          <StatusPill label={`${b.age_days}d`} tone={b.age_days > 60 ? "red" : b.age_days > 30 ? "amber" : "gray"} showDot={false} />
                        </Td>
                        <Td py="10px" isNumeric fontSize="13px">{formatINR(b.bill_amount)}</Td>
                        <Td py="10px" isNumeric fontSize="13px" color="var(--hxp-green-ink)">{formatINR(b.paid_amount)}</Td>
                        <Td py="10px" isNumeric fontSize="14px" fontWeight="600" color={b.outstanding_amount > 0 ? "var(--hx-danger)" : "var(--hxp-green-ink)"}>
                          {formatINR(b.outstanding_amount)}
                        </Td>
                        <Td py="10px">
                          <StatusPill
                            label={b.computed_status}
                            tone={b.computed_status === "PAID" ? "green" : b.computed_status === "PARTIAL" ? "amber" : "red"}
                          />
                        </Td>
                        <Td py="10px" pr="16px" textAlign="center">
                          {b.outstanding_amount > 0 && (
                            <Button size="xs" h="26px" px="10px" borderRadius="6px" fontSize="13px" fontWeight="500" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} onClick={() => openPayModalForBill(b)}>
                              Pay Supplier
                            </Button>
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableCard>
            )}
          </TabPanel>

          {/* TAB 2: Supplier Payment History */}
          <TabPanel p="0">
            {supplierPayments.length === 0 ? (
              <EmptyStateCard icon={FiDollarSign} title="No supplier payments recorded yet" />
            ) : (
              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh pl="16px">Date</CleanTh>
                      <CleanTh>Payment No</CleanTh>
                      <CleanTh>Voucher No</CleanTh>
                      <CleanTh>Supplier</CleanTh>
                      <CleanTh>GRN Ref</CleanTh>
                      <CleanTh>Mode & Account</CleanTh>
                      <CleanTh isNumeric pr="16px">Amount Paid</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {supplierPayments.map((sp) => (
                      <Tr key={sp.supplier_payment_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="10px" pl="16px" fontSize="13px" color="var(--hx-ink-2)">{new Date(sp.payment_date).toLocaleDateString("en-IN")}</Td>
                        <Td py="10px" fontSize="13px" fontWeight="500" color="var(--hx-ink)">{sp.payment_number}</Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink)" fontWeight="500">{sp.voucher_number || "—"}</Td>
                        <Td py="10px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">{sp.vendor_name}</Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">{sp.grn_id || "Advance"}</Td>
                        <Td py="10px">
                          <StatusPill label={sp.payment_mode} tone={sp.payment_mode === "CASH" ? "green" : "blue"} showDot={false} />
                          {sp.bank_name && <Text fontSize="13px" color="var(--hx-muted)" mt="2px">{sp.bank_name} ({sp.account_number?.slice(-4)})</Text>}
                        </Td>
                        <Td py="10px" pr="16px" isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">{formatINR(sp.amount)}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableCard>
            )}
          </TabPanel>

          {/* TAB 3: Patient Receivables */}
          <TabPanel p="0">
            {filteredReceivables.length === 0 ? (
              <EmptyStateCard icon={FiUsers} title="No patient invoices found" />
            ) : (
              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh pl="16px">Invoice No</CleanTh>
                      <CleanTh>Patient & UMR</CleanTh>
                      <CleanTh>Date & Ageing</CleanTh>
                      <CleanTh isNumeric>Net Amount</CleanTh>
                      <CleanTh isNumeric>Collected</CleanTh>
                      <CleanTh isNumeric>Outstanding</CleanTh>
                      <CleanTh pr="16px">Status</CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredReceivables.map((r) => (
                      <Tr key={r.invoice_id} _hover={{ bg: "#F1F1F1" }} borderBottom="1px solid #f0f2f5">
                        <Td py="10px" pl="16px" fontSize="13px" fontWeight="500" color="var(--hx-ink)">{r.invoice_number}</Td>
                        <Td py="10px">
                          <Text fontSize="14px" fontWeight="500" color="var(--hx-ink)">{r.patient_name}</Text>
                          <Text fontSize="13px" color="var(--hx-muted)">UMR {r.umr_no}</Text>
                        </Td>
                        <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                          {new Date(r.invoice_date).toLocaleDateString("en-IN")}{" "}
                          <StatusPill label={`${r.age_days}d`} tone={r.age_days > 30 ? "amber" : "gray"} showDot={false} />
                        </Td>
                        <Td py="10px" isNumeric fontSize="13px">{formatINR(r.net_amount)}</Td>
                        <Td py="10px" isNumeric fontSize="13px" color="var(--hxp-green-ink)">{formatINR(r.collected_amount)}</Td>
                        <Td py="10px" isNumeric fontSize="14px" fontWeight="600" color={r.outstanding_amount > 0 ? "var(--hx-danger)" : "var(--hxp-green-ink)"}>
                          {formatINR(r.outstanding_amount)}
                        </Td>
                        <Td py="10px" pr="16px">
                          <StatusPill label={r.outstanding_amount === 0 ? "SETTLED" : "DUE"} tone={r.outstanding_amount === 0 ? "green" : "red"} />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableCard>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* Supplier Payment Modal */}
      <Modal isOpen={payModal.isOpen} onClose={payModal.onClose} size="lg">
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent borderRadius="8px" boxShadow="0 8px 32px rgba(0,0,0,0.12)" border="1px solid var(--hx-line-soft)">
          <ModalHeader fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF" py="12px">
            Record Supplier Payment — {payForm.vendor_name}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            <VStack spacing="12px">
              <HStack w="100%">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Payment Date</FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="date" value={payForm.payment_date} onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })} />
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Amount (₹)</FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="number" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
                </FormControl>
              </HStack>

              <FormControl isRequired>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Payment Method</FormLabel>
                <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>
                  <option value="CASH">Cash (Decreases Cash in Hand)</option>
                  <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="UPI">UPI</option>
                </Select>
              </FormControl>

              {payForm.payment_mode !== "CASH" && (
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Select Bank Account</FormLabel>
                  <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Select Hospital Bank Account" value={payForm.bank_account_id} onChange={(e) => setPayForm({ ...payForm, bank_account_id: e.target.value })}>
                    {bankAccounts.map((ba) => (
                      <option key={ba.bank_account_id} value={ba.bank_account_id}>
                        {ba.bank_name} - {ba.account_number} (Bal: {formatINR(ba.current_balance)})
                      </option>
                    ))}
                  </Select>
                </FormControl>
              )}

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Payment / UTR / Cheque Reference</FormLabel>
                <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="UTR / Cheque Number" value={payForm.payment_reference} onChange={(e) => setPayForm({ ...payForm, payment_reference: e.target.value })} />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Remarks</FormLabel>
                <Textarea size="sm" borderRadius="6px" borderColor="#EFEFEF" rows={2} value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px">
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line)" color="var(--hx-ink-2)" mr="8px" onClick={payModal.onClose}>Cancel</Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} leftIcon={<FiCheckCircle />} isLoading={submitting} onClick={handleSubmitSupplierPayment}>
              Post Payment Voucher
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PayablesAndReceivables;
