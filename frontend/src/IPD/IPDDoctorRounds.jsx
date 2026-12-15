import React, { useState, useEffect, useMemo, useCallback } from "react";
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
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Tag,
  TagLabel,
  TagLeftIcon,
  Alert,
  AlertIcon,
  Avatar,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  Icon,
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
  Minimize2,
  Pill,
  FlaskConical,
  X,
  Send,
  ShoppingCart,
  ArrowRight,
  ShieldAlert,
  Check,
  RefreshCw,
  ChevronRight,
  Info,
  Layers,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";

const BaseUrl = import.meta.env.VITE_API_URL;

// Pre-defined quick hospital investigation chips
const QUICK_INVESTIGATIONS = [
  { category: "Laboratory", test_name: "Complete Blood Count (CBC)", priority: "Routine" },
  { category: "Laboratory", test_name: "Renal Function Test (RFT/KFT)", priority: "Routine" },
  { category: "Laboratory", test_name: "Liver Function Test (LFT)", priority: "Routine" },
  { category: "Laboratory", test_name: "Serum Electrolytes (Na+, K+, Cl-)", priority: "Routine" },
  { category: "Laboratory", test_name: "Coagulation Profile (PT/INR)", priority: "Routine" },
  { category: "Laboratory", test_name: "Arterial Blood Gas (ABG)", priority: "Urgent" },
  { category: "Cardiology", test_name: "12-Lead Electrocardiogram (ECG)", priority: "Routine" },
  { category: "Cardiology", test_name: "2D Echocardiography", priority: "Routine" },
  { category: "Laboratory", test_name: "Cardiac Troponin-I", priority: "STAT" },
  { category: "Laboratory", test_name: "Blood Culture & Sensitivity", priority: "Routine" },
  { category: "Laboratory", test_name: "Urine Routine & Microscopy", priority: "Routine" },
];

