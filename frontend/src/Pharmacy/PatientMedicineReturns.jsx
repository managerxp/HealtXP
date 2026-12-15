import { API_ORIGIN } from '../utils/apiOrigin';
import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  HStack,
  VStack,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Icon,
  Input,
  Select,
  useToast,
  Divider,
  SimpleGrid,
  Textarea,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Checkbox,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  IconButton,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaUndoAlt,
  FaPrint,
  FaEye,
  FaCheckCircle,
  FaPlus,
} from "react-icons/fa";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const PatientMedicineReturns = () => {
  const { user } = useAuth();
  const toast = useToast();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store based on logged-in user
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
  } = usePharmacyStore();

  // Returns History Table State
  const [returnsList, setReturnsList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Process Return Modal State
  const { isOpen: isReturnOpen, onOpen: onReturnOpen, onClose: onReturnClose } = useDisclosure();
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState([]);
  const [selectedDispense, setSelectedDispense] = useState(null);
  const [dispenseDetailLoading, setDispenseDetailLoading] = useState(false);

  // Return Form State
  const [returnItems, setReturnItems] = useState([]);
  const [returnReason, setReturnReason] = useState("Physician Changed Medication");
  const [productCondition, setProductCondition] = useState("GOOD");
  const [restockApproved, setRestockApproved] = useState(true);
  const [returnNotes, setReturnNotes] = useState("");
  const [returnSubmitting, setReturnSubmitting] = useState(false);

  // Receipt Slip Modal
  const { isOpen: isSlipOpen, onOpen: onSlipOpen, onClose: onSlipClose } = useDisclosure();
  const [selectedSlip, setSelectedSlip] = useState(null);

  useEffect(() => {
    fetchReturnsHistory();
  }, [hospitalId]);

  const fetchReturnsHistory = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/returns?hospital_id=${hospitalId}`);
      if (res.data.success) {
        setReturnsList(res.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching returns report:", err);
      toast({ title: "Failed to load returns", status: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchDispense = async () => {
    if (!lookupQuery.trim()) {
      toast({ title: "Enter search keyword", status: "warning" });
      return;
    }
    setLookupLoading(true);
    setSelectedDispense(null);
    setReturnItems([]);
    try {
      let url = `${BaseUrl}/pharmacy/dispense?hospital_id=${hospitalId}&search=${encodeURIComponent(lookupQuery)}&limit=10`;
      if (selectedStoreId) url += `&store_id=${selectedStoreId}`;

      const res = await axios.get(url);
      if (res.data.success) {
        setLookupResults(res.data.data || []);
        if (res.data.data.length === 0) {
          toast({ title: "No dispensing transactions found", status: "info" });
        }
      }
    } catch (err) {
      console.error("Lookup error:", err);
      toast({ title: "Search failed", status: "error" });
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSelectDispense = async (dispenseId) => {
    setDispenseDetailLoading(true);
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/dispense/${dispenseId}`);
      if (res.data.success) {
        const dData = res.data.data;
        setSelectedDispense(dData);
        setReturnItems(
          (dData.items || []).map((it) => ({
            dispense_item_id: it.id,
            stock_id: it.stock_id,
            item_id: it.item_id,
            item_name: it.item_name,
            batch_no: it.batch_no,
            expiry_date: it.expiry_date,
            dispensed_quantity: it.dispensed_quantity,
            unit_price: parseFloat(it.unit_price || 0),
            selected: false,
            return_quantity: 1,
          }))
        );
      }
    } catch (err) {
      console.error("Dispense load error:", err);
      toast({ title: "Failed to load dispense details", status: "error" });
    } finally {
      setDispenseDetailLoading(false);
    }
  };

  const handleToggleItem = (idx) => {
    const updated = [...returnItems];
    updated[idx].selected = !updated[idx].selected;
    setReturnItems(updated);
  };

  const handleUpdateQty = (idx, qty) => {
    const val = parseInt(qty, 10);
    if (isNaN(val) || val < 1) return;
    const updated = [...returnItems];
    if (val > updated[idx].dispensed_quantity) {
      toast({
        title: "Quantity Exceeded",
        description: `Max returnable is ${updated[idx].dispensed_quantity}`,
        status: "warning",
      });
      return;
    }
    updated[idx].return_quantity = val;
    setReturnItems(updated);
  };

  const totalRefund = returnItems
    .filter((it) => it.selected)
    .reduce((acc, it) => acc + it.return_quantity * it.unit_price, 0);

  const handleSubmitReturn = async () => {
    const selectedRows = returnItems.filter((it) => it.selected && it.return_quantity > 0);

    if (selectedRows.length === 0) {
      toast({ title: "Select items", description: "Choose at least one medicine to return", status: "warning" });
      return;
    }

    setReturnSubmitting(true);
    try {
      const payload = {
        hospital_id: hospitalId,
        dispense_id: selectedDispense.dispense_id,
        return_reason: returnReason,
        product_condition: productCondition,
        notes: returnNotes,
        restock_approved: restockApproved && productCondition === "GOOD",
        processed_by: user?.employee_id || user?.id || 1,
        items: selectedRows.map((it) => ({
          dispense_item_id: it.dispense_item_id,
          return_quantity: it.return_quantity,
        })),
      };

      const res = await axios.post(`${BaseUrl}/pharmacy/returns`, payload);

      if (res.data.success) {
        toast({
          title: "Return Processed!",
          description: `Credit Note #${res.data.data.return_number} issued. Total refund: ₹${res.data.data.total_refund_amount.toFixed(2)}.`,
          status: "success",
        });

        setSelectedSlip({
          ...res.data.data,
          patient_name: selectedDispense.patient_name || `${selectedDispense.first_name || ""} ${selectedDispense.last_name || ""}`.trim(),
          umr_no: selectedDispense.umr_no,
          dispense_number: selectedDispense.dispense_number,
          invoice_number: selectedDispense.invoice_number,
          return_reason: returnReason,
          product_condition: productCondition,
          restocked: restockApproved && productCondition === "GOOD",
          processed_at: new Date().toISOString(),
        });
        onReturnClose();
        onSlipOpen();

        // Reset
        setSelectedDispense(null);
        setReturnItems([]);
        setLookupResults([]);
        setLookupQuery("");
        fetchReturnsHistory();
      }
    } catch (err) {
      console.error("Return error:", err);
      toast({
        title: "Return processing failed",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setReturnSubmitting(false);
    }
  };

  const filteredReturns = returnsList.filter((r) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.return_number?.toLowerCase().includes(q) ||
      r.dispense_number?.toLowerCase().includes(q) ||
      r.umr_no?.toLowerCase().includes(q) ||
      r.first_name?.toLowerCase().includes(q) ||
      r.return_reason?.toLowerCase().includes(q)
    );
  });

  return (
    <Box p={{ base: "16px", md: "24px" }}>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Patient Medicine Returns & Credit Notes
            </Heading>
            <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {returnsList.length} Returns
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Process patient returns, restore eligible inventory batches, and issue credit adjustments
          </Text>
        </Box>

        <HStack spacing="10px">
          {selectedStore && (
            <Flex
              bg="#f0fdf4"
              border="1px solid #bbf7d0"
              borderRadius="6px"
              px="10px"
              h="32px"
              align="center"
              gap="6px"
            >
              <Box w="6px" h="6px" borderRadius="50%" bg="#15803d" />
              <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                {selectedStore.store_name}
              </Text>
            </Flex>
          )}

          {stores.length > 0 && (
            <Select
              size="sm"
              h="32px"
              w="180px"
              fontSize="13px"
              borderRadius="6px"
              borderColor="#EFEFEF"
              bg="white"
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>{s.store_name}</option>
              ))}
            </Select>
          )}

          <Button
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaPlus fontSize="13px" />}
            onClick={onReturnOpen}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            transition="background 0.1s"
          >
            Process Return
          </Button>
        </HStack>
      </Flex>

      {/* ── Search Bar (Patients.jsx Style) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="13px" color="var(--hx-placeholder)" flexShrink={0}>⌕</Text>
        <Input
          placeholder="Search returns by return #, dispense ref, patient name, UMR..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="14px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />

        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#EFEFEF"
            color="#6B6B75"
            fontSize="13px"
            fontWeight="700"
            display="flex"
            alignItems="center"
            justifyContent="center"
            cursor="pointer"
            border="none"
            onClick={() => setSearchTerm("")}
            _hover={{ bg: "#d0d5dd" }}
            lineHeight="1"
            flexShrink={0}
          >
            ×
          </Box>
        )}

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text fontSize="13px" color="var(--hx-muted)" flexShrink={0} whiteSpace="nowrap">
          {filteredReturns.length} of {returnsList.length}
        </Text>
      </Flex>

      {/* ── Returns History Table (Patients.jsx Style) ── */}
      {filteredReturns.length > 0 ? (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th py="10px" pl="16px" fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Return Ref #
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Dispense #
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Patient / UMR
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Return Reason
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Condition
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>
                  Refund Amount
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Return Date
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="center" w="80px">
                  Slip
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredReturns.map((r) => (
                <Tr key={r.return_id} _hover={{ bg: "#F1F1F1" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                  <Td py="10px" pl="16px">
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                      {r.return_number}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                      {r.dispense_number}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="13px" color="var(--hx-ink)">
                      {r.first_name ? `${r.first_name} ${r.last_name || ""}` : "OTC Walk-in"}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      UMR: {r.umr_no || "N/A"}
                    </Text>
                  </Td>

                  <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                    {r.return_reason}
                  </Td>

                  <Td py="10px">
                    {r.product_condition === "GOOD" ? (
                      <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
                        <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Restocked (Good)</Text>
                      </Flex>
                    ) : (
                      <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
                        <Text fontSize="13px" fontWeight="500" color="var(--hx-danger)">{r.product_condition}</Text>
                      </Flex>
                    )}
                  </Td>

                  <Td py="10px" isNumeric>
                    <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                      ₹{parseFloat(r.total_refund_amount || 0).toFixed(2)}
                    </Text>
                  </Td>

                  <Td py="10px" fontSize="13px" color="var(--hx-ink-2)">
                    {new Date(r.created_at).toLocaleDateString()}
                  </Td>

                  <Td py="10px">
                    <HStack spacing="4px" justify="center">
                      <Tooltip label="View Credit Slip" hasArrow placement="top">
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
                            setSelectedSlip(r);
                            onSlipOpen();
                          }}
                          aria-label="View Slip"
                        />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" textAlign="center" py="48px">
          <Icon as={FaUndoAlt} boxSize="36px" color="#d0d5dd" mb="12px" />
          <Heading fontSize="14px" fontWeight="600" color="#161616">
            No Patient Medicine Returns Found
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" mt="4px">
            Return transactions will appear here. Click "Process Return" to begin.
          </Text>
        </Box>
      )}

      {/* ── PROCESS RETURN MODAL ── */}
      <Modal isOpen={isReturnOpen} onClose={onReturnClose} size="3xl">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            Process Patient Medicine Return
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            {/* Step 1: Lookup Dispense */}
            <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">
              1. Lookup Original Dispensing Transaction
            </Text>

            <Flex gap="8px" mb="12px">
              <Flex flex="1" gap="6px" align="center" border="1px solid #EFEFEF" borderRadius="6px" px="8px" py="4px">
                <Text fontSize="13px" color="var(--hx-placeholder)">⌕</Text>
                <Input
                  variant="unstyled"
                  fontSize="13px"
                  placeholder="Enter Dispense # (e.g. DISP-...), Invoice #, or Patient UMR..."
                  value={lookupQuery}
                  onChange={(e) => setLookupQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearchDispense()}
                />
              </Flex>
              <Button
                size="sm"
                h="32px"
                bg="#111111"
                color="white"
                fontSize="13px"
                isLoading={lookupLoading}
                onClick={handleSearchDispense}
                _hover={{ bg: "#262629" }}
              >
                Find
              </Button>
            </Flex>

            {lookupResults.length > 0 && !selectedDispense && (
              <Box border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden" mb="16px">
                <Table size="sm" variant="simple">
                  <Thead bg="#fafbfc">
                    <Tr>
                      <Th fontSize="13px" color="var(--hx-muted)">Dispense #</Th>
                      <Th fontSize="13px" color="var(--hx-muted)">Patient / UMR</Th>
                      <Th fontSize="13px" color="var(--hx-muted)">Invoice #</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" isNumeric>Net</Th>
                      <Th fontSize="13px" color="var(--hx-muted)" textAlign="right"></Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {lookupResults.map((d) => (
                      <Tr key={d.dispense_id} borderBottom="1px solid #f0f2f5" _hover={{ bg: "#F1F1F1" }}>
                        <Td py="6px" fontSize="13px" fontWeight="600" color="var(--hx-ink)">{d.dispense_number}</Td>
                        <Td py="6px" fontSize="13px">{d.patient_name || d.first_name || "OTC"} ({d.umr_no || "N/A"})</Td>
                        <Td py="6px" fontSize="13px">{d.invoice_number || "Direct OTC"}</Td>
                        <Td py="6px" isNumeric fontSize="13px" fontWeight="600">₹{parseFloat(d.net_amount || 0).toFixed(2)}</Td>
                        <Td py="6px" textAlign="right">
                          <Button size="xs" h="22px" bg="var(--hx-accent)" color="white" fontSize="13px" onClick={() => handleSelectDispense(d.dispense_id)}>
                            Select
                          </Button>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </Box>
            )}

            {/* Step 2: Selected Dispense & Item Selection */}
            {selectedDispense && (
              <Box>
                <Flex justify="space-between" align="center" mb="10px" p="8px 10px" bg="#fafbfc" borderRadius="6px" border="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                      Dispense #{selectedDispense.dispense_number} — {selectedDispense.patient_name || selectedDispense.first_name || "OTC"}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      UMR: {selectedDispense.umr_no || "N/A"} | Invoice: {selectedDispense.invoice_number || "N/A"}
                    </Text>
                  </Box>
                  <Button size="xs" variant="ghost" color="var(--hx-danger)" fontSize="13px" onClick={() => setSelectedDispense(null)}>
                    Change
                  </Button>
                </Flex>

                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="6px">
                  2. Select Items to Return
                </Text>

                <Box border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden" mb="14px">
                  <Table size="sm" variant="simple">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" color="var(--hx-muted)" w="40px"></Th>
                        <Th fontSize="13px" color="var(--hx-muted)">Medicine / Batch</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" isNumeric>Dispensed</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" w="100px">Return Qty</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" isNumeric>Refund Rate</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" isNumeric>Total</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {returnItems.map((item, idx) => (
                        <Tr key={item.dispense_item_id} borderBottom="1px solid #f0f2f5" bg={item.selected ? "#f0fdf4" : "white"}>
                          <Td py="6px">
                            <Checkbox isChecked={item.selected} onChange={() => handleToggleItem(idx)} colorScheme="blue" />
                          </Td>
                          <Td py="6px">
                            <Text fontSize="13px" fontWeight="500">{item.item_name}</Text>
                            <Text fontSize="13px" color="var(--hx-muted)">Batch: {item.batch_no}</Text>
                          </Td>
                          <Td py="6px" isNumeric fontSize="13px" fontWeight="600">{item.dispensed_quantity}</Td>
                          <Td py="6px">
                            <NumberInput
                              size="xs"
                              min={1}
                              max={item.dispensed_quantity}
                              value={item.return_quantity}
                              onChange={(val) => handleUpdateQty(idx, val)}
                              isDisabled={!item.selected}
                            >
                              <NumberInputField textAlign="center" fontSize="13px" />
                              <NumberInputStepper>
                                <NumberIncrementStepper />
                                <NumberDecrementStepper />
                              </NumberInputStepper>
                            </NumberInput>
                          </Td>
                          <Td py="6px" isNumeric fontSize="13px">₹{item.unit_price.toFixed(2)}</Td>
                          <Td py="6px" isNumeric fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                            ₹{(item.selected ? item.return_quantity * item.unit_price : 0).toFixed(2)}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>

                {/* Return Settings */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px" mb="12px">
                  <Box>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Return Reason *</Text>
                    <Select
                      size="sm"
                      h="32px"
                      fontSize="13px"
                      borderRadius="6px"
                      borderColor="#EFEFEF"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    >
                      <option value="Physician Changed Medication">Physician Changed Medication</option>
                      <option value="Patient Discharged Early">Patient Discharged Early</option>
                      <option value="Adverse Reaction / Allergy">Adverse Reaction / Allergy</option>
                      <option value="Excess Units Dispensed">Excess Units Dispensed</option>
                      <option value="Defective / Damaged Packaging">Defective / Damaged Packaging</option>
                    </Select>
                  </Box>

                  <Box>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Product Condition *</Text>
                    <Select
                      size="sm"
                      h="32px"
                      fontSize="13px"
                      borderRadius="6px"
                      borderColor="#EFEFEF"
                      value={productCondition}
                      onChange={(e) => setProductCondition(e.target.value)}
                    >
                      <option value="GOOD">Good / Unopened (Eligible for Restock)</option>
                      <option value="DAMAGED">Damaged / Seal Broken (Quarantine)</option>
                      <option value="EXPIRED">Expired / Compromised (Do Not Restock)</option>
                    </Select>
                  </Box>
                </SimpleGrid>

                {productCondition === "GOOD" && (
                  <Box mb="12px" p="8px 10px" bg="#f0fdf4" borderRadius="6px" border="1px solid #bbf7d0">
                    <Checkbox isChecked={restockApproved} onChange={(e) => setRestockApproved(e.target.checked)} colorScheme="green">
                      <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">
                        Restore units back into active store inventory stock
                      </Text>
                    </Checkbox>
                  </Box>
                )}

                <Box mb="12px">
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="4px">Inspection Notes</Text>
                  <Textarea
                    fontSize="13px"
                    borderRadius="6px"
                    borderColor="#EFEFEF"
                    placeholder="Pharmacist remarks..."
                    value={returnNotes}
                    onChange={(e) => setReturnNotes(e.target.value)}
                    rows={2}
                  />
                </Box>

                <Flex justify="space-between" align="center" p="10px" bg="#fafbfc" borderRadius="6px" border="1px solid #EFEFEF">
                  <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">Total Bill Credit / Refund:</Text>
                  <Heading fontSize="18px" fontWeight="700" color="#111111">₹{totalRefund.toFixed(2)}</Heading>
                </Flex>
              </Box>
            )}
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onReturnClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#111111"
              color="white"
              fontSize="13px"
              fontWeight="500"
              isLoading={returnSubmitting}
              isDisabled={!selectedDispense || totalRefund <= 0}
              onClick={handleSubmitReturn}
              _hover={{ bg: "#262629" }}
            >
              Confirm Return & Credit Note
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── RETURN CREDIT SLIP MODAL ── */}
      <Modal isOpen={isSlipOpen} onClose={onSlipClose} size="md">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            Medicine Return Credit Slip
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            {selectedSlip && (
              <Box>
                <Box textAlign="center" mb="16px">
                  <Heading fontSize="15px" fontWeight="700" color="#161616">PHARMACY CREDIT NOTE</Heading>
                  <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">{selectedSlip.return_number}</Text>
                  <Text fontSize="13px" color="var(--hx-muted)">{new Date(selectedSlip.processed_at || selectedSlip.created_at).toLocaleString()}</Text>
                </Box>

                <SimpleGrid columns={2} spacing="8px" fontSize="13px" mb="16px" p="10px" bg="var(--hx-surface-2)" borderRadius="6px" border="1px solid var(--hx-line-soft)">
                  <Box><Text color="var(--hx-muted)" fontSize="13px">Patient</Text><Text fontWeight="600">{selectedSlip.patient_name || selectedSlip.first_name || "OTC"}</Text></Box>
                  <Box><Text color="var(--hx-muted)" fontSize="13px">UMR #</Text><Text fontWeight="600">{selectedSlip.umr_no || "N/A"}</Text></Box>
                  <Box><Text color="var(--hx-muted)" fontSize="13px">Dispense Ref</Text><Text fontWeight="600">{selectedSlip.dispense_number}</Text></Box>
                  <Box><Text color="var(--hx-muted)" fontSize="13px">Reason</Text><Text fontWeight="600">{selectedSlip.return_reason}</Text></Box>
                </SimpleGrid>

                <Box p="12px" bg="#f0fdf4" borderRadius="6px" border="1px solid #bbf7d0" textAlign="center">
                  <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600">Total Amount Credited</Text>
                  <Heading fontSize="22px" fontWeight="700" color="#15803d" mt="2px">
                    ₹{parseFloat(selectedSlip.total_refund_amount || 0).toFixed(2)}
                  </Heading>
                  <Text fontSize="13px" color="var(--hxp-green-ink)" mt="2px">Adjusted against patient billing ledger</Text>
                </Box>
              </Box>
            )}
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onSlipClose}>
              Close
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#111111"
              color="white"
              fontSize="13px"
              fontWeight="500"
              leftIcon={<FaPrint fontSize="13px" />}
              onClick={() => window.print()}
              _hover={{ bg: "#262629" }}
            >
              Print Credit Slip
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PatientMedicineReturns;
