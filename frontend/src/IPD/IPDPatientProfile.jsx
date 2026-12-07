import React, { useState, useEffect, useCallback } from "react";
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
  Avatar,
  Icon,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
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
  Textarea,
  Divider,
  Card,
  CardBody,
  CardHeader,
  Tag,
  TagLabel,
  InputGroup,
  InputRightAddon,
  Tooltip,
  ButtonGroup,
} from "@chakra-ui/react";
import {
  FaUserInjured,
  FaBed,
  FaStethoscope,
  FaHeartbeat,
  FaExchangeAlt,
  FaArrowLeft,
  FaPlus,
  FaCheckCircle,
  FaNotesMedical,
  FaCalendarAlt,
  FaClock,
  FaUserMd,
  FaSyncAlt,
  FaEye,
  FaChartLine,
  FaTable,
} from "react-icons/fa";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import {
  Activity,
  Heart,
  Thermometer,
  Droplets,
  Wind,
  CheckCircle,
  FileText,
  Clock,
  User,
  ArrowRight,
} from "lucide-react";
import { useParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDPatientProfile = () => {
  const { admission_id } = useParams();
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);
  const [activeTab, setActiveTab] = useState(0);

  // ── MODAL STATES ──
  // 1. Record Vitals Modal
  const {
    isOpen: isVitalsOpen,
    onOpen: onVitalsOpen,
    onClose: onVitalsClose,
  } = useDisclosure();
  const [vitalsForm, setVitalsForm] = useState({
    temperature: "",
    blood_pressure_systolic: "",
    blood_pressure_diastolic: "",
    pulse_rate: "",
    respiratory_rate: "",
    spo2: "",
    blood_glucose: "",
    pain_score: 0,
    height_cm: "",
    weight_kg: "",
    notes: "",
  });
  const [savingVitals, setSavingVitals] = useState(false);
  const [vitalsViewMode, setVitalsViewMode] = useState("table"); // 'table' | 'graph'

  // 2. Add Nursing Note Modal
  const {
    isOpen: isNursingOpen,
    onOpen: onNursingOpen,
    onClose: onNursingClose,
  } = useDisclosure();
  const [nursingForm, setNursingForm] = useState({
    shift: "Morning",
    patient_condition: "Stable",
    note_date: new Date().toISOString().slice(0, 16),
    observations: "",
    interventions: "",
    remarks: "",
    bp_systolic: "",
    bp_diastolic: "",
    pulse: "",
    temperature: "",
    spo2: "",
    oral_intake: "",
    iv_fluids: "",
    urine_output: "",
  });
  const [savingNursing, setSavingNursing] = useState(false);

  // 3. Add Doctor Note Modal
  const {
    isOpen: isDoctorOpen,
    onOpen: onDoctorOpen,
    onClose: onDoctorClose,
  } = useDisclosure();
  const [doctorForm, setDoctorForm] = useState({
    subjective: "",
    objective: "",
    assessment: "",
    plan: "",
    treatment_modifications: "",
    patient_progress_status: "Stable",
  });
  const [savingDoctor, setSavingDoctor] = useState(false);

  // 4. Bed Transfer Modal
  const {
    isOpen: isTransferOpen,
    onOpen: onTransferOpen,
    onClose: onTransferClose,
  } = useDisclosure();
  const [availableBeds, setAvailableBeds] = useState([]);
  const [transferForm, setTransferForm] = useState({
    new_bed_id: "",
    transfer_reason: "",
    notes: "",
  });
  const [savingTransfer, setSavingTransfer] = useState(false);

  // ── FETCH PATIENT ADMISSION DATA ──
  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get(
        `${BaseUrl}/ipd/patient/${admission_id}?hospital_id=${hospitalId}`
      );
      if (res.data?.success && res.data?.data) {
        setProfileData(res.data.data);
      } else {
        toast({
          title: "Inpatient Record Not Found",
          description: "Could not find admission record for this patient.",
          status: "error",
        });
      }
    } catch (error) {
      console.error("Error fetching patient clinical chart:", error);
      toast({
        title: "Failed to Load Inpatient Chart",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [admission_id, hospitalId, toast]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Load available beds for transfer modal
  const fetchAvailableBeds = async () => {
    try {
      const res = await axios.get(
        `${BaseUrl}/ipd/bed-chart?hospital_id=${hospitalId}&status=Available`
      );
      if (res.data?.success && res.data?.data?.beds) {
        setAvailableBeds(res.data.data.beds);
      }
    } catch (error) {
      console.error("Error loading available beds:", error);
    }
  };

  // ── SAVE NEW VITALS ──
  const handleSaveVitals = async (e) => {
    e.preventDefault();
    if (!profileData?.admission) return;
    try {
      setSavingVitals(true);
      const payload = {
        admission_id: profileData.admission.admission_id,
        patient_id: profileData.admission.patient_id,
        hospital_id: hospitalId,
        ...vitalsForm,
        recorded_by: user?.employee_id || user?.id || 1,
        recorded_at: new Date().toISOString(),
      };
      const res = await axios.post(`${BaseUrl}/ipd/vitals`, payload);
      if (res.data?.success) {
        toast({ title: "Vitals Recorded", description: "Patient vitals logged successfully.", status: "success" });
        onVitalsClose();
        setVitalsForm({
          temperature: "",
          blood_pressure_systolic: "",
          blood_pressure_diastolic: "",
          pulse_rate: "",
          respiratory_rate: "",
          spo2: "",
          blood_glucose: "",
          pain_score: 0,
          height_cm: "",
          weight_kg: "",
          notes: "",
        });
        fetchProfile();
      }
    } catch (error) {
      toast({ title: "Failed to record vitals", description: error.response?.data?.message || error.message, status: "error" });
    } finally {
      setSavingVitals(false);
    }
  };

  // ── SAVE NEW NURSING ROUND / NOTE ──
  const handleSaveNursingNote = async (e) => {
    e.preventDefault();
    if (!profileData?.admission) return;
    try {
      setSavingNursing(true);
      const payload = {
        admission_id: profileData.admission.admission_id,
        patient_id: profileData.admission.patient_id,
        hospital_id: hospitalId,
        shift: nursingForm.shift,
        patient_condition: nursingForm.patient_condition,
        note_date: nursingForm.note_date,
        observations: nursingForm.observations,
        interventions: nursingForm.interventions,
        remarks: nursingForm.remarks,
        vital_signs: {
          bp_systolic: nursingForm.bp_systolic,
          bp_diastolic: nursingForm.bp_diastolic,
          pulse: nursingForm.pulse,
          temperature: nursingForm.temperature,
          spo2: nursingForm.spo2,
        },
        intake_output: {
          oral_intake: nursingForm.oral_intake,
          iv_fluids: nursingForm.iv_fluids,
          urine_output: nursingForm.urine_output,
        },
        created_by: user?.employee_id || user?.id || 1,
      };
      const res = await axios.post(`${BaseUrl}/ipd/nursing-rounds`, payload);
      if (res.data?.success) {
        toast({ title: "Nursing Note Recorded", description: "Shift round note saved.", status: "success" });
        onNursingClose();
        setNursingForm({
          shift: "Morning",
          patient_condition: "Stable",
          note_date: new Date().toISOString().slice(0, 16),
          observations: "",
          interventions: "",
          remarks: "",
          bp_systolic: "",
          bp_diastolic: "",
          pulse: "",
          temperature: "",
          spo2: "",
          oral_intake: "",
          iv_fluids: "",
          urine_output: "",
        });
        fetchProfile();
      }
    } catch (error) {
      toast({ title: "Failed to save nursing note", description: error.response?.data?.message || error.message, status: "error" });
    } finally {
      setSavingNursing(false);
    }
  };

  // ── SAVE NEW DOCTOR NOTE ──
  const handleSaveDoctorNote = async (e) => {
    e.preventDefault();
    if (!profileData?.admission) return;
    try {
      setSavingDoctor(true);
      const payload = {
        admission_id: profileData.admission.admission_id,
        patient_id: profileData.admission.patient_id,
        hospital_id: hospitalId,
        subjective: doctorForm.subjective,
        objective: doctorForm.objective,
        assessment: doctorForm.assessment,
        plan: doctorForm.plan,
        treatment_modifications: doctorForm.treatment_modifications,
        progress_notes: `${doctorForm.assessment}\nPlan: ${doctorForm.plan}`,
        doctor_id: user?.employee_id || profileData.admission.doctor_id || 1,
      };
      const res = await axios.post(`${BaseUrl}/ipd/doctor-round`, payload);
      if (res.data?.success) {
        toast({ title: "Doctor Note Recorded", description: "Progress note saved successfully.", status: "success" });
        onDoctorClose();
        setDoctorForm({
          subjective: "",
          objective: "",
          assessment: "",
          plan: "",
          treatment_modifications: "",
          patient_progress_status: "Stable",
        });
        fetchProfile();
      }
    } catch (error) {
      toast({ title: "Failed to save doctor note", description: error.response?.data?.message || error.message, status: "error" });
    } finally {
      setSavingDoctor(false);
    }
  };

  // ── SAVE BED TRANSFER ──
  const handleSaveBedTransfer = async (e) => {
    e.preventDefault();
    if (!profileData?.admission || !transferForm.new_bed_id) return;
    try {
      setSavingTransfer(true);
      const res = await axios.post(`${BaseUrl}/ipd/transfer-bed`, {
        admission_id: profileData.admission.admission_id,
        new_bed_id: transferForm.new_bed_id,
        transfer_reason: transferForm.transfer_reason,
        notes: transferForm.notes,
        requested_by: user?.employee_id || user?.id || 1,
        hospital_id: hospitalId,
      });
      if (res.data?.success) {
        toast({ title: "Bed Transferred", description: "Patient has been moved to the new bed.", status: "success" });
        onTransferClose();
        setTransferForm({ new_bed_id: "", transfer_reason: "", notes: "" });
        fetchProfile();
      }
    } catch (error) {
      toast({ title: "Transfer Failed", description: error.response?.data?.message || error.message, status: "error" });
    } finally {
      setSavingTransfer(false);
    }
  };

  if (loading) {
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
            sx={{
              "@keyframes spin": { to: { transform: "rotate(360deg)" } },
            }}
          />
          <Text fontSize="12px" color="#7f8c9b">
            Loading Inpatient Clinical Chart…
          </Text>
        </VStack>
      </Flex>
    );
  }

  if (!profileData?.admission) {
    return (
      <Box p="30px" textAlign="center">
        <Heading size="md" color="#2c3e50" mb="10px">
          Admission Record Not Found
        </Heading>
        <Text fontSize="12.5px" color="#7f8c9b" mb="18px">
          The requested inpatient admission record does not exist or has been removed.
        </Text>
        <Button as={Link} to="/ipd/patients" bg="#1a73e8" color="white" _hover={{ bg: "#1557b0" }} size="sm" h="32px">
          Return to Admitted Patients
        </Button>
      </Box>
    );
  }

  const {
    admission,
    vitals = [],
    nursing_notes = [],
    doctor_rounds = [],
    bed_transfers = [],
  } = profileData;

  // Derive latest vitals (from ipd_vitals or nursing_notes)
  const latestVital = vitals.length > 0 ? vitals[0] : null;

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#f8f9fb" minH="calc(100vh - 70px)">
      {/* ── 1. TOP NAV & BREADCRUMB ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="14px"
        borderBottom="1px solid #e8ecf1"
        flexWrap="wrap"
        gap="10px"
      >
        <HStack spacing="10px">
          <Button
            as={Link}
            to="/ipd/patients"
            size="sm"
            h="32px"
            px="12px"
            variant="outline"
            leftIcon={<FaArrowLeft fontSize="10px" />}
            borderColor="#e8ecf1"
            bg="white"
            color="#2c3e50"
            borderRadius="6px"
            fontSize="12px"
            _hover={{ bg: "#f8f9fb" }}
          >
            Admitted Patients
          </Button>
          <Text fontSize="12px" color="#cbd5e1">/</Text>
          <Text fontSize="13px" fontWeight="600" color="#2c3e50">
            Inpatient Clinical Chart
          </Text>
          <Flex
            bg="#e8f0fe"
            borderRadius="6px"
            px="8px"
            py="2px"
            align="center"
            h="20px"
          >
            <Text fontSize="11px" fontWeight="600" color="#1a73e8">
              {admission.admission_number}
            </Text>
          </Flex>
        </HStack>

        <HStack spacing="8px" flexWrap="wrap">
          <Button
            size="sm"
            h="32px"
            px="12px"
            fontSize="12px"
            leftIcon={<Heart size={13} color="#e11d48" />}
            bg="white"
            border="1px solid #e8ecf1"
            color="#2c3e50"
            borderRadius="6px"
            _hover={{ bg: "#f8f9fb" }}
            onClick={onVitalsOpen}
          >
            Record Vitals
          </Button>

          <Button
            size="sm"
            h="32px"
            px="12px"
            fontSize="12px"
            leftIcon={<FaNotesMedical color="#0d9488" />}
            bg="white"
            border="1px solid #e8ecf1"
            color="#2c3e50"
            borderRadius="6px"
            _hover={{ bg: "#f8f9fb" }}
            onClick={onNursingOpen}
          >
            Add Nursing Note
          </Button>

          <Button
            size="sm"
            h="32px"
            px="12px"
            fontSize="12px"
            leftIcon={<FaUserMd color="#2563eb" />}
            bg="white"
            border="1px solid #e8ecf1"
            color="#2c3e50"
            borderRadius="6px"
            _hover={{ bg: "#f8f9fb" }}
            onClick={onDoctorOpen}
          >
            Add Doctor Note
          </Button>

          <Button
            size="sm"
            h="32px"
            px="12px"
            fontSize="12px"
            fontWeight="500"
            leftIcon={<FaExchangeAlt fontSize="10px" />}
            bg="#1a73e8"
            color="white"
            _hover={{ bg: "#1557b0" }}
            borderRadius="6px"
            onClick={() => {
              fetchAvailableBeds();
              onTransferOpen();
            }}
          >
            Transfer Bed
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
            onClick={fetchProfile}
            aria-label="Refresh"
            title="Refresh Inpatient Chart"
            borderRadius="6px"
          />
        </HStack>
      </Flex>

      {/* ── 2. INPATIENT ADMISSION SUMMARY BANNER ── */}
      <Box
        bg="white"
        borderRadius="8px"
        border="1px solid #e8ecf1"
        p={{ base: "16px", md: "20px" }}
        shadow="xs"
        mb="20px"
      >
        <Flex
          direction={{ base: "column", lg: "row" }}
          justify="space-between"
          align={{ base: "flex-start", lg: "center" }}
          gap="16px"
        >
          <HStack spacing="16px" align="center">
            <Avatar
              size="lg"
              name={`${admission.first_name} ${admission.last_name}`}
              bg="teal.600"
              color="white"
              fontWeight="bold"
            />
            <Box>
              <HStack spacing="8px" flexWrap="wrap">
                <Heading size="md" color="#1e293b">
                  {admission.first_name} {admission.last_name}
                </Heading>
                <Badge colorScheme="purple" fontSize="11px" borderRadius="full" px="8px">
                  UMR: {admission.umr_no || "N/A"}
                </Badge>
                <Badge
                  colorScheme={admission.status === "admitted" ? "green" : "gray"}
                  fontSize="11px"
                  borderRadius="full"
                  px="8px"
                >
                  {admission.status === "admitted" ? "Active Inpatient" : "Discharged"}
                </Badge>
              </HStack>

              <HStack spacing="14px" color="#64748b" fontSize="12.5px" mt="4px" flexWrap="wrap">
                <Text>
                  <strong>Gender:</strong> {admission.gender || "N/A"}
                </Text>
                <Text>•</Text>
                <Text>
                  <strong>Age:</strong> {admission.age ? `${admission.age} yrs` : "N/A"}
                </Text>
                {admission.blood_group && (
                  <>
                    <Text>•</Text>
                    <Text>
                      <strong>Blood Group:</strong> {admission.blood_group}
                    </Text>
                  </>
                )}
                <Text>•</Text>
                <Text>
                  <strong>Attending Doctor:</strong> Dr. {admission.doctor_name || "Assigned Physician"} (
                  {admission.doctor_specialization || admission.department_name || "General"})
                </Text>
              </HStack>
            </Box>
          </HStack>

          {/* Bed & Admission Meta Pill */}
          <HStack spacing="12px" flexWrap="wrap">
            <Box p="10px 14px" bg="#f1f5f9" borderRadius="10px" textAlign="center" minW="130px">
              <Text fontSize="10px" color="#64748b" fontWeight="700" textTransform="uppercase">
                Current Bed
              </Text>
              <Text fontSize="14px" fontWeight="700" color="#0f766e">
                {admission.bed_number || "Unassigned"}
              </Text>
              <Text fontSize="11px" color="#64748b">
                {admission.ward_name || "General Ward"}
              </Text>
            </Box>

            <Box p="10px 14px" bg="#f1f5f9" borderRadius="10px" textAlign="center" minW="130px">
              <Text fontSize="10px" color="#64748b" fontWeight="700" textTransform="uppercase">
                Admission Date
              </Text>
              <Text fontSize="13px" fontWeight="700" color="#1e293b">
                {admission.admission_time
                  ? new Date(admission.admission_time).toLocaleDateString()
                  : "N/A"}
              </Text>
              <Text fontSize="11px" color="#64748b">
                Stay: {admission.length_of_stay_days || "0"} Days
              </Text>
            </Box>
          </HStack>
        </Flex>
      </Box>

      {/* ── 3. LATEST VITALS QUICK KPI STRIP ── */}
      <SimpleGrid columns={{ base: 2, sm: 3, md: 4, lg: 8 }} spacing="12px" mb="20px">
        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Blood Pressure</Text>
          <Heading size="sm" color="#2c3e50" mt="2px">
            {latestVital?.blood_pressure_systolic && latestVital?.blood_pressure_diastolic
              ? `${latestVital.blood_pressure_systolic}/${latestVital.blood_pressure_diastolic}`
              : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Target: 120/80 mmHg</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Pulse Rate</Text>
          <Heading size="sm" color="#e11d48" mt="2px">
            {latestVital?.pulse_rate ? `${latestVital.pulse_rate} bpm` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Normal: 60 - 100 bpm</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Temperature</Text>
          <Heading size="sm" color="#d97706" mt="2px">
            {latestVital?.temperature ? `${latestVital.temperature} °F` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Normal: 98.6 °F</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">SpO2 Oxygen</Text>
          <Heading size="sm" color="#1a73e8" mt="2px">
            {latestVital?.spo2 ? `${latestVital.spo2} %` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Target: &gt;95%</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Respiratory Rate</Text>
          <Heading size="sm" color="#0f766e" mt="2px">
            {latestVital?.respiratory_rate ? `${latestVital.respiratory_rate} /min` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Normal: 12 - 20 /min</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Blood Glucose</Text>
          <Heading size="sm" color="#7c3aed" mt="2px">
            {latestVital?.blood_glucose ? `${latestVital.blood_glucose} mg/dL` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">Random Blood Sugar</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Pain Score</Text>
          <Heading size="sm" color="#dc2626" mt="2px">
            {latestVital?.pain_score !== undefined && latestVital?.pain_score !== null ? `${latestVital.pain_score}/10` : "—"}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">0: None • 1-10 Scale</Text>
        </Box>

        <Box bg="white" p="12px" borderRadius="8px" border="1px solid #e8ecf1">
          <Text fontSize="10.5px" color="#7f8c9b" fontWeight="600" textTransform="uppercase">Weight / Height</Text>
          <Heading size="sm" color="#0284c7" mt="2px">
            {latestVital?.weight_kg || latestVital?.weight ? `${latestVital.weight_kg || latestVital.weight} kg` : "—"}
            {(latestVital?.height_cm || latestVital?.height) ? ` • ${latestVital.height_cm || latestVital.height} cm` : ""}
          </Heading>
          <Text fontSize="10.5px" color="#7f8c9b">
            {(latestVital?.weight_kg || latestVital?.weight) && (latestVital?.height_cm || latestVital?.height)
              ? `BMI: ${(parseFloat(latestVital.weight_kg || latestVital.weight) / Math.pow(parseFloat(latestVital.height_cm || latestVital.height) / 100, 2)).toFixed(1)} kg/m²`
              : "Body Mass Index"}
          </Text>
        </Box>
      </SimpleGrid>

      {/* ── 4. THE 4 CORE CLINICAL TABS ── */}
      <Box bg="white" borderRadius="8px" border="1px solid #e8ecf1" overflow="hidden">
        <Tabs
          isLazy
          variant="enclosed"
          colorScheme="blue"
          index={activeTab}
          onChange={(idx) => setActiveTab(idx)}
        >
          <TabList bg="#fafbfc" px="16px" pt="10px" borderBottom="1px solid #e8ecf1">
            <Tab fontWeight="700" fontSize="13px" py="10px">
              <HStack spacing="6px">
                <Icon as={FaHeartbeat} color="#e11d48" />
                <Text>Vital Signs History ({vitals.length})</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="13px" py="10px">
              <HStack spacing="6px">
                <Icon as={FaNotesMedical} color="#0d9488" />
                <Text>Nursing Notes & Rounds ({nursing_notes.length})</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="13px" py="10px">
              <HStack spacing="6px">
                <Icon as={FaStethoscope} color="#2563eb" />
                <Text>Doctor Progress Notes ({doctor_rounds.length})</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="13px" py="10px">
              <HStack spacing="6px">
                <Icon as={FaBed} color="#d97706" />
                <Text>Bed Transfers & Movements ({bed_transfers.length})</Text>
              </HStack>
            </Tab>
          </TabList>

          <TabPanels p={{ base: "14px", md: "20px" }}>
            {/* ══════════════════════════════════════════════════
                TAB 1: COMPLETE VITAL SIGNS HISTORY
            ══════════════════════════════════════════════════ */}
            <TabPanel p="0">
              <Flex justify="space-between" align="center" mb="14px" wrap="wrap" gap={3}>
                <Box>
                  <Heading size="sm" color="#1e293b">
                    Admission Vital Signs Timeline
                  </Heading>
                  <Text fontSize="12px" color="#64748b">
                    Chronological record of vitals taken during this admission. Synchronized in real-time with OPD vitals and health graphs.
                  </Text>
                </Box>
                <HStack spacing={2} wrap="wrap">
                  {vitals.length > 0 && (
                    <ButtonGroup size="sm" isAttached variant="outline">
                      <Button
                        colorScheme={vitalsViewMode === "table" ? "teal" : "gray"}
                        variant={vitalsViewMode === "table" ? "solid" : "outline"}
                        leftIcon={<FaTable />}
                        onClick={() => setVitalsViewMode("table")}
                      >
                        Table
                      </Button>
                      <Button
                        colorScheme={vitalsViewMode === "graph" ? "teal" : "gray"}
                        variant={vitalsViewMode === "graph" ? "solid" : "outline"}
                        leftIcon={<FaChartLine />}
                        onClick={() => setVitalsViewMode("graph")}
                      >
                        Graphs
                      </Button>
                    </ButtonGroup>
                  )}

                  <Button
                    size="sm"
                    leftIcon={<FaChartLine />}
                    colorScheme="purple"
                    variant="outline"
                    onClick={() =>
                      navigate(
                        `/patient-monitoring?patient_id=${admission.patient_id}`,
                        {
                          state: {
                            patient: {
                              patient_id: admission.patient_id,
                              first_name: admission.first_name,
                              last_name: admission.last_name,
                              uhid: admission.uhid,
                              age: admission.age,
                              gender: admission.gender,
                            },
                          },
                        }
                      )
                    }
                  >
                    Monitoring Dashboard
                  </Button>

                  <Button
                    size="sm"
                    leftIcon={<FaPlus />}
                    colorScheme="teal"
                    onClick={onVitalsOpen}
                  >
                    Record Vitals
                  </Button>
                </HStack>
              </Flex>

              {vitals.length > 0 ? (
                vitalsViewMode === "table" ? (
                  <Box overflowX="auto" border="1px solid #e2e8f0" borderRadius="8px">
                    <Table size="sm" variant="simple">
                      <Thead bg="#f8fafc">
                        <Tr>
                          <Th fontSize="11px">Recorded Date & Time</Th>
                          <Th fontSize="11px">BP (mmHg)</Th>
                          <Th fontSize="11px">Pulse (bpm)</Th>
                          <Th fontSize="11px">Temp (°F)</Th>
                          <Th fontSize="11px">SpO2 (%)</Th>
                          <Th fontSize="11px">Resp (/min)</Th>
                          <Th fontSize="11px">Glucose (mg/dL)</Th>
                          <Th fontSize="11px">Pain (0-10)</Th>
                          <Th fontSize="11px">Weight (kg)</Th>
                          <Th fontSize="11px">Height (cm)</Th>
                          <Th fontSize="11px">BMI</Th>
                          <Th fontSize="11px">Recorded By</Th>
                          <Th fontSize="11px">Clinical Notes</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {vitals.map((v, i) => {
                          const vWeight = parseFloat(v.weight_kg || v.weight);
                          const vHeight = parseFloat(v.height_cm || v.height);
                          const vBmi = (vWeight > 0 && vHeight > 0) ? (vWeight / Math.pow(vHeight / 100, 2)).toFixed(1) : "—";
                          return (
                            <Tr key={v.vital_id || i} _hover={{ bg: "#f8fafc" }}>
                              <Td fontSize="12px" fontWeight="600" color="#1e293b">
                                {new Date(v.recorded_at || v.created_at).toLocaleString()}
                              </Td>
                              <Td fontSize="12px" fontWeight="600" color="#0f172a">
                                {v.blood_pressure_systolic && v.blood_pressure_diastolic
                                  ? `${v.blood_pressure_systolic}/${v.blood_pressure_diastolic}`
                                  : "—"}
                              </Td>
                              <Td fontSize="12px" fontWeight="600" color="#e11d48">
                                {v.pulse_rate || "—"}
                              </Td>
                              <Td fontSize="12px" fontWeight="600" color="#d97706">
                                {v.temperature ? `${v.temperature}°F` : "—"}
                              </Td>
                              <Td fontSize="12px" fontWeight="600" color="#2563eb">
                                {v.spo2 ? `${v.spo2}%` : "—"}
                              </Td>
                              <Td fontSize="12px" color="#475569">
                                {v.respiratory_rate || "—"}
                              </Td>
                              <Td fontSize="12px" color="#7c3aed" fontWeight="600">
                                {v.blood_glucose || "—"}
                              </Td>
                              <Td fontSize="12px">
                                {v.pain_score !== null && v.pain_score !== undefined ? (
                                  <Badge
                                    colorScheme={
                                      v.pain_score > 6 ? "red" : v.pain_score > 3 ? "orange" : "green"
                                    }
                                    fontSize="10px"
                                  >
                                    {v.pain_score}/10
                                  </Badge>
                                ) : (
                                  "—"
                                )}
                              </Td>
                              <Td fontSize="12px" fontWeight="600" color="#0284c7">
                                {v.weight_kg || v.weight ? `${v.weight_kg || v.weight} kg` : "—"}
                              </Td>
                              <Td fontSize="12px" color="#475569">
                                {v.height_cm || v.height ? `${v.height_cm || v.height} cm` : "—"}
                              </Td>
                              <Td fontSize="12px">
                                {vBmi !== "—" ? (
                                  <Badge colorScheme={parseFloat(vBmi) < 18.5 ? "blue" : parseFloat(vBmi) < 25 ? "green" : "orange"} fontSize="10px">
                                    {vBmi}
                                  </Badge>
                                ) : "—"}
                              </Td>
                              <Td fontSize="12px" color="#64748b">
                                {v.recorded_by_name || "Staff Nurse"}
                              </Td>
                              <Td fontSize="12px" color="#475569" maxW="200px" isTruncated>
                                {v.notes || "—"}
                              </Td>
                            </Tr>
                          );
                        })}
                      </Tbody>
                    </Table>
                  </Box>
                ) : (
                  // Graph Trends View
                  (() => {
                    const chartData = [...vitals].reverse().map((v) => {
                      const dt = new Date(v.recorded_at || v.created_at);
                      return {
                        timeLabel:
                          dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) +
                          " " +
                          dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }),
                        systolic: parseFloat(v.blood_pressure_systolic) || null,
                        diastolic: parseFloat(v.blood_pressure_diastolic) || null,
                        pulse: parseFloat(v.pulse_rate) || null,
                        temp: parseFloat(v.temperature) || null,
                        spo2: parseFloat(v.spo2) || null,
                        resp: parseFloat(v.respiratory_rate) || null,
                        glucose: parseFloat(v.blood_glucose) || null,
                      };
                    });

                    return (
                      <VStack align="stretch" spacing={4}>
                        <Alert status="info" size="sm" borderRadius="8px" bg="blue.50" border="1px solid" borderColor="blue.200">
                          <Text fontSize="12px" color="blue.800">
                            📊 <b>Live Vitals Graphs:</b> All inpatient vitals are saved into the central OPD vitals repository and dynamically rendered below.
                          </Text>
                        </Alert>

                        <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                          {/* Blood Pressure Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <Flex justify="space-between" align="center">
                                <HStack spacing={2}>
                                  <Box w="8px" h="8px" borderRadius="full" bg="#2563eb" />
                                  <Text fontSize="12px" fontWeight="700" color="#1e293b">Blood Pressure (mmHg)</Text>
                                </HStack>
                                <HStack spacing={3} fontSize="11px">
                                  <HStack spacing={1}><Box w="6px" h="2px" bg="#2563eb" /><Text color="#64748b">Systolic</Text></HStack>
                                  <HStack spacing={1}><Box w="6px" h="2px" bg="#93c5fd" /><Text color="#64748b">Diastolic</Text></HStack>
                                </HStack>
                              </Flex>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <Area type="monotone" dataKey="systolic" name="Systolic" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} />
                                    <Area type="monotone" dataKey="diastolic" name="Diastolic" stroke="#93c5fd" fill="#eff6ff" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>

                          {/* Pulse / Heart Rate Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full" bg="#e11d48" />
                                <Text fontSize="12px" fontWeight="700" color="#1e293b">Pulse / Heart Rate (bpm)</Text>
                                <Text fontSize="10px" color="#94a3b8">(Ref: 60 - 100 bpm)</Text>
                              </HStack>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <ReferenceLine y={100} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <ReferenceLine y={60} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <Area type="monotone" dataKey="pulse" name="Heart Rate (bpm)" stroke="#e11d48" fill="#ffe4e6" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>

                          {/* Body Temperature Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full" bg="#d97706" />
                                <Text fontSize="12px" fontWeight="700" color="#1e293b">Body Temperature (°F)</Text>
                                <Text fontSize="10px" color="#94a3b8">(Ref: 97.5 - 99.0°F)</Text>
                              </HStack>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <ReferenceLine y={99.0} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <ReferenceLine y={97.5} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <Area type="monotone" dataKey="temp" name="Temperature (°F)" stroke="#d97706" fill="#fef3c7" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>

                          {/* Oxygen Saturation SpO2 Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full" bg="#0d9488" />
                                <Text fontSize="12px" fontWeight="700" color="#1e293b">Oxygen Saturation SpO2 (%)</Text>
                                <Text fontSize="10px" color="#94a3b8">(Ref: 95 - 100%)</Text>
                              </HStack>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={[85, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <ReferenceLine y={95} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <Area type="monotone" dataKey="spo2" name="SpO2 (%)" stroke="#0d9488" fill="#ccfbf1" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>

                          {/* Blood Glucose Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full" bg="#7c3aed" />
                                <Text fontSize="12px" fontWeight="700" color="#1e293b">Blood Glucose (mg/dL)</Text>
                                <Text fontSize="10px" color="#94a3b8">(Ref: 70 - 140 mg/dL)</Text>
                              </HStack>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <ReferenceLine y={140} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <ReferenceLine y={70} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <Area type="monotone" dataKey="glucose" name="Glucose (mg/dL)" stroke="#7c3aed" fill="#ede9fe" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>

                          {/* Respiratory Rate Chart */}
                          <Card variant="outline" borderRadius="8px">
                            <CardHeader py={2.5} px={4} bg="gray.50" borderBottom="1px solid #e2e8f0">
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full" bg="#475569" />
                                <Text fontSize="12px" fontWeight="700" color="#1e293b">Respiratory Rate (/min)</Text>
                                <Text fontSize="10px" color="#94a3b8">(Ref: 12 - 20 /min)</Text>
                              </HStack>
                            </CardHeader>
                            <CardBody p={3}>
                              <Box h="170px">
                                <ResponsiveContainer width="100%" height="100%">
                                  <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis dataKey="timeLabel" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <RechartsTooltip />
                                    <ReferenceLine y={20} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <ReferenceLine y={12} stroke="#cbd5e1" strokeDasharray="3 3" />
                                    <Area type="monotone" dataKey="resp" name="Resp Rate (/min)" stroke="#475569" fill="#f1f5f9" strokeWidth={2} />
                                  </AreaChart>
                                </ResponsiveContainer>
                              </Box>
                            </CardBody>
                          </Card>
                        </SimpleGrid>
                      </VStack>
                    );
                  })()
                )
              ) : (
                <Box p="40px" textAlign="center" bg="#f8fafc" borderRadius="8px" border="1px dashed #cbd5e1">
                  <Icon as={FaHeartbeat} color="#cbd5e1" fontSize="36px" mb="10px" />
                  <Heading size="xs" color="#475569" mb="4px">
                    No Vitals Logged for this Admission Yet
                  </Heading>
                  <Text fontSize="12px" color="#94a3b8" mb="14px">
                    Start monitoring by recording the patient's first set of inpatient vitals.
                  </Text>
                  <Button size="xs" colorScheme="teal" onClick={onVitalsOpen}>
                    + Record First Vitals
                  </Button>
                </Box>
              )}
            </TabPanel>

            {/* ══════════════════════════════════════════════════
                TAB 2: NURSING NOTES & DAILY SHIFT ROUNDS
            ══════════════════════════════════════════════════ */}
            <TabPanel p="0">
              <Flex justify="space-between" align="center" mb="14px">
                <Box>
                  <Heading size="sm" color="#1e293b">
                    Nursing Notes & Shift Observations
                  </Heading>
                  <Text fontSize="12px" color="#64748b">
                    Daily shift logs, nurse evaluations, fluid balance, and clinical handover notes
                  </Text>
                </Box>
                <Button
                  size="sm"
                  leftIcon={<FaPlus />}
                  colorScheme="teal"
                  onClick={onNursingOpen}
                >
                  Add Nursing Note
                </Button>
              </Flex>

              {nursing_notes.length > 0 ? (
                <VStack spacing="14px" align="stretch">
                  {nursing_notes.map((n, i) => {
                    let parsedVitals = {};
                    let parsedIO = {};
                    try {
                      parsedVitals =
                        typeof n.vital_signs === "string"
                          ? JSON.parse(n.vital_signs)
                          : n.vital_signs || {};
                    } catch (e) {}
                    try {
                      parsedIO =
                        typeof n.intake_output === "string"
                          ? JSON.parse(n.intake_output)
                          : n.intake_output || {};
                    } catch (e) {}

                    return (
                      <Card
                        key={n.note_id || i}
                        variant="outline"
                        borderColor="#e2e8f0"
                        borderRadius="10px"
                        shadow="xs"
                      >
                        <CardHeader bg="#f8fafc" py="10px" px="16px" borderBottom="1px solid #edf2f7">
                          <Flex justify="space-between" align="center" flexWrap="wrap" gap="8px">
                            <HStack spacing="10px">
                              <Badge
                                colorScheme={
                                  n.shift === "Morning"
                                    ? "blue"
                                    : n.shift === "Afternoon"
                                    ? "orange"
                                    : "purple"
                                }
                                px="8px"
                                py="2px"
                                borderRadius="full"
                                fontSize="11px"
                              >
                                {n.shift || "Day"} Shift
                              </Badge>

                              <Badge
                                colorScheme={
                                  n.patient_condition === "Stable"
                                    ? "green"
                                    : n.patient_condition === "Critical"
                                    ? "red"
                                    : "orange"
                                }
                                px="8px"
                                py="2px"
                                borderRadius="full"
                                fontSize="11px"
                              >
                                {n.patient_condition || "Stable"}
                              </Badge>

                              <HStack spacing="4px" color="#64748b" fontSize="12px">
                                <Clock size={13} />
                                <Text fontWeight="600">
                                  {new Date(n.note_date || n.created_at).toLocaleString()}
                                </Text>
                              </HStack>
                            </HStack>

                            <Text fontSize="12px" color="#475569">
                              Nurse: <strong>{n.nurse_name || "Staff Nurse"}</strong>
                            </Text>
                          </Flex>
                        </CardHeader>

                        <CardBody p="16px">
                          <VStack spacing="12px" align="stretch">
                            {/* Observations */}
                            <Box>
                              <Text fontSize="11px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                Shift Observations & Clinical Assessment
                              </Text>
                              <Text fontSize="13px" color="#1e293b" mt="2px" whiteSpace="pre-wrap">
                                {n.observations || "No observations entered."}
                              </Text>
                            </Box>

                            {/* Interventions */}
                            {n.interventions && (
                              <Box>
                                <Text fontSize="11px" fontWeight="700" color="#64748b" textTransform="uppercase">
                                  Nursing Interventions & Care Provided
                                </Text>
                                <Text fontSize="13px" color="#334155" mt="2px">
                                  {n.interventions}
                                </Text>
                              </Box>
                            )}

                            {/* Vitals & Fluid Balance Pills */}
                            {(parsedVitals.bp_systolic || parsedIO.oral_intake) && (
                              <SimpleGrid columns={{ base: 2, sm: 4 }} spacing="8px" pt="4px">
                                {parsedVitals.bp_systolic && (
                                  <Box p="6px 10px" bg="#f1f5f9" borderRadius="6px">
                                    <Text fontSize="10px" color="#64748b">BP</Text>
                                    <Text fontSize="12px" fontWeight="700" color="#1e293b">
                                      {parsedVitals.bp_systolic}/{parsedVitals.bp_diastolic || "80"} mmHg
                                    </Text>
                                  </Box>
                                )}
                                {parsedVitals.pulse && (
                                  <Box p="6px 10px" bg="#f1f5f9" borderRadius="6px">
                                    <Text fontSize="10px" color="#64748b">Pulse</Text>
                                    <Text fontSize="12px" fontWeight="700" color="#e11d48">
                                      {parsedVitals.pulse} bpm
                                    </Text>
                                  </Box>
                                )}
                                {parsedVitals.temperature && (
                                  <Box p="6px 10px" bg="#f1f5f9" borderRadius="6px">
                                    <Text fontSize="10px" color="#64748b">Temp</Text>
                                    <Text fontSize="12px" fontWeight="700" color="#d97706">
                                      {parsedVitals.temperature} °F
                                    </Text>
                                  </Box>
                                )}
                                {parsedIO.urine_output && (
                                  <Box p="6px 10px" bg="#f1f5f9" borderRadius="6px">
                                    <Text fontSize="10px" color="#64748b">Urine Output</Text>
                                    <Text fontSize="12px" fontWeight="700" color="#2563eb">
                                      {parsedIO.urine_output} ml
                                    </Text>
                                  </Box>
                                )}
                              </SimpleGrid>
                            )}

                            {/* Handover Remarks */}
                            {n.remarks && (
                              <Box p="8px 12px" bg="#eff6ff" borderRadius="6px" borderLeft="3px solid #3b82f6">
                                <Text fontSize="10.5px" color="#1e40af" fontWeight="700">
                                  Handover Instructions / Remarks
                                </Text>
                                <Text fontSize="12px" color="#1e3a8a" mt="1px">
                                  {n.remarks}
                                </Text>
                              </Box>
                            )}
                          </VStack>
                        </CardBody>
                      </Card>
                    );
                  })}
                </VStack>
              ) : (
                <Box p="40px" textAlign="center" bg="#f8fafc" borderRadius="8px" border="1px dashed #cbd5e1">
                  <Icon as={FaNotesMedical} color="#cbd5e1" fontSize="36px" mb="10px" />
                  <Heading size="xs" color="#475569" mb="4px">
                    No Nursing Notes Recorded for this Admission
                  </Heading>
                  <Text fontSize="12px" color="#94a3b8" mb="14px">
                    Record regular shift rounds and patient observations.
                  </Text>
                  <Button size="xs" colorScheme="teal" onClick={onNursingOpen}>
                    + Add Nursing Note
                  </Button>
                </Box>
              )}
            </TabPanel>

            {/* ══════════════════════════════════════════════════
                TAB 3: DOCTOR NOTES & DAILY PROGRESS (SOAP)
            ══════════════════════════════════════════════════ */}
            <TabPanel p="0">
              <Flex justify="space-between" align="center" mb="14px">
                <Box>
                  <Heading size="sm" color="#1e293b">
                    Doctor Progress Notes & Clinical Rounds
                  </Heading>
                  <Text fontSize="12px" color="#64748b">
                    Structured SOAP clinical notes (Subjective, Objective, Assessment, Plan) and treatment orders
                  </Text>
                </Box>
                <Button
                  size="sm"
                  leftIcon={<FaPlus />}
                  colorScheme="blue"
                  onClick={onDoctorOpen}
                >
                  Add Doctor Note
                </Button>
              </Flex>

              {doctor_rounds.length > 0 ? (
                <VStack spacing="14px" align="stretch">
                  {doctor_rounds.map((d, i) => (
                    <Card
                      key={d.progress_id || i}
                      variant="outline"
                      borderColor="#e2e8f0"
                      borderRadius="10px"
                      shadow="xs"
                    >
                      <CardHeader bg="#f8fafc" py="10px" px="16px" borderBottom="1px solid #edf2f7">
                        <Flex justify="space-between" align="center" flexWrap="wrap" gap="8px">
                          <HStack spacing="10px">
                            <Badge colorScheme="blue" px="8px" py="2px" borderRadius="full" fontSize="11px">
                              Doctor Round
                            </Badge>
                            <HStack spacing="4px" color="#64748b" fontSize="12px">
                              <Calendar size={13} />
                              <Text fontWeight="600">
                                {new Date(d.progress_date || d.created_at).toLocaleString()}
                              </Text>
                            </HStack>
                          </HStack>
                          <Text fontSize="12.5px" color="#1e293b">
                            Physician: <strong>Dr. {d.doctor_name || "Attending Doctor"}</strong>
                          </Text>
                        </Flex>
                      </CardHeader>

                      <CardBody p="16px">
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                          {/* S: Subjective */}
                          <Box p="10px" bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                            <Text fontSize="11px" fontWeight="700" color="#2563eb" textTransform="uppercase">
                              Subjective (Patient Complaints & Symptoms)
                            </Text>
                            <Text fontSize="12.5px" color="#334155" mt="3px">
                              {d.subjective || "No complaints reported."}
                            </Text>
                          </Box>

                          {/* O: Objective */}
                          <Box p="10px" bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                            <Text fontSize="11px" fontWeight="700" color="#0f766e" textTransform="uppercase">
                              Objective (Clinical Examination & Findings)
                            </Text>
                            <Text fontSize="12.5px" color="#334155" mt="3px">
                              {d.objective || "Vitals stable, chest clear, abdomen soft."}
                            </Text>
                          </Box>

                          {/* A: Assessment */}
                          <Box p="10px" bg="#f8fafc" borderRadius="8px" border="1px solid #e2e8f0">
                            <Text fontSize="11px" fontWeight="700" color="#d97706" textTransform="uppercase">
                              Assessment (Diagnostic Progress & Condition)
                            </Text>
                            <Text fontSize="12.5px" color="#334155" mt="3px">
                              {d.assessment || d.progress_notes || "Patient showing satisfactory improvement."}
                            </Text>
                          </Box>

                          {/* P: Plan */}
                          <Box p="10px" bg="#eff6ff" borderRadius="8px" border="1px solid #bfdbfe">
                            <Text fontSize="11px" fontWeight="700" color="#1d4ed8" textTransform="uppercase">
                              Plan & Treatment Modifications
                            </Text>
                            <Text fontSize="12.5px" color="#1e3a8a" mt="3px">
                              {d.plan || d.treatment_modifications || "Continue current medical regimen."}
                            </Text>
                          </Box>
                        </SimpleGrid>
                      </CardBody>
                    </Card>
                  ))}
                </VStack>
              ) : (
                <Box p="40px" textAlign="center" bg="#f8fafc" borderRadius="8px" border="1px dashed #cbd5e1">
                  <Icon as={FaStethoscope} color="#cbd5e1" fontSize="36px" mb="10px" />
                  <Heading size="xs" color="#475569" mb="4px">
                    No Doctor Progress Notes Recorded Yet
                  </Heading>
                  <Text fontSize="12px" color="#94a3b8" mb="14px">
                    Attending doctors can document daily progress notes in SOAP format.
                  </Text>
                  <Button size="xs" colorScheme="blue" onClick={onDoctorOpen}>
                    + Add Doctor Note
                  </Button>
                </Box>
              )}
            </TabPanel>

            {/* ══════════════════════════════════════════════════
                TAB 4: BED TRANSFERS & MOVEMENTS
            ══════════════════════════════════════════════════ */}
            <TabPanel p="0">
              <Flex justify="space-between" align="center" mb="14px">
                <Box>
                  <Heading size="sm" color="#1e293b">
                    Bed Transfer & Movement History
                  </Heading>
                  <Text fontSize="12px" color="#64748b">
                    Complete tracking of bed movements, ward transfers, and room changes for this admission
                  </Text>
                </Box>
                <Button
                  size="sm"
                  leftIcon={<FaExchangeAlt />}
                  colorScheme="blue"
                  onClick={() => {
                    fetchAvailableBeds();
                    onTransferOpen();
                  }}
                >
                  Transfer Bed
                </Button>
              </Flex>

              {/* Current Active Bed Banner */}
              <Box p="14px" bg="#f0fdf4" borderRadius="10px" border="1px solid #bbf7d0" mb="16px">
                <Flex justify="space-between" align="center" flexWrap="wrap" gap="10px">
                  <HStack spacing="10px">
                    <Icon as={FaBed} color="#16a34a" fontSize="20px" />
                    <Box>
                      <Text fontSize="11px" color="#166534" fontWeight="700" textTransform="uppercase">
                        Current Inpatient Bed
                      </Text>
                      <Heading size="sm" color="#15803d">
                        {admission.bed_number || "Unassigned"} ({admission.bed_type || "General"})
                      </Heading>
                    </Box>
                  </HStack>

                  <HStack spacing="8px">
                    <Badge colorScheme="green" variant="solid" fontSize="11px" px="8px" py="2px">
                      Currently Occupied
                    </Badge>
                    <Text fontSize="12px" color="#166534">
                      Ward: <strong>{admission.ward_name || "General Ward"}</strong> • Floor: {admission.floor_name || "Floor 1"}
                    </Text>
                  </HStack>
                </Flex>
              </Box>

              {bed_transfers.length > 0 ? (
                <Box overflowX="auto" border="1px solid #e2e8f0" borderRadius="8px">
                  <Table size="sm" variant="simple">
                    <Thead bg="#f8fafc">
                      <Tr>
                        <Th fontSize="11px">Movement Time</Th>
                        <Th fontSize="11px">From Bed</Th>
                        <Th fontSize="11px">To Bed (New)</Th>
                        <Th fontSize="11px">Transfer Reason</Th>
                        <Th fontSize="11px">Requested By</Th>
                        <Th fontSize="11px">Notes</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {bed_transfers.map((t, i) => (
                        <Tr key={t.transfer_id || i} _hover={{ bg: "#f8fafc" }}>
                          <Td fontSize="12px" fontWeight="600" color="#1e293b">
                            {new Date(t.transferred_at).toLocaleString()}
                          </Td>
                          <Td fontSize="12px">
                            <Badge colorScheme="gray" fontSize="11px">
                              {t.from_bed_number ? `Bed ${t.from_bed_number}` : `Bed #${t.from_bed_id}`}
                            </Badge>
                            <Text fontSize="10.5px" color="#64748b">
                              {t.from_ward_name || ""}
                            </Text>
                          </Td>
                          <Td fontSize="12px">
                            <HStack spacing="4px">
                              <ArrowRight size={12} color="#0d9488" />
                              <Badge colorScheme="teal" fontSize="11px">
                                {t.to_bed_number ? `Bed ${t.to_bed_number}` : `Bed #${t.to_bed_id}`}
                              </Badge>
                            </HStack>
                            <Text fontSize="10.5px" color="#64748b">
                              {t.to_ward_name || ""}
                            </Text>
                          </Td>
                          <Td fontSize="12px" fontWeight="600" color="#334155">
                            {t.transfer_reason || "Clinical reallocation"}
                          </Td>
                          <Td fontSize="12px" color="#64748b">
                            {t.requested_by_name || "Hospital Staff"}
                          </Td>
                          <Td fontSize="12px" color="#64748b" maxW="200px" isTruncated>
                            {t.notes || "—"}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </Box>
              ) : (
                <Box p="30px" textAlign="center" bg="#f8fafc" borderRadius="8px" border="1px dashed #cbd5e1">
                  <Text fontSize="12.5px" color="#64748b">
                    Initial bed assignment: <strong>{admission.bed_number}</strong> on admission.
                  </Text>
                  <Text fontSize="11.5px" color="#94a3b8" mt="2px">
                    No bed transfers have occurred yet for this admission.
                  </Text>
                </Box>
              )}
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>

      {/* ══════════════════════════════════════════════════
          MODAL 1: RECORD VITALS
      ══════════════════════════════════════════════════ */}
      <Modal isOpen={isVitalsOpen} onClose={onVitalsClose} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="12px">
          <form onSubmit={handleSaveVitals}>
            <ModalHeader bg="#f8fafc" borderBottom="1px solid #e2e8f0" borderTopRadius="12px" py="14px">
              <HStack spacing="8px">
                <Heart size={20} color="#e11d48" />
                <Text fontSize="16px" fontWeight="700" color="#1e293b">
                  Record Inpatient Vitals
                </Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py="16px">
              <VStack spacing="12px">
                <SimpleGrid columns={2} spacing="12px" w="100%">
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">BP Systolic (mmHg)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="120"
                        value={vitalsForm.blood_pressure_systolic}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, blood_pressure_systolic: e.target.value })}
                      />
                      <InputRightAddon children="mmHg" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">BP Diastolic (mmHg)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="80"
                        value={vitalsForm.blood_pressure_diastolic}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, blood_pressure_diastolic: e.target.value })}
                      />
                      <InputRightAddon children="mmHg" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Pulse Rate (bpm)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="72"
                        value={vitalsForm.pulse_rate}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, pulse_rate: e.target.value })}
                      />
                      <InputRightAddon children="bpm" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Body Temperature (°F)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="98.6"
                        value={vitalsForm.temperature}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, temperature: e.target.value })}
                      />
                      <InputRightAddon children="°F" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">SpO2 Oxygen (%)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="98"
                        value={vitalsForm.spo2}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, spo2: e.target.value })}
                      />
                      <InputRightAddon children="%" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Respiratory Rate (/min)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="18"
                        value={vitalsForm.respiratory_rate}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, respiratory_rate: e.target.value })}
                      />
                      <InputRightAddon children="/min" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Blood Glucose (mg/dL)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        placeholder="110"
                        value={vitalsForm.blood_glucose}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, blood_glucose: e.target.value })}
                      />
                      <InputRightAddon children="mg/dL" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Pain Score (0 - 10)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        min="0"
                        max="10"
                        placeholder="0"
                        value={vitalsForm.pain_score}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, pain_score: e.target.value })}
                      />
                      <InputRightAddon children="/10" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Body Weight (kg)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="70"
                        value={vitalsForm.weight_kg}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, weight_kg: e.target.value })}
                      />
                      <InputRightAddon children="kg" fontSize="10px" />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600">Height (cm)</FormLabel>
                    <InputGroup size="sm">
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="170"
                        value={vitalsForm.height_cm}
                        onChange={(e) => setVitalsForm({ ...vitalsForm, height_cm: e.target.value })}
                      />
                      <InputRightAddon children="cm" fontSize="10px" />
                    </InputGroup>
                  </FormControl>
                </SimpleGrid>

                {/* Live BMI indicator when Height and Weight are entered */}
                {parseFloat(vitalsForm.weight_kg) > 0 && parseFloat(vitalsForm.height_cm) > 0 && (
                  <Flex w="100%" justify="space-between" align="center" p="8px 12px" bg="#f0f9ff" borderRadius="8px" border="1px solid #bae6fd">
                    <Text fontSize="12px" color="#0369a1" fontWeight="600">
                      Calculated Body Mass Index (BMI):
                    </Text>
                    {(() => {
                      const bmiVal = (parseFloat(vitalsForm.weight_kg) / Math.pow(parseFloat(vitalsForm.height_cm) / 100, 2)).toFixed(1);
                      return (
                        <HStack spacing={2}>
                          <Text fontSize="13px" fontWeight="700" color="#0284c7">
                            {bmiVal} kg/m²
                          </Text>
                          <Badge colorScheme={parseFloat(bmiVal) < 18.5 ? "blue" : parseFloat(bmiVal) < 25 ? "green" : parseFloat(bmiVal) < 30 ? "orange" : "red"} fontSize="11px">
                            {parseFloat(bmiVal) < 18.5 ? "Underweight" : parseFloat(bmiVal) < 25 ? "Normal Weight" : parseFloat(bmiVal) < 30 ? "Overweight" : "Obese"}
                          </Badge>
                        </HStack>
                      );
                    })()}
                  </Flex>
                )}

                <FormControl w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Clinical Vitals Notes</FormLabel>
                  <Input
                    size="sm"
                    placeholder="e.g. Patient resting comfortably, post-medication evaluation..."
                    value={vitalsForm.notes}
                    onChange={(e) => setVitalsForm({ ...vitalsForm, notes: e.target.value })}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter bg="#f8fafc" borderTop="1px solid #e2e8f0" borderBottomRadius="12px" py="12px">
              <HStack spacing="10px">
                <Button variant="outline" size="sm" onClick={onVitalsClose}>
                  Cancel
                </Button>
                <Button colorScheme="teal" size="sm" type="submit" isLoading={savingVitals}>
                  Save Vitals
                </Button>
              </HStack>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* ══════════════════════════════════════════════════
          MODAL 2: ADD NURSING NOTE
      ══════════════════════════════════════════════════ */}
      <Modal isOpen={isNursingOpen} onClose={onNursingClose} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="12px">
          <form onSubmit={handleSaveNursingNote}>
            <ModalHeader bg="#f8fafc" borderBottom="1px solid #e2e8f0" borderTopRadius="12px" py="14px">
              <HStack spacing="8px">
                <FaNotesMedical color="#0d9488" />
                <Text fontSize="16px" fontWeight="700" color="#1e293b">
                  Add Nursing Shift Note
                </Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py="16px">
              <VStack spacing="12px">
                <SimpleGrid columns={2} spacing="10px" w="100%">
                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600">Shift</FormLabel>
                    <Select
                      size="sm"
                      value={nursingForm.shift}
                      onChange={(e) => setNursingForm({ ...nursingForm, shift: e.target.value })}
                    >
                      <option value="Morning">Morning Shift</option>
                      <option value="Afternoon">Afternoon Shift</option>
                      <option value="Night">Night Shift</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600">Condition</FormLabel>
                    <Select
                      size="sm"
                      value={nursingForm.patient_condition}
                      onChange={(e) => setNursingForm({ ...nursingForm, patient_condition: e.target.value })}
                    >
                      <option value="Stable">Stable</option>
                      <option value="Improving">Improving</option>
                      <option value="Guarded">Guarded</option>
                      <option value="Critical">Critical</option>
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Shift Observations</FormLabel>
                  <Textarea
                    size="sm"
                    rows={3}
                    placeholder="Document conscious state, mobility, cannula site, complaints of pain, general demeanor..."
                    value={nursingForm.observations}
                    onChange={(e) => setNursingForm({ ...nursingForm, observations: e.target.value })}
                  />
                </FormControl>

                <FormControl w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Nursing Interventions Provided</FormLabel>
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="e.g. Back care given, position turned, IV cannula flushed, nebulization administered..."
                    value={nursingForm.interventions}
                    onChange={(e) => setNursingForm({ ...nursingForm, interventions: e.target.value })}
                  />
                </FormControl>

                <FormControl w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Handover Remarks for Next Shift</FormLabel>
                  <Input
                    size="sm"
                    placeholder="Important handover instructions for incoming nurse..."
                    value={nursingForm.remarks}
                    onChange={(e) => setNursingForm({ ...nursingForm, remarks: e.target.value })}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter bg="#f8fafc" borderTop="1px solid #e2e8f0" borderBottomRadius="12px" py="12px">
              <HStack spacing="10px">
                <Button variant="outline" size="sm" onClick={onNursingClose}>
                  Cancel
                </Button>
                <Button colorScheme="teal" size="sm" type="submit" isLoading={savingNursing}>
                  Save Note
                </Button>
              </HStack>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* ══════════════════════════════════════════════════
          MODAL 3: ADD DOCTOR NOTE (SOAP)
      ══════════════════════════════════════════════════ */}
      <Modal isOpen={isDoctorOpen} onClose={onDoctorClose} size="lg" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="12px">
          <form onSubmit={handleSaveDoctorNote}>
            <ModalHeader bg="#f8fafc" borderBottom="1px solid #e2e8f0" borderTopRadius="12px" py="14px">
              <HStack spacing="8px">
                <FaStethoscope color="#2563eb" />
                <Text fontSize="16px" fontWeight="700" color="#1e293b">
                  Add Doctor Progress Note (SOAP)
                </Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py="16px">
              <VStack spacing="12px">
                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Subjective (S) - Patient Complaints</FormLabel>
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="Patient reports pain subsided, slept 6 hours, mild morning nausea..."
                    value={doctorForm.subjective}
                    onChange={(e) => setDoctorForm({ ...doctorForm, subjective: e.target.value })}
                  />
                </FormControl>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Objective (O) - Physical Exam Findings</FormLabel>
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="Vitals stable, chest clear on auscultation, abdomen soft non-tender, surgical wound clean..."
                    value={doctorForm.objective}
                    onChange={(e) => setDoctorForm({ ...doctorForm, objective: e.target.value })}
                  />
                </FormControl>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Assessment (A) - Clinical Progression</FormLabel>
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="Day 2 post-op, resolving acute symptoms, clinically improving..."
                    value={doctorForm.assessment}
                    onChange={(e) => setDoctorForm({ ...doctorForm, assessment: e.target.value })}
                  />
                </FormControl>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Plan (P) - Treatment & Orders</FormLabel>
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="Step down IV antibiotics to oral, encourage ambulation, plan discharge in 48 hours..."
                    value={doctorForm.plan}
                    onChange={(e) => setDoctorForm({ ...doctorForm, plan: e.target.value })}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter bg="#f8fafc" borderTop="1px solid #e2e8f0" borderBottomRadius="12px" py="12px">
              <HStack spacing="10px">
                <Button variant="outline" size="sm" onClick={onDoctorClose}>
                  Cancel
                </Button>
                <Button colorScheme="blue" size="sm" type="submit" isLoading={savingDoctor}>
                  Save Doctor Note
                </Button>
              </HStack>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>

      {/* ══════════════════════════════════════════════════
          MODAL 4: TRANSFER BED
      ══════════════════════════════════════════════════ */}
      <Modal isOpen={isTransferOpen} onClose={onTransferClose} size="md" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="12px">
          <form onSubmit={handleSaveBedTransfer}>
            <ModalHeader bg="#f8fafc" borderBottom="1px solid #e2e8f0" borderTopRadius="12px" py="14px">
              <HStack spacing="8px">
                <FaExchangeAlt color="#1a73e8" />
                <Text fontSize="16px" fontWeight="700" color="#1e293b">
                  Transfer Patient Bed
                </Text>
              </HStack>
            </ModalHeader>
            <ModalCloseButton />
            <ModalBody py="16px">
              <VStack spacing="12px">
                <Box p="10px" bg="#f1f5f9" borderRadius="8px" w="100%">
                  <Text fontSize="12px" color="#475569">
                    Current Bed: <strong>{admission.bed_number}</strong> ({admission.bed_type || "General"})
                  </Text>
                  <Text fontSize="11px" color="#64748b">
                    Location: {admission.ward_name || "General Ward"} • Floor {admission.floor_name || "1"}
                  </Text>
                </Box>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Select New Available Bed</FormLabel>
                  <Select
                    size="sm"
                    placeholder="-- Select Available Bed --"
                    value={transferForm.new_bed_id}
                    onChange={(e) => setTransferForm({ ...transferForm, new_bed_id: e.target.value })}
                  >
                    {availableBeds.map((b) => (
                      <option key={b.bed_id} value={b.bed_id}>
                        {b.bed_number} ({b.bed_type}) - {b.ward_name || "Ward"} (ID #{b.bed_id})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Reason for Bed Transfer</FormLabel>
                  <Select
                    size="sm"
                    placeholder="-- Choose Transfer Reason --"
                    value={transferForm.transfer_reason}
                    onChange={(e) => setTransferForm({ ...transferForm, transfer_reason: e.target.value })}
                  >
                    <option value="Clinical Stepdown from ICU">Clinical Stepdown from ICU</option>
                    <option value="Upgraded to ICU / CCU">Upgraded to ICU / CCU</option>
                    <option value="Patient requested Deluxe / Private room">Patient requested Deluxe / Private room</option>
                    <option value="Infection isolation required">Infection isolation required</option>
                    <option value="Post-operative observation transfer">Post-operative observation transfer</option>
                    <option value="Maintenance / sanitization of previous room">Maintenance / sanitization of previous room</option>
                  </Select>
                </FormControl>

                <FormControl w="100%">
                  <FormLabel fontSize="12px" fontWeight="600">Transfer Notes (Optional)</FormLabel>
                  <Input
                    size="sm"
                    placeholder="Authorized by Dr. / shift in-charge..."
                    value={transferForm.notes}
                    onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  />
                </FormControl>
              </VStack>
            </ModalBody>
            <ModalFooter bg="#f8fafc" borderTop="1px solid #e2e8f0" borderBottomRadius="12px" py="12px">
              <HStack spacing="10px">
                <Button variant="outline" size="sm" onClick={onTransferClose}>
                  Cancel
                </Button>
                <Button colorScheme="blue" size="sm" type="submit" isLoading={savingTransfer}>
                  Execute Transfer
                </Button>
              </HStack>
            </ModalFooter>
          </form>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default IPDPatientProfile;