const IPDDoctorRounds = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const toast = useToast();

  // ── 1. Page State ──
  const [loading, setLoading] = useState(true);
  const [rounds, setRounds] = useState([]);
  const [admittedPatients, setAdmittedPatients] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [pharmacyStores, setPharmacyStores] = useState([]);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [roundTypeFilter, setRoundTypeFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  // Modals & Fullscreen State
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

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedRound, setSelectedRound] = useState(null);
  const [editingRoundId, setEditingRoundId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Medicine autocomplete state in form
  const [medQuery, setMedQuery] = useState("");
  const [medSuggestions, setMedSuggestions] = useState([]);
  const [medSearching, setMedSearching] = useState(false);

  // ── 2. Form Initial State ──
  const initialFormState = {
    patient_id: "",
    admission_id: "",
    doctor_id: user?.employee_id || "",
    round_type: "Morning Round",
    patient_condition: "Stable",
    round_date: new Date().toISOString().slice(0, 16),
    subjective: "",
    objective: "",
    assessment: "",
    plan: "",
    progress_notes: "",
    diet_advice: "Normal Diet",
    nursing_instructions: "",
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
      conscious_level: "Alert",
    },
    systemic_examination: {
      cvs: "S1 S2 heard, no murmurs",
      respiratory: "Bilateral air entry clear, no added sounds",
      abdomen: "Soft, non-tender, bowel sounds active",
      cns: "Conscious, oriented, pupils reactive",
      wound_drains: "Dressing clean & dry, no abnormal discharge",
    },
    investigations_ordered: [],
    investigation_findings: "",
    medications_prescribed: [],
    pharmacy_store_id: "",
    pharmacy_priority: "NORMAL",
  };

  const [formData, setFormData] = useState(initialFormState);

  // ── 3. Fetch Data ──
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [roundsRes, patientsRes, empRes, storesRes] = await Promise.all([
        axios.get(`${BaseUrl}/ipd/doctor-rounds`, {
          params: {
            hospital_id: hospitalId,
            round_type: roundTypeFilter !== "all" ? roundTypeFilter : undefined,
            patient_condition: conditionFilter !== "all" ? conditionFilter : undefined,
            date: dateFilter || undefined,
            search: searchQuery || undefined,
          },
        }),
        axios.get(`${BaseUrl}/ipd/patients`, {
          params: { hospital_id: hospitalId, status: "admitted" },
        }),
        axios.get(`${BaseUrl}/employees?hospital_id=${hospitalId}`),
        axios.get(`${BaseUrl}/pharmacy/stores?hospital_id=${hospitalId}`),
      ]);

      if (roundsRes.data?.success) {
        setRounds(roundsRes.data.data || []);
      }
      if (patientsRes.data?.success) {
        setAdmittedPatients(patientsRes.data.data || []);
      }
      if (empRes.data?.data || empRes.data?.employees) {
        const emps = empRes.data.data || empRes.data.employees || [];
        setDoctorsList(emps.filter((e) => e.is_active !== false));
      }
      if (storesRes.data?.success || storesRes.data?.data) {
        const sList = storesRes.data.data || [];
        setPharmacyStores(sList);
        if (sList.length > 0 && !formData.pharmacy_store_id) {
          setFormData((prev) => ({ ...prev, pharmacy_store_id: sList[0].store_id }));
        }
      }
    } catch (error) {
      console.error("Error fetching doctor rounds data:", error);
      toast({
        title: "Error loading doctor rounds",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [hospitalId, roundTypeFilter, conditionFilter, dateFilter, searchQuery, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Medicine search autocomplete helper
  useEffect(() => {
    if (!medQuery.trim()) {
      setMedSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setMedSearching(true);
        const res = await axios.get(`${BaseUrl}/ipd/medicines/search`, {
          params: { hospital_id: hospitalId, search: medQuery.trim(), limit: 10 },
        });
        if (res.data?.success) {
          setMedSuggestions(res.data.data || []);
        }
      } catch (err) {
        console.warn("Error searching medicines:", err);
      } finally {
        setMedSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [medQuery, hospitalId]);

  // ── 4. KPI Summary Metrics ──
  const summaryStats = useMemo(() => {
    const todayStr = new Date().toLocaleDateString("en-CA");
    const todayRounds = rounds.filter((r) => r.progress_date && r.progress_date.slice(0, 10) === todayStr);
    const criticalCount = rounds.filter((r) => r.patient_condition === "Critical" || r.patient_condition === "Guarded").length;
    const postOpCount = rounds.filter((r) => r.patient_condition === "Post-Operative").length;
    const withIndents = rounds.filter((r) => r.pharmacy_request_number).length;
    return {
      total: rounds.length,
      today: todayRounds.length,
      critical: criticalCount,
      postOp: postOpCount,
      withIndents,
    };
  }, [rounds]);

  // Selected Patient in Form
  const selectedPatientObj = useMemo(() => {
    if (!formData.patient_id) return null;
    return admittedPatients.find((p) => String(p.patient_id) === String(formData.patient_id)) || null;
  }, [formData.patient_id, admittedPatients]);

  // Handle Patient selection in form
  const handlePatientSelect = (e) => {
    const pId = parseInt(e.target.value, 10);
    const selected = admittedPatients.find((p) => p.patient_id === pId);
    setFormData((prev) => ({
      ...prev,
      patient_id: pId || "",
      admission_id: selected?.admission_id || "",
      doctor_id: selected?.doctor_id || prev.doctor_id || "",
      diet_advice: selected?.diet_type || prev.diet_advice || "Normal Diet",
    }));
  };

  // Add Investigation Helper
  const handleAddInvestigation = (test) => {
    const exists = formData.investigations_ordered.some(
      (inv) => inv.test_name.toLowerCase() === test.test_name.toLowerCase()
    );
    if (exists) {
      toast({
        title: "Test already in order list",
        status: "info",
        duration: 2000,
      });
      return;
    }
    setFormData((prev) => ({
      ...prev,
      investigations_ordered: [
        ...prev.investigations_ordered,
        {
          category: test.category || "Laboratory",
          test_name: test.test_name,
          priority: test.priority || "Routine",
          notes: test.notes || "",
        },
      ],
    }));
  };

  const handleRemoveInvestigation = (index) => {
    setFormData((prev) => ({
      ...prev,
      investigations_ordered: prev.investigations_ordered.filter((_, i) => i !== index),
    }));
  };

  // Add Medication Helper
  const handleAddMedicationRow = (prefill = null) => {
    setFormData((prev) => ({
      ...prev,
      medications_prescribed: [
        ...prev.medications_prescribed,
        prefill || {
          item_id: null,
          item_name: "",
          form: "Tablet",
          dosage: "500 mg",
          route: "Oral",
          frequency: "BD",
          duration: "3 Days",
          quantity: 6,
          instructions: "After food",
        },
      ],
    }));
    setMedQuery("");
    setMedSuggestions([]);
  };

  const handleUpdateMedication = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.medications_prescribed];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, medications_prescribed: updated };
    });
  };

  const handleRemoveMedication = (index) => {
    setFormData((prev) => ({
      ...prev,
      medications_prescribed: prev.medications_prescribed.filter((_, i) => i !== index),
    }));
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingRoundId(null);
    setFormData({
      ...initialFormState,
      doctor_id: user?.employee_id || (doctorsList[0]?.employee_id || ""),
      pharmacy_store_id: pharmacyStores[0]?.store_id || "",
    });
    onAddOpen();
  };

  // Open Edit Modal
  const handleOpenEdit = (round) => {
    setEditingRoundId(round.progress_id);
    let parsedVitals = initialFormState.vital_signs;
    let parsedSystemic = initialFormState.systemic_examination;
    let parsedInvs = [];
    let parsedMeds = [];

    try {
      parsedVitals = typeof round.vital_signs === "string" ? JSON.parse(round.vital_signs) : round.vital_signs || initialFormState.vital_signs;
    } catch (e) {}
    try {
      parsedSystemic = typeof round.systemic_examination === "string" ? JSON.parse(round.systemic_examination) : round.systemic_examination || initialFormState.systemic_examination;
    } catch (e) {}
    try {
      parsedInvs = typeof round.investigations_ordered === "string" ? JSON.parse(round.investigations_ordered) : round.investigations_ordered || [];
    } catch (e) {}
    try {
      parsedMeds = typeof round.medications_prescribed === "string" ? JSON.parse(round.medications_prescribed) : round.medications_prescribed || [];
    } catch (e) {}

    setFormData({
      patient_id: round.patient_id,
      admission_id: round.admission_id || "",
      doctor_id: round.doctor_id || user?.employee_id || "",
      round_type: round.round_type || "Morning Round",
      patient_condition: round.patient_condition || "Stable",
      round_date: round.progress_date ? new Date(round.progress_date).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16),
      subjective: round.subjective || "",
      objective: round.objective || "",
      assessment: round.assessment || "",
      plan: round.plan || "",
      progress_notes: round.progress_notes || "",
      diet_advice: round.diet_advice || "Normal Diet",
      nursing_instructions: round.nursing_instructions || "",
      vital_signs: parsedVitals,
      systemic_examination: parsedSystemic,
      investigations_ordered: parsedInvs,
      investigation_findings: round.investigation_findings || "",
      medications_prescribed: parsedMeds,
      pharmacy_store_id: round.pharmacy_store_id || (pharmacyStores[0]?.store_id || ""),
      pharmacy_priority: round.pharmacy_request_priority || "NORMAL",
    });
    onAddOpen();
  };

  // Open View Modal
  const handleOpenView = (round) => {
    setSelectedRound(round);
    onViewOpen();
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.patient_id) {
      toast({
        title: "Validation Error",
        description: "Please select an admitted patient for this round",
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
        const res = await axios.put(`${BaseUrl}/ipd/doctor-rounds/${editingRoundId}`, payload);
        if (res.data?.success) {
          toast({
            title: "Round Updated",
            description: "Doctor round updated successfully",
            status: "success",
          });
          onAddClose();
          fetchData();
        }
      } else {
        const res = await axios.post(`${BaseUrl}/ipd/doctor-rounds`, payload);
        if (res.data?.success) {
          toast({
            title: "Round Recorded Successfully",
            description: res.data.message || "Doctor round and pharmacy indent recorded",
            status: "success",
            duration: 4000,
          });
          onAddClose();
          fetchData();
        }
      }
    } catch (error) {
      console.error("Error saving doctor round:", error);
      toast({
        title: "Action Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Handler
  const handleDelete = async (roundId) => {
    if (!window.confirm("Are you sure you want to delete this doctor round record?")) return;
    try {
      const res = await axios.delete(`${BaseUrl}/ipd/doctor-rounds/${roundId}`);
      if (res.data?.success) {
        toast({
          title: "Round Deleted",
          description: "Doctor round record removed successfully",
          status: "info",
        });
        fetchData();
      }
    } catch (error) {
      toast({
        title: "Delete Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    }
  };

  // Condition Badge Renderer
  const renderConditionBadge = (cond) => {
    switch (cond) {
      case "Critical":
        return <Badge colorScheme="red" variant="solid" fontSize="13px" px="6px">Critical</Badge>;
      case "Guarded":
        return <Badge colorScheme="orange" variant="subtle" fontSize="13px" px="6px">Guarded</Badge>;
      case "Post-Operative":
        return <Badge colorScheme="purple" variant="subtle" fontSize="13px" px="6px">Post-Op</Badge>;
      case "Improving":
        return <Badge colorScheme="teal" variant="subtle" fontSize="13px" px="6px">Improving</Badge>;
      default:
        return <Badge colorScheme="green" variant="subtle" fontSize="13px" px="6px">Stable</Badge>;
    }
  };

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#F1F1F1" minH="calc(100vh - 70px)">
      {/* ── 1. HEADER SECTION ── */}
      <Flex
        direction={{ base: "column", lg: "row" }}
        justify="space-between"
        align={{ base: "flex-start", lg: "center" }}
        mb="16px"
        pb="14px"
        borderBottom="1px solid #EFEFEF"
        gap="14px"
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Doctor Daily Rounds & Clinical Investigations
            </Heading>
            <Flex bg="#F0EEFE" borderRadius="6px" px="8px" py="2px" align="center" h="20px">
              <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                {rounds.length} Total Rounds
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="13px" color="var(--hx-muted)">
            Comprehensive inpatient physician rounds, diagnostic investigations, clinical SOAP assessments, and automated pharmacy ward indents
          </Text>
        </Box>

        {/* Top Action Buttons */}
        <HStack spacing="10px" flexWrap="wrap">
          <Button
            leftIcon={<Plus size={14} />}
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            size="sm"
            h="32px"
            px="14px"
            fontSize="13px"
            fontWeight="500"
            borderRadius="6px"
            onClick={handleOpenAdd}
          >
            Record Doctor Round
          </Button>

          <Button
            leftIcon={<Bed size={14} />}
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1" }}
            size="sm"
            h="32px"
            px="12px"
            fontSize="13px"
            fontWeight="500"
            borderRadius="6px"
            onClick={() => navigate("/ipd/bed-chart")}
          >
            Bed Chart
          </Button>

          <Button
            leftIcon={<User size={14} />}
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1" }}
            size="sm"
            h="32px"
            px="12px"
            fontSize="13px"
            fontWeight="500"
            borderRadius="6px"
            onClick={() => navigate("/ipd/patients")}
          >
            Admitted Patients
          </Button>

          <IconButton
            icon={<RefreshCw size={14} />}
            size="sm"
            h="32px"
            w="32px"
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#5f6b7a"
            _hover={{ bg: "#F1F1F1" }}
            isLoading={loading}
            onClick={fetchData}
            title="Refresh Rounds"
            borderRadius="6px"
            aria-label="Refresh"
          />
        </HStack>
      </Flex>

      {/* ── 2. KPI SUMMARY METRICS STRIP ── */}
      <SimpleGrid columns={{ base: 2, sm: 3, md: 5 }} spacing="12px" mb="14px">
        <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs">
          <Text fontSize="13px" color="var(--hx-muted)" fontWeight="600">
            Total Rounds
          </Text>
          <Heading size="md" color="#161616" mt="2px">
            {summaryStats.total}
          </Heading>
          <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
            Recorded in Inpatient
          </Text>
        </Box>

        <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid var(--hx-accent-soft)" bg="white" shadow="xs">
          <HStack justify="space-between">
            <Text fontSize="13px" color="var(--hx-accent-ink)" fontWeight="600">
              Rounds Today
            </Text>
            <Badge colorScheme="blue" variant="solid" fontSize="13px" borderRadius="full">Active</Badge>
          </HStack>
          <Heading size="md" color="#111111" mt="2px">
            {summaryStats.today}
          </Heading>
          <Text fontSize="13px" color="var(--hx-accent)" mt="2px">
            Physician Visits Today
          </Text>
        </Box>

        <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid var(--hx-danger-soft)" bg="white" shadow="xs">
          <HStack justify="space-between">
            <Text fontSize="13px" color="var(--hx-danger)" fontWeight="600">
              Critical / Guarded
            </Text>
            <Badge colorScheme="red" variant="solid" fontSize="13px" borderRadius="full">High Acuity</Badge>
          </HStack>
          <Heading size="md" color="#B91C1C" mt="2px">
            {summaryStats.critical}
          </Heading>
          <Text fontSize="13px" color="var(--hx-danger)" mt="2px">
            Close Monitoring Needed
          </Text>
        </Box>

        <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #e9d8fd" bg="white" shadow="xs">
          <HStack justify="space-between">
            <Text fontSize="13px" color="#6b21a8" fontWeight="600">
              Post-Operative
            </Text>
            <Badge colorScheme="purple" variant="solid" fontSize="13px" borderRadius="full">Surgical</Badge>
          </HStack>
          <Heading size="md" color="#4A3FD1" mt="2px">
            {summaryStats.postOp}
          </Heading>
          <Text fontSize="13px" color="#8b5cf6" mt="2px">
            Surgical Round Reviews
          </Text>
        </Box>

        <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid var(--hx-success-soft)" bg="white" shadow="xs">
          <HStack justify="space-between">
            <Text fontSize="13px" color="var(--hxp-green-ink)" fontWeight="600">
              Pharmacy Indents
            </Text>
            <Badge colorScheme="green" variant="solid" fontSize="13px" borderRadius="full">Dispatched</Badge>
          </HStack>
          <Heading size="md" color="#16a34a" mt="2px">
            {summaryStats.withIndents}
          </Heading>
          <Text fontSize="13px" color="var(--hxp-green-ink)" mt="2px">
            Ward Indents Sent
          </Text>
        </Box>
      </SimpleGrid>

      {/* ── 3. FILTER & SEARCH CONTROLS ROW ── */}
      <Box bg="white" p="14px 18px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs" mb="14px">
        <Flex
          direction={{ base: "column", md: "row" }}
          gap="10px"
          align={{ base: "stretch", md: "center" }}
          flexWrap="wrap"
        >
          {/* Search Box */}
          <HStack flex="1" minW={{ base: "100%", md: "260px" }} bg="#F1F1F1" border="1px solid #EFEFEF" borderRadius="6px" px="10px" h="32px">
            <Search size={13} color="#6B6B75" />
            <Input
              variant="unstyled"
              fontSize="13px"
              placeholder="Search Patient, UMR, Bed, Doctor, Indent #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </HStack>

          {/* Round Type Filter */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "170px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={roundTypeFilter}
            onChange={(e) => setRoundTypeFilter(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
          >
            <option value="all">All Round Types</option>
            <option value="Morning Round">Morning Round</option>
            <option value="Evening Round">Evening Round</option>
            <option value="Night Review">Night Review</option>
            <option value="SOS / Emergency">SOS / Emergency</option>
            <option value="ICU Multi-Disciplinary">ICU Multi-Disciplinary</option>
          </Select>

          {/* Condition Filter */}
          <Select
            size="sm"
            h="32px"
            maxW={{ base: "100%", md: "160px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
          >
            <option value="all">All Conditions</option>
            <option value="Stable">Stable</option>
            <option value="Improving">Improving</option>
            <option value="Guarded">Guarded</option>
            <option value="Critical">Critical</option>
            <option value="Post-Operative">Post-Operative</option>
          </Select>

          {/* Date Filter */}
          <Input
            type="date"
            size="sm"
            h="32px"
            w={{ base: "100%", md: "140px" }}
            borderRadius="6px"
            borderColor="#EFEFEF"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            bg="#F1F1F1"
            fontSize="13px"
          />

          {/* Reset Filters Button */}
          {(searchQuery || roundTypeFilter !== "all" || conditionFilter !== "all" || dateFilter) && (
            <Button
              size="sm"
              h="32px"
              variant="ghost"
              color="#B91C1C"
              fontSize="13px"
              leftIcon={<X size={12} />}
              onClick={() => {
                setSearchQuery("");
                setRoundTypeFilter("all");
                setConditionFilter("all");
                setDateFilter("");
              }}
            >
              Reset Filters
            </Button>
          )}
        </Flex>
      </Box>

      {/* ── 4. DOCTOR ROUNDS DATA TABLE ── */}
      {loading ? (
        <Center py="80px">
          <VStack spacing="12px">
            <Spinner size="xl" color="#111111" thickness="4px" />
            <Text fontSize="14px" color="#5f6b7a" fontWeight="500">
              Loading Inpatient Doctor Daily Rounds...
            </Text>
          </VStack>
        </Center>
      ) : rounds.length === 0 ? (
        <Box bg="white" p="60px 20px" borderRadius="8px" border="1px solid var(--hx-line-soft)" textAlign="center">
          <Center mb="12px">
            <FileText size={42} color="#94a3b8" />
          </Center>
          <Heading size="md" color="#161616" mb="6px">
            No Doctor Daily Rounds Recorded
          </Heading>
          <Text fontSize="13px" color="#6B6B75" mb="18px">
            No rounds found matching the filters. Record physician rounds, investigations, and ward medicine indents.
          </Text>
          <Button
            size="sm"
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            leftIcon={<Plus size={14} />}
            onClick={handleOpenAdd}
          >
            Record First Doctor Round
          </Button>
        </Box>
      ) : (
        <Box bg="white" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="sm" overflow="hidden">
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc" borderBottom="1px solid #EFEFEF">
                <Tr>
                  <Th color="var(--hx-muted)" fontSize="13px" py="12px">Date & Type</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Inpatient Details</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Attending Doctor</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Condition</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Vitals Snapshot</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Clinical Assessment</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Investigations</Th>
                  <Th color="var(--hx-muted)" fontSize="13px">Pharmacy Ward Indent</Th>
                  <Th color="var(--hx-muted)" fontSize="13px" textAlign="right">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {rounds.map((round) => {
                  let vitals = {};
                  let invs = [];
                  let meds = [];
                  try {
                    vitals = typeof round.vital_signs === "string" ? JSON.parse(round.vital_signs) : round.vital_signs || {};
                  } catch (e) {}
                  try {
                    invs = typeof round.investigations_ordered === "string" ? JSON.parse(round.investigations_ordered) : round.investigations_ordered || [];
                  } catch (e) {}
                  try {
                    meds = typeof round.medications_prescribed === "string" ? JSON.parse(round.medications_prescribed) : round.medications_prescribed || [];
                  } catch (e) {}

                  return (
                    <Tr
                      key={round.progress_id}
                      _hover={{ bg: "#F1F1F1", cursor: "pointer" }}
                      transition="background 0.15s ease"
                      onClick={() => handleOpenView(round)}
                    >
                      {/* Date & Round Type */}
                      <Td py="10px">
                        <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                          {round.progress_date ? new Date(round.progress_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "N/A"}
                        </Text>
                        <HStack spacing="4px" mt="2px">
                          <Clock size={10} color="#6B6B75" />
                          <Text fontSize="13px" color="var(--hx-muted)">
                            {round.progress_date ? new Date(round.progress_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                          </Text>
                        </HStack>
                        <Badge colorScheme="blue" variant="subtle" fontSize="13px" px="5px" py="1px" mt="3px" borderRadius="4px">
                          {round.round_type || "Morning Round"}
                        </Badge>
                      </Td>

                      {/* Inpatient Details */}
                      <Td>
                        <Text fontSize="13px" fontWeight="600" color="#161616">
                          {round.patient_first_name} {round.patient_last_name}
                        </Text>
                        <HStack spacing="6px" mt="2px">
                          <Badge colorScheme="gray" variant="outline" fontSize="13px">
                            {round.umr_no || "UMR-N/A"}
                          </Badge>
                          <Text fontSize="13px" color="var(--hx-muted)">
                            {round.gender || ""}{round.age ? `, ${round.age}y` : ""}
                          </Text>
                        </HStack>
                        <Text fontSize="13px" color="var(--hx-ink)" fontWeight="500" mt="1px">
                          Bed {round.bed_number || "N/A"}, {round.ward_name || "General Ward"}
                        </Text>
                      </Td>

                      {/* Doctor */}
                      <Td>
                        <HStack spacing="6px">
                          <Avatar size="xs" name={round.doctor_name || "Doctor"} bg="#111111" color="white" />
                          <Box>
                            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              {round.doctor_name ? `Dr. ${round.doctor_name}` : "Attending Doctor"}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-muted)">
                              {round.doctor_specialization || "Inpatient Care"}
                            </Text>
                          </Box>
                        </HStack>
                      </Td>

                      {/* Condition */}
                      <Td>
                        {renderConditionBadge(round.patient_condition)}
                      </Td>

                      {/* Vitals Snapshot */}
                      <Td>
                        <VStack align="flex-start" spacing="2px">
                          <HStack spacing="8px" fontSize="13px">
                            <Text color="#475569">
                              BP: <strong>{vitals.bp_systolic && vitals.bp_diastolic ? `${vitals.bp_systolic}/${vitals.bp_diastolic}` : "-"}</strong>
                            </Text>
                            <Text color="#475569">
                              HR: <strong>{vitals.pulse ? `${vitals.pulse} bpm` : "-"}</strong>
                            </Text>
                          </HStack>
                          <HStack spacing="8px" fontSize="13px">
                            <Text color="#475569">
                              T: <strong>{vitals.temperature ? `${vitals.temperature}°F` : "-"}</strong>
                            </Text>
                            <Text color="#475569">
                              SpO2: <strong>{vitals.spo2 ? `${vitals.spo2}%` : "-"}</strong>
                            </Text>
                          </HStack>
                        </VStack>
                      </Td>

                      {/* Clinical Assessment Preview */}
                      <Td maxW="200px">
                        <Text fontSize="13px" color="var(--hx-ink)" fontWeight="500" noOfLines={1}>
                          {round.assessment || round.subjective || "Clinical progress logged"}
                        </Text>
                        <Text fontSize="13px" color="var(--hx-muted)" noOfLines={1} mt="2px">
                          Plan: {round.plan || "Management as per protocol"}
                        </Text>
                      </Td>

                      {/* Investigations */}
                      <Td>
                        {invs.length > 0 ? (
                          <HStack spacing="4px">
                            <FlaskConical size={12} color="#4A3FD1" />
                            <Badge colorScheme="purple" variant="subtle" fontSize="13px" px="6px">
                              {invs.length} Ordered
                            </Badge>
                          </HStack>
                        ) : (
                          <Text fontSize="13px" color="var(--hx-muted)">None</Text>
                        )}
                      </Td>

                      {/* Pharmacy Ward Indent */}
                      <Td>
                        {round.pharmacy_request_number ? (
                          <VStack align="flex-start" spacing="2px">
                            <Badge colorScheme="green" variant="solid" fontSize="13px" px="5px" borderRadius="3px">
                              {round.pharmacy_request_number}
                            </Badge>
                            <Text fontSize="13px" color="var(--hx-muted)">
                              {round.pharmacy_request_status || "PENDING"}
                            </Text>
                          </VStack>
                        ) : meds.length > 0 ? (
                          <Badge colorScheme="blue" variant="subtle" fontSize="13px">
                            {meds.length} Meds
                          </Badge>
                        ) : (
                          <Text fontSize="13px" color="var(--hx-muted)">No Indent</Text>
                        )}
                      </Td>

                      {/* Actions */}
                      <Td textAlign="right" onClick={(e) => e.stopPropagation()}>
                        <HStack spacing="4px" justify="flex-end">
                          <Tooltip label="View Complete Round Details" fontSize="13px">
                            <IconButton
                              size="xs"
                              icon={<Eye size={13} />}
                              variant="ghost"
                              color="#111111"
                              onClick={() => handleOpenView(round)}
                              aria-label="View Details"
                            />
                          </Tooltip>
                          <Tooltip label="Edit Round" fontSize="13px">
                            <IconButton
                              size="xs"
                              icon={<Edit size={13} />}
                              variant="ghost"
                              color="#5f6b7a"
                              onClick={() => handleOpenEdit(round)}
                              aria-label="Edit"
                            />
                          </Tooltip>
                          <Tooltip label="Delete Round" fontSize="13px">
                            <IconButton
                              size="xs"
                              icon={<Trash2 size={13} />}
                              variant="ghost"
                              color="#B91C1C"
                              onClick={() => handleDelete(round.progress_id)}
                              aria-label="Delete"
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
        </Box>
      )}

      {/* ── 5. RECORD / EDIT DOCTOR ROUND MODAL (Supports Fullscreen & Clinical Multi-Tabs) ── */}
      <Modal
        isOpen={isAddOpen}
        onClose={onAddClose}
        size={isFullscreen ? "full" : "6xl"}
        isCentered
        scrollBehavior="inside"
      >
        <ModalOverlay bg="blackAlpha.600" />
        <ModalContent borderRadius={isFullscreen ? "0" : "10px"} overflow="hidden" maxH="94vh">
          {/* Modal Header */}
          <ModalHeader bg="#fafbfc" borderBottom="1px solid #EFEFEF" py="12px" px="18px">
            <Flex justify="space-between" align="center" pr="30px">
              <HStack spacing="10px">
                <Box p="6px" bg="#F0EEFE" borderRadius="6px" color="#111111">
                  <Stethoscope size={18} />
                </Box>
                <Box>
                  <Heading fontSize="16px" fontWeight="600" color="#161616">
                    {editingRoundId ? "Edit Doctor Daily Round" : "Record Doctor Daily Round & IP Investigation"}
                  </Heading>
                  <Text fontSize="13px" color="var(--hx-muted)" fontWeight="normal">
                    Physician progress evaluation, systemic examination, diagnostic workup, and ward pharmacy request
                  </Text>
                </Box>
              </HStack>

              {/* Fullscreen Toggle Button */}
              <Tooltip label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"} fontSize="13px">
                <IconButton
                  size="sm"
                  variant="ghost"
                  color="#5f6b7a"
                  icon={isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  aria-label="Toggle Fullscreen"
                />
              </Tooltip>
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody p="0" bg="#F1F1F1">
            <form id="doctor-round-form" onSubmit={handleSubmit}>
              <Tabs isFitted variant="enclosed" colorScheme="blue">
                <TabList bg="#fafbfc" borderBottom="1px solid #EFEFEF" px="16px">
                  <Tab fontSize="13px" fontWeight="600" py="10px">
                    <HStack spacing="6px">
                      <User size={13} />
                      <Text>1. Patient & Meta</Text>
                    </HStack>
                  </Tab>
                  <Tab fontSize="13px" fontWeight="600" py="10px">
                    <HStack spacing="6px">
                      <Activity size={13} />
                      <Text>2. Vitals & Systemic Exam</Text>
                    </HStack>
                  </Tab>
                  <Tab fontSize="13px" fontWeight="600" py="10px">
                    <HStack spacing="6px">
                      <FileText size={13} />
                      <Text>3. SOAP Assessment & Plan</Text>
                    </HStack>
                  </Tab>
                  <Tab fontSize="13px" fontWeight="600" py="10px">
                    <HStack spacing="6px">
                      <FlaskConical size={13} />
                      <Text>4. Investigations & Labs</Text>
                      {formData.investigations_ordered.length > 0 && (
                        <Badge colorScheme="purple" borderRadius="full" fontSize="13px">
                          {formData.investigations_ordered.length}
                        </Badge>
                      )}
                    </HStack>
                  </Tab>
                  <Tab fontSize="13px" fontWeight="600" py="10px">
                    <HStack spacing="6px">
                      <Pill size={13} />
                      <Text>5. Medications & Pharmacy Indent</Text>
                      {formData.medications_prescribed.length > 0 && (
                        <Badge colorScheme="green" borderRadius="full" fontSize="13px">
                          {formData.medications_prescribed.length}
                        </Badge>
                      )}
                    </HStack>
                  </Tab>
                </TabList>

                <TabPanels p="18px">
                  {/* ── TAB 1: PATIENT & ROUND METADATA ── */}
                  <TabPanel p="0">
                    <VStack spacing="16px" align="stretch">
                      {/* Patient Selection Card */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Select Admitted Patient
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.patient_id}
                              onChange={handlePatientSelect}
                              placeholder="-- Choose Admitted Patient --"
                              bg="#F1F1F1"
                            >
                              {admittedPatients.map((p) => (
                                <option key={p.patient_id} value={p.patient_id}>
                                  {p.first_name} {p.last_name} ({p.umr_no}), Bed {p.bed_number || "N/A"}, {p.ward_name || "General"}
                                </option>
                              ))}
                            </Select>
                            <FormHelperText fontSize="13px" color="var(--hx-muted)">
                              Listing all currently admitted patients across hospital wards
                            </FormHelperText>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Attending / Rounding Physician
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.doctor_id}
                              onChange={(e) => setFormData({ ...formData, doctor_id: e.target.value })}
                              bg="#F1F1F1"
                            >
                              {doctorsList.map((doc) => (
                                <option key={doc.employee_id} value={doc.employee_id}>
                                  Dr. {doc.first_name} {doc.last_name} ({doc.specialization || "Consultant"})
                                </option>
                              ))}
                            </Select>
                          </FormControl>
                        </SimpleGrid>

                        {/* Selected Inpatient Quick Info Banner */}
                        {selectedPatientObj && (
                          <Box mt="14px" p="12px 14px" bg="#F0EEFE" borderRadius="8px" border="1px solid #bfdbfe">
                            <SimpleGrid columns={{ base: 2, sm: 3, md: 6 }} spacing="10px" fontSize="13px">
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">Patient Name</Text>
                                <Text fontWeight="700" color="#111111">
                                  {selectedPatientObj.first_name} {selectedPatientObj.last_name}
                                </Text>
                              </Box>
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">UMR Number</Text>
                                <Text fontWeight="600" color="#161616">{selectedPatientObj.umr_no}</Text>
                              </Box>
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">Bed & Ward</Text>
                                <Text fontWeight="600" color="#161616">
                                  Bed {selectedPatientObj.bed_number} ({selectedPatientObj.ward_name})
                                </Text>
                              </Box>
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">Age & Gender</Text>
                                <Text fontWeight="600" color="#161616">
                                  {selectedPatientObj.age}y / {selectedPatientObj.gender}
                                </Text>
                              </Box>
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">Blood Group</Text>
                                <Text fontWeight="600" color="#161616">{selectedPatientObj.blood_group || "O+"}</Text>
                              </Box>
                              <Box>
                                <Text color="var(--hx-muted)" fontSize="13px">Admission #</Text>
                                <Text fontWeight="600" color="#161616">{selectedPatientObj.admission_number || "ADM-CURRENT"}</Text>
                              </Box>
                            </SimpleGrid>
                          </Box>
                        )}
                      </Box>

                      {/* Round Timing & Clinical Status */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <Heading size="xs" color="var(--hx-ink)" mb="12px">
                          Round Classification & Patient Acuity
                        </Heading>
                        <SimpleGrid columns={{ base: 1, md: 3 }} spacing="14px">
                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Round Date & Time
                            </FormLabel>
                            <Input
                              type="datetime-local"
                              size="sm"
                              borderRadius="6px"
                              value={formData.round_date}
                              onChange={(e) => setFormData({ ...formData, round_date: e.target.value })}
                              bg="#F1F1F1"
                            />
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Round Type / Shift
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.round_type}
                              onChange={(e) => setFormData({ ...formData, round_type: e.target.value })}
                              bg="#F1F1F1"
                            >
                              <option value="Morning Round">Morning Round (Primary Consultant)</option>
                              <option value="Evening Round">Evening Round (Review)</option>
                              <option value="Night Review">Night Review (Duty MO)</option>
                              <option value="SOS / Emergency">SOS / Emergency Call</option>
                              <option value="ICU Multi-Disciplinary">ICU Multi-Disciplinary Round</option>
                            </Select>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Patient General Condition
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.patient_condition}
                              onChange={(e) => setFormData({ ...formData, patient_condition: e.target.value })}
                              bg="#F1F1F1"
                            >
                              <option value="Stable">Stable (Routine Care)</option>
                              <option value="Improving">Improving (Resolving)</option>
                              <option value="Guarded">Guarded (High Risk / Frail)</option>
                              <option value="Post-Operative">Post-Operative (Day 1-3)</option>
                              <option value="Critical">Critical (ICU / Step-down)</option>
                            </Select>
                          </FormControl>
                        </SimpleGrid>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* ── TAB 2: VITALS & SYSTEMIC EXAMINATION ── */}
                  <TabPanel p="0">
                    <VStack spacing="16px" align="stretch">
                      {/* Vitals Grid */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <Heading size="xs" color="var(--hx-ink)" mb="12px">
                          Clinical Vital Signs Recorded During Round
                        </Heading>
                        <SimpleGrid columns={{ base: 2, sm: 3, md: 4 }} spacing="12px">
                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">BP Systolic (mmHg)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 120"
                              value={formData.vital_signs.bp_systolic}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, bp_systolic: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">BP Diastolic (mmHg)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 80"
                              value={formData.vital_signs.bp_diastolic}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, bp_diastolic: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Pulse / Heart Rate (bpm)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 74"
                              value={formData.vital_signs.pulse}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, pulse: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Temperature (°F)</FormLabel>
                            <Input
                              type="number"
                              step="0.1"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 98.6"
                              value={formData.vital_signs.temperature}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, temperature: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">SpO2 Saturation (%)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 98"
                              value={formData.vital_signs.spo2}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, spo2: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Respiratory Rate (/min)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 18"
                              value={formData.vital_signs.respiratory_rate}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, respiratory_rate: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Blood Glucose (mg/dL)</FormLabel>
                            <Input
                              type="number"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 110"
                              value={formData.vital_signs.blood_glucose}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, blood_glucose: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Conscious Level / GCS</FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.vital_signs.conscious_level}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, conscious_level: e.target.value },
                                })
                              }
                            >
                              <option value="Alert">Alert (GCS 15)</option>
                              <option value="Drowsy">Drowsy / Lethargic (GCS 12-14)</option>
                              <option value="Stuporous">Stuporous (GCS 9-11)</option>
                              <option value="Comatose">Comatose (GCS ≤ 8)</option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Body Weight (kg)</FormLabel>
                            <Input
                              type="number"
                              step="0.1"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 70"
                              value={formData.vital_signs.weight_kg || ""}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, weight_kg: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Height (cm)</FormLabel>
                            <Input
                              type="number"
                              step="0.1"
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. 170"
                              value={formData.vital_signs.height_cm || ""}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  vital_signs: { ...formData.vital_signs, height_cm: e.target.value },
                                })
                              }
                            />
                          </FormControl>
                        </SimpleGrid>

                        {/* Pain Score Slider */}
                        <Box mt="14px" p="10px 14px" bg="#F1F1F1" borderRadius="8px" border="1px solid #EFEFEF">
                          <Flex justify="space-between" align="center" mb="6px">
                            <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Pain Score (0 - 10 Numeric Rating Scale)
                            </Text>
                            <Badge
                              colorScheme={
                                formData.vital_signs.pain_score > 7
                                  ? "red"
                                  : formData.vital_signs.pain_score > 3
                                  ? "orange"
                                  : "green"
                              }
                              variant="solid"
                              fontSize="13px"
                              px="8px"
                              borderRadius="full"
                            >
                              Score: {formData.vital_signs.pain_score} / 10
                            </Badge>
                          </Flex>
                          <Slider
                            value={formData.vital_signs.pain_score}
                            min={0}
                            max={10}
                            step={1}
                            onChange={(val) =>
                              setFormData({
                                ...formData,
                                vital_signs: { ...formData.vital_signs, pain_score: val },
                              })
                            }
                          >
                            <SliderTrack bg="#E5E5E5">
                              <SliderFilledTrack bg="#111111" />
                            </SliderTrack>
                            <SliderThumb boxSize={4} bg="#111111" />
                          </Slider>
                        </Box>
                      </Box>

                      {/* Systemic Physical Examination */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <Heading size="xs" color="var(--hx-ink)" mb="12px">
                          Systemic Physical Examination (Real Hospital Fields)
                        </Heading>
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Cardiovascular System (CVS)
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              value={formData.systemic_examination.cvs}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  systemic_examination: { ...formData.systemic_examination, cvs: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Respiratory System (RS / Chest)
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              value={formData.systemic_examination.respiratory}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  systemic_examination: { ...formData.systemic_examination, respiratory: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Abdomen & Gastrointestinal
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              value={formData.systemic_examination.abdomen}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  systemic_examination: { ...formData.systemic_examination, abdomen: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Central Nervous System (CNS)
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              value={formData.systemic_examination.cns}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  systemic_examination: { ...formData.systemic_examination, cns: e.target.value },
                                })
                              }
                            />
                          </FormControl>

                          <FormControl gridColumn={{ base: "span 1", md: "span 2" }}>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Surgical Site / Wound / Drain Output
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              value={formData.systemic_examination.wound_drains}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  systemic_examination: { ...formData.systemic_examination, wound_drains: e.target.value },
                                })
                              }
                            />
                          </FormControl>
                        </SimpleGrid>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* ── TAB 3: SOAP CLINICAL NOTES & PLAN ── */}
                  <TabPanel p="0">
                    <VStack spacing="14px" align="stretch">
                      {/* SOAP Notes */}
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                        <Box bg="white" p="14px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                          <HStack spacing="6px" mb="6px">
                            <Badge colorScheme="blue" variant="solid" fontSize="13px">S</Badge>
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Subjective Complaints</Text>
                          </HStack>
                          <Textarea
                            size="sm"
                            rows={3}
                            borderRadius="6px"
                            placeholder="Patient's complaints today, pain quality, appetite, sleep, overnight issues..."
                            value={formData.subjective}
                            onChange={(e) => setFormData({ ...formData, subjective: e.target.value })}
                          />
                        </Box>

                        <Box bg="white" p="14px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                          <HStack spacing="6px" mb="6px">
                            <Badge colorScheme="teal" variant="solid" fontSize="13px">O</Badge>
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Objective Clinical Findings</Text>
                          </HStack>
                          <Textarea
                            size="sm"
                            rows={3}
                            borderRadius="6px"
                            placeholder="Physical exam findings, clinical observation summary, nurse reports..."
                            value={formData.objective}
                            onChange={(e) => setFormData({ ...formData, objective: e.target.value })}
                          />
                        </Box>

                        <Box bg="white" p="14px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                          <HStack spacing="6px" mb="6px">
                            <Badge colorScheme="purple" variant="solid" fontSize="13px">A</Badge>
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Assessment & Diagnosis Progression</Text>
                          </HStack>
                          <Textarea
                            size="sm"
                            rows={3}
                            borderRadius="6px"
                            placeholder="Current clinical impression, diagnosis progression, complications if any..."
                            value={formData.assessment}
                            onChange={(e) => setFormData({ ...formData, assessment: e.target.value })}
                          />
                        </Box>

                        <Box bg="white" p="14px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                          <HStack spacing="6px" mb="6px">
                            <Badge colorScheme="green" variant="solid" fontSize="13px">P</Badge>
                            <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Treatment Plan for Today</Text>
                          </HStack>
                          <Textarea
                            size="sm"
                            rows={3}
                            borderRadius="6px"
                            placeholder="Today's goals, active treatment changes, consultant directives..."
                            value={formData.plan}
                            onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
                          />
                        </Box>
                      </SimpleGrid>

                      {/* Diet & Nursing Instructions */}
                      <Box bg="white" p="14px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Diet Orders
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.diet_advice}
                              onChange={(e) => setFormData({ ...formData, diet_advice: e.target.value })}
                            >
                              <option value="Normal Diet">Normal Diet</option>
                              <option value="Soft Diet">Soft Diet</option>
                              <option value="Liquid Diet">Liquid Diet</option>
                              <option value="Diabetic Diet">Diabetic Diet</option>
                              <option value="Renal Diet (Low Protein)">Renal Diet (Low Protein)</option>
                              <option value="Low Salt / Cardiac Diet">Low Salt / Cardiac Diet</option>
                              <option value="Nil by Mouth (NPO)">Nil by Mouth (NPO)</option>
                            </Select>
                          </FormControl>

                          <FormControl>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Special Nursing Instructions
                            </FormLabel>
                            <Input
                              size="sm"
                              borderRadius="6px"
                              placeholder="e.g. Strict intake/output charting, nebulize q4h, elevate limb..."
                              value={formData.nursing_instructions}
                              onChange={(e) => setFormData({ ...formData, nursing_instructions: e.target.value })}
                            />
                          </FormControl>
                        </SimpleGrid>
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* ── TAB 4: REAL HOSPITAL INVESTIGATIONS & LABS ── */}
                  <TabPanel p="0">
                    <VStack spacing="16px" align="stretch">
                      {/* Quick Pre-Set Investigation Chips */}
                      <Box bg="white" p="14px 16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <HStack spacing="6px" mb="8px">
                          <FlaskConical size={14} color="#111111" />
                          <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">
                            Quick-Add Common Hospital Investigations
                          </Text>
                          <Text fontSize="13px" color="var(--hx-muted)">(Click to add test)</Text>
                        </HStack>
                        <Flex flexWrap="wrap" gap="6px">
                          {QUICK_INVESTIGATIONS.map((q, idx) => (
                            <Button
                              key={idx}
                              size="xs"
                              variant="outline"
                              borderColor="#EFEFEF"
                              bg="#F1F1F1"
                              color="#161616"
                              _hover={{ bg: "#F0EEFE", borderColor: "#bfdbfe", color: "#111111" }}
                              borderRadius="6px"
                              leftIcon={<Plus size={10} />}
                              onClick={() => handleAddInvestigation(q)}
                            >
                              {q.test_name}
                            </Button>
                          ))}
                        </Flex>
                      </Box>

                      {/* Investigations Order Table */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <Flex justify="space-between" align="center" mb="12px">
                          <Heading size="xs" color="var(--hx-ink)">
                            Ordered Diagnostic Investigations ({formData.investigations_ordered.length})
                          </Heading>
                          <Button
                            size="xs"
                            leftIcon={<Plus size={12} />}
                            bg="#111111"
                            color="white"
                            _hover={{ bg: "#262629" }}
                            onClick={() =>
                              handleAddInvestigation({
                                category: "Laboratory",
                                test_name: "Custom Test",
                                priority: "Routine",
                                notes: "",
                              })
                            }
                          >
                            + Add Custom Test
                          </Button>
                        </Flex>

                        {formData.investigations_ordered.length === 0 ? (
                          <Box p="24px" textAlign="center" bg="#F1F1F1" borderRadius="8px" border="1px dashed #cbd5e1">
                            <Text fontSize="13px" color="var(--hx-muted)">
                              No investigations ordered yet. Click any quick-add chip above or add a custom test.
                            </Text>
                          </Box>
                        ) : (
                          <TableContainer>
                            <Table variant="simple" size="sm">
                              <Thead bg="#F1F1F1">
                                <Tr>
                                  <Th fontSize="13px">Category</Th>
                                  <Th fontSize="13px">Test Name</Th>
                                  <Th fontSize="13px">Priority</Th>
                                  <Th fontSize="13px">Clinical Indication / Reason</Th>
                                  <Th fontSize="13px" textAlign="right">Action</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {formData.investigations_ordered.map((inv, idx) => (
                                  <Tr key={idx}>
                                    <Td w="140px">
                                      <Select
                                        size="xs"
                                        borderRadius="4px"
                                        value={inv.category}
                                        onChange={(e) => {
                                          const updated = [...formData.investigations_ordered];
                                          updated[idx].category = e.target.value;
                                          setFormData({ ...formData, investigations_ordered: updated });
                                        }}
                                      >
                                        <option value="Laboratory">Laboratory</option>
                                        <option value="Cardiology">Cardiology</option>
                                        <option value="Bedside PoC">Bedside PoC</option>
                                      </Select>
                                    </Td>
                                    <Td>
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        value={inv.test_name}
                                        onChange={(e) => {
                                          const updated = [...formData.investigations_ordered];
                                          updated[idx].test_name = e.target.value;
                                          setFormData({ ...formData, investigations_ordered: updated });
                                        }}
                                      />
                                    </Td>
                                    <Td w="110px">
                                      <Select
                                        size="xs"
                                        borderRadius="4px"
                                        value={inv.priority}
                                        onChange={(e) => {
                                          const updated = [...formData.investigations_ordered];
                                          updated[idx].priority = e.target.value;
                                          setFormData({ ...formData, investigations_ordered: updated });
                                        }}
                                      >
                                        <option value="Routine">Routine</option>
                                        <option value="Urgent">Urgent</option>
                                        <option value="STAT">STAT (Emergency)</option>
                                      </Select>
                                    </Td>
                                    <Td>
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        placeholder="Reason / Notes..."
                                        value={inv.notes}
                                        onChange={(e) => {
                                          const updated = [...formData.investigations_ordered];
                                          updated[idx].notes = e.target.value;
                                          setFormData({ ...formData, investigations_ordered: updated });
                                        }}
                                      />
                                    </Td>
                                    <Td textAlign="right" w="60px">
                                      <IconButton
                                        size="xs"
                                        icon={<X size={12} />}
                                        variant="ghost"
                                        color="#B91C1C"
                                        onClick={() => handleRemoveInvestigation(idx)}
                                        aria-label="Remove Test"
                                      />
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </TableContainer>
                        )}
                      </Box>

                      {/* Diagnostic Review & Findings Text */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                          Diagnostic Findings & Investigation Review Notes
                        </FormLabel>
                        <Textarea
                          size="sm"
                          rows={3}
                          borderRadius="6px"
                          placeholder="Document review of today's lab reports, imaging findings (e.g., CBC Hb 11.2, Chest X-ray clear, S. Creatinine 0.9 mg/dL)..."
                          value={formData.investigation_findings}
                          onChange={(e) => setFormData({ ...formData, investigation_findings: e.target.value })}
                        />
                      </Box>
                    </VStack>
                  </TabPanel>

                  {/* ── TAB 5: MEDICATIONS & AUTOMATED PHARMACY WARD INDENT ── */}
                  <TabPanel p="0">
                    <VStack spacing="14px" align="stretch">
                      {/* Notice Banner */}
                      <Alert status="info" borderRadius="8px" fontSize="13px" bg="var(--hx-accent-soft)" borderColor="var(--hx-accent-soft)" borderWidth="1px">
                        <AlertIcon as={ShoppingCart} color="#111111" />
                        <Box>
                          <Text fontWeight="600" color="#1e40af">
                            Automated Pharmacy Ward Indent Generation
                          </Text>
                          <Text color="var(--hx-accent)" fontSize="13px">
                            Medicines written here will automatically generate an official <strong>Ward Pharmacy Request (Medicine Request)</strong> and be dispatched directly to the Pharmacy Store for fulfillment.
                          </Text>
                        </Box>
                      </Alert>

                      {/* Store & Priority Selection */}
                      <Box bg="white" p="14px 16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <SimpleGrid columns={{ base: 1, md: 2 }} spacing="14px">
                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Destination Pharmacy Store
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.pharmacy_store_id}
                              onChange={(e) => setFormData({ ...formData, pharmacy_store_id: e.target.value })}
                              bg="#F1F1F1"
                            >
                              {pharmacyStores.map((store) => (
                                <option key={store.store_id} value={store.store_id}>
                                  {store.store_name} ({store.store_type || "Pharmacy"})
                                </option>
                              ))}
                            </Select>
                            <FormHelperText fontSize="13px" color="var(--hx-muted)">
                              Store that will dispense the medicine indent for this inpatient ward
                            </FormHelperText>
                          </FormControl>

                          <FormControl isRequired>
                            <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                              Ward Indent Priority
                            </FormLabel>
                            <Select
                              size="sm"
                              borderRadius="6px"
                              value={formData.pharmacy_priority}
                              onChange={(e) => setFormData({ ...formData, pharmacy_priority: e.target.value })}
                              bg="#F1F1F1"
                            >
                              <option value="NORMAL">Normal Ward Order</option>
                              <option value="URGENT">Urgent / Priority</option>
                              <option value="STAT">STAT / Immediate Life Support</option>
                            </Select>
                          </FormControl>
                        </SimpleGrid>
                      </Box>

                      {/* Medicine Search & Autocomplete Row */}
                      <Box bg="white" p="14px 16px" borderRadius="8px" border="1px solid var(--hx-line-soft)" position="relative">
                        <FormLabel fontSize="13px" fontWeight="600" color="var(--hx-ink)" mb="6px">
                          Search Pharmacy Stock / Drug Master
                        </FormLabel>
                        <HStack spacing="10px">
                          <Box flex="1" position="relative">
                            <Input
                              size="sm"
                              borderRadius="6px"
                              placeholder="Type medicine name (e.g. Paracetamol, Ceftriaxone, Pantoprazole)..."
                              value={medQuery}
                              onChange={(e) => setMedQuery(e.target.value)}
                              bg="#F1F1F1"
                            />
                            {/* Autocomplete Dropdown */}
                            {medSuggestions.length > 0 && (
                              <Box
                                position="absolute"
                                top="100%"
                                left="0"
                                right="0"
                                zIndex="50"
                                bg="white"
                                borderRadius="6px"
                                shadow="md"
                                border="1px solid #EFEFEF"
                                mt="2px"
                                maxH="180px"
                                overflowY="auto"
                              >
                                {medSuggestions.map((med) => (
                                  <Box
                                    key={med.item_id}
                                    p="8px 12px"
                                    _hover={{ bg: "#F0EEFE", cursor: "pointer" }}
                                    borderBottom="1px solid #f1f5f9"
                                    onClick={() => {
                                      handleAddMedicationRow({
                                        item_id: med.item_id,
                                        item_name: med.item_name,
                                        form: "Tablet",
                                        dosage: "500 mg",
                                        route: "Oral",
                                        frequency: "BD",
                                        duration: "3 Days",
                                        quantity: 6,
                                        instructions: "After food",
                                      });
                                    }}
                                  >
                                    <Flex justify="space-between" align="center">
                                      <Box>
                                        <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                                          {med.item_name}
                                        </Text>
                                        <Text fontSize="13px" color="var(--hx-muted)">
                                          Code: {med.item_code}
                                        </Text>
                                      </Box>
                                      <Badge colorScheme="green" variant="subtle" fontSize="13px">
                                        Stock: {med.available_stock || 0}
                                      </Badge>
                                    </Flex>
                                  </Box>
                                ))}
                              </Box>
                            )}
                          </Box>

                          <Button
                            size="sm"
                            leftIcon={<Plus size={13} />}
                            bg="#111111"
                            color="white"
                            _hover={{ bg: "#262629" }}
                            onClick={() => handleAddMedicationRow()}
                          >
                            Add Custom Drug
                          </Button>
                        </HStack>
                      </Box>

                      {/* Medication Prescribed Table */}
                      <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)">
                        <Flex justify="space-between" align="center" mb="12px">
                          <Heading size="xs" color="var(--hx-ink)">
                            Prescribed Medication Orders ({formData.medications_prescribed.length})
                          </Heading>
                        </Flex>

                        {formData.medications_prescribed.length === 0 ? (
                          <Box p="24px" textAlign="center" bg="#F1F1F1" borderRadius="8px" border="1px dashed #cbd5e1">
                            <Text fontSize="13px" color="var(--hx-muted)">
                              No medications added for this round. Search stock above or click Add Custom Drug.
                            </Text>
                          </Box>
                        ) : (
                          <TableContainer>
                            <Table variant="simple" size="sm">
                              <Thead bg="#F1F1F1">
                                <Tr>
                                  <Th fontSize="13px">Drug / Medicine Name</Th>
                                  <Th fontSize="13px">Form</Th>
                                  <Th fontSize="13px">Dose</Th>
                                  <Th fontSize="13px">Route</Th>
                                  <Th fontSize="13px">Frequency</Th>
                                  <Th fontSize="13px">Days</Th>
                                  <Th fontSize="13px">Qty</Th>
                                  <Th fontSize="13px">Instructions</Th>
                                  <Th fontSize="13px" textAlign="right">Del</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {formData.medications_prescribed.map((med, idx) => (
                                  <Tr key={idx}>
                                    <Td minW="150px">
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.item_name}
                                        onChange={(e) => handleUpdateMedication(idx, "item_name", e.target.value)}
                                        placeholder="e.g. Paracetamol 500mg"
                                      />
                                    </Td>
                                    <Td w="90px">
                                      <Select
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.form}
                                        onChange={(e) => handleUpdateMedication(idx, "form", e.target.value)}
                                      >
                                        <option value="Tablet">Tablet</option>
                                        <option value="Capsule">Capsule</option>
                                        <option value="Injection">Injection</option>
                                        <option value="Infusion">Infusion</option>
                                        <option value="Syrup">Syrup</option>
                                        <option value="Drops">Drops</option>
                                        <option value="Inhaler">Inhaler</option>
                                      </Select>
                                    </Td>
                                    <Td w="80px">
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.dosage}
                                        onChange={(e) => handleUpdateMedication(idx, "dosage", e.target.value)}
                                      />
                                    </Td>
                                    <Td w="90px">
                                      <Select
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.route}
                                        onChange={(e) => handleUpdateMedication(idx, "route", e.target.value)}
                                      >
                                        <option value="Oral">Oral</option>
                                        <option value="IV">IV</option>
                                        <option value="IM">IM</option>
                                        <option value="SC">SC</option>
                                        <option value="Topical">Topical</option>
                                        <option value="Inhalation">Inhalation</option>
                                      </Select>
                                    </Td>
                                    <Td w="80px">
                                      <Select
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.frequency}
                                        onChange={(e) => handleUpdateMedication(idx, "frequency", e.target.value)}
                                      >
                                        <option value="OD">OD</option>
                                        <option value="BD">BD</option>
                                        <option value="TDS">TDS</option>
                                        <option value="QID">QID</option>
                                        <option value="STAT">STAT</option>
                                        <option value="SOS">SOS</option>
                                        <option value="Q4H">Q4H</option>
                                        <option value="Q6H">Q6H</option>
                                      </Select>
                                    </Td>
                                    <Td w="70px">
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.duration}
                                        onChange={(e) => handleUpdateMedication(idx, "duration", e.target.value)}
                                      />
                                    </Td>
                                    <Td w="60px">
                                      <Input
                                        type="number"
                                        size="xs"
                                        borderRadius="4px"
                                        value={med.quantity}
                                        onChange={(e) => handleUpdateMedication(idx, "quantity", e.target.value)}
                                      />
                                    </Td>
                                    <Td>
                                      <Input
                                        size="xs"
                                        borderRadius="4px"
                                        placeholder="Instructions..."
                                        value={med.instructions}
                                        onChange={(e) => handleUpdateMedication(idx, "instructions", e.target.value)}
                                      />
                                    </Td>
                                    <Td textAlign="right" w="40px">
                                      <IconButton
                                        size="xs"
                                        icon={<X size={12} />}
                                        variant="ghost"
                                        color="#B91C1C"
                                        onClick={() => handleRemoveMedication(idx)}
                                        aria-label="Remove Medicine"
                                      />
                                    </Td>
                                  </Tr>
                                ))}
                              </Tbody>
                            </Table>
                          </TableContainer>
                        )}
                      </Box>
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </form>
          </ModalBody>

          {/* Modal Footer */}
          <ModalFooter bg="#fafbfc" borderTop="1px solid #EFEFEF" py="12px" px="18px">
            <HStack spacing="10px">
              <Button
                variant="outline"
                size="sm"
                borderRadius="6px"
                borderColor="#EFEFEF"
                color="#5f6b7a"
                _hover={{ bg: "#F1F1F1" }}
                onClick={onAddClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="doctor-round-form"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                size="sm"
                borderRadius="6px"
                isLoading={submitting}
                leftIcon={formData.medications_prescribed.length > 0 ? <Send size={13} /> : <Check size={13} />}
              >
                {formData.medications_prescribed.length > 0
                  ? "Save Round & Dispatch Pharmacy Indent"
                  : "Save Doctor Round"}
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── 6. VIEW DOCTOR ROUND DETAILS MODAL ── */}
      {selectedRound && (
        <Modal isOpen={isViewOpen} onClose={onViewClose} size="4xl" isCentered scrollBehavior="inside">
          <ModalOverlay bg="blackAlpha.600" />
          <ModalContent borderRadius="8px" overflow="hidden">
            <ModalHeader bg="#fafbfc" borderBottom="1px solid #EFEFEF" py="14px" px="20px">
              <Flex justify="space-between" align="center" pr="24px">
                <HStack spacing="10px">
                  <Avatar size="sm" name={selectedRound.patient_first_name} bg="#111111" color="white" />
                  <Box>
                    <HStack spacing="6px">
                      <Heading fontSize="16px" fontWeight="700" color="#161616">
                        {selectedRound.patient_first_name} {selectedRound.patient_last_name}
                      </Heading>
                      <Badge colorScheme="blue" variant="subtle">
                        {selectedRound.umr_no}
                      </Badge>
                      {renderConditionBadge(selectedRound.patient_condition)}
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-muted)">
                      Bed {selectedRound.bed_number} ({selectedRound.ward_name}), {selectedRound.round_type} on{" "}
                      {new Date(selectedRound.progress_date).toLocaleString()}
                    </Text>
                  </Box>
                </HStack>
              </Flex>
            </ModalHeader>
            <ModalCloseButton />

            <ModalBody p="20px" bg="#F1F1F1">
              <VStack spacing="14px" align="stretch">
                {/* Attending Physician & Pharmacy Indent Alert */}
                <Flex
                  p="10px 14px"
                  bg="white"
                  borderRadius="8px"
                  border="1px solid #EFEFEF"
                  justify="space-between"
                  align="center"
                  flexWrap="wrap"
                  gap="10px"
                >
                  <HStack spacing="8px">
                    <Stethoscope size={16} color="#111111" />
                    <Text fontSize="13px" color="var(--hx-ink)">
                      Rounding Physician: <strong>Dr. {selectedRound.doctor_name || "Doctor"}</strong> (
                      {selectedRound.doctor_specialization || "Consultant"})
                    </Text>
                  </HStack>

                  {selectedRound.pharmacy_request_number && (
                    <HStack spacing="6px" bg="#f0fdf4" p="4px 10px" borderRadius="6px" border="1px solid #bbf7d0">
                      <ShoppingCart size={13} color="#16a34a" />
                      <Text fontSize="13px" fontWeight="600" color="var(--hxp-green-ink)">
                        Indent: {selectedRound.pharmacy_request_number}
                      </Text>
                      <Badge colorScheme="green" variant="solid" fontSize="13px">
                        {selectedRound.pharmacy_request_status || "PENDING"}
                      </Badge>
                    </HStack>
                  )}
                </Flex>

                {/* Vitals Summary Strip */}
                {selectedRound.vital_signs && (
                  <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF">
                    <Heading size="xs" color="var(--hx-ink)" mb="8px">
                      Vital Signs Recorded
                    </Heading>
                    <SimpleGrid columns={{ base: 2, sm: 4, md: 6 }} spacing="10px" fontSize="13px">
                      {(() => {
                        let v = {};
                        try {
                          v = typeof selectedRound.vital_signs === "string" ? JSON.parse(selectedRound.vital_signs) : selectedRound.vital_signs;
                        } catch (e) {}
                        return (
                          <>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Blood Pressure</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.bp_systolic && v.bp_diastolic ? `${v.bp_systolic}/${v.bp_diastolic} mmHg` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Heart Rate</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.pulse ? `${v.pulse} bpm` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Temperature</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.temperature ? `${v.temperature} °F` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Oxygen Saturation</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.spo2 ? `${v.spo2} %` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Resp Rate</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.respiratory_rate ? `${v.respiratory_rate} /min` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Blood Glucose</Text>
                              <Text fontWeight="700" color="#161616">
                                {v.blood_glucose ? `${v.blood_glucose} mg/dL` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Body Weight</Text>
                              <Text fontWeight="700" color="#0284c7">
                                {v.weight_kg || v.weight ? `${v.weight_kg || v.weight} kg` : "-"}
                              </Text>
                            </Box>
                            <Box p="6px 8px" bg="#F1F1F1" borderRadius="6px">
                              <Text color="var(--hx-muted)" fontSize="13px">Height</Text>
                              <Text fontWeight="700" color="#0284c7">
                                {v.height_cm || v.height ? `${v.height_cm || v.height} cm` : "-"}
                              </Text>
                            </Box>
                          </>
                        );
                      })()}
                    </SimpleGrid>
                  </Box>
                )}

                {/* SOAP Note Blocks */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing="12px">
                  <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #EFEFEF">
                    <HStack spacing="6px" mb="4px">
                      <Badge colorScheme="blue" variant="solid" fontSize="13px">S</Badge>
                      <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Subjective Complaints</Text>
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-ink-2)" whiteSpace="pre-wrap">
                      {selectedRound.subjective || "No complaints reported"}
                    </Text>
                  </Box>

                  <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #EFEFEF">
                    <HStack spacing="6px" mb="4px">
                      <Badge colorScheme="teal" variant="solid" fontSize="13px">O</Badge>
                      <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Objective Examination</Text>
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-ink-2)" whiteSpace="pre-wrap">
                      {selectedRound.objective || "Clinical examination documented"}
                    </Text>
                  </Box>

                  <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #EFEFEF">
                    <HStack spacing="6px" mb="4px">
                      <Badge colorScheme="purple" variant="solid" fontSize="13px">A</Badge>
                      <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Assessment & Diagnosis</Text>
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-ink-2)" whiteSpace="pre-wrap">
                      {selectedRound.assessment || "Clinical trajectory documented"}
                    </Text>
                  </Box>

                  <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #EFEFEF">
                    <HStack spacing="6px" mb="4px">
                      <Badge colorScheme="green" variant="solid" fontSize="13px">P</Badge>
                      <Text fontSize="13px" fontWeight="700" color="var(--hx-ink)">Treatment Plan</Text>
                    </HStack>
                    <Text fontSize="13px" color="var(--hx-ink-2)" whiteSpace="pre-wrap">
                      {selectedRound.plan || "Continue current management"}
                    </Text>
                  </Box>
                </SimpleGrid>

                {/* Investigations Ordered in this Round */}
                {(() => {
                  let invList = [];
                  try {
                    invList = typeof selectedRound.investigations_ordered === "string" ? JSON.parse(selectedRound.investigations_ordered) : selectedRound.investigations_ordered || [];
                  } catch (e) {}
                  if (invList.length === 0 && !selectedRound.investigation_findings) return null;
                  return (
                    <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF">
                      <Heading size="xs" color="var(--hx-ink)" mb="8px">
                        Diagnostic Investigations & Workup
                      </Heading>
                      {invList.length > 0 && (
                        <Flex flexWrap="wrap" gap="6px" mb="10px">
                          {invList.map((inv, idx) => (
                            <Tag key={idx} size="md" colorScheme="purple" variant="subtle" borderRadius="full">
                              <FlaskConical size={12} style={{ marginRight: "6px" }} />
                              <TagLabel fontWeight="600">{inv.test_name} ({inv.priority})</TagLabel>
                            </Tag>
                          ))}
                        </Flex>
                      )}
                      {selectedRound.investigation_findings && (
                        <Box p="8px 10px" bg="#faf5ff" borderRadius="6px" border="1px solid #e9d8fd">
                          <Text fontSize="13px" fontWeight="700" color="#6b21a8" mb="2px">
                            Findings / Diagnostic Review:
                          </Text>
                          <Text fontSize="13px" color="#4c1d95" whiteSpace="pre-wrap">
                            {selectedRound.investigation_findings}
                          </Text>
                        </Box>
                      )}
                    </Box>
                  );
                })()}

                {/* Medications Prescribed & Ward Indent */}
                {(() => {
                  let medList = [];
                  try {
                    medList = typeof selectedRound.medications_prescribed === "string" ? JSON.parse(selectedRound.medications_prescribed) : selectedRound.medications_prescribed || [];
                  } catch (e) {}
                  if (medList.length === 0) return null;
                  return (
                    <Box bg="white" p="14px" borderRadius="8px" border="1px solid #EFEFEF">
                      <Flex justify="space-between" align="center" mb="8px">
                        <Heading size="xs" color="var(--hx-ink)">
                          Prescribed Inpatient Medications ({medList.length})
                        </Heading>
                        {selectedRound.pharmacy_request_number && (
                          <Badge colorScheme="green" variant="solid" fontSize="13px">
                            Ward Indent: {selectedRound.pharmacy_request_number}
                          </Badge>
                        )}
                      </Flex>
                      <TableContainer>
                        <Table variant="simple" size="sm">
                          <Thead bg="#F1F1F1">
                            <Tr>
                              <Th fontSize="13px">Medicine</Th>
                              <Th fontSize="13px">Form</Th>
                              <Th fontSize="13px">Dose</Th>
                              <Th fontSize="13px">Route</Th>
                              <Th fontSize="13px">Freq</Th>
                              <Th fontSize="13px">Days</Th>
                              <Th fontSize="13px">Qty</Th>
                              <Th fontSize="13px">Instructions</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {medList.map((m, idx) => (
                              <Tr key={idx}>
                                <Td fontSize="13px" fontWeight="600" color="var(--hx-ink)">{m.item_name}</Td>
                                <Td fontSize="13px">{m.form}</Td>
                                <Td fontSize="13px">{m.dosage}</Td>
                                <Td fontSize="13px">{m.route}</Td>
                                <Td fontSize="13px" fontWeight="600">{m.frequency}</Td>
                                <Td fontSize="13px">{m.duration}</Td>
                                <Td fontSize="13px">{m.quantity}</Td>
                                <Td fontSize="13px" color="var(--hx-muted)">{m.instructions || "-"}</Td>
                              </Tr>
                            ))}
                          </Tbody>
                        </Table>
                      </TableContainer>
                    </Box>
                  );
                })()}

                {/* Diet & Nursing Instructions */}
                <Box bg="white" p="12px 14px" borderRadius="8px" border="1px solid #EFEFEF">
                  <SimpleGrid columns={{ base: 1, md: 2 }} spacing="10px" fontSize="13px">
                    <Box>
                      <Text color="var(--hx-muted)" fontSize="13px">Diet Order</Text>
                      <Text fontWeight="600" color="#161616">{selectedRound.diet_advice || "Normal Diet"}</Text>
                    </Box>
                    <Box>
                      <Text color="var(--hx-muted)" fontSize="13px">Nursing Care Directives</Text>
                      <Text fontWeight="600" color="#161616">{selectedRound.nursing_instructions || "Standard monitoring"}</Text>
                    </Box>
                  </SimpleGrid>
                </Box>
              </VStack>
            </ModalBody>

            <ModalFooter bg="#fafbfc" borderTop="1px solid #EFEFEF" py="10px" px="18px">
              <Button size="sm" variant="outline" borderColor="#EFEFEF" onClick={onViewClose}>
                Close
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      )}
    </Box>
  );
};

export default IPDDoctorRounds;
