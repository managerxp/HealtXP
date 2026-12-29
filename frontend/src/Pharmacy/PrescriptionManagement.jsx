import PatientRecord from "../components/PatientRecord";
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
  Avatar,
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
  useDisclosure,
  Divider,
  IconButton,
  Tooltip,
  Spinner,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaPrescriptionBottleAlt,
  FaPills,
  FaEye,
  FaCheckCircle,
  FaExclamationTriangle,
  FaUserMd,
  FaClock,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import usePharmacyStore from "./usePharmacyStore";

const BaseUrl = import.meta.env.VITE_API_URL || `${API_ORIGIN}/api`;

const PrescriptionManagement = () => {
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
  } = usePharmacyStore();

  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("PENDING"); // "ALL", "PENDING", "DISPENSED"

  // Stock Availability Modal State
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selectedRxAvailability, setSelectedRxAvailability] = useState(null);
  const [availLoading, setAvailLoading] = useState(false);

  useEffect(() => {
    fetchPrescriptions();
  }, [hospitalId, selectedStoreId, statusFilter]);

  const fetchPrescriptions = async () => {
    setLoading(true);
    try {
      let url = `${BaseUrl}/pharmacy/prescriptions?hospital_id=${hospitalId}&limit=50`;
      if (statusFilter && statusFilter !== "ALL") {
        url += `&status=${statusFilter}`;
      }

      const res = await axios.get(url);
      if (res.data.success) {
        setPrescriptions(res.data.data || []);
      }
    } catch (err) {
      console.error("Error fetching prescriptions:", err);
      toast({
        title: "Failed to load prescriptions",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCheckStockAvailability = async (prescriptionId) => {
    setAvailLoading(true);
    onOpen();
    try {
      let url = `${BaseUrl}/pharmacy/prescriptions/${prescriptionId}/availability?hospital_id=${hospitalId}`;
      if (selectedStoreId) url += `&store_id=${selectedStoreId}`;

      const res = await axios.get(url);
      if (res.data.success) {
        setSelectedRxAvailability(res.data.data);
      }
    } catch (err) {
      console.error("Error checking stock availability:", err);
      toast({
        title: "Availability check failed",
        description: err.response?.data?.message || err.message,
        status: "error",
      });
    } finally {
      setAvailLoading(false);
    }
  };

  const handleProceedToDispense = (prescription) => {
    navigate("/pharmacy/dispense", {
      state: {
        prescription,
        selectedStoreId,
      },
    });
  };

  const filteredPrescriptions = prescriptions.filter((p) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      String(p.prescription_id).includes(q) ||
      p.umr_no?.toLowerCase().includes(q) ||
      p.patient_name?.toLowerCase().includes(q) ||
      p.doctor_name?.toLowerCase().includes(q)
    );
  });

  const getPatientAvatar = (p) => {
    const name = (p.patient_name || "").trim() || p.umr_no || "P";
    const colors = ["#111111", "#166534", "#4A3FD1", "#C2410C", "#B91C1C"];
    const color = colors[(p.prescription_id || 1) % colors.length];
    return <Avatar size="sm" name={name} bg={color} color="white" />;
  };

  const parseMedicineList = (medData) => {
    if (!medData) return [];
    if (Array.isArray(medData)) return medData;
    try {
      return JSON.parse(medData);
    } catch {
      return [];
    }
  };

  if (loading && prescriptions.length === 0) {
    return (
      <Flex justify="center" align="center" h="400px">
        <VStack spacing={3}>
          <Box
            w="24px"
            h="24px"
            border="2.5px solid #EFEFEF"
            borderTopColor="#111111"
            borderRadius="50%"
            animation="spin 0.6s linear infinite"
            sx={{ "@keyframes spin": { to: { transform: "rotate(360deg)" } } }}
          />
          <Text fontSize="13px" color="var(--hx-muted)">Loading doctor prescriptions…</Text>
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
        borderBottom="1px solid #EFEFEF"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Prescription Management
            </Heading>
            <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {prescriptions.length} Records
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Review prescriptions from OPD, IPD & Emergency and verify stock availability before dispensing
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
              <option value="">All Pharmacy Stores</option>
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
            bg="#111111"
            color="white"
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="13px"
            fontWeight="500"
            leftIcon={<FaPills fontSize="13px" />}
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            transition="background 0.1s"
          >
            Direct Dispense
          </Button>
        </HStack>
      </Flex>

      {/* ── Search + Filter Bar (Patients.jsx Style) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #EFEFEF"
        borderRadius="8px"
        px="14px"
        py="10px"
        flexWrap="wrap"
      >
        <Text fontSize="13px" color="var(--hx-placeholder)" flexShrink={0}>⌕</Text>
        <Input
          placeholder="Search prescriptions by Rx ID, patient name, UMR, or doctor..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          variant="unstyled"
          fontSize="14px"
          color="#161616"
          _placeholder={{ color: "#b0b8c4" }}
          flex="1"
          minW="220px"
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

        <Select
          size="sm"
          w="150px"
          fontSize="13px"
          borderRadius="6px"
          borderColor="#EFEFEF"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending Dispense</option>
          <option value="DISPENSED">Fulfilled / Dispensed</option>
        </Select>

        <Box w="1px" h="20px" bg="#EFEFEF" flexShrink={0} />
        <Text fontSize="13px" color="var(--hx-muted)" flexShrink={0} whiteSpace="nowrap">
          {filteredPrescriptions.length} of {prescriptions.length}
        </Text>
      </Flex>

      {/* ── Prescriptions Table (Patients.jsx Style) ── */}
      {filteredPrescriptions.length > 0 ? (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg="#fafbfc">
                <Th py="10px" pl="16px" fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Prescription
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Patient
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Prescribed By
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Medicines
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Status
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">
                  Date
                </Th>
                <Th fontSize="13px" fontWeight="600" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" textAlign="center" w="110px">
                  Actions
                </Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredPrescriptions.map((p) => {
                const medicines = parseMedicineList(p.medicine);
                const isFulfilled = Boolean(p.dispense_id);

                return (
                  <Tr
                    key={p.prescription_id}
                    _hover={{ bg: "#F1F1F1" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                  >
                    {/* Prescription ID */}
                    <Td py="10px" pl="16px">
                      <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                        #{p.prescription_id}
                      </Text>
                      <Text fontSize="13px" color="var(--hx-muted)">
                        Visit ID: {p.visit_id || "Direct"}
                      </Text>
                    </Td>

                    {/* Patient */}
                    <Td py="10px">
                      <HStack spacing="10px">
                        {getPatientAvatar(p)}
                        <Box>
                          <Text fontSize="14px" fontWeight="500" color="var(--hx-ink)" lineHeight="1.3">
                            {p.patient_name?.trim() || `Patient #${p.umr_no}`}
                          </Text>
                          <Text fontSize="13px" color="var(--hx-muted)" lineHeight="1.3">
                            UMR {p.umr_no || "N/A"}
                          </Text>
                          <PatientRecord patientId={p.patient_id} size="xs" />
                          {p.allergies && (
                            <Flex bg="#fef2f2" borderRadius="4px" px="4px" py="1px" align="center" gap="3px" mt="2px">
                              <Box w="3px" h="3px" borderRadius="50%" bg="#ef4444" />
                              <Text fontSize="13px" color="var(--hx-danger)" fontWeight="500" noOfLines={1}>
                                Allergy: {p.allergies}
                              </Text>
                            </Flex>
                          )}
                        </Box>
                      </HStack>
                    </Td>

                    {/* Doctor */}
                    <Td py="10px">
                      <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                        {p.doctor_name || "Prescribing Doctor"}
                      </Text>
                      <Text fontSize="13px" color="var(--hx-muted)">
                        {p.doctor_specialization || "Clinical Consultation"}
                      </Text>
                    </Td>

                    {/* Medicines List summary */}
                    <Td py="10px">
                      <Flex bg="#F0EEFE" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                        <Icon as={FaPills} fontSize="13px" color="var(--hx-accent)" />
                        <Text fontSize="13px" fontWeight="500" color="var(--hx-accent-ink)">
                          {medicines.length} Prescribed
                        </Text>
                      </Flex>
                      {medicines.length > 0 && (
                        <Text fontSize="13px" color="var(--hx-ink-2)" mt="2px" noOfLines={1}>
                          {medicines.map((m) => m.drug_name || m.medicine_name).join(", ")}
                        </Text>
                      )}
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      {isFulfilled ? (
                        <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                          <Box w="4px" h="4px" borderRadius="50%" bg="#22c55e" />
                          <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">Fulfilled</Text>
                        </Flex>
                      ) : (
                        <Flex bg="#fffbeb" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                          <Box w="4px" h="4px" borderRadius="50%" bg="#f59e0b" />
                          <Text fontSize="13px" fontWeight="500" color="var(--hx-warning-ink)">Pending</Text>
                        </Flex>
                      )}
                    </Td>

                    {/* Date */}
                    <Td py="10px">
                      <Text fontSize="13px" color="var(--hx-ink-2)">
                        {new Date(p.prescription_date || p.created_at).toLocaleDateString()}
                      </Text>
                    </Td>

                    {/* Actions */}
                    <Td py="10px">
                      <HStack spacing="4px" justify="center">
                        <Tooltip label="Check Live Stock & Batches" hasArrow placement="top">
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
                            onClick={() => handleCheckStockAvailability(p.prescription_id)}
                            aria-label="Check Stock"
                          />
                        </Tooltip>

                        {!isFulfilled && (
                          <Tooltip label="Proceed to Dispense" hasArrow placement="top">
                            <IconButton
                              icon={<FaPills fontSize="13px" />}
                              size="sm"
                              w="28px"
                              h="28px"
                              minW="28px"
                              variant="ghost"
                              color="#111111"
                              borderRadius="6px"
                              _hover={{ bg: "#111111", color: "white" }}
                              onClick={() => handleProceedToDispense(p)}
                              aria-label="Dispense"
                            />
                          </Tooltip>
                        )}
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>
      ) : (
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" textAlign="center" py="48px">
          <Icon as={FaPrescriptionBottleAlt} boxSize="36px" color="#d0d5dd" mb="12px" />
          <Heading fontSize="14px" fontWeight="600" color="#161616">
            No Prescriptions Found
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" mt="4px">
            Clinical doctor prescriptions matching your filter will appear here.
          </Text>
        </Box>
      )}

      {/* ── Prescription Stock Availability Modal ── */}
      <Modal isOpen={isOpen} onClose={onClose} size="2xl">
        <ModalOverlay />
        <ModalContent borderRadius="8px">
          <ModalHeader py="12px" px="16px" fontSize="14px" fontWeight="600" color="#161616" borderBottom="1px solid #EFEFEF">
            Prescription Stock Availability #{selectedRxAvailability?.prescription_id}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px" px="16px">
            {availLoading || !selectedRxAvailability ? (
              <Flex justify="center" align="center" py="32px">
                <Spinner color="#111111" size="md" />
              </Flex>
            ) : (
              <Box>
                {/* Patient Summary */}
                <Flex justify="space-between" align="center" mb="12px" p="10px" bg="#fafbfc" borderRadius="6px" border="1px solid #EFEFEF">
                  <Box>
                    <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                      {selectedRxAvailability.patient?.name}
                    </Text>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      UMR: {selectedRxAvailability.patient?.umr_no || "N/A"} | Doctor: {selectedRxAvailability.doctor_name || "Doctor"}
                    </Text>
                  </Box>
                  {selectedRxAvailability.patient?.allergies && (
                    <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" align="center" gap="4px">
                      <Box w="4px" h="4px" borderRadius="50%" bg="#ef4444" />
                      <Text fontSize="13px" fontWeight="500" color="var(--hx-danger)">
                        Allergies: {selectedRxAvailability.patient.allergies}
                      </Text>
                    </Flex>
                  )}
                </Flex>

                {/* Medicines List */}
                <Text fontSize="13px" fontWeight="600" color="var(--hx-muted)" mb="8px">
                  Prescribed Medicines & Eligible Batches
                </Text>

                <Box border="1px solid #EFEFEF" borderRadius="6px" overflow="hidden">
                  <Table size="sm" variant="simple">
                    <Thead bg="#fafbfc">
                      <Tr>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Medicine</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Req Qty</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)" isNumeric>Store Stock</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Status</Th>
                        <Th fontSize="13px" color="var(--hx-muted)" borderBottom="1px solid var(--hx-line-soft)">Earliest Expiry Batch</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {selectedRxAvailability.medicines?.map((med, idx) => (
                        <Tr key={idx} borderBottom="1px solid #f0f2f5">
                          <Td py="8px">
                            <Text fontSize="13px" fontWeight="500" color="var(--hx-ink)">
                              {med.drug_name}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-muted)">
                              {med.dosage} {med.frequency} {med.duration ? `x ${med.duration}` : ""}
                            </Text>
                          </Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600">
                            {med.required_quantity}
                          </Td>
                          <Td py="8px" isNumeric fontSize="13px" fontWeight="600" color={med.available_quantity > 0 ? "var(--hxp-green-ink)" : "var(--hx-danger)"}>
                            {med.available_quantity}
                          </Td>
                          <Td py="8px">
                            {med.is_available ? (
                              <Flex bg="#f0fdf4" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                                <Box w="3px" h="3px" borderRadius="50%" bg="#22c55e" />
                                <Text fontSize="13px" fontWeight="500" color="var(--hxp-green-ink)">In Stock</Text>
                              </Flex>
                            ) : (
                              <Flex bg="#fef2f2" borderRadius="4px" px="6px" py="2px" display="inline-flex" align="center" gap="4px">
                                <Box w="3px" h="3px" borderRadius="50%" bg="#ef4444" />
                                <Text fontSize="13px" fontWeight="500" color="var(--hx-danger)">Stock Shortage</Text>
                              </Flex>
                            )}
                          </Td>
                          <Td py="8px" fontSize="13px" color="var(--hx-ink-2)">
                            {med.batches && med.batches.length > 0 ? (
                              <Text>
                                Batch: <strong>{med.batches[0].batch_no}</strong> (Exp: {med.batches[0].expiry_date})
                              </Text>
                            ) : (
                              <Text color="#9ca3af">—</Text>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              </Box>
            )}
          </ModalBody>
          <ModalFooter py="12px" px="16px" borderTop="1px solid #EFEFEF">
            <Button size="sm" h="30px" variant="ghost" fontSize="13px" mr="8px" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              h="30px"
              bg="#111111"
              color="white"
              fontSize="13px"
              fontWeight="500"
              leftIcon={<FaPills fontSize="13px" />}
              _hover={{ bg: "#262629" }}
              onClick={() => {
                onClose();
                handleProceedToDispense(prescriptions.find((p) => p.prescription_id === selectedRxAvailability?.prescription_id));
              }}
            >
              Proceed to Dispense
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PrescriptionManagement;
