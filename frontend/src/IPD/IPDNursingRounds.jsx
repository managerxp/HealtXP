import React, { useState, useEffect } from "react";
import {
  Box,
  Flex,
  Heading,
  Text,
  Button,
  IconButton,
  Input,
  Select,
  Badge,
  Card,
  CardBody,
  CardHeader,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  useDisclosure,
  useToast,
  SimpleGrid,
  Divider,
  Tooltip,
  HStack,
  VStack,
  Spinner,
  Center,
  FormControl,
  FormLabel,
  FormHelperText,
  Textarea,
  NumberInput,
  NumberInputField,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  InputGroup,
  InputRightAddon,
  Tag,
  TagLabel,
  TagLeftIcon,
  Alert,
  AlertIcon,
  Avatar,
} from "@chakra-ui/react";
import {
  Activity,
  Calendar,
  Clock,
  Plus,
  Search,
  Filter,
  Eye,
  Edit,
  Trash2,
  User,
  Heart,
  Thermometer,
  Droplets,
  Wind,
  Bed,
  CheckCircle,
  AlertTriangle,
  FileText,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Maximize2,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDNursingRounds = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [rounds, setRounds] = useState([]);
  const [admittedPatients, setAdmittedPatients] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [shiftFilter, setShiftFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  // Modals
  const {
    isOpen: isAddOpen,
    onOpen: onAddOpen,
    onClose: onAddClose,
  } = useDisclosure();
  const {
    isOpen: isViewOpen,
    onOpen: onViewOpen,
    onClose: onViewClose,
  } = useDisclosure();

  const [selectedRound, setSelectedRound] = useState(null);
  const [editingRoundId, setEditingRoundId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const initialFormState = {
    patient_id: "",
    admission_id: "",
    shift: "Morning",
    patient_condition: "Stable",
    note_date: new Date().toISOString().slice(0, 16),
    observations: "",
    interventions: "",
    remarks: "",
    vital_signs: {
      bp_systolic: "",
      bp_diastolic: "",
      pulse: "",
      temperature: "",
      spo2: "",
      respiratory_rate: "",
      blood_glucose: "",
      pain_score: 0,
      weight_kg: "",
      height_cm: "",
    },
    intake_output: {
      oral_intake: "",
      iv_fluids: "",
      urine_output: "",
      drain_output: "",
    },
  };

  const [formData, setFormData] = useState(initialFormState);

  // Fetch Rounds & Active Inpatients
  const fetchData = async () => {
    try {
      setLoading(true);
      const [roundsRes, patientsRes] = await Promise.all([
        axios.get(`${BaseUrl}/ipd/nursing-rounds`, {
          params: {
            hospital_id: hospitalId,
            shift: shiftFilter !== "all" ? shiftFilter : undefined,
            date: dateFilter || undefined,
            search: searchQuery || undefined,
          },
        }),
        axios.get(`${BaseUrl}/ipd/patients`, {
          params: { hospital_id: hospitalId, status: "admitted" },
        }),
      ]);

      if (roundsRes.data?.success) {
        setRounds(roundsRes.data.data || []);
      }
      if (patientsRes.data?.success) {
        setAdmittedPatients(patientsRes.data.data || []);
      }
    } catch (error) {
      console.error("Error fetching nursing rounds:", error);
      toast({
        title: "Error loading rounds",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [hospitalId, shiftFilter, dateFilter]);

  // Handle Search debounce / enter
  const handleSearch = (e) => {
    e.preventDefault();
    fetchData();
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingRoundId(null);
    setFormData(initialFormState);
    onAddOpen();
  };

  // Handle Patient selection in form
  const handlePatientSelect = (e) => {
    const pId = parseInt(e.target.value, 10);
    const selected = admittedPatients.find((p) => p.patient_id === pId);
    setFormData((prev) => ({
      ...prev,
      patient_id: pId || "",
      admission_id: selected?.admission_id || "",
    }));
  };

  // Open Edit Modal
  const handleOpenEdit = (round) => {
    setEditingRoundId(round.note_id);
    let parsedVitals = {};
    let parsedIntake = {};
    try {
      parsedVitals =
        typeof round.vital_signs === "string"
          ? JSON.parse(round.vital_signs)
          : round.vital_signs || {};
    } catch (e) {}
    try {
      parsedIntake =
        typeof round.intake_output === "string"
          ? JSON.parse(round.intake_output)
          : round.intake_output || {};
    } catch (e) {}

    setFormData({
      patient_id: round.patient_id,
      admission_id: round.admission_id || "",
      shift: round.shift || "Morning",
      patient_condition: round.patient_condition || "Stable",
      note_date: round.note_date
        ? new Date(round.note_date).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16),
      observations: round.observations || "",
      interventions: round.interventions || "",
      remarks: round.remarks || "",
      vital_signs: {
        bp_systolic: parsedVitals.bp_systolic || "",
        bp_diastolic: parsedVitals.bp_diastolic || "",
        pulse: parsedVitals.pulse || parsedVitals.heart_rate || "",
        temperature: parsedVitals.temperature || "",
        spo2: parsedVitals.spo2 || parsedVitals.oxygen_saturation || "",
        respiratory_rate: parsedVitals.respiratory_rate || "",
        blood_glucose: parsedVitals.blood_glucose || parsedVitals.blood_sugar || "",
        pain_score: parsedVitals.pain_score || 0,
        weight_kg: parsedVitals.weight_kg || parsedVitals.weight || "",
        height_cm: parsedVitals.height_cm || parsedVitals.height || "",
      },
      intake_output: {
        oral_intake: parsedIntake.oral_intake || "",
        iv_fluids: parsedIntake.iv_fluids || "",
        urine_output: parsedIntake.urine_output || "",
        drain_output: parsedIntake.drain_output || "",
      },
    });
    onAddOpen();
  };

  // Submit Form
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.patient_id) {
      toast({
        title: "Required Field",
        description: "Please select an admitted patient",
        status: "warning",
      });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        ...formData,
        hospital_id: hospitalId,
        created_by: user?.employee_id || user?.id || 1,
      };

      if (editingRoundId) {
        await axios.put(`${BaseUrl}/ipd/nursing-rounds/${editingRoundId}`, payload);
        toast({
          title: "Round Updated",
          description: "Nursing round log updated successfully",
          status: "success",
        });
      } else {
        await axios.post(`${BaseUrl}/ipd/nursing-rounds`, payload);
        toast({
          title: "Round Recorded",
          description: "Daily nursing round recorded successfully",
          status: "success",
        });
      }

      onAddClose();
      fetchData();
    } catch (error) {
      console.error("Error saving nursing round:", error);
      toast({
        title: "Error saving round",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Round
  const handleDelete = async (noteId) => {
    if (!window.confirm("Are you sure you want to delete this nursing round note?")) {
      return;
    }
    try {
      await axios.delete(`${BaseUrl}/ipd/nursing-rounds/${noteId}`);
      toast({
        title: "Deleted",
        description: "Nursing round note removed",
        status: "info",
      });
      fetchData();
    } catch (error) {
      toast({
        title: "Error deleting",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    }
  };

  // Open View Details Modal
  const handleOpenView = (round) => {
    setSelectedRound(round);
    onViewOpen();
  };

  // Shift badge color
  const getShiftBadge = (shift) => {
    switch (shift?.toLowerCase()) {
      case "morning":
        return <Badge colorScheme="blue">Morning Shift</Badge>;
      case "afternoon":
      case "evening":
        return <Badge colorScheme="orange">Afternoon Shift</Badge>;
      case "night":
        return <Badge colorScheme="purple">Night Shift</Badge>;
      default:
        return <Badge>{shift || "Morning"}</Badge>;
    }
  };

  // Condition badge color
  const getConditionBadge = (cond) => {
    switch (cond?.toLowerCase()) {
      case "stable":
        return <Badge colorScheme="green">Stable</Badge>;
      case "improving":
        return <Badge colorScheme="teal">Improving</Badge>;
      case "guarded":
        return <Badge colorScheme="yellow">Guarded</Badge>;
      case "critical":
        return <Badge colorScheme="red">Critical</Badge>;
      default:
        return <Badge>{cond || "Stable"}</Badge>;
    }
  };

  // Calculate quick stats
  const totalRounds = rounds.length;
  const morningCount = rounds.filter((r) => r.shift?.toLowerCase() === "morning").length;
  const afternoonCount = rounds.filter(
    (r) => r.shift?.toLowerCase() === "afternoon" || r.shift?.toLowerCase() === "evening"
  ).length;
  const nightCount = rounds.filter((r) => r.shift?.toLowerCase() === "night").length;
  const criticalCount = rounds.filter((r) => r.patient_condition?.toLowerCase() === "critical").length;

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #e8ecf1"
        direction={{ base: "column", md: "row" }}
        gap={4}
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#2c3e50" lineHeight="1.2">
              Daily Nursing Rounds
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
                {totalRounds}
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#7f8c9b">
            Inpatient nursing shift observations, scheduled evaluations, and clinical care logs
          </Text>
        </Box>
        <HStack spacing={3}>
          <Button
            leftIcon={<RotateCcw size={14} />}
            size="sm"
            h="32px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            variant="outline"
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            _hover={{ bg: "#f8f9fb" }}
            onClick={fetchData}
            isLoading={loading}
          >
            Refresh
          </Button>
          <Button
            leftIcon={<Plus size={14} />}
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
            onClick={handleOpenAdd}
          >
            Record Nursing Round
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Stat Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, md: 5 }} spacing="12px" mb="16px">
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Total Logs
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#2c3e50" mt="2px">
              {totalRounds}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              Shift evaluations recorded
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Morning Shift
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#1a73e8" mt="2px">
              {morningCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              07:00 - 15:00
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Afternoon Shift
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#d97706" mt="2px">
              {afternoonCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              15:00 - 23:00
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Night Shift
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#7c3aed" mt="2px">
              {nightCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              23:00 - 07:00
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #e8ecf1" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#7f8c9b" fontSize="11px" fontWeight="600" textTransform="uppercase" letterSpacing="0.05em">
              Critical Condition
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#e53e3e" mt="2px">
              {criticalCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="11px" color="#7f8c9b" mt="2px">
              Requiring frequent checks
            </StatHelpText>
          </Stat>
        </Box>
      </SimpleGrid>

      {/* ── Filter & Search Bar ── */}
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
            placeholder="Search by Patient name, UMR, Admission No, Bed..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            variant="unstyled"
            fontSize="12.5px"
            color="#2c3e50"
            _placeholder={{ color: "#b0b8c4" }}
            flex="1"
          />
          {searchQuery && (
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
              onClick={() => setSearchQuery("")}
              _hover={{ bg: "#d0d5dd" }}
              lineHeight="1"
              flexShrink={0}
            >
              ×
            </Box>
          )}
        </Flex>
        <HStack spacing={3} w={{ base: "100%", md: "auto" }}>
          <Select
            size="sm"
            h="32px"
            w="150px"
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            borderRadius="6px"
            borderColor="#e8ecf1"
            fontSize="12px"
            color="#2c3e50"
          >
            <option value="all">All Shifts</option>
            <option value="Morning">Morning Shift</option>
            <option value="Afternoon">Afternoon Shift</option>
            <option value="Night">Night Shift</option>
          </Select>
          <Input
            type="date"
            size="sm"
            h="32px"
            w="150px"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            borderRadius="6px"
            borderColor="#e8ecf1"
            fontSize="12px"
            color="#2c3e50"
          />
          <Button
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            onClick={handleSearch}
          >
            Filter
          </Button>
          {(searchQuery || shiftFilter !== "all" || dateFilter) && (
            <Button
              size="sm"
              h="32px"
              px="10px"
              borderRadius="6px"
              fontSize="12px"
              variant="outline"
              borderColor="#e8ecf1"
              color="#7f8c9b"
              onClick={() => {
                setSearchQuery("");
                setShiftFilter("all");
                setDateFilter("");
              }}
            >
              Reset
            </Button>
          )}
        </HStack>
      </Flex>

      {/* ── Nursing Rounds Table ── */}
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
                Loading daily nursing rounds…
              </Text>
            </VStack>
          </Flex>
        ) : rounds.length === 0 ? (
          <Flex justify="center" align="center" h="300px" p={6}>
            <VStack spacing={3}>
              <Text fontSize="14px" fontWeight="600" color="#2c3e50">
                No Daily Nursing Rounds Found
              </Text>
              <Text fontSize="12px" color="#7f8c9b" maxW="400px" textAlign="center">
                There are no nursing rounds matching your criteria. Record a new shift observation round for an admitted inpatient.
              </Text>
              <Button
                leftIcon={<Plus size={14} />}
                size="sm"
                h="32px"
                px="14px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#1a73e8"
                color="white"
                _hover={{ bg: "#1557b0" }}
                onClick={handleOpenAdd}
                mt={2}
              >
                Record Nursing Round
              </Button>
            </VStack>
          </Flex>
        ) : (
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Date & Time</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Patient</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Bed / Ward</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Shift</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Condition</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Vitals Summary</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Observations</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1">Nurse</Th>
                  <Th fontSize="10px" fontWeight="600" color="#7f8c9b" textTransform="uppercase" letterSpacing="0.06em" borderBottom="1px solid #e8ecf1" textAlign="center" w="110px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {rounds.map((round) => {
                  let vitals = {};
                  try {
                    vitals =
                      typeof round.vital_signs === "string"
                        ? JSON.parse(round.vital_signs)
                        : round.vital_signs || {};
                  } catch (e) {}

                  return (
                    <Tr key={round.note_id} _hover={{ bg: "#f8f9fb" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                      <Td py="10px" pl="16px" fontSize="12px" whiteSpace="nowrap">
                        <Text fontWeight="500" color="#2c3e50">
                          {new Date(round.note_date || round.created_at).toLocaleDateString()}
                        </Text>
                        <Text color="#7f8c9b" fontSize="11px">
                          {new Date(round.note_date || round.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </Text>
                      </Td>
                      <Td py="10px">
                        <Text fontWeight="500" fontSize="12.5px" color="#2c3e50" lineHeight="1.3">
                          {round.patient_first_name} {round.patient_last_name}
                        </Text>
                        <HStack spacing={1} fontSize="11px" color="#7f8c9b">
                          <Text>UMR: {round.umr_no || "N/A"}</Text>
                          <Text>•</Text>
                          <Text>
                            {round.age ? `${round.age}y` : ""} {round.gender || ""}
                          </Text>
                        </HStack>
                      </Td>
                      <Td py="10px">
                        <HStack spacing={1}>
                          <Bed size={13} color="#7f8c9b" />
                          <Text fontWeight="500" fontSize="12px" color="#2c3e50">
                            {round.bed_number ? `Bed ${round.bed_number}` : "No Bed"}
                          </Text>
                        </HStack>
                        {round.ward_name && (
                          <Text fontSize="11px" color="#7f8c9b">
                            {round.ward_name}
                          </Text>
                        )}
                      </Td>
                      <Td py="10px">{getShiftBadge(round.shift)}</Td>
                      <Td py="10px">{getConditionBadge(round.patient_condition)}</Td>
                      <Td py="10px" fontSize="12px">
                        {vitals.bp_systolic && vitals.bp_diastolic ? (
                          <HStack spacing={1}>
                            <Text fontWeight="500" color="#2c3e50">
                              {vitals.bp_systolic}/{vitals.bp_diastolic}
                            </Text>
                            <Text color="#7f8c9b" fontSize="11px">mmHg</Text>
                            {vitals.pulse && <Text color="#e53e3e" fontSize="11px" fontWeight="600">♥{vitals.pulse}</Text>}
                          </HStack>
                        ) : (
                          <Text color="#b0b8c4" fontSize="11px">
                            No vitals logged
                          </Text>
                        )}
                      </Td>
                      <Td py="10px" maxW="220px" isTruncated fontSize="12px" color="#5f6b7a">
                        {round.observations || round.remarks || "—"}
                      </Td>
                      <Td py="10px" fontSize="12px" color="#5f6b7a">
                        {round.nurse_name || "Staff Nurse"}
                      </Td>
                      <Td py="10px" textAlign="center">
                        <HStack spacing={1} justify="center">
                          <Tooltip label="View Full Sheet">
                            <IconButton
                              icon={<Eye size={13} />}
                              size="xs"
                              h="26px"
                              w="26px"
                              borderRadius="5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              color="#5f6b7a"
                              _hover={{ bg: "#f0f4fa", color: "#1a73e8", borderColor: "#1a73e8" }}
                              onClick={() => handleOpenView(round)}
                            />
                          </Tooltip>
                          <Tooltip label="Edit Note">
                            <IconButton
                              icon={<Edit size={13} />}
                              size="xs"
                              h="26px"
                              w="26px"
                              borderRadius="5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              color="#5f6b7a"
                              _hover={{ bg: "#f0f4fa", color: "#1a73e8", borderColor: "#1a73e8" }}
                              onClick={() => handleOpenEdit(round)}
                            />
                          </Tooltip>
                          <Tooltip label="Delete Note">
                            <IconButton
                              icon={<Trash2 size={13} />}
                              size="xs"
                              h="26px"
                              w="26px"
                              borderRadius="5px"
                              variant="outline"
                              borderColor="#e8ecf1"
                              color="#e53e3e"
                              _hover={{ bg: "#fef2f2", color: "#dc2626", borderColor: "#fca5a5" }}
                              onClick={() => handleDelete(round.note_id)}
                            />
                          </Tooltip>
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* ── Record / Edit Nursing Round Modal (Full Screen) ── */}
      {(() => {
        const activePatient = admittedPatients.find(
          (p) => p.patient_id === parseInt(formData.patient_id, 10)
        );
        const totalIntake =
          (parseFloat(formData.intake_output.oral_intake) || 0) +
          (parseFloat(formData.intake_output.iv_fluids) || 0);
        const totalOutput =
          (parseFloat(formData.intake_output.urine_output) || 0) +
          (parseFloat(formData.intake_output.drain_output) || 0);
        const netFluidBalance = totalIntake - totalOutput;

        return (
          <Modal isOpen={isAddOpen} onClose={onAddClose} size="full" scrollBehavior="inside">
            <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(3px)" />
            <ModalContent m={0} borderRadius={0} minH="100vh" h="100vh" bg="#f8fafc" display="flex" flexDirection="column">
              <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%", margin: 0 }}>
                {/* ── FULL SCREEN HEADER ── */}
                <ModalHeader bg="linear-gradient(135deg, #0d9488 0%, #115e59 100%)" color="white" py={3.5} px={6} shadow="sm">
                  <Flex justify="space-between" align="center" pr={8}>
                    <HStack spacing={3}>
                      <Box p={2} bg="whiteAlpha.200" borderRadius="md">
                        <Activity size={22} color="white" />
                      </Box>
                      <Box>
                        <HStack spacing={3}>
                          <Text fontSize="lg" fontWeight="bold">
                            {editingRoundId ? "Edit Nursing Round Log" : "Record Daily Nursing Round"}
                          </Text>
                          <Badge colorScheme="teal" variant="solid" bg="teal.300" color="teal.950" fontSize="xs" px={2} borderRadius="full">
                            Full Screen View
                          </Badge>
                        </HStack>
                        <Text fontSize="xs" color="teal.100" fontWeight="normal">
                          Inpatient Shift Observation, Comprehensive Vital Signs & Fluid Balance Chart
                        </Text>
                      </Box>
                    </HStack>
                    <HStack spacing={4}>
                      <HStack spacing={2} bg="blackAlpha.200" px={3} py={1} borderRadius="md" fontSize="xs">
                        <Clock size={14} />
                        <Text>{formData.shift} Shift</Text>
                      </HStack>
                    </HStack>
                  </Flex>
                </ModalHeader>
                <ModalCloseButton color="white" top={3.5} right={4} />

                {/* ── SELECTED PATIENT SUMMARY BANNER ── */}
                {activePatient && (
                  <Box bg="white" borderBottom="1px solid" borderColor="gray.200" px={6} py={3} shadow="xs">
                    <Flex justify="space-between" align="center" flexWrap="wrap" gap={3}>
                      <HStack spacing={3}>
                        <Avatar size="sm" name={activePatient.patient_name || `${activePatient.first_name} ${activePatient.last_name}`} bg="teal.600" color="white" />
                        <Box>
                          <HStack spacing={2}>
                            <Text fontWeight="bold" fontSize="sm" color="gray.800">
                              {activePatient.patient_name || `${activePatient.first_name} ${activePatient.last_name}`}
                            </Text>
                            <Badge colorScheme="purple" fontSize="xs">UMR: {activePatient.umr_no || "N/A"}</Badge>
                            <Badge colorScheme="blue" fontSize="xs">Bed: {activePatient.bed_number || "Unassigned"}</Badge>
                            {activePatient.ward_name && <Badge colorScheme="gray" fontSize="xs">{activePatient.ward_name}</Badge>}
                          </HStack>
                          <Text fontSize="xs" color="gray.500" mt={0.5}>
                            {activePatient.gender || "Gender N/A"} • {activePatient.age ? `${activePatient.age} yrs` : "Age N/A"} • Dr. {activePatient.doctor_name || "Attending Doctor"} • Adm #{activePatient.admission_number || "ADM-CURRENT"}
                          </Text>
                        </Box>
                      </HStack>
                      <HStack spacing={3}>
                        <Tag size="sm" colorScheme={formData.patient_condition === "Stable" ? "green" : formData.patient_condition === "Improving" ? "blue" : formData.patient_condition === "Guarded" ? "orange" : "red"}>
                          <TagLabel fontWeight="bold">Condition: {formData.patient_condition}</TagLabel>
                        </Tag>
                      </HStack>
                    </Flex>
                  </Box>
                )}

                {/* ── FULL SCREEN BODY WITH SPATIOUS MULTI-CARD GRID ── */}
                <ModalBody flex="1" overflowY="auto" p={{ base: 4, md: 6 }} bg="#f8fafc">
                  <SimpleGrid columns={{ base: 1, xl: 12 }} spacing={6}>
                    {/* LEFT COLUMN (5 COLS): CONTEXT & CLINICAL DOCUMENTATION */}
                    <Box gridColumn={{ base: "span 1", xl: "span 5" }}>
                      <VStack spacing={5} align="stretch">
                        {/* CARD 1: PATIENT & SHIFT CONTEXT */}
                        <Card bg="white" shadow="xs" border="1px" borderColor="gray.200" borderRadius="lg">
                          <CardHeader pb={2} pt={4} px={5} borderBottom="1px solid" borderColor="gray.100">
                            <HStack spacing={2}>
                              <User size={16} color="#0d9488" />
                              <Heading size="xs" color="gray.700" textTransform="uppercase" letterSpacing="0.5px">
                                1. Patient & Shift Information
                              </Heading>
                            </HStack>
                          </CardHeader>
                          <CardBody p={5}>
                            <VStack spacing={4} align="stretch">
                              <FormControl isRequired>
                                <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                  Select Admitted Inpatient
                                </FormLabel>
                                <Select
                                  size="md"
                                  borderRadius="md"
                                  placeholder="-- Choose Admitted Patient --"
                                  value={formData.patient_id}
                                  onChange={handlePatientSelect}
                                  disabled={!!editingRoundId}
                                >
                                  {admittedPatients.map((p) => (
                                    <option key={p.patient_id} value={p.patient_id}>
                                      {p.patient_name || `${p.first_name} ${p.last_name}`} (UMR: {p.umr_no || "N/A"}) - Bed {p.bed_number || "Unassigned"} ({p.ward_name || "General"})
                                    </option>
                                  ))}
                                </Select>
                              </FormControl>

                              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                                <FormControl isRequired>
                                  <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                    Round Date & Time
                                  </FormLabel>
                                  <Input
                                    type="datetime-local"
                                    size="md"
                                    borderRadius="md"
                                    value={formData.note_date}
                                    onChange={(e) =>
                                      setFormData((prev) => ({ ...prev, note_date: e.target.value }))
                                    }
                                  />
                                </FormControl>

                                <FormControl isRequired>
                                  <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                    Nursing Shift
                                  </FormLabel>
                                  <Select
                                    size="md"
                                    borderRadius="md"
                                    value={formData.shift}
                                    onChange={(e) =>
                                      setFormData((prev) => ({ ...prev, shift: e.target.value }))
                                    }
                                  >
                                    <option value="Morning">Morning Shift (07:00 - 15:00)</option>
                                    <option value="Afternoon">Afternoon Shift (15:00 - 23:00)</option>
                                    <option value="Night">Night Shift (23:00 - 07:00)</option>
                                  </Select>
                                </FormControl>
                              </SimpleGrid>

                              <FormControl isRequired>
                                <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                  Patient Condition
                                </FormLabel>
                                <Select
                                  size="md"
                                  borderRadius="md"
                                  value={formData.patient_condition}
                                  onChange={(e) =>
                                    setFormData((prev) => ({ ...prev, patient_condition: e.target.value }))
                                  }
                                >
                                  <option value="Stable">🟢 Stable - Normal baseline, no acute distress</option>
                                  <option value="Improving">🔵 Improving - Positive response to therapy</option>
                                  <option value="Guarded">🟠 Guarded - Unpredictable, close monitoring needed</option>
                                  <option value="Critical">🔴 Critical - Vital instability, intensive care</option>
                                </Select>
                              </FormControl>
                            </VStack>
                          </CardBody>
                        </Card>

                        {/* CARD 2: SHIFT OBSERVATIONS & CLINICAL NOTES */}
                        <Card bg="white" shadow="xs" border="1px" borderColor="gray.200" borderRadius="lg">
                          <CardHeader pb={2} pt={4} px={5} borderBottom="1px solid" borderColor="gray.100">
                            <HStack spacing={2}>
                              <FileText size={16} color="#0d9488" />
                              <Heading size="xs" color="gray.700" textTransform="uppercase" letterSpacing="0.5px">
                                2. Clinical Observations & Nursing Care
                              </Heading>
                            </HStack>
                          </CardHeader>
                          <CardBody p={5}>
                            <VStack spacing={4} align="stretch">
                              <FormControl isRequired>
                                <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                  Shift Observations & Patient Status
                                </FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={4}
                                  borderRadius="md"
                                  placeholder="Document conscious state, complaints of pain, mobility, IV cannula site inspection, wound/dressing status, sleep quality..."
                                  value={formData.observations}
                                  onChange={(e) =>
                                    setFormData((prev) => ({ ...prev, observations: e.target.value }))
                                  }
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                  Nursing Interventions & Care Provided
                                </FormLabel>
                                <Textarea
                                  size="sm"
                                  rows={3}
                                  borderRadius="md"
                                  placeholder="e.g. Back care given, position turned Q2H, IV cannula flushed & dry, nebulization administered..."
                                  value={formData.interventions}
                                  onChange={(e) =>
                                    setFormData((prev) => ({ ...prev, interventions: e.target.value }))
                                  }
                                />
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="bold" color="gray.700">
                                  Special Handover Remarks / Instructions
                                </FormLabel>
                                <Input
                                  size="sm"
                                  borderRadius="md"
                                  placeholder="Instructions for incoming shift nurse (e.g., NPO post midnight, repeat blood sugar at 2 PM)..."
                                  value={formData.remarks}
                                  onChange={(e) =>
                                    setFormData((prev) => ({ ...prev, remarks: e.target.value }))
                                  }
                                />
                              </FormControl>
                            </VStack>
                          </CardBody>
                        </Card>
                      </VStack>
                    </Box>

                    {/* RIGHT COLUMN (7 COLS): VITALS & FLUID BALANCE (NO CUTTING OFF) */}
                    <Box gridColumn={{ base: "span 1", xl: "span 7" }}>
                      <VStack spacing={5} align="stretch">
                        {/* CARD 3: VITAL SIGNS CHECKED */}
                        <Card bg="white" shadow="xs" border="1px" borderColor="gray.200" borderRadius="lg">
                          <CardHeader pb={2} pt={4} px={5} borderBottom="1px solid" borderColor="gray.100">
                            <Flex justify="space-between" align="center">
                              <HStack spacing={2}>
                                <Heart size={18} color="#e11d48" />
                                <Heading size="xs" color="gray.700" textTransform="uppercase" letterSpacing="0.5px">
                                  3. Vital Signs Checked During Round
                                </Heading>
                              </HStack>
                              <Badge colorScheme="green" variant="subtle" fontSize="2xs" px={2} borderRadius="full">
                                Full Screen Spacious Inputs
                              </Badge>
                            </Flex>
                          </CardHeader>
                          <CardBody p={5}>
                            <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4}>
                              {/* BP Systolic */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  BP Systolic
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="120"
                                    borderRadius="md"
                                    value={formData.vital_signs.bp_systolic}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, bp_systolic: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="mmHg" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 90 - 130
                                </FormHelperText>
                              </FormControl>

                              {/* BP Diastolic */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  BP Diastolic
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="80"
                                    borderRadius="md"
                                    value={formData.vital_signs.bp_diastolic}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, bp_diastolic: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="mmHg" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 60 - 85
                                </FormHelperText>
                              </FormControl>

                              {/* Pulse Rate */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Pulse Rate
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="72"
                                    borderRadius="md"
                                    value={formData.vital_signs.pulse}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, pulse: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="bpm" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 60 - 100
                                </FormHelperText>
                              </FormControl>

                              {/* Temperature */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Temperature
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    step="0.1"
                                    placeholder="98.6"
                                    borderRadius="md"
                                    value={formData.vital_signs.temperature}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, temperature: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="°F" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 97.8 - 99.1
                                </FormHelperText>
                              </FormControl>

                              {/* SpO2 */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  SpO2 Oxygen
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="98"
                                    borderRadius="md"
                                    value={formData.vital_signs.spo2}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, spo2: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="%" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 95 - 100%
                                </FormHelperText>
                              </FormControl>

                              {/* Respiratory Rate */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Respiratory Rate
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="18"
                                    borderRadius="md"
                                    value={formData.vital_signs.respiratory_rate}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, respiratory_rate: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="/min" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 12 - 20
                                </FormHelperText>
                              </FormControl>

                              {/* Blood Glucose */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Blood Glucose
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="110"
                                    borderRadius="md"
                                    value={formData.vital_signs.blood_glucose}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, blood_glucose: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="mg/dL" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Normal: 70 - 140
                                </FormHelperText>
                              </FormControl>

                              {/* Pain Score */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Pain Score (0 - 10)
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    min="0"
                                    max="10"
                                    placeholder="0"
                                    borderRadius="md"
                                    value={formData.vital_signs.pain_score}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, pain_score: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="/10" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  0: None • 1-3: Mild • 4-7: Mod
                                </FormHelperText>
                              </FormControl>

                              {/* Body Weight */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Body Weight (kg)
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    step="0.1"
                                    placeholder="70"
                                    borderRadius="md"
                                    value={formData.vital_signs.weight_kg}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, weight_kg: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="kg" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Patient current weight
                                </FormHelperText>
                              </FormControl>

                              {/* Height */}
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Height (cm)
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    step="0.1"
                                    placeholder="170"
                                    borderRadius="md"
                                    value={formData.vital_signs.height_cm}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        vital_signs: { ...prev.vital_signs, height_cm: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="cm" fontSize="2xs" px={2} />
                                </InputGroup>
                                <FormHelperText fontSize="2xs" color="gray.500" mt={1}>
                                  Patient height in cm
                                </FormHelperText>
                              </FormControl>
                            </SimpleGrid>
                          </CardBody>
                        </Card>

                        {/* CARD 4: FLUID BALANCE / INTAKE & OUTPUT */}
                        <Card bg="white" shadow="xs" border="1px" borderColor="gray.200" borderRadius="lg">
                          <CardHeader pb={2} pt={4} px={5} borderBottom="1px solid" borderColor="gray.100">
                            <HStack spacing={2}>
                              <Droplets size={18} color="#2563eb" />
                              <Heading size="xs" color="gray.700" textTransform="uppercase" letterSpacing="0.5px">
                                4. Fluid Balance / Intake & Output (I/O)
                              </Heading>
                            </HStack>
                          </CardHeader>
                          <CardBody p={5}>
                            <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4}>
                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Oral Intake
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="e.g. 250"
                                    borderRadius="md"
                                    value={formData.intake_output.oral_intake}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        intake_output: { ...prev.intake_output, oral_intake: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="ml" fontSize="2xs" px={2} />
                                </InputGroup>
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  IV Infusion / Fluids
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="e.g. 500"
                                    borderRadius="md"
                                    value={formData.intake_output.iv_fluids}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        intake_output: { ...prev.intake_output, iv_fluids: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="ml" fontSize="2xs" px={2} />
                                </InputGroup>
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Urine Output
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="e.g. 400"
                                    borderRadius="md"
                                    value={formData.intake_output.urine_output}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        intake_output: { ...prev.intake_output, urine_output: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="ml" fontSize="2xs" px={2} />
                                </InputGroup>
                              </FormControl>

                              <FormControl>
                                <FormLabel fontSize="xs" fontWeight="semibold" color="gray.700" mb={1}>
                                  Drain / Tube Output
                                </FormLabel>
                                <InputGroup size="sm">
                                  <Input
                                    type="number"
                                    placeholder="e.g. 50"
                                    borderRadius="md"
                                    value={formData.intake_output.drain_output}
                                    onChange={(e) =>
                                      setFormData((prev) => ({
                                        ...prev,
                                        intake_output: { ...prev.intake_output, drain_output: e.target.value },
                                      }))
                                    }
                                  />
                                  <InputRightAddon children="ml" fontSize="2xs" px={2} />
                                </InputGroup>
                              </FormControl>
                            </SimpleGrid>

                            {/* Live Fluid Balance Summary Banner */}
                            <Box mt={4} p={3} bg="blue.50" borderRadius="md" border="1px solid" borderColor="blue.100">
                              <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={3} textAlign="center">
                                <Box>
                                  <Text fontSize="2xs" color="blue.600" textTransform="uppercase" fontWeight="bold">Total Fluid Intake</Text>
                                  <Text fontSize="md" fontWeight="bold" color="blue.800">
                                    {totalIntake} ml
                                  </Text>
                                </Box>
                                <Box>
                                  <Text fontSize="2xs" color="orange.600" textTransform="uppercase" fontWeight="bold">Total Fluid Output</Text>
                                  <Text fontSize="md" fontWeight="bold" color="orange.800">
                                    {totalOutput} ml
                                  </Text>
                                </Box>
                                <Box>
                                  <Text fontSize="2xs" color="gray.600" textTransform="uppercase" fontWeight="bold">Net Fluid Balance</Text>
                                  <Text
                                    fontSize="md"
                                    fontWeight="bold"
                                    color={netFluidBalance >= 0 ? "teal.700" : "purple.700"}
                                  >
                                    {netFluidBalance > 0 ? "+" : ""}
                                    {netFluidBalance} ml
                                  </Text>
                                </Box>
                              </SimpleGrid>
                            </Box>
                          </CardBody>
                        </Card>
                      </VStack>
                    </Box>
                  </SimpleGrid>
                </ModalBody>

                {/* ── FULL SCREEN FOOTER ACTION BAR ── */}
                <ModalFooter bg="white" borderTop="1px solid" borderColor="gray.200" py={3.5} px={6} shadow="md">
                  <Flex justify="space-between" align="center" w="100%">
                    <HStack spacing={2} display={{ base: "none", sm: "flex" }}>
                      <Text fontSize="xs" color="gray.500">
                        {activePatient ? (
                          <>Inpatient: <strong>{activePatient.patient_name || `${activePatient.first_name} ${activePatient.last_name}`}</strong> (Bed: {activePatient.bed_number || "Unassigned"})</>
                        ) : (
                          "Please select an admitted patient to record observations."
                        )}
                      </Text>
                    </HStack>
                    <HStack spacing={3} ml="auto">
                      <Button variant="outline" size="md" onClick={onAddClose} borderRadius="md" px={5}>
                        Cancel
                      </Button>
                      <Button
                        colorScheme="teal"
                        size="md"
                        type="submit"
                        isLoading={submitting}
                        leftIcon={<CheckCircle size={18} />}
                        borderRadius="md"
                        px={6}
                        fontWeight="bold"
                        shadow="sm"
                      >
                        {editingRoundId ? "Update Round Log" : "Save Nursing Round"}
                      </Button>
                    </HStack>
                  </Flex>
                </ModalFooter>
              </form>
            </ModalContent>
          </Modal>
        );
      })()}

      {/* ── View Details Modal ── */}
      {selectedRound && (
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="lg">
          <ModalOverlay />
          <ModalContent>
            <ModalHeader bg="teal.600" color="white" borderTopRadius="md">
              <HStack spacing={2}>
                <FileText size={20} />
                <Text fontSize="md">Nursing Shift Evaluation Sheet</Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton color="white" />
            <ModalBody py={5}>
              <VStack spacing={4} align="stretch">
                <Box bg="teal.50" p={3} borderRadius="md" border="1px" borderColor="teal.200">
                  <Flex justify="space-between" align="center">
                    <Box>
                      <Text fontWeight="bold" fontSize="md" color="teal.800">
                        {selectedRound.patient_first_name} {selectedRound.patient_last_name}
                      </Text>
                      <Text fontSize="xs" color="gray.600">
                        UMR: {selectedRound.umr_no || "N/A"} • Bed:{" "}
                        {selectedRound.bed_number ? `Bed ${selectedRound.bed_number}` : "Unassigned"}{" "}
                        • {selectedRound.ward_name || ""}
                      </Text>
                    </Box>
                    <VStack align="flex-end" spacing={1}>
                      {getShiftBadge(selectedRound.shift)}
                      {getConditionBadge(selectedRound.patient_condition)}
                    </VStack>
                  </Flex>
                  <Divider my={2} borderColor="teal.200" />
                  <HStack justify="space-between" fontSize="xs" color="gray.600">
                    <Text>
                      Date:{" "}
                      {new Date(
                        selectedRound.note_date || selectedRound.created_at
                      ).toLocaleString()}
                    </Text>
                    <Text>Recorded By: {selectedRound.nurse_name || "Staff Nurse"}</Text>
                  </HStack>
                </Box>

                {/* Vitals Summary */}
                {selectedRound.vital_signs && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={2}>
                      VITAL SIGNS
                    </Text>
                    {(() => {
                      let v = {};
                      try {
                        v =
                          typeof selectedRound.vital_signs === "string"
                            ? JSON.parse(selectedRound.vital_signs)
                            : selectedRound.vital_signs;
                      } catch (e) {}
                      return (
                        <SimpleGrid columns={{ base: 2, sm: 4, md: 7 }} spacing={2}>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              BP
                            </Text>
                            <Text fontWeight="bold" fontSize="sm">
                              {v.bp_systolic && v.bp_diastolic
                                ? `${v.bp_systolic}/${v.bp_diastolic}`
                                : "—"}
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              PULSE
                            </Text>
                            <Text fontWeight="bold" fontSize="sm" color="red.500">
                              {v.pulse || v.heart_rate || "—"} bpm
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              TEMP
                            </Text>
                            <Text fontWeight="bold" fontSize="sm">
                              {v.temperature ? `${v.temperature}°F` : "—"}
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              SPO2
                            </Text>
                            <Text fontWeight="bold" fontSize="sm" color="blue.500">
                              {v.spo2 ? `${v.spo2}%` : "—"}
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              GLUCOSE
                            </Text>
                            <Text fontWeight="bold" fontSize="sm" color="purple.600">
                              {v.blood_glucose ? `${v.blood_glucose} mg/dL` : "—"}
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              WEIGHT
                            </Text>
                            <Text fontWeight="bold" fontSize="sm" color="teal.600">
                              {v.weight_kg || v.weight ? `${v.weight_kg || v.weight} kg` : "—"}
                            </Text>
                          </Box>
                          <Box p={2} bg="gray.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="gray.500">
                              HEIGHT
                            </Text>
                            <Text fontWeight="bold" fontSize="sm" color="teal.600">
                              {v.height_cm || v.height ? `${v.height_cm || v.height} cm` : "—"}
                            </Text>
                          </Box>
                        </SimpleGrid>
                      );
                    })()}
                  </Box>
                )}

                {/* Intake Output */}
                {selectedRound.intake_output && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={2}>
                      INTAKE & OUTPUT BALANCE
                    </Text>
                    {(() => {
                      let io = {};
                      try {
                        io =
                          typeof selectedRound.intake_output === "string"
                            ? JSON.parse(selectedRound.intake_output)
                            : selectedRound.intake_output;
                      } catch (e) {}
                      return (
                        <SimpleGrid columns={4} spacing={2}>
                          <Box p={2} bg="blue.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="blue.700">
                              Oral Intake
                            </Text>
                            <Text fontWeight="bold" fontSize="xs">
                              {io.oral_intake ? `${io.oral_intake} ml` : "0 ml"}
                            </Text>
                          </Box>
                          <Box p={2} bg="blue.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="blue.700">
                              IV Fluids
                            </Text>
                            <Text fontWeight="bold" fontSize="xs">
                              {io.iv_fluids ? `${io.iv_fluids} ml` : "0 ml"}
                            </Text>
                          </Box>
                          <Box p={2} bg="orange.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="orange.700">
                              Urine Output
                            </Text>
                            <Text fontWeight="bold" fontSize="xs">
                              {io.urine_output ? `${io.urine_output} ml` : "0 ml"}
                            </Text>
                          </Box>
                          <Box p={2} bg="orange.50" borderRadius="md" textAlign="center">
                            <Text fontSize="2xs" color="orange.700">
                              Drain Output
                            </Text>
                            <Text fontWeight="bold" fontSize="xs">
                              {io.drain_output ? `${io.drain_output} ml` : "0 ml"}
                            </Text>
                          </Box>
                        </SimpleGrid>
                      );
                    })()}
                  </Box>
                )}

                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={1}>
                    CLINICAL OBSERVATIONS
                  </Text>
                  <Text fontSize="sm" bg="gray.50" p={3} borderRadius="md" color="gray.800">
                    {selectedRound.observations || "No observations entered."}
                  </Text>
                </Box>

                {selectedRound.interventions && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={1}>
                      NURSING INTERVENTIONS
                    </Text>
                    <Text fontSize="sm" bg="gray.50" p={3} borderRadius="md" color="gray.800">
                      {selectedRound.interventions}
                    </Text>
                  </Box>
                )}

                {selectedRound.remarks && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.600" mb={1}>
                      HANDOVER REMARKS
                    </Text>
                    <Text fontSize="sm" bg="yellow.50" p={2} borderRadius="md" color="gray.800">
                      {selectedRound.remarks}
                    </Text>
                  </Box>
                )}
              </VStack>
            </ModalBody>
            <ModalFooter bg="gray.50" borderBottomRadius="md">
              <Button colorScheme="teal" onClick={onViewClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Box>
  );
};

export default IPDNursingRounds;
