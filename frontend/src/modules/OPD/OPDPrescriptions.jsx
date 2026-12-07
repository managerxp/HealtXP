import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box,
  Container,
  VStack,
  HStack,
  Flex,
  Heading,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Button,
  IconButton,
  Badge,
  Spinner,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  SimpleGrid,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalBody,
  useToast,
  Tooltip,
  Avatar,
  Tag,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Divider,
} from '@chakra-ui/react';
import {
  FiSearch,
  FiFileText,
  FiPrinter,
  FiEye,
  FiRefreshCw,
  FiCalendar,
  FiUser,
  FiActivity,
  FiFilter,
  FiChevronLeft,
  FiChevronRight,
  FiCheckCircle,
  FiClock,
} from 'react-icons/fi';
import { FaPills, FaStethoscope, FaHospital, FaNotesMedical } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import ConsultationSlip from './ConsultationSlip';

const BaseUrl = import.meta.env.VITE_API_URL;

const parseJsonSafe = (data) => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [data];
    }
  }
  return [data];
};

const OPDPrescriptions = () => {
  const { user } = useAuth();
  const hospital_id = user?.hospital_id || 1;
  const toast = useToast();

  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  // Selected prescription for viewing/printing consultation slip
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [showSlipModal, setShowSlipModal] = useState(false);

  const fetchPrescriptions = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      else setRefreshing(true);

      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        hospital_id: String(hospital_id),
        page: String(page),
        limit: String(limit),
      });

      if (searchTerm.trim()) {
        params.append('search', searchTerm.trim());
      }
      if (selectedDoctor !== 'ALL') {
        params.append('prescribed_by', selectedDoctor);
      }

      const res = await fetch(`${BaseUrl}/prescriptions?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const json = await res.json();

      if (json.success && Array.isArray(json.data)) {
        setPrescriptions(json.data);
        if (json.pagination) {
          setPagination(json.pagination);
        }
      } else {
        setPrescriptions([]);
      }
    } catch (err) {
      console.error('Error fetching OPD prescriptions:', err);
      toast({
        title: 'Error loading prescriptions',
        description: err.message,
        status: 'error',
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [hospital_id, page, limit, searchTerm, selectedDoctor, toast]);

  useEffect(() => {
    fetchPrescriptions();
  }, [fetchPrescriptions]);

  // Extract unique doctors for filter dropdown
  const uniqueDoctors = useMemo(() => {
    const map = new Map();
    prescriptions.forEach((p) => {
      if (p.prescribed_by_name && (p.prescribed_by || p.consult_doctor_id)) {
        const id = p.prescribed_by || p.consult_doctor_id;
        if (!map.has(id)) {
          map.set(id, p.prescribed_by_name);
        }
      }
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [prescriptions]);

  // Client-side date filter filtering
  const filteredPrescriptions = useMemo(() => {
    if (dateFilter === 'ALL') return prescriptions;

    const todayStr = new Date().toISOString().split('T')[0];
    const now = new Date();

    return prescriptions.filter((p) => {
      const pDate = new Date(p.prescription_date || p.created_at);
      const pDateStr = pDate.toISOString().split('T')[0];

      if (dateFilter === 'TODAY') {
        return pDateStr === todayStr;
      } else if (dateFilter === 'WEEK') {
        const diffDays = (now - pDate) / (1000 * 60 * 60 * 24);
        return diffDays <= 7;
      } else if (dateFilter === 'MONTH') {
        const diffDays = (now - pDate) / (1000 * 60 * 60 * 24);
        return diffDays <= 30;
      }
      return true;
    });
  }, [prescriptions, dateFilter]);

  // Metrics summary
  const metrics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayCount = prescriptions.filter(
      (p) => (p.prescription_date || p.created_at || '').startsWith(todayStr)
    ).length;

    let totalMeds = 0;
    prescriptions.forEach((p) => {
      const meds = parseJsonSafe(p.medicine);
      totalMeds += meds.length;
    });

    const activeDoctorsCount = new Set(
      prescriptions.map((p) => p.prescribed_by_name).filter(Boolean)
    ).size;

    return {
      total: pagination.total || prescriptions.length,
      today: todayCount,
      totalMeds,
      doctors: activeDoctorsCount,
    };
  }, [prescriptions, pagination]);

  const handleOpenSlip = (rx) => {
    setSelectedPrescription(rx);
    setShowSlipModal(true);
  };

  const getPrescriptionForSlip = () => {
    if (!selectedPrescription) return null;
    return {
      prescription_id: selectedPrescription.prescription_id,
      prescription_date: selectedPrescription.prescription_date || selectedPrescription.created_at,
      prescribed_by_name: selectedPrescription.prescribed_by_name,
      doctor_specialization: selectedPrescription.doctor_specialization,
      doctor_designation: selectedPrescription.doctor_designation,
      diagnosis: selectedPrescription.diagnosis,
      pre_diagnosis: selectedPrescription.pre_diagnosis,
      examinations: selectedPrescription.examinations,
      investigations: parseJsonSafe(selectedPrescription.investigations),
      medicine: parseJsonSafe(selectedPrescription.medicine),
      preferred_diet: parseJsonSafe(selectedPrescription.preferred_diet),
      preferred_excersise: parseJsonSafe(selectedPrescription.preferred_excersise),
      instructions: selectedPrescription.instructions,
    };
  };

  const getVisitDataForSlip = () => {
    if (!selectedPrescription) return null;
    return {
      visit_id: selectedPrescription.visit_id,
      patient_id: selectedPrescription.patient_id,
      umr_no: selectedPrescription.umr_no,
      patient_name: selectedPrescription.patient_name,
      first_name: selectedPrescription.patient_first_name,
      last_name: selectedPrescription.patient_last_name,
      age: selectedPrescription.age,
      gender: selectedPrescription.gender,
      blood_group: selectedPrescription.blood_group,
      phone_number: selectedPrescription.phone_number,
      doctor_name: selectedPrescription.prescribed_by_name,
      department: selectedPrescription.doctor_specialization,
      cheif_complaint: selectedPrescription.cheif_complaint,
      diagnosis: selectedPrescription.diagnosis,
      pre_diagnosis: selectedPrescription.pre_diagnosis,
    };
  };

  return (
    <Box bg="#f8fafc" minH="100vh" py="20px">
      <Container maxW="container.xl" px={{ base: '16px', md: '24px' }}>
        <VStack spacing="20px" align="stretch">
          {/* Header Section */}
          <Flex
            justify="space-between"
            align={{ base: 'start', md: 'center' }}
            direction={{ base: 'column', md: 'row' }}
            gap="12px"
            pb="16px"
            borderBottom="1px solid #e2e8f0"
          >
            <Box>
              <Flex align="center" gap="10px" mb="4px">
                <Box bg="#eff6ff" p="8px" borderRadius="8px">
                  <FaNotesMedical size={18} color="#2563eb" />
                </Box>
                <Heading fontSize="20px" fontWeight="700" color="#1e293b">
                  OPD Prescriptions
                </Heading>
              </Flex>
              <Text fontSize="13px" color="#64748b">
                View, manage, and print all outpatient prescriptions & clinical records
              </Text>
            </Box>

            <HStack spacing="8px">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<FiRefreshCw className={refreshing ? 'spin' : ''} />}
                onClick={() => fetchPrescriptions(false)}
                isLoading={refreshing}
                fontSize="12px"
                h="36px"
                bg="white"
                borderColor="#cbd5e1"
                _hover={{ bg: '#f1f5f9' }}
              >
                Refresh
              </Button>
            </HStack>
          </Flex>

          {/* Quick Metrics Bar */}
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing="14px">
            <Box bg="white" p="16px" borderRadius="10px" border="1px solid #e2e8f0" boxShadow="sm">
              <HStack spacing="12px">
                <Box bg="#eff6ff" p="10px" borderRadius="8px">
                  <FiFileText size={20} color="#2563eb" />
                </Box>
                <Box>
                  <Text fontSize="11px" color="#64748b" fontWeight="600" textTransform="uppercase">
                    Total Prescriptions
                  </Text>
                  <Heading fontSize="22px" color="#1e293b" fontWeight="700">
                    {metrics.total}
                  </Heading>
                </Box>
              </HStack>
            </Box>

            <Box bg="white" p="16px" borderRadius="10px" border="1px solid #e2e8f0" boxShadow="sm">
              <HStack spacing="12px">
                <Box bg="#f0fdf4" p="10px" borderRadius="8px">
                  <FiClock size={20} color="#16a34a" />
                </Box>
                <Box>
                  <Text fontSize="11px" color="#64748b" fontWeight="600" textTransform="uppercase">
                    Issued Today
                  </Text>
                  <Heading fontSize="22px" color="#16a34a" fontWeight="700">
                    {metrics.today}
                  </Heading>
                </Box>
              </HStack>
            </Box>

            <Box bg="white" p="16px" borderRadius="10px" border="1px solid #e2e8f0" boxShadow="sm">
              <HStack spacing="12px">
                <Box bg="#faf5ff" p="10px" borderRadius="8px">
                  <FaPills size={20} color="#9333ea" />
                </Box>
                <Box>
                  <Text fontSize="11px" color="#64748b" fontWeight="600" textTransform="uppercase">
                    Medicines Prescribed
                  </Text>
                  <Heading fontSize="22px" color="#9333ea" fontWeight="700">
                    {metrics.totalMeds}
                  </Heading>
                </Box>
              </HStack>
            </Box>

            <Box bg="white" p="16px" borderRadius="10px" border="1px solid #e2e8f0" boxShadow="sm">
              <HStack spacing="12px">
                <Box bg="#fff7ed" p="10px" borderRadius="8px">
                  <FaStethoscope size={20} color="#ea580c" />
                </Box>
                <Box>
                  <Text fontSize="11px" color="#64748b" fontWeight="600" textTransform="uppercase">
                    Consulting Doctors
                  </Text>
                  <Heading fontSize="22px" color="#ea580c" fontWeight="700">
                    {metrics.doctors}
                  </Heading>
                </Box>
              </HStack>
            </Box>
          </SimpleGrid>

          {/* Search and Filters Toolbar */}
          <Flex
            bg="white"
            p="14px"
            borderRadius="10px"
            border="1px solid #e2e8f0"
            boxShadow="sm"
            gap="12px"
            align="center"
            wrap="wrap"
          >
            <InputGroup maxW={{ base: '100%', md: '360px' }}>
              <InputLeftElement pointerEvents="none">
                <FiSearch color="#94a3b8" />
              </InputLeftElement>
              <Input
                placeholder="Search Patient, UMR, Prescription ID, Medicine..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                bg="#f8fafc"
                borderRadius="8px"
                fontSize="13px"
                border="1px solid #cbd5e1"
                _focus={{ borderColor: '#2563eb', bg: 'white', boxShadow: '0 0 0 1px #2563eb' }}
              />
            </InputGroup>

            <Select
              maxW={{ base: '100%', md: '200px' }}
              value={selectedDoctor}
              onChange={(e) => setSelectedDoctor(e.target.value)}
              bg="#f8fafc"
              borderRadius="8px"
              fontSize="13px"
              border="1px solid #cbd5e1"
            >
              <option value="ALL">All Doctors</option>
              {uniqueDoctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  Dr. {doc.name}
                </option>
              ))}
            </Select>

            <Select
              maxW={{ base: '100%', md: '160px' }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              bg="#f8fafc"
              borderRadius="8px"
              fontSize="13px"
              border="1px solid #cbd5e1"
            >
              <option value="ALL">All Dates</option>
              <option value="TODAY">Today</option>
              <option value="WEEK">Last 7 Days</option>
              <option value="MONTH">Last 30 Days</option>
            </Select>
          </Flex>

          {/* Prescriptions Table */}
          <Box bg="white" borderRadius="10px" border="1px solid #e2e8f0" boxShadow="sm" overflow="hidden">
            {loading ? (
              <Flex justify="center" align="center" minH="300px">
                <VStack spacing={3}>
                  <Spinner size="lg" color="#2563eb" thickness="3px" />
                  <Text fontSize="13px" color="#64748b">
                    Loading OPD prescriptions...
                  </Text>
                </VStack>
              </Flex>
            ) : filteredPrescriptions.length === 0 ? (
              <Flex justify="center" align="center" minH="300px" p="40px" textAlign="center">
                <VStack spacing={3}>
                  <Box bg="#f1f5f9" p="16px" borderRadius="full">
                    <FiFileText size={36} color="#94a3b8" />
                  </Box>
                  <Heading fontSize="16px" color="#1e293b">
                    No Prescriptions Found
                  </Heading>
                  <Text fontSize="13px" color="#64748b" maxW="420px">
                    {searchTerm || selectedDoctor !== 'ALL' || dateFilter !== 'ALL'
                      ? 'No prescriptions matched your search filters. Try clearing your filters.'
                      : 'No OPD prescriptions have been created yet.'}
                  </Text>
                </VStack>
              </Flex>
            ) : (
              <>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead bg="#f8fafc" borderBottom="1px solid #e2e8f0">
                      <Tr>
                        <Th fontSize="11px" color="#475569" py="12px">Prescription ID / Date</Th>
                        <Th fontSize="11px" color="#475569" py="12px">Patient Info</Th>
                        <Th fontSize="11px" color="#475569" py="12px">Doctor</Th>
                        <Th fontSize="11px" color="#475569" py="12px">Diagnosis & Complaints</Th>
                        <Th fontSize="11px" color="#475569" py="12px">Prescribed Rx & Tests</Th>
                        <Th fontSize="11px" color="#475569" py="12px" textAlign="right">Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredPrescriptions.map((rx) => {
                        const medicines = parseJsonSafe(rx.medicine);
                        const investigations = parseJsonSafe(rx.investigations);
                        const diets = parseJsonSafe(rx.preferred_diet);
                        const rxDate = new Date(rx.prescription_date || rx.created_at);

                        return (
                          <Tr key={rx.prescription_id} _hover={{ bg: '#f8fafc' }} transition="all 0.15s">
                            {/* Prescription ID & Date */}
                            <Td py="12px" verticalAlign="top">
                              <HStack spacing="6px" mb="2px">
                                <Badge colorScheme="blue" fontSize="11px" px="6px" borderRadius="4px">
                                  #{rx.prescription_id}
                                </Badge>
                              </HStack>
                              <Text fontSize="11px" color="#64748b">
                                Visit: <strong>{rx.visit_id}</strong>
                              </Text>
                              <Text fontSize="11px" color="#94a3b8" mt="2px">
                                {!isNaN(rxDate.getTime())
                                   ? rxDate.toLocaleDateString('en-GB', {
                                       day: '2-digit',
                                       month: 'short',
                                       year: 'numeric',
                                     })
                                   : 'N/A'}
                              </Text>
                            </Td>

                            {/* Patient Info */}
                            <Td py="12px" verticalAlign="top">
                              <Text fontSize="13px" fontWeight="600" color="#1e293b">
                                {rx.patient_name || 'Patient'}
                              </Text>
                              <HStack spacing="6px" mt="2px" wrap="wrap">
                                <Badge fontSize="10px" colorScheme="purple" borderRadius="4px">
                                  UMR: {rx.umr_no || 'N/A'}
                                </Badge>
                                {(rx.age || rx.gender) && (
                                  <Text fontSize="11px" color="#64748b">
                                    {rx.age ? `${rx.age}y` : ''} {rx.gender ? `(${rx.gender})` : ''}
                                  </Text>
                                )}
                              </HStack>
                            </Td>

                            {/* Doctor */}
                            <Td py="12px" verticalAlign="top">
                              <HStack spacing="8px" align="start">
                                <Avatar
                                  size="xs"
                                  name={rx.prescribed_by_name || 'Doctor'}
                                  bg="#e0e7ff"
                                  color="#3730a3"
                                />
                                <Box>
                                  <Text fontSize="12px" fontWeight="600" color="#1e293b">
                                    Dr. {rx.prescribed_by_name || 'Attending Physician'}
                                  </Text>
                                  <Text fontSize="11px" color="#64748b">
                                    {rx.doctor_specialization || rx.doctor_designation || 'General OPD'}
                                  </Text>
                                </Box>
                              </HStack>
                            </Td>

                            {/* Diagnosis & Findings */}
                            <Td py="12px" verticalAlign="top" maxW="240px">
                              {rx.pre_diagnosis && (
                                <Text fontSize="11px" color="#64748b" mb="2px">
                                  <strong>Pre:</strong> {rx.pre_diagnosis}
                                </Text>
                              )}
                              <Text fontSize="12px" color="#1e293b" fontWeight="500">
                                {rx.diagnosis || rx.cheif_complaint || rx.examinations || 'Routine Consultation'}
                              </Text>
                            </Td>

                            {/* Medicines & Investigations Prescribed */}
                            <Td py="12px" verticalAlign="top">
                              {(medicines.length > 0 || investigations.length > 0) ? (
                                <Flex wrap="wrap" gap="4px" maxW="280px">
                                  {medicines.slice(0, 2).map((m, mIdx) => (
                                    <Badge
                                      key={`med-${mIdx}`}
                                      bg="#f1f5f9"
                                      color="#334155"
                                      border="1px solid #e2e8f0"
                                      px="6px"
                                      py="2px"
                                      borderRadius="4px"
                                      fontSize="11px"
                                    >
                                      💊 {m.drug_name || m.name || m} {m.dosage ? `(${m.dosage})` : ''}
                                    </Badge>
                                  ))}
                                  {investigations.slice(0, 2).map((inv, iIdx) => (
                                    <Badge
                                      key={`inv-${iIdx}`}
                                      bg="#f0fdfa"
                                      color="#0d9488"
                                      border="1px solid #ccfbf1"
                                      px="6px"
                                      py="2px"
                                      borderRadius="4px"
                                      fontSize="11px"
                                    >
                                      🔬 {inv.order_name || inv.name || inv}
                                    </Badge>
                                  ))}
                                  {(medicines.length + investigations.length > 4) && (
                                    <Badge bg="#eff6ff" color="#2563eb" px="6px" py="2px" borderRadius="4px" fontSize="11px">
                                      +{medicines.length + investigations.length - 4} more
                                    </Badge>
                                  )}
                                </Flex>
                              ) : (
                                <Text fontSize="11px" color="#94a3b8" fontStyle="italic">
                                  No medicines or tests recorded
                                </Text>
                              )}
                            </Td>

                            {/* Actions */}
                            <Td py="12px" verticalAlign="middle" textAlign="right">
                              <Button
                                size="sm"
                                leftIcon={<FiPrinter size={13} />}
                                colorScheme="blue"
                                variant="outline"
                                bg="#eff6ff"
                                borderColor="#bfdbfe"
                                fontSize="12px"
                                h="30px"
                                px="12px"
                                onClick={() => handleOpenSlip(rx)}
                                _hover={{ bg: '#dbeafe' }}
                              >
                                View Slip
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>

                {/* Pagination Toolbar */}
                <Flex
                  justify="space-between"
                  align="center"
                  p="14px 20px"
                  borderTop="1px solid #e2e8f0"
                  bg="#f8fafc"
                  wrap="wrap"
                  gap="12px"
                >
                  <Text fontSize="12px" color="#64748b">
                    Showing {(page - 1) * limit + 1} to{' '}
                    {Math.min(page * limit, pagination.total || filteredPrescriptions.length)} of{' '}
                    {pagination.total || filteredPrescriptions.length} prescriptions
                  </Text>

                  <HStack spacing="8px">
                    <Button
                      size="sm"
                      leftIcon={<FiChevronLeft />}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      isDisabled={page <= 1}
                      fontSize="12px"
                      h="30px"
                      bg="white"
                      border="1px solid #cbd5e1"
                    >
                      Previous
                    </Button>
                    <Text fontSize="12px" fontWeight="600" color="#1e293b" px="6px">
                      Page {page} of {pagination.pages || 1}
                    </Text>
                    <Button
                      size="sm"
                      rightIcon={<FiChevronRight />}
                      onClick={() => setPage((p) => Math.min(pagination.pages || 1, p + 1))}
                      isDisabled={page >= (pagination.pages || 1)}
                      fontSize="12px"
                      h="30px"
                      bg="white"
                      border="1px solid #cbd5e1"
                    >
                      Next
                    </Button>
                  </HStack>
                </Flex>
              </>
            )}
          </Box>
        </VStack>
      </Container>

      {/* Consultation Slip Print Modal */}
      <Modal isOpen={showSlipModal} onClose={() => setShowSlipModal(false)} size="full">
        <ModalOverlay />
        <ModalContent bg="transparent" boxShadow="none">
          <ModalBody p={0}>
            {selectedPrescription && (
              <ConsultationSlip
                visitData={getVisitDataForSlip()}
                prescriptionData={getPrescriptionForSlip()}
                onClose={() => setShowSlipModal(false)}
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default OPDPrescriptions;
