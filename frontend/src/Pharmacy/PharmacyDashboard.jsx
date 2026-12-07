import React, { useState, useEffect } from "react";
import {
  Box,
  SimpleGrid,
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
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Textarea,
  useDisclosure,
  IconButton,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaDollarSign,
  FaPills,
  FaPrescriptionBottleAlt,
  FaClinicMedical,
  FaExclamationTriangle,
  FaReceipt,
  FaBan,
  FaPlus,
  FaSearch,
  FaEye,
  FaArrowRight,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import DispensingReceiptModal from "./DispensingReceiptModal";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || "http://localhost:6100/api";

const PharmacyDashboard = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const hospitalId = user?.hospital_id || 1;

  // Auto-selected Store based on logged-in user
  const {
    stores,
    selectedStoreId,
    selectedStore,
    setSelectedStoreId,
    pendingIndentsCount,
  } = usePharmacyStore();

  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Receipt Modal State
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const { isOpen: isReceiptOpen, onOpen: onReceiptOpen, onClose: onReceiptClose } = useDisclosure();

  // Cancel Modal State
  const [dispenseToCancel, setDispenseToCancel] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const { isOpen: isCancelOpen, onOpen: onCancelOpen, onClose: onCancelClose } = useDisclosure();

  useEffect(() => {
    fetchMetrics();
  }, [hospitalId, selectedStoreId]);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      let url = `${BaseUrl}/pharmacy/dashboard?hospital_id=${hospitalId}`;
      if (selectedStoreId) url += `&store_id=${selectedStoreId}`;

      const res = await axios.get(url);
      if (res.data.success) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error("Error fetching pharmacy dashboard metrics:", err);
      toast({
        title: "Failed to load dashboard metrics",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenReceipt = async (dispenseId) => {
    try {
      const res = await axios.get(`${BaseUrl}/pharmacy/dispense/${dispenseId}`);
      if (res.data.success) {
        setSelectedReceipt(res.data.data);
        onReceiptOpen();
      }
    } catch (err) {
      console.error("Error fetching dispense receipt:", err);
      toast({ title: "Failed to load receipt details", status: "error" });
    }
  };

  const handleInitiateCancel = (dispense) => {
    setDispenseToCancel(dispense);
    setCancelReason("");
    onCancelOpen();
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast({
        title: "Cancellation reason required",
        description: "Please specify why this dispensing transaction is being cancelled",
        status: "warning",
      });
      return;
    }

    setCancelLoading(true);
    try {
      const res = await axios.post(`${BaseUrl}/pharmacy/dispense/${dispenseToCancel.dispense_id}/cancel`, {
        cancellation_reason: cancelReason,
        cancelled_by: user?.employee_id || user?.id || 1,
        hospital_id: hospitalId,
      });

      if (res.data.success) {
        toast({
          title: "Dispensing Cancelled",
          description: "Stock has been restored and billing was reversed.",
          status: "success",
        });
        onCancelClose();
        fetchMetrics();
      }
    } catch (err) {
      console.error("Cancellation error:", err);
      toast({
        title: "Cancellation Failed",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setCancelLoading(false);
    }
  };

  // Filter recent dispenses based on search
  const recentList = metrics?.recent_dispenses || [];
  const filteredRecent = recentList.filter((d) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      d.dispense_number?.toLowerCase().includes(q) ||
      d.invoice_number?.toLowerCase().includes(q) ||
      d.first_name?.toLowerCase().includes(q) ||
      d.last_name?.toLowerCase().includes(q) ||
      d.umr_no?.toLowerCase().includes(q) ||
      d.store_name?.toLowerCase().includes(q)
    );
  });

  const getStatusPill = (status) => {
    if (status === "COMPLETED") {
      return (
        <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
          <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
          <Text fontSize="11px" fontWeight="500" color="#15803d">Completed</Text>
        </Flex>
      );
    }
    if (status === "CANCELLED") {
      return (
        <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
          <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
          <Text fontSize="11px" fontWeight="500" color="#dc2626">Cancelled</Text>
        </Flex>
      );
    }
    return (
      <Flex bg="#eff6ff" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
        <Box w="4px" h="4px" borderRadius="50%" bg="#3b82f6" />
        <Text fontSize="11px" fontWeight="500" color="#1d4ed8">{status}</Text>
      </Flex>
    );
  };

  if (loading && !metrics) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #e8ecf1"
            borderTopColor="#1a73e8"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }}
          />
          <Text fontSize="12px" color="#7f8c9b">Loading pharmacy dashboard…</Text>
        </VStack>
      </Flex>
    );
  }

  return (
    <Box p={{ base: "16px", md: "24px" }}>
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Pharmacy Dashboard
            </Heading>
            <Flex bg="#e8f0fe" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {metrics?.today_dispenses || 0} Dispensed Today
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Enterprise overview of pharmacy sales, doctor prescriptions, ward indents & stock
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
              <Text fontSize="11.5px" fontWeight="600" color="#15803d">
                {selectedStore.store_name}
              </Text>
              {pendingIndentsCount > 0 && (
                <Flex bg="#f3e8ff" borderRadius="4px" px="5px" py="1px">
                  <Text fontSize="10px" fontWeight="700" color="#7e22ce">
                    {pendingIndentsCount} Indents
                  </Text>
                </Flex>
              )}
            </Flex>
          )}

          {stores.length > 0 && (
            <Select
              size="sm"
              h="32px"
              w="180px"
              fontSize="12px"
              borderRadius="6px"
              borderColor="#e8ecf1"
              bg="white"
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
            >
              <option value="">All Stores</option>
              {stores.map((s) => (
                <option key={s.store_id} value={s.store_id}>
                  {s.store_name}
                </option>
              ))}
            </Select>
          )}

          <Button
            as={Link}
            to="/pharmacy/dispense"
            bg="#1a73e8"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaPlus fontSize="10px" />}
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
            transition="background 0.1s"
          >
            New Dispense
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Summary Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing="16px" mb="24px">
        {/* Today's Sales */}
        <Box
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="16px"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#d0d5dd", shadow: "sm" }}
        >
          <Flex justify="space-between" align="flex-start">
            <Box>
              <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
                Today's Sales
              </Text>
              <Heading fontSize="20px" fontWeight="600" color="#2c3e50" mt="6px">
                ₹{parseFloat(metrics?.today_sales || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </Heading>
              <Text fontSize="11px" color="#7f8c9b" mt="4px">
                {metrics?.today_dispenses || 0} bills generated
              </Text>
            </Box>
            <Flex w="34px" h="34px" borderRadius="6px" bg="#e8f0fe" align="center" justify="center" color="#1a73e8">
              <Icon as={FaDollarSign} fontSize="14px" />
            </Flex>
          </Flex>
        </Box>

        {/* Pending Prescriptions */}
        <Box
          as={Link}
          to="/pharmacy/prescriptions"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="16px"
          cursor="pointer"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#1a73e8", shadow: "sm" }}
        >
          <Flex justify="space-between" align="flex-start">
            <Box>
              <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
                Doctor Prescriptions
              </Text>
              <Heading fontSize="20px" fontWeight="600" color="#2c3e50" mt="6px">
                {metrics?.pending_prescriptions || 0}
              </Heading>
              <Text fontSize="11px" color="#1a73e8" mt="4px">
                Pending fulfillment →
              </Text>
            </Box>
            <Flex w="34px" h="34px" borderRadius="6px" bg="#fef3c7" align="center" justify="center" color="#d97706">
              <Icon as={FaPrescriptionBottleAlt} fontSize="14px" />
            </Flex>
          </Flex>
        </Box>

        {/* Pending Ward Indents */}
        <Box
          as={Link}
          to="/pharmacy/requests"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="16px"
          cursor="pointer"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#1a73e8", shadow: "sm" }}
        >
          <Flex justify="space-between" align="flex-start">
            <Box>
              <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
                Ward Requisitions
              </Text>
              <Heading fontSize="20px" fontWeight="600" color="#2c3e50" mt="6px">
                {metrics?.pending_ward_requests || 0}
              </Heading>
              <Text fontSize="11px" color="#1a73e8" mt="4px">
                Awaiting review →
              </Text>
            </Box>
            <Flex w="34px" h="34px" borderRadius="6px" bg="#eff6ff" align="center" justify="center" color="#2563eb">
              <Icon as={FaClinicMedical} fontSize="14px" />
            </Flex>
          </Flex>
        </Box>

        {/* Expiry Alerts */}
        <Box
          as={Link}
          to="/pharmacy/stock"
          bg="white"
          border="1px solid #e8ecf1"
          borderRadius="8px"
          p="16px"
          cursor="pointer"
          transition="all 0.15s ease"
          _hover={{ borderColor: "#ef4444", shadow: "sm" }}
        >
          <Flex justify="space-between" align="flex-start">
            <Box>
              <Text fontSize="11px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.05em">
                Stock Expiry Alerts
              </Text>
              <Heading fontSize="20px" fontWeight="600" color={metrics?.expired_batches > 0 ? "#dc2626" : "#2c3e50"} mt="6px">
                {metrics?.expired_batches || 0} Expired
              </Heading>
              <Text fontSize="11px" color="#7f8c9b" mt="4px">
                +{metrics?.near_expiry_batches || 0} near expiry (&lt;30d)
              </Text>
            </Box>
            <Flex
              w="34px"
              h="34px"
              borderRadius="6px"
              bg={metrics?.expired_batches > 0 ? "#fef2f2" : "#f0fdf4"}
              align="center"
              justify="center"
              color={metrics?.expired_batches > 0 ? "#dc2626" : "#16a34a"}
            >
              <Icon as={FaExclamationTriangle} fontSize="14px" />
            </Flex>
          </Flex>
        </Box>
      </SimpleGrid>

      {/* ── Search + Filter Bar (Patients.jsx Style) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
      >
        <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>⌕</Text>
        <Input
          placeholder="Search recent dispenses by dispense #, invoice #, patient name, UMR..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="12.5px"
          color="#2c3e50"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
        />
        {searchTerm && (
          <Box
            as="button"
            w="16px"
            h="16px"
            borderRadius="4px"
            bg="#e8ecf1"
            color="#7f8c9b"
            fontSize="10px"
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
        <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
        <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
          {filteredRecent.length} of {recentList.length}
        </Text>
      </Flex>

      {/* ── Recent Dispensing Transactions Table (Patients.jsx Style) ── */}
      {filteredRecent.length > 0 ? (
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Dispense Ref
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Patient / UMR
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Invoice #
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Store
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" isNumeric>
                  Net Amount
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Status
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">
                  Dispensed At
                </Th>
                <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center" w="90px">
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredRecent.map((item) => (
                <Tr
                  key={item.dispense_id}
                  _hover={{ bg: "#f8f9fb" }}
                  transition="background 0.1s"
                  borderBottom="1px solid #f0f2f5"
                >
                  <Td py="10px" pl="16px">
                    <Text fontSize="12.5px" fontWeight="600" color="#1a73e8">
                      {item.dispense_number}
                    </Text>
                    <Text fontSize="11px" color="#7f8c9b">
                      {item.dispense_type}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                      {item.first_name ? `${item.first_name} ${item.last_name || ""}` : "Walk-in OTC"}
                    </Text>
                    <Text fontSize="11px" color="#7f8c9b">
                      UMR {item.umr_no || "N/A"}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="12px" color="#2c3e50">
                      {item.invoice_number || "—"}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <Text fontSize="12px" color="#5f6b7a">
                      {item.store_name || "Main Pharmacy"}
                    </Text>
                  </Td>

                  <Td py="10px" isNumeric>
                    <Text fontSize="12.5px" fontWeight="600" color="#2c3e50">
                      ₹{parseFloat(item.net_amount || 0).toFixed(2)}
                    </Text>
                  </Td>

                  <Td py="10px">
                    {getStatusPill(item.status)}
                  </Td>

                  <Td py="10px">
                    <Text fontSize="11.5px" color="#5f6b7a">
                      {new Date(item.created_at).toLocaleDateString()}
                    </Text>
                    <Text fontSize="10.5px" color="#7f8c9b">
                      {new Date(item.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </Td>

                  <Td py="10px">
                    <HStack spacing="4px" justify="center">
                      <Tooltip label="View & Print Receipt" hasArrow placement="top">
                        <IconButton
                          icon={<FaReceipt fontSize="11px" />}
                          size="sm"
                          w="28px"
                          h="28px"
                          minW="28px"
                          variant="ghost"
                          color="#7f8c9b"
                          borderRadius="6px"
                          _hover={{ bg: "#e8f0fe", color: "#1a73e8" }}
                          onClick={() => handleOpenReceipt(item.dispense_id)}
                          aria-label="View Receipt"
                        />
                      </Tooltip>

                      {item.status !== "CANCELLED" && (
                        <Tooltip label="Cancel & Reverse Dispensing" hasArrow placement="top">
                          <IconButton
                            icon={<FaBan fontSize="11px" />}
                            size="sm"
                            w="28px"
                            h="28px"
                            minW="28px"
                            variant="ghost"
                            color="#7f8c9b"
                            borderRadius="6px"
                            _hover={{ bg: "#fef2f2", color: "#dc2626" }}
                            onClick={() => handleInitiateCancel(item)}
                            aria-label="Cancel Dispense"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" textAlign="center" py="48px">
          <Icon as={FaPills} boxSize="36px" color="#d0d5dd" mb="12px" />
          <Heading fontSize="14px" fontWeight="600" color="#2c3e50">
            No Dispensing Transactions Found
          </Heading>
          <Text fontSize="12px" color="#7f8c9b" mt="4px">
            New pharmacy dispenses will appear here in real time.
          </Text>
        </Box>
      )}

      {/* ── Printable Thermal / A4 Dispensing Receipt Modal ── */}
      <DispensingReceiptModal
        isOpen={isReceiptOpen}
        onClose={onReceiptClose}
        dispenseData={selectedReceipt}
      />

      {/* ── Cancellation & Reversal Confirmation Modal ── */}
      <Modal isOpen={isCancelOpen} onClose={onCancelClose} size="md">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#2c3e50" borderBottom="1px solid #e8ecf1">
            Cancel Dispensing #{dispenseToCancel?.dispense_number}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            <Box mb="12px" p="10px" bg="#fef2f2" borderRadius="6px" border="1px solid #fecaca">
              <Text fontSize="12px" fontWeight="600" color="#dc2626">
                Permanent Stock & Billing Reversal:
              </Text>
              <Text fontSize="11px" color="#991b1b" mt="2px">
                Cancelling will automatically restock all dispensed batches in inventory, mark the patient bill as void, and record an audit log.
              </Text>
            </Box>

            <Text fontSize="12px" fontWeight="500" color="#2c3e50" mb="6px">
              Cancellation Reason *
            </Text>
            <Textarea
              fontSize="12px"
              borderRadius="6px"
              borderColor="#e8ecf1"
              placeholder="e.g. Wrong medicine batch selected, Doctor cancelled order, Patient refused..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
            />
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #e8ecf1">
            <Button size="sm" h="30px" variant="ghost" fontSize="12px" mr="8px" onClick={onCancelClose}>
              Close
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#dc2626"
              color="white"
              fontSize="12px"
              fontWeight="500"
              isLoading={cancelLoading}
              _hover={{ bg: "#b91c1c" }}
              onClick={handleConfirmCancel}
            >
              Confirm Cancellation & Reversal
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PharmacyDashboard;
