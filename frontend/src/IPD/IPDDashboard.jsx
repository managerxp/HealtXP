import React, { useState, useEffect } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  SimpleGrid,
  Button,
  Badge,
  HStack,
  VStack,
  Icon,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Spinner,
  Center,
  useToast,
  IconButton,
  useDisclosure,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaUserInjured,
  FaBed,
  FaSignOutAlt,
  FaHeartbeat,
  FaClock,
  FaSyncAlt,
  FaPlus,
  FaProcedures,
  FaCheckCircle,
  FaExclamationTriangle,
  FaArrowRight,
  FaEye,
  FaNotesMedical,
} from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import IPDAdmittedPatientDetailModal from "./IPDAdmittedPatientDetailModal";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDDashboard = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const { isOpen: isDetailOpen, onOpen: onDetailOpen, onClose: onDetailClose } = useDisclosure();
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [stats, setStats] = useState({
    active_admissions: 0,
    today_admissions: 0,
    today_discharges: 0,
    bed_stats: {
      total: 0,
      available: 0,
      occupied: 0,
      reserved: 0,
      cleaning: 0,
      maintenance: 0,
    },
    icu_admissions: 0,
    pending_clearances: 0,
    recent_admissions: [],
  });

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${BaseUrl}/ipd/stats?hospital_id=${hospitalId}`);
      if (res.data?.success) {
        setStats(res.data.data);
      }
    } catch (error) {
      console.error("Error fetching IPD stats:", error);
      toast({
        title: "Error loading IPD dashboard",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [hospitalId]);

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── TOP HEADER ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="14px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="20px" fontWeight="700" color="#2c3e50">
              IPD Inpatient Department Dashboard
            </Heading>
            <Badge colorScheme="blue" fontSize="11px" px="8px" py="2px" borderRadius="6px">
              Live Hospitalization
            </Badge>
          </Flex>
          <Text fontSize="12.5px" color="#7f8c9b">
            Real-time inpatient census, bed occupancy tracking, clinical rounds, and billing integration
          </Text>
        </Box>

        <HStack spacing="10px">
          <Button
            as={Link}
            to="/ipd/admission"
            leftIcon={<FaPlus fontSize="11px" />}
            size="sm"
            h="34px"
            bg="#1a73e8"
            color="white"
            fontSize="12.5px"
            fontWeight="600"
            _hover={{ bg: "#1557b0" }}
          >
            Admit Patient
          </Button>
          <Button
            as={Link}
            to="/ipd/patients"
            leftIcon={<FaUserInjured fontSize="11px" />}
            size="sm"
            h="34px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            fontSize="12.5px"
            fontWeight="500"
            _hover={{ bg: "#f0f4f8" }}
          >
            Admitted Patients
          </Button>
          <Button
            as={Link}
            to="/ipd/bed-chart"
            leftIcon={<FaBed fontSize="11px" />}
            size="sm"
            h="34px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            fontSize="12.5px"
            fontWeight="500"
            _hover={{ bg: "#f0f4f8" }}
          >
            Bed Chart
          </Button>
          <IconButton
            icon={<FaSyncAlt fontSize="11px" />}
            size="sm"
            h="34px"
            w="34px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#5f6b7a"
            onClick={fetchStats}
            isLoading={loading}
            aria-label="Refresh"
            title="Refresh Data"
          />
        </HStack>
      </Flex>

      {/* ── KPI METRICS ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing="14px" mb="20px">
        {/* Metric 1 */}
        <Box p="16px" bg="white" borderRadius="10px" border="1px solid #e8ecf1" shadow="xs">
          <Flex justify="space-between" align="center" mb="8px">
            <Text fontSize="12px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Active Admissions
            </Text>
            <Flex w="32px" h="32px" borderRadius="8px" bg="#e8f0fe" align="center" justify="center">
              <Icon as={FaUserInjured} color="#1a73e8" boxSize="15px" />
            </Flex>
          </Flex>
          <Text fontSize="26px" fontWeight="700" color="#1a73e8" lineHeight="1">
            {stats.active_admissions}
          </Text>
          <Text fontSize="11.5px" color="#7f8c9b" mt="6px">
            Currently hospitalized patients
          </Text>
        </Box>

        {/* Metric 2 */}
        <Box p="16px" bg="white" borderRadius="10px" border="1px solid #e8ecf1" shadow="xs">
          <Flex justify="space-between" align="center" mb="8px">
            <Text fontSize="12px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Bed Occupancy
            </Text>
            <Flex w="32px" h="32px" borderRadius="8px" bg="#fef3c7" align="center" justify="center">
              <Icon as={FaBed} color="#d97706" boxSize="15px" />
            </Flex>
          </Flex>
          <HStack align="baseline" spacing="6px">
            <Text fontSize="26px" fontWeight="700" color="#2c3e50" lineHeight="1">
              {stats.bed_stats?.occupied || 0}
            </Text>
            <Text fontSize="14px" color="#7f8c9b" fontWeight="500">
              / {stats.bed_stats?.total || 0} Beds
            </Text>
          </HStack>
          <Text fontSize="11.5px" color="#15803d" mt="6px" fontWeight="600">
            {stats.bed_stats?.available || 0} Available for admission
          </Text>
        </Box>

        {/* Metric 3 */}
        <Box p="16px" bg="white" borderRadius="10px" border="1px solid #e8ecf1" shadow="xs">
          <Flex justify="space-between" align="center" mb="8px">
            <Text fontSize="12px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              ICU Inpatients
            </Text>
            <Flex w="32px" h="32px" borderRadius="8px" bg="#fee2e2" align="center" justify="center">
              <Icon as={FaHeartbeat} color="#dc2626" boxSize="15px" />
            </Flex>
          </Flex>
          <Text fontSize="26px" fontWeight="700" color="#dc2626" lineHeight="1">
            {stats.icu_admissions}
          </Text>
          <Text fontSize="11.5px" color="#7f8c9b" mt="6px">
            Critical care beds occupied
          </Text>
        </Box>

        {/* Metric 4 */}
        <Box p="16px" bg="white" borderRadius="10px" border="1px solid #e8ecf1" shadow="xs">
          <Flex justify="space-between" align="center" mb="8px">
            <Text fontSize="12px" fontWeight="600" color="#7f8c9b" textTransform="uppercase">
              Today's Movement
            </Text>
            <Flex w="32px" h="32px" borderRadius="8px" bg="#f0fdf4" align="center" justify="center">
              <Icon as={FaSignOutAlt} color="#15803d" boxSize="15px" />
            </Flex>
          </Flex>
          <HStack spacing="14px">
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Admitted</Text>
              <Text fontSize="20px" fontWeight="700" color="#1a73e8">
                +{stats.today_admissions}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Discharged</Text>
              <Text fontSize="20px" fontWeight="700" color="#15803d">
                {stats.today_discharges}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="#7f8c9b" textTransform="uppercase">Pending</Text>
              <Text fontSize="20px" fontWeight="700" color="#d97706">
                {stats.pending_clearances}
              </Text>
            </Box>
          </HStack>
        </Box>
      </SimpleGrid>

      {/* ── BED STATUS BREAKDOWN ── */}
      <Box bg="white" borderRadius="10px" border="1px solid #e8ecf1" p="16px" mb="20px" shadow="xs">
        <Flex justify="space-between" align="center" mb="12px">
          <HStack spacing="8px">
            <Icon as={FaProcedures} color="#1a73e8" boxSize="15px" />
            <Text fontSize="13px" fontWeight="700" color="#2c3e50">
              Hospital Bed Status Distribution
            </Text>
          </HStack>
          <Button
            as={Link}
            to="/ipd/bed-chart"
            size="xs"
            variant="ghost"
            color="#1a73e8"
            rightIcon={<FaArrowRight fontSize="9px" />}
          >
            View Bed Chart
          </Button>
        </Flex>

        <SimpleGrid columns={{ base: 2, sm: 3, md: 6 }} spacing="10px">
          <Box p="10px" borderRadius="8px" bg="#f0fdf4" border="1px solid #bbf7d0" textAlign="center">
            <Text fontSize="11px" color="#166534" fontWeight="600">Available</Text>
            <Text fontSize="18px" fontWeight="700" color="#15803d">{stats.bed_stats?.available || 0}</Text>
          </Box>
          <Box p="10px" borderRadius="8px" bg="#eff6ff" border="1px solid #bfdbfe" textAlign="center">
            <Text fontSize="11px" color="#1e40af" fontWeight="600">Occupied</Text>
            <Text fontSize="18px" fontWeight="700" color="#1a73e8">{stats.bed_stats?.occupied || 0}</Text>
          </Box>
          <Box p="10px" borderRadius="8px" bg="#fefce8" border="1px solid #fef08a" textAlign="center">
            <Text fontSize="11px" color="#854d0e" fontWeight="600">Reserved</Text>
            <Text fontSize="18px" fontWeight="700" color="#a16207">{stats.bed_stats?.reserved || 0}</Text>
          </Box>
          <Box p="10px" borderRadius="8px" bg="#fff7ed" border="1px solid #fed7aa" textAlign="center">
            <Text fontSize="11px" color="#9a3412" fontWeight="600">Cleaning</Text>
            <Text fontSize="18px" fontWeight="700" color="#c2410c">{stats.bed_stats?.cleaning || 0}</Text>
          </Box>
          <Box p="10px" borderRadius="8px" bg="#fef2f2" border="1px solid #fecaca" textAlign="center">
            <Text fontSize="11px" color="#991b1b" fontWeight="600">Maintenance</Text>
            <Text fontSize="18px" fontWeight="700" color="#dc2626">{stats.bed_stats?.maintenance || 0}</Text>
          </Box>
          <Box p="10px" borderRadius="8px" bg="#f8f9fb" border="1px solid #e8ecf1" textAlign="center">
            <Text fontSize="11px" color="#475569" fontWeight="600">Total Configured</Text>
            <Text fontSize="18px" fontWeight="700" color="#334155">{stats.bed_stats?.total || 0}</Text>
          </Box>
        </SimpleGrid>
      </Box>

      {/* ── RECENT ADMISSIONS TABLE (matching Patients.jsx) ── */}
      <Box bg="white" borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
        <Flex justify="space-between" align="center" px="16px" py="14px" borderBottom="1px solid #e8ecf1">
          <HStack spacing="8px">
            <Icon as={FaClock} color="#1a73e8" boxSize="14px" />
            <Text fontSize="13px" fontWeight="600" color="#2c3e50">
              Recent Inpatient Admissions
            </Text>
          </HStack>
          <Button
            as={Link}
            to="/ipd/patients"
            size="xs"
            h="26px"
            variant="outline"
            borderColor="#e8ecf1"
            color="#1a73e8"
            _hover={{ bg: "#f8f9fb" }}
            rightIcon={<FaArrowRight fontSize="9px" />}
          >
            View All Admitted Patients
          </Button>
        </Flex>

        {loading ? (
          <Flex justify="center" align="center" h="200px">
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
                Loading admissions…
              </Text>
            </VStack>
          </Flex>
        ) : stats.recent_admissions && stats.recent_admissions.length > 0 ? (
          <Box overflowX="auto">
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Admission #</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Patient Name</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">UMR Number</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Location</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Doctor</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Type</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Admitted At</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center" w="110px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {stats.recent_admissions.map((adm) => (
                  <Tr
                    key={adm.admission_id}
                    _hover={{ bg: "#f8f9fb" }}
                    transition="background 0.1s"
                    borderBottom="1px solid #f0f2f5"
                    cursor="pointer"
                    onClick={() => {
                      setSelectedPatient(adm);
                      onDetailOpen();
                    }}
                  >
                    <Td py="10px" pl="16px" fontSize="12px" fontWeight="600" color="#1a73e8">
                      {adm.admission_number || `#${adm.admission_id}`}
                    </Td>
                    <Td py="10px" fontSize="12.5px" fontWeight="500" color="#2c3e50">
                      {adm.patient_name}
                    </Td>
                    <Td py="10px" fontSize="11.5px" color="#7f8c9b">
                      {adm.umr_no || "—"}
                    </Td>
                    <Td py="10px" fontSize="12px" color="#2c3e50">
                      <Badge bg="#f3e8ff" color="#7e22ce" fontSize="10px" px="6px" py="1px" borderRadius="4px" fontWeight="600">
                        {adm.ward_name ? `${adm.ward_name} · ` : ""}Bed {adm.bed_number}
                      </Badge>
                    </Td>
                    <Td py="10px" fontSize="12px" color="#5f6b7a">
                      {adm.doctor_name || "Assigned Doctor"}
                    </Td>
                    <Td py="10px">
                      <Badge bg="#e8f0fe" color="#1a73e8" fontSize="9.5px" px="6px" py="1px" borderRadius="4px" fontWeight="600">
                        {adm.admission_type || "Inpatient"}
                      </Badge>
                    </Td>
                    <Td py="10px" fontSize="11px" color="#7f8c9b">
                      {new Date(adm.admission_time).toLocaleString(undefined, {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </Td>
                    <Td py="10px" textAlign="center">
                      <HStack spacing="4px" justify="center" onClick={(e) => e.stopPropagation()}>
                        <Tooltip label="View Complete Details">
                          <IconButton
                            icon={<FaEye fontSize="10px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            variant="outline"
                            borderColor="#e8ecf1"
                            color="#5f6b7a"
                            _hover={{ bg: "#f0f4fa", color: "#1a73e8", borderColor: "#1a73e8" }}
                            onClick={() => {
                              setSelectedPatient(adm);
                              onDetailOpen();
                            }}
                            aria-label="View Details"
                          />
                        </Tooltip>
                        <Tooltip label="Inpatient Chart">
                          <IconButton
                            icon={<FaNotesMedical fontSize="10px" />}
                            size="xs"
                            h="26px"
                            w="26px"
                            borderRadius="5px"
                            bg="#1a73e8"
                            color="white"
                            _hover={{ bg: "#1557b0" }}
                            onClick={() => navigate(`/ipd/patient/${adm.admission_id}`)}
                            aria-label="Inpatient Chart"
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
          <Center py="36px" flexDirection="column" gap="8px">
            <Icon as={FaProcedures} color="#cbd5e1" boxSize="36px" />
            <Text fontSize="13px" fontWeight="600" color="#7f8c9b">
              No active inpatient admissions recorded
            </Text>
            <Text fontSize="11.5px" color="#94a3b8">
              Click below to admit an existing patient and assign an available bed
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
              mt="6px"
              bg="#1a73e8"
              color="white"
              _hover={{ bg: "#1557b0" }}
            >
              Admit Patient
            </Button>
          </Center>
        )}
      </Box>

      {/* ── COMPLETE ADMITTED PATIENT DETAIL MODAL (Matching Patients.jsx DialogModal) ── */}
      <IPDAdmittedPatientDetailModal
        isOpen={isDetailOpen}
        onClose={onDetailClose}
        data={selectedPatient}
        onOpenTransfer={() => {
          onDetailClose();
          navigate("/ipd/patients");
        }}
      />
    </Box>
  );
};

export default IPDDashboard;
