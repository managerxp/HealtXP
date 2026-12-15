import React, { useEffect, useState } from "react";
import {
  Box,
  Flex,
  Text,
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
  IconButton,
  Tooltip,
  useToast,
  Divider,
} from "@chakra-ui/react";
import { FaPlus, FaEye, FaTrash } from "react-icons/fa";
import { FiRotateCcw, FiDownload, FiPrinter, FiCheckCircle, FiFileText } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";
import { financeGet, financePost, formatINR, exportTableToCSV } from "./financeApi";
import { CleanTh, EmptyStateCard, PageHeader, PageLoader, SearchFilterBar, StatusPill, TableCard } from "./financeUi";

const VOUCHER_TYPES = [
  { value: "RECEIPT", label: "Receipt Voucher (F6)" },
  { value: "PAYMENT", label: "Payment Voucher (F5)" },
  { value: "CONTRA", label: "Contra Voucher (F4)" },
  { value: "JOURNAL", label: "Journal Voucher (F7)" },
  { value: "SALES", label: "Sales Voucher (F8)" },
  { value: "PURCHASE", label: "Purchase Voucher (F9)" },
  { value: "DEBIT_NOTE", label: "Debit Note" },
  { value: "CREDIT_NOTE", label: "Credit Note" },
];

const VoucherAndDayBook = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [vouchers, setVouchers] = useState([]);
  const [ledgers, setLedgers] = useState([]);

  const [filters, setFilters] = useState({
    start_date: "",
    end_date: "",
    voucher_type: "ALL",
    status: "ALL",
    search: "",
  });

  const entryModal = useDisclosure();
  const detailModal = useDisclosure();
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [posting, setPosting] = useState(false);

  const [vForm, setVForm] = useState({
    voucher_type: "JOURNAL",
    voucher_date: new Date().toLocaleDateString("en-CA"),
    reference_number: "",
    narration: "",
    entries: [
      { entry_type: "DEBIT", ledger_id: "", amount: "", line_narration: "" },
      { entry_type: "CREDIT", ledger_id: "", amount: "", line_narration: "" },
    ],
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [vRes, coaRes] = await Promise.all([
        financeGet("/vouchers", { hospital_id: hospitalId, ...filters }),
        financeGet("/chart-of-accounts", { hospital_id: hospitalId }),
      ]);
      if (vRes.success) setVouchers(vRes.data || []);
      if (coaRes.success) setLedgers(coaRes.data.ledgers || []);
    } catch (err) {
      toast({ title: "Error loading Day Book", description: err.message, status: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hospitalId) loadData();
  }, [hospitalId, filters.voucher_type, filters.status]);

  const totalDebit = vForm.entries
    .filter((e) => e.entry_type === "DEBIT")
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalCredit = vForm.entries
    .filter((e) => e.entry_type === "CREDIT")
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const isBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.01;

  const updateRow = (idx, field, val) => {
    const next = [...vForm.entries];
    next[idx] = { ...next[idx], [field]: val };
    setVForm({ ...vForm, entries: next });
  };

  const addRow = (type = "DEBIT") => {
    setVForm({
      ...vForm,
      entries: [...vForm.entries, { entry_type: type, ledger_id: "", amount: "", line_narration: "" }],
    });
  };

  const removeRow = (idx) => {
    if (vForm.entries.length <= 2) return;
    setVForm({ ...vForm, entries: vForm.entries.filter((_, i) => i !== idx) });
  };

  const handleSubmitVoucher = async (status = "POSTED") => {
    if (!isBalanced) {
      toast({ title: "Unbalanced Voucher", description: "Total Debit must equal Total Credit.", status: "warning" });
      return;
    }

    try {
      setPosting(true);
      const payload = {
        hospital_id: hospitalId,
        voucher_type: vForm.voucher_type,
        voucher_date: vForm.voucher_date,
        reference_number: vForm.reference_number || null,
        narration: vForm.narration,
        status,
        entries: vForm.entries.map((e) => ({
          entry_type: e.entry_type,
          ledger_id: parseInt(e.ledger_id, 10),
          amount: Number(e.amount),
          line_narration: e.line_narration || vForm.narration,
        })),
      };

      const res = await financePost("/vouchers", payload);
      if (res.success) {
        toast({ title: res.message, status: "success", duration: 4000 });
        entryModal.onClose();
        setVForm({
          voucher_type: "JOURNAL",
          voucher_date: new Date().toLocaleDateString("en-CA"),
          reference_number: "",
          narration: "",
          entries: [
            { entry_type: "DEBIT", ledger_id: "", amount: "", line_narration: "" },
            { entry_type: "CREDIT", ledger_id: "", amount: "", line_narration: "" },
          ],
        });
        loadData();
      }
    } catch (err) {
      toast({ title: "Voucher Posting Failed", description: err.response?.data?.message || err.message, status: "error" });
    } finally {
      setPosting(false);
    }
  };

  const handleReverseVoucher = async (voucherId) => {
    const reason = window.prompt("Enter audit reason for reversing this voucher:");
    if (reason === null) return;

    try {
      const res = await financePost(`/vouchers/${voucherId}/reverse`, { hospital_id: hospitalId, reason });
      if (res.success) {
        toast({ title: res.message, status: "success" });
        detailModal.onClose();
        loadData();
      }
    } catch (err) {
      toast({ title: "Reversal Failed", description: err.response?.data?.message || err.message, status: "error" });
    }
  };

  const handleExportCSV = () => {
    const headers = ["Date", "Voucher No", "Type", "Source", "Reference", "Particulars", "Debit", "Credit", "Status", "Narration"];
    const rows = vouchers.map((v) => {
      const particulars = (v.entries || [])
        .map((e) => `${e.entry_type === "DEBIT" ? "Dr" : "Cr"} ${e.ledger_name}: ₹${e.amount}`)
        .join(" | ");
      return [
        new Date(v.voucher_date).toLocaleDateString("en-IN"),
        v.voucher_number,
        v.voucher_type,
        v.source_module,
        v.reference_number || "",
        particulars,
        v.total_debit,
        v.total_credit,
        v.status,
        v.narration || "",
      ];
    });
    exportTableToCSV(`DayBook_${new Date().toLocaleDateString("en-CA")}`, headers, rows);
  };

  const displayedVouchers = vouchers.filter((v) => {
    const q = filters.search.toLowerCase();
    if (!q) return true;
    return (
      v.voucher_number?.toLowerCase().includes(q) ||
      v.reference_number?.toLowerCase().includes(q) ||
      v.narration?.toLowerCase().includes(q)
    );
  });

  if (loading && vouchers.length === 0) return <PageLoader label="Loading vouchers and Day Book…" />;

  return (
    <Box>
      <PageHeader
        title="Vouchers & Day Book"
        count={vouchers.length}
        subtitle="Chronological register of all posted double-entry accounting vouchers"
        actions={
          <HStack spacing="8px">
            <Button size="sm" h="32px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" variant="outline" borderColor="var(--hx-line-soft)" bg="white" color="var(--hx-ink)" _hover={{ bg: "var(--hx-surface-2)" }} leftIcon={<FiDownload size={12} />} onClick={handleExportCSV}>
              Export CSV
            </Button>
            <Button size="sm" h="32px" px="12px" borderRadius="6px" fontSize="13px" fontWeight="500" variant="outline" borderColor="var(--hx-line-soft)" bg="white" color="var(--hx-ink)" _hover={{ bg: "var(--hx-surface-2)" }} leftIcon={<FiPrinter size={12} />} onClick={() => window.print()}>
              Print
            </Button>
            <Button size="sm" h="32px" px="14px" borderRadius="6px" fontSize="13px" fontWeight="500" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} leftIcon={<FaPlus fontSize="13px" />} onClick={entryModal.onOpen}>
              Create Voucher
            </Button>
          </HStack>
        }
      />

      <SearchFilterBar
        value={filters.search}
        onChange={(val) => setFilters({ ...filters, search: val })}
        placeholder="Search by voucher number, reference, or narration…"
        countText={`${displayedVouchers.length} of ${vouchers.length}`}
        rightControls={
          <HStack spacing="10px" flexWrap="wrap">
            <Input size="xs" w="125px" borderRadius="4px" borderColor="#EFEFEF" type="date" value={filters.start_date} onChange={(e) => setFilters({ ...filters, start_date: e.target.value })} />
            <Input size="xs" w="125px" borderRadius="4px" borderColor="#EFEFEF" type="date" value={filters.end_date} onChange={(e) => setFilters({ ...filters, end_date: e.target.value })} />
            <Select size="xs" w="110px" variant="unstyled" fontSize="13px" color="var(--hx-ink)" value={filters.voucher_type} onChange={(e) => setFilters({ ...filters, voucher_type: e.target.value })}>
              <option value="ALL">All Types</option>
              {VOUCHER_TYPES.map((vt) => (
                <option key={vt.value} value={vt.value}>{vt.value}</option>
              ))}
            </Select>
            <Select size="xs" w="90px" variant="unstyled" fontSize="13px" color="var(--hx-ink)" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="ALL">All Status</option>
              <option value="POSTED">POSTED</option>
              <option value="DRAFT">DRAFT</option>
              <option value="REVERSED">REVERSED</option>
            </Select>
            <Button size="xs" h="24px" px="10px" borderRadius="4px" bg="#F0EEFE" color="#111111" fontWeight="500" onClick={loadData}>
              Apply Dates
            </Button>
          </HStack>
        }
      />

      {displayedVouchers.length === 0 ? (
        <EmptyStateCard
          icon={FiFileText}
          title={filters.search ? "No vouchers match your search" : "No accounting vouchers yet"}
          subtitle="Create a manual voucher or record billing/GRN transactions"
          action={
            !filters.search && (
              <Button size="sm" h="30px" px="12px" borderRadius="6px" fontSize="13px" bg="var(--hx-accent)" color="white" leftIcon={<FaPlus fontSize="13px" />} onClick={entryModal.onOpen}>
                Create Voucher
              </Button>
            )
          }
        />
      ) : (
        <TableCard>
          <Table size="sm" variant="simple">
            <Thead>
              <Tr>
                <CleanTh pl="16px">Date</CleanTh>
                <CleanTh>Voucher No</CleanTh>
                <CleanTh>Type</CleanTh>
                <CleanTh>Particulars (Dr / Cr)</CleanTh>
                <CleanTh>Ref & Source</CleanTh>
                <CleanTh isNumeric>Debit (₹)</CleanTh>
                <CleanTh isNumeric>Credit (₹)</CleanTh>
                <CleanTh>Status</CleanTh>
                <CleanTh pr="16px" textAlign="center">Actions</CleanTh>
              </Tr>
            </Thead>
            <Tbody>
              {displayedVouchers.map((v) => (
                <Tr
                  key={v.voucher_id}
                  _hover={{ bg: "#F1F1F1" }}
                  borderBottom="1px solid #f0f2f5"
                  cursor="pointer"
                  onClick={() => {
                    setSelectedVoucher(v);
                    detailModal.onOpen();
                  }}
                >
                  <Td py="10px" pl="16px" fontSize="13px" color="var(--hx-ink-2)">
                    {new Date(v.voucher_date).toLocaleDateString("en-IN")}
                  </Td>
                  <Td py="10px" fontSize="14px" fontWeight="500" color="var(--hx-ink)">
                    {v.voucher_number}
                  </Td>
                  <Td py="10px">
                    <StatusPill label={v.voucher_type} tone="purple" showDot={false} />
                  </Td>
                  <Td py="10px" maxW="300px">
                    {(v.entries || []).map((e, idx) => (
                      <Text key={idx} fontSize="13px" color={e.entry_type === "DEBIT" ? "var(--hx-ink)" : "var(--hx-ink-2)"}>
                        <strong>{e.entry_type === "DEBIT" ? "Dr" : "Cr"}</strong> {e.ledger_name}: {formatINR(e.amount)}
                      </Text>
                    ))}
                    {v.narration && (
                      <Text fontSize="13px" color="var(--hx-muted)" mt="2px" noOfLines={1}>
                        {v.narration}
                      </Text>
                    )}
                  </Td>
                  <Td py="10px">
                    <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">{v.reference_number || "—"}</Text>
                    <Text fontSize="13px" color="var(--hx-muted)">{v.source_module}</Text>
                  </Td>
                  <Td py="10px" isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">{formatINR(v.total_debit)}</Td>
                  <Td py="10px" isNumeric fontSize="14px" fontWeight="600" color="var(--hx-ink)">{formatINR(v.total_credit)}</Td>
                  <Td py="10px">
                    <StatusPill
                      label={v.status}
                      tone={v.status === "POSTED" ? "green" : v.status === "REVERSED" ? "red" : "amber"}
                    />
                  </Td>
                  <Td py="10px" pr="16px" textAlign="center" onClick={(e) => e.stopPropagation()}>
                    <Tooltip label="View Details" hasArrow placement="top">
                      <IconButton
                        icon={<FaEye fontSize="13px" />}
                        size="sm"
                        w="28px"
                        h="28px"
                        minW="28px"
                        variant="ghost"
                        color="#6B6B75"
                        borderRadius="6px"
                        _hover={{ bg: "#F0EEFE", color: "#111111" }}
                        onClick={() => {
                          setSelectedVoucher(v);
                          detailModal.onOpen();
                        }}
                        aria-label="View Voucher"
                      />
                    </Tooltip>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableCard>
      )}

      {/* Tally-Style Voucher Entry Modal */}
      <Modal isOpen={entryModal.isOpen} onClose={entryModal.onClose} size="4xl">
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent borderRadius="8px" boxShadow="0 8px 32px rgba(0,0,0,0.12)" border="1px solid var(--hx-line-soft)">
          <ModalHeader fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF" py="12px">
            New Double-Entry Voucher
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            <VStack spacing="14px" align="stretch">
              <HStack spacing="12px">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Voucher Type</FormLabel>
                  <Select size="sm" borderRadius="6px" borderColor="#EFEFEF" value={vForm.voucher_type} onChange={(e) => setVForm({ ...vForm, voucher_type: e.target.value })}>
                    {VOUCHER_TYPES.map((vt) => (
                      <option key={vt.value} value={vt.value}>{vt.label}</option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Voucher Date</FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" type="date" value={vForm.voucher_date} onChange={(e) => setVForm({ ...vForm, voucher_date: e.target.value })} />
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Reference / Bill No</FormLabel>
                  <Input size="sm" borderRadius="6px" borderColor="#EFEFEF" placeholder="Cheque #, UTR, Invoice #" value={vForm.reference_number} onChange={(e) => setVForm({ ...vForm, reference_number: e.target.value })} />
                </FormControl>
              </HStack>

              <TableCard>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <CleanTh w="110px">Dr / Cr</CleanTh>
                      <CleanTh>Account Ledger</CleanTh>
                      <CleanTh w="140px" isNumeric>Amount (₹)</CleanTh>
                      <CleanTh>Line Narration</CleanTh>
                      <CleanTh w="40px"></CleanTh>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {vForm.entries.map((row, idx) => (
                      <Tr key={idx} borderBottom="1px solid #f0f2f5">
                        <Td py="8px">
                          <Select size="xs" borderRadius="4px" borderColor="#EFEFEF" value={row.entry_type} onChange={(e) => updateRow(idx, "entry_type", e.target.value)}>
                            <option value="DEBIT">Dr (Debit)</option>
                            <option value="CREDIT">Cr (Credit)</option>
                          </Select>
                        </Td>
                        <Td py="8px">
                          <Select size="xs" borderRadius="4px" borderColor="#EFEFEF" placeholder="Select Ledger Account" value={row.ledger_id} onChange={(e) => updateRow(idx, "ledger_id", e.target.value)}>
                            {ledgers.map((l) => (
                              <option key={l.ledger_id} value={l.ledger_id}>
                                {l.ledger_name} ({l.group_name})
                              </option>
                            ))}
                          </Select>
                        </Td>
                        <Td py="8px">
                          <Input size="xs" borderRadius="4px" borderColor="#EFEFEF" type="number" textAlign="right" placeholder="0.00" value={row.amount} onChange={(e) => updateRow(idx, "amount", e.target.value)} />
                        </Td>
                        <Td py="8px">
                          <Input size="xs" borderRadius="4px" borderColor="#EFEFEF" placeholder="Particulars..." value={row.line_narration} onChange={(e) => updateRow(idx, "line_narration", e.target.value)} />
                        </Td>
                        <Td py="8px">
                          <IconButton size="xs" variant="ghost" color="var(--hx-danger)" icon={<FaTrash fontSize="13px" />} isDisabled={vForm.entries.length <= 2} onClick={() => removeRow(idx)} aria-label="Remove line" />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
                <Flex justify="space-between" align="center" p="10px" bg="#fafbfc" borderTop="1px solid #EFEFEF">
                  <HStack>
                    <Button size="xs" variant="outline" borderColor="var(--hx-line-soft)" bg="white" leftIcon={<FaPlus fontSize="13px" />} onClick={() => addRow("DEBIT")}>Add Debit</Button>
                    <Button size="xs" variant="outline" borderColor="var(--hx-line-soft)" bg="white" leftIcon={<FaPlus fontSize="13px" />} onClick={() => addRow("CREDIT")}>Add Credit</Button>
                  </HStack>
                  <HStack spacing="16px">
                    <Text fontSize="13px" color="var(--hx-ink-2)">Total Dr: <strong>{formatINR(totalDebit)}</strong></Text>
                    <Text fontSize="13px" color="var(--hx-ink-2)">Total Cr: <strong>{formatINR(totalCredit)}</strong></Text>
                    <StatusPill label={isBalanced ? "Balanced" : `Diff: ${formatINR(Math.abs(totalDebit - totalCredit))}`} tone={isBalanced ? "green" : "red"} />
                  </HStack>
                </Flex>
              </TableCard>

              <FormControl>
                <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-muted)">Narration</FormLabel>
                <Textarea size="sm" borderRadius="6px" borderColor="#EFEFEF" rows={2} placeholder="Being transaction recorded for…" value={vForm.narration} onChange={(e) => setVForm({ ...vForm, narration: e.target.value })} />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px">
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line)" color="var(--hx-ink-2)" mr="8px" onClick={entryModal.onClose}>Cancel</Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line-soft)" mr="8px" isLoading={posting} isDisabled={!isBalanced} onClick={() => handleSubmitVoucher("DRAFT")}>Save Draft</Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" bg="var(--hx-accent)" color="white" _hover={{ bg: "var(--hx-accent-hover)" }} leftIcon={<FiCheckCircle />} isLoading={posting} isDisabled={!isBalanced} onClick={() => handleSubmitVoucher("POSTED")}>
              Post Voucher
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Voucher Drill-down Modal */}
      <Modal isOpen={detailModal.isOpen} onClose={detailModal.onClose} size="2xl">
        <ModalOverlay bg="blackAlpha.200" />
        <ModalContent borderRadius="8px" boxShadow="0 8px 32px rgba(0,0,0,0.12)" border="1px solid var(--hx-line-soft)">
          <ModalHeader fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF" py="12px">
            Voucher Details — {selectedVoucher?.voucher_number}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            {selectedVoucher && (
              <VStack align="stretch" spacing="12px">
                <Flex justify="space-between" fontSize="13px" bg="var(--hx-surface-2)" p="12px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                  <Box>
                    <Text color="#5f6b7a"><strong>Type:</strong> {selectedVoucher.voucher_type}</Text>
                    <Text color="#5f6b7a"><strong>Date:</strong> {new Date(selectedVoucher.voucher_date).toLocaleDateString("en-IN")}</Text>
                    <Text color="#5f6b7a"><strong>Source:</strong> {selectedVoucher.source_module}</Text>
                  </Box>
                  <Box textAlign="right">
                    <Box mb="4px">
                      <StatusPill label={selectedVoucher.status} tone={selectedVoucher.status === "POSTED" ? "green" : "red"} />
                    </Box>
                    <Text color="#5f6b7a"><strong>Ref No:</strong> {selectedVoucher.reference_number || "N/A"}</Text>
                    <Text color="#5f6b7a"><strong>By:</strong> {selectedVoucher.created_by_name || "System"}</Text>
                  </Box>
                </Flex>

                <TableCard>
                  <Table size="sm" variant="simple">
                    <Thead>
                      <Tr>
                        <CleanTh>Dr/Cr</CleanTh>
                        <CleanTh>Account Ledger</CleanTh>
                        <CleanTh isNumeric>Debit</CleanTh>
                        <CleanTh isNumeric>Credit</CleanTh>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(selectedVoucher.entries || []).map((e, i) => (
                        <Tr key={i} borderBottom="1px solid #f0f2f5">
                          <Td fontWeight="600" fontSize="13px" color="var(--hx-ink)">{e.entry_type === "DEBIT" ? "Dr" : "Cr"}</Td>
                          <Td fontSize="13px">
                            <Text fontWeight="500" color="#161616">{e.ledger_name}</Text>
                            {e.line_narration && <Text fontSize="13px" color="var(--hx-muted)">{e.line_narration}</Text>}
                          </Td>
                          <Td isNumeric fontSize="13px">{e.entry_type === "DEBIT" ? formatINR(e.amount) : ""}</Td>
                          <Td isNumeric fontSize="13px">{e.entry_type === "CREDIT" ? formatINR(e.amount) : ""}</Td>
                        </Tr>
                      ))}
                      <Tr bg="#fafbfc" fontWeight="600">
                        <Td colSpan={2} fontSize="13px">TOTAL</Td>
                        <Td isNumeric fontSize="13px">{formatINR(selectedVoucher.total_debit)}</Td>
                        <Td isNumeric fontSize="13px">{formatINR(selectedVoucher.total_credit)}</Td>
                      </Tr>
                    </Tbody>
                  </Table>
                </TableCard>

                <Divider borderColor="#EFEFEF" />
                <Text fontSize="13px" color="var(--hx-ink-2)"><strong>Narration:</strong> {selectedVoucher.narration || "—"}</Text>
              </VStack>
            )}
          </ModalBody>
          <ModalFooter borderTop="1px solid #EFEFEF" py="10px">
            {selectedVoucher?.status === "POSTED" && (
              <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" color="var(--hx-danger)" borderColor="var(--hx-danger-soft)" variant="outline" leftIcon={<FiRotateCcw />} mr="auto" onClick={() => handleReverseVoucher(selectedVoucher.voucher_id)}>
                Reverse Voucher
              </Button>
            )}
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line-soft)" leftIcon={<FiPrinter />} mr="8px" onClick={() => window.print()}>
              Print
            </Button>
            <Button size="sm" h="30px" borderRadius="6px" fontSize="13px" variant="outline" borderColor="var(--hx-line)" color="var(--hx-ink-2)" onClick={detailModal.onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default VoucherAndDayBook;
