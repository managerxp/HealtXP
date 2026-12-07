import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Button,
  Badge,
  Input,
  Select,
  HStack,
  VStack,
  Center,
  useToast,
  IconButton,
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
  Avatar,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaUserInjured,
  FaBed,
  FaExchangeAlt,
  FaSyncAlt,
  FaPlus,
  FaEye,
  FaNotesMedical,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import IPDAdmittedPatientDetailModal from "./IPDAdmittedPatientDetailModal";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDAdmittedPatients = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("admitted");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [departmentsList, setDepartmentsList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, total_pages: 1 });

  // ── Detail Modal State ──
  const { isOpen: isDetailOpen, onOpen: onDetailOpen, onClose: onDetailClose } = useDisclosure();
  const [selectedPatient, setSelectedPatient] = useState(null);

  // ── Transfer Modal State ──
  const { isOpen: isTransferOpen, onOpen: onTransferOpen, onClose: onTransferClose } = useDisclosure();
  const [transferAdmission, setTransferAdmission] = useState(null);
  const [bedHierarchy, setBedHierarchy] = useState([]);
  const [targetBedId, setTargetBedId] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferSubmitting, setTransferSubmitting] = useState(false);

  useEffect(() => {
    fetchDepartments();
    fetchBedsHierarchy();
  }, [hospitalId]);

  useEffect(() => {
    fetchPatients();
  }, [hospitalId, statusFilter, departmentFilter, pagination.page]);

  const fetchDepartments = async () => {
    try {
      const res = await axios.get(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
      setDepartmentsList(res.data?.departments || res.data?.data || []);
    } catch (e) {
      console.error("Error fetching departments:", e);
    }
  };

  const fetchBedsHierarchy = async () => {
    try {
      const res = await axios.get(`${BaseUrl}/beds-master/hierarchy?hospital_id=${hospitalId}`);
      if (Array.isArray(res.data)) {
        setBedHierarchy(res.data);
      }
    } catch (e) {
      console.error("Error fetching beds hierarchy:", e);
    }
  };

  const fetchPatients = async () => {
    try {
      setLoading(true);
      let url = `${BaseUrl}/ipd/patients?hospital_id=${hospitalId}&status=${statusFilter}&page=${pagination.page}&limit=${pagination.limit}`;
      if (departmentFilter) url += `&department_id=${departmentFilter}`;
      if (searchTerm.trim()) url += `&search=${encodeURIComponent(searchTerm.trim())}`;

      const res = await axios.get(url);
      if (res.data?.success) {
        setPatients(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, limit: 15, total: 0, total_pages: 1 });
      }
    } catch (error) {
      console.error("Error fetching admitted patients:", error);
      toast({
        title: "Error loading patients",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPagination({ ...pagination, page: 1 });
    fetchPatients();
  };

  // Open Bed Transfer
  const openTransferModal = (adm) => {
    setTransferAdmission(adm);
    setTargetBedId("");
    setTransferReason("");
    onTransferOpen();
  };

  // Execute Bed Transfer
  const handleExecuteTransfer = async () => {
    if (!targetBedId) {
      toast({ title: "Select Bed", description: "Please choose an available target bed.", status: "warning" });
      return;
    }
    try {
      setTransferSubmitting(true);
      const res = await axios.post(`${BaseUrl}/ipd/transfer-bed`, {
        hospital_id: hospitalId,
        admission_id: transferAdmission.admission_id,
        new_bed_id: targetBedId,
        transfer_reason: transferReason || "Bed transfer requested",
        requested_by: user?.employee_id || user?.id || 1,
      });

      if (res.data?.success) {
        toast({ title: "Transfer Successful", description: res.data.message, status: "success" });
        onTransferClose();
        fetchPatients();
        fetchBedsHierarchy();
      }
    } catch (error) {
      toast({
        title: "Transfer Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setTransferSubmitting(false);
    }
  };

  // Collect all available beds flatly for the transfer dropdown
  const allAvailableBeds = [];
  bedHierarchy.forEach((bld) => {
    bld.floors?.forEach((fl) => {
      fl.wards?.forEach((wrd) => {
        wrd.beds?.forEach((b) => {
          if (b.status === "Available") {
            allAvailableBeds.push({
              ...b,
              locationStr: `${bld.building_name} · ${fl.floor_name} · ${wrd.ward_name} · Bed ${b.bed_number}`,
            });
          }
        });
        wrd.rooms?.forEach((rm) => {
          rm.beds?.forEach((b) => {
            if (b.status === "Available") {
              allAvailableBeds.push({
                ...b,
                locationStr: `${bld.building_name} · ${fl.floor_name} · ${wrd.ward_name} · Rm ${rm.room_name} · Bed ${b.bed_number}`,
              });
            }
          });
        });
      });
    });
  });

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── Page Header (matching Patients.jsx) ── */}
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
              Inpatient Census & Admitted Patients
            </Heading>
            <Flex
              bg="#e8f0fe"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="11px" fontWeight="600" color="#1a73e8">
                {pagination.total} {statusFilter === "admitted" ? "Inpatients" : "Records"}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Active hospitalization records, bed allocation tracking, clinical history, and billing overview
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/ipd/admission"
            leftIcon={<FaPlus fontSize="10px" />}
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            _active={{ bg: "#0d47a1" }}
          >
            Admit Patient
          </Button>
          <Button
            as={Link}
            to="/ipd/bed-chart"
            leftIcon={<FaBed fontSize="11px" />}
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            _hover={{ bg: "#f8f9fb" }}
          >
            Bed Chart
          </Button>
          <IconButton
            icon={<FaSyncAlt fontSize="11px" />}
            size="sm"
            h="32px"
            w="32px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#5f6b7a"
            _hover={{ bg: "#f8f9fb" }}
            onClick={fetchPatients}
            isLoading={loading}
            aria-label="Refresh"
            title="Refresh List"
            borderRadius="6px"
          />
        </HStack>
      </Flex>

      {/* ── Search + Filters (matching Patients.jsx) ── */}
      <Flex
        mb="16px"
        gap="12px"
        align="center"
        bg="white"
        border="1px solid #e8ecf1"
        borderRadius="8px"
        px="14px"
        py="10px"
        direction={{ base: "column", md: "row" }}
      >
        <Flex align="center" gap="10px" flex="1" w="100%">
          <Text fontSize="12px" color="#b0b8c4" flexShrink={0}>⌕</Text>
          <Input
            placeholder="Search by Patient Name, UMR #, Admission #, Bed #, Phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearchSubmit(e)}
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
              onClick={() => {
                setSearchTerm("");
                setPagination({ ...pagination, page: 1 });
              }}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>

        <HStack spacing="10px" w={{ base: "100%", md: "auto" }}>
          <Select
            size="sm"
            h="32px"
            w="180px"
            borderRadius="6px"
            fontSize="12px"
            borderColor="#e8ecf1"
            color="#2c3e50"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPagination({ ...pagination, page: 1 });
            }}
          >
            <option value="admitted">Status: Admitted (Active)</option>
            <option value="discharged">Status: Discharged</option>
            <option value="all">Status: All Hospitalizations</option>
          </Select>

          <Select
            size="sm"
            h="32px"
            w="170px"
            borderRadius="6px"
            fontSize="12px"
            borderColor="#e8ecf1"
            color="#2c3e50"
            value={departmentFilter}
            placeholder="All Departments"
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPagination({ ...pagination, page: 1 });
            }}
          >
            {departmentsList.map((d) => (
              <option key={d.dept_id} value={d.dept_id}>
                {d.department}
              </option>
            ))}
          </Select>

          <Button
            size="sm"
            h="32px"
            px="14px"
            bg="#1a73e8"
            color="white"
            fontSize="12px"
            fontWeight="500"
            borderRadius="6px"
            _hover={{ bg: "#1557b0" }}
            onClick={handleSearchSubmit}
          >
            Filter
          </Button>

          <Box w="1px" h="20px" bg="#e8ecf1" flexShrink={0} />
          <Text fontSize="11px" color="#7f8c9b" flexShrink={0} whiteSpace="nowrap">
            {patients.length} of {pagination.total}
          </Text>
        </HStack>
      </Flex>

      {/* ── ADMITTED PATIENTS TABLE (matching Patients.jsx) ── */}
      <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" overflow="hidden">
        {loading ? (
          <Flex justify="center" align="center" h="300px">
            <VStack spacing={3}>
              <Box
                w="24px"
                h="24px"
                border="2.5px solid #e8ecf1"
                borderTopColor="#1a73e8"
                borderRadius="50%"
                animation="spin 0.6s linear infinite"
                sx={{
                  "@keyframes spin": { to: { transform: "rotate(360deg)" } },
                }}
              />
              <Text fontSize="12px" color="#7f8c9b">
                Loading inpatient records…
              </Text>
            </VStack>
          </Flex>
        ) : patients.length > 0 ? (
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Patient Information</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Admission # & Date</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Bed & Location</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Consultant Doctor</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Type & Diagnosis</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Stay (LOS)</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Status</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center" w="140px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {patients.map((p) => (
                  <Tr
                    key={p.admission_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => {
                      setSelectedPatient(p);
                      onDetailOpen();
                    }}
                  >
                    {/* Patient Info */}
                    <Td py="10px" pl="16px">
                      <HStack spacing="10px">
                        <Avatar
                          size="sm"
                          name={p.patient_name}
                          bg="#1a73e8"
                          color="white"
                          fontSize="11px"
                        />
                        <Box>
                          <Text fontSize="12.5px" fontWeight="500" color="#2c3e50" lineHeight="1.3">
                            {p.patient_name}
                          </Text>
                          <Text fontSize="11px" color="#7f8c9b" lineHeight="1.3">
                            UMR: {p.umr_no || "N/A"} · {p.gender || "—"}, {p.age ? `${p.age} yrs` : "—"}
                          </Text>
                        </Box>
                      </HStack>
                    </Td>

                    {/* Admission # & Date */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="600" color="#1a73e8">
                        {p.admission_number || `#${p.admission_id}`}
                      </Text>
                      <Text fontSize="11px" color="#7f8c9b">
                        {new Date(p.admission_time).toLocaleString(undefined, {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </Text>
                    </Td>

                    {/* Bed & Location */}
                    <Td py="10px">
                      <Badge bg="#f3e8ff" color="#7e22ce" fontSize="10.5px" px="6px" py="1px" borderRadius="4px" mb="2px" fontWeight="600">
                        Bed {p.bed_number || "—"} ({p.bed_type || "General"})
                      </Badge>
                      <Text fontSize="11px" color="#7f8c9b" noOfLines={1} title={p.location_hierarchy}>
                        {p.location_hierarchy || "Location not assigned"}
                      </Text>
                    </Td>

                    {/* Doctor & Dept */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="500" color="#2c3e50">
                        Dr. {p.doctor_name || "Assigned Doctor"}
                      </Text>
                      <Text fontSize="11px" color="#7f8c9b">
                        {p.department_name || p.doctor_specialization || "Inpatient"}
                      </Text>
                    </Td>

                    {/* Type & Diagnosis */}
                    <Td py="10px">
                      <Badge bg="#e8f0fe" color="#1a73e8" fontSize="10px" mb="2px" px="6px" py="1px" borderRadius="4px" fontWeight="600">
                        {p.admission_type || "Planned"}
                      </Badge>
                      <Text fontSize="11px" color="#5f6b7a" maxW="180px" isTruncated title={p.diagnosis}>
                        {p.diagnosis || p.admission_reason || "Provisional Diagnosis"}
                      </Text>
                    </Td>

                    {/* Stay */}
                    <Td py="10px">
                      <Text fontSize="12px" fontWeight="600" color="#15803d">
                        {p.length_of_stay_days || 0} Days
                      </Text>
                      <Text fontSize="10px" color="#7f8c9b">
                        Admitted stay
                      </Text>
                    </Td>

                    {/* Status */}
                    <Td py="10px">
                      <Badge
                        bg={p.admission_status === "admitted" ? "#dcfce7" : "#f1f5f9"}
                        color={p.admission_status === "admitted" ? "#15803d" : "#64748b"}
                        fontSize="10px"
                        px="6px"
                        py="2px"
                        borderRadius="4px"
                        fontWeight="600"
                      >
                        {p.admission_status === "admitted" ? "Admitted" : "Discharged"}
                      </Badge>
                    </Td>

                    {/* Actions */}
                    <Td py="10px" textAlign="center">
                      <HStack spacing="4px" justify="center" onClick={(e) => e.stopPropagation()}>
                        <Tooltip label="View Complete Details">
                          <IconButton
                            icon={<FaEye fontSize="11px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            variant="outline"
                            borderColor="#e8ecf1"
                            color="#5f6b7a"
                            _hover={{ bg: "#f0f4fa", color: "#1a73e8", borderColor: "#1a73e8" }}
                            onClick={() => {
                              setSelectedPatient(p);
                              onDetailOpen();
                            }}
                            aria-label="View Details"
                          />
                        </Tooltip>
                        <Tooltip label="Inpatient Clinical Chart">
                          <IconButton
                            icon={<FaNotesMedical fontSize="11px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            bg="#1a73e8"
                            color="white"
                            _hover={{ bg: "#1557b0" }}
                            onClick={() => navigate(`/ipd/patient/${p.admission_id}`)}
                            aria-label="Inpatient Chart"
                          />
                        </Tooltip>
                        {p.admission_status === "admitted" && (
                          <Tooltip label="Transfer Bed">
                            <IconButton
                              icon={<FaExchangeAlt fontSize="10px" />}
                              size="xs"
                              h="26px"
                              w="26px"
                              borderRadius="5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              color="#5f6b7a"
                              _hover={{ bg: "#f0f4fa", color: "#1a73e8", borderColor: "#1a73e8" }}
                              onClick={() => openTransferModal(p)}
                              aria-label="Transfer Bed"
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
          <Flex justify="center" align="center" h="300px" p={6}>
            <VStack spacing={3}>
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">
                No Hospitalized Patients Found
              </Text>
              <Text fontSize="12px" color="#7f8c9b" maxW="400px" textAlign="center">
                {searchTerm ? "No patient matches your filter criteria." : "Admit a patient to populate the inpatient census."}
              </Text>
              <Button
                as={Link}
                to="/ipd/admission"
                leftIcon={<FaPlus fontSize="10px" />}
                size="sm"
                h="32px"
                px="14px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#1a73e8"
                color="white"
                _hover={{ bg: "#1557b0" }}
                mt={2}
              >
                Admit Patient
              </Button>
            </VStack>
          </Flex>
        )}

        {/* ── PAGINATION ── */}
        {pagination.total_pages > 1 && (
          <Flex justify="space-between" align="center" p="10px 16px" borderTop="1px solid #e8ecf1" bg="#fafbfc">
            <Text fontSize="11.5px" color="#7f8c9b">
              Showing page {pagination.page} of {pagination.total_pages} ({pagination.total} records)
            </Text>
            <HStack spacing="6px">
              <Button
                size="xs"
                h="26px"
                borderRadius="5px"
                variant="outline"
                borderColor="#e8ecf1"
                isDisabled={pagination.page <= 1}
                onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
              >
                Previous
              </Button>
              <Button
                size="xs"
                h="26px"
                borderRadius="5px"
                variant="outline"
                borderColor="#e8ecf1"
                isDisabled={pagination.page >= pagination.total_pages}
                onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
              >
                Next
              </Button>
            </HStack>
          </Flex>
        )}
      </Box>

      {/* ── COMPLETE ADMITTED PATIENT DETAIL MODAL (Matching Patients.jsx DialogModal) ── */}
      <IPDAdmittedPatientDetailModal
        isOpen={isDetailOpen}
        onClose={onDetailClose}
        data={selectedPatient}
        onOpenTransfer={openTransferModal}
      />

      {/* ── BED TRANSFER MODAL ── */}
      <Modal isOpen={isTransferOpen} onClose={onTransferClose} size="md">
        <ModalOverlay />
        <ModalContent borderRadius="10px">
          <ModalHeader fontSize="15px" fontWeight="700" color="#2c3e50" borderBottom="1px solid #e8ecf1" pb="12px">
            Transfer Inpatient Bed
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py="16px">
            {transferAdmission && (
              <Box mb="14px" p="10px" borderRadius="6px" bg="#f8f9fb" border="1px solid #e8ecf1">
                <Text fontSize="13px" fontWeight="700" color="#1a73e8">
                  {transferAdmission.patient_name}
                </Text>
                <Text fontSize="11px" color="#64748b">
                  UMR: {transferAdmission.umr_no} · Admission #{transferAdmission.admission_number}
                </Text>
                <Text fontSize="11.5px" color="#2c3e50" mt="4px">
                  Current Bed: <strong>Bed {transferAdmission.bed_number}</strong>
                </Text>
              </Box>
            )}

            <FormControl isRequired mb="12px">
              <FormLabel fontSize="12px" color="#475569" mb="4px">
                Select Available Target Bed ({allAvailableBeds.length} Available)
              </FormLabel>
              <Select
                size="sm"
                borderRadius="6px"
                fontSize="12px"
                placeholder="Choose Available Bed"
                value={targetBedId}
                onChange={(e) => setTargetBedId(e.target.value)}
              >
                {allAvailableBeds.map((b) => (
                  <option key={b.bed_id} value={b.bed_id}>
                    {b.locationStr} ({b.bed_type || "General"})
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="12px" color="#475569" mb="4px">Transfer Reason</FormLabel>
              <Input
                size="sm"
                borderRadius="6px"
                fontSize="12px"
                placeholder="e.g. Upgraded to ICU, Shifted to Private Ward, Patient request..."
                value={transferReason}
                onChange={(e) => setTransferReason(e.target.value)}
              />
            </FormControl>
          </ModalBody>
          <ModalFooter borderTop="1px solid #e8ecf1" pt="12px">
            <Button size="sm" variant="ghost" mr={3} onClick={onTransferClose}>
              Cancel
            </Button>
            <Button
              size="sm"
              bg="#1a73e8"
              color="white"
              isLoading={transferSubmitting}
              onClick={handleExecuteTransfer}
              _hover={{ bg: "#1557b0" }}
            >
              Confirm Bed Transfer
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default IPDAdmittedPatients;
