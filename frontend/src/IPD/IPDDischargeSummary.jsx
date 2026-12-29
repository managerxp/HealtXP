import React, { useState, useEffect, useRef } from "react";
import VoiceType from "../components/VoiceType";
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
  Textarea,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Switch,
  Tag,
} from "@chakra-ui/react";
import {
  FileText,
  Plus,
  Search,
  Printer,
  Edit,
  Eye,
  CheckCircle,
  AlertCircle,
  Calendar,
  Clock,
  User,
  Heart,
  Pill,
  RotateCcw,
  Trash2,
  ArrowLeft,
  Activity,
  ShieldAlert,
  Stethoscope,
  Save,
  Check,
  ClipboardList,
  Thermometer,
  Sparkles,
  Bed,
  MapPin,
  Building,
  AlertTriangle,
  X,
  Sliders,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import DocumentPrintModal from "../modules/Customization/DocumentPrintModal.jsx";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDDischargeSummary = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const toast = useToast();
  const navigate = useNavigate();
  const printRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [summaries, setSummaries] = useState([]);
  const [admittedPatients, setAdmittedPatients] = useState([]);
  const [doctorsList, setDoctorsList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  // Page view mode: isFormOpen = true renders Full-Page clinical editor
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Print Modal
  const {
    isOpen: isPrintOpen,
    onOpen: onPrintOpen,
    onClose: onPrintClose,
  } = useDisclosure();

  const [selectedSummary, setSelectedSummary] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Initial Real-Hospital Clinical Form State
  const initialFormState = {
    summary_id: null,
    patient_id: "",
    admission_id: "",
    bed_id: "",
    consultant_doctor_id: "",
    discharge_type: "Normal",
    discharge_date: new Date().toLocaleDateString("en-CA"),
    discharge_time: new Date().toTimeString().slice(0, 5),
    condition_at_discharge: "Stable",
    final_diagnosis_text: "",
    secondary_diagnosis: "",
    icd_code: "",
    chief_complaints: "",
    history_of_present_illness: "",
    past_medical_surgical_history: "",
    allergies: "No Known Drug Allergies (NKDA)",
    discharge_vitals: {
      blood_pressure: "120/80",
      pulse_rate: "74",
      temperature: "98.4",
      spo2: "99",
      respiratory_rate: "18",
      blood_glucose: "110",
      weight: "68",
    },
    physical_examination: "Alert, oriented, vitals stable. Surgical site clean and intact, no erythema or discharge. Systemic examination within normal limits.",
    treatment_summary: "",
    procedures_done: "",
    lab_investigations_summary: "",
    wound_care_instructions: "Keep dressing dry and clean. Do not rub or apply unauthorized ointments. Suture removal scheduled in OPD.",
    diet_advice: "High protein, balanced home-cooked diet. Drink 2-3 liters of fluids daily. Avoid oily and spicy foods.",
    follow_up_instructions: "Review in OPD with Dr. after 7 days with recent blood reports.",
    follow_up_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    follow_up_required: true,
    emergency_warning_signs: "Immediately report to Emergency Casualty if: high fever (>101°F), acute chest pain, persistent vomiting, severe breathlessness, profuse wound bleeding or sudden dizziness.",
    referral_facility: "",
    cause_of_death: "",
    death_time: "",
    length_of_stay_days: 0,
    length_of_stay_hours: 0,
    medications_prescribed: [
      { medicine_name: "Tab Augmentin 625mg", dosage: "1 Tablet", route: "Oral", frequency: "1-0-1", duration: "5 days", instructions: "After meals" },
      { medicine_name: "Tab Pantoprazole 40mg", dosage: "1 Tablet", route: "Oral", frequency: "1-0-0", duration: "5 days", instructions: "Before breakfast" },
      { medicine_name: "Tab Paracetamol 650mg", dosage: "1 Tablet", route: "Oral", frequency: "SOS", duration: "3 days", instructions: "Take if fever or pain > 100°F" },
    ],
  };

  const [formData, setFormData] = useState(initialFormState);

  // Helper to calculate length of stay
  const calculateLengthOfStay = (admTime, disDate, disTime) => {
    if (!admTime) return { days: 0, hours: 0, text: "0h" };
    const adm = new Date(admTime);
    const dis = disDate ? new Date(`${disDate}T${disTime || "12:00"}`) : new Date();
    const diffMs = Math.max(0, dis.getTime() - adm.getTime());
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    return { days, hours, text: `${days}d ${hours}h` };
  };

  // Fetch summaries, active inpatients, and doctors
  const fetchData = async () => {
    try {
      setLoading(true);
      const [sumRes, patRes, empRes] = await Promise.all([
        axios.get(`${BaseUrl}/ipd/discharge-summaries`, {
          params: {
            hospital_id: hospitalId,
            discharge_type: typeFilter !== "all" ? typeFilter : undefined,
            search: searchQuery || undefined,
          },
        }),
        axios.get(`${BaseUrl}/ipd/patients`, {
          params: { hospital_id: hospitalId, status: "all" },
        }),
        axios.get(`${BaseUrl}/employees?hospital_id=${hospitalId}`).catch(() => ({ data: [] })),
      ]);

      if (sumRes.data?.success) {
        setSummaries(sumRes.data.data || []);
      }
      if (patRes.data?.success) {
        setAdmittedPatients(patRes.data.data || []);
      }
      if (empRes.data?.data) {
        setDoctorsList(empRes.data.data.filter((e) => e.is_active !== false));
      } else if (Array.isArray(empRes.data)) {
        setDoctorsList(empRes.data.filter((e) => e.is_active !== false));
      }
    } catch (error) {
      console.error("Error fetching discharge summaries:", error);
      toast({
        title: "Error loading summaries",
        description: error.response?.data?.message || error.message,
        status: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [hospitalId, typeFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchData();
  };

  // Open Form for New Summary
  const handleOpenNew = () => {
    setIsEditing(false);
    setFormData(initialFormState);
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // When patient is selected in form
  const handlePatientSelect = (e) => {
    const admissionId = parseInt(e.target.value, 10);
    const selected = admittedPatients.find((p) => p.admission_id === admissionId);
    if (selected) {
      const los = calculateLengthOfStay(selected.admission_time, formData.discharge_date, formData.discharge_time);
      setFormData((prev) => ({
        ...prev,
        admission_id: selected.admission_id,
        patient_id: selected.patient_id,
        bed_id: selected.bed_id || null,
        consultant_doctor_id: selected.doctor_id || prev.consultant_doctor_id || "",
        final_diagnosis_text: selected.diagnosis || prev.final_diagnosis_text || "",
        treatment_summary: selected.admission_reason
          ? `Admitted with: ${selected.admission_reason}. Received inpatient medical evaluation, relevant diagnostics, and appropriate pharmacotherapy.`
          : prev.treatment_summary,
        chief_complaints: selected.admission_reason || prev.chief_complaints || "",
        length_of_stay_days: los.days,
        length_of_stay_hours: los.hours,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        admission_id: "",
        patient_id: "",
        bed_id: null,
        consultant_doctor_id: "",
        length_of_stay_days: 0,
        length_of_stay_hours: 0,
      }));
    }
  };

  // When discharge date or time changes, recalculate LOS
  const handleDateTimeChange = (dateVal, timeVal) => {
    const selected = admittedPatients.find((p) => p.admission_id === formData.admission_id);
    const los = selected ? calculateLengthOfStay(selected.admission_time, dateVal, timeVal) : { days: 0, hours: 0 };
    setFormData((prev) => ({
      ...prev,
      discharge_date: dateVal,
      discharge_time: timeVal,
      length_of_stay_days: los.days,
      length_of_stay_hours: los.hours,
    }));
  };

  // Open Form for Editing
  const handleOpenEdit = (sum) => {
    setIsEditing(true);
    let meds = [];
    try {
      meds =
        typeof sum.medications_prescribed === "string"
          ? JSON.parse(sum.medications_prescribed)
          : sum.medications_prescribed || [];
      if (!Array.isArray(meds) || meds.length === 0) {
        meds = [{ medicine_name: "", dosage: "", route: "Oral", frequency: "1-0-1", duration: "5 days", instructions: "After meals" }];
      }
    } catch (e) {
      meds = [{ medicine_name: "", dosage: "", route: "Oral", frequency: "1-0-1", duration: "5 days", instructions: "After meals" }];
    }

    let vitals = {
      blood_pressure: "",
      pulse_rate: "",
      temperature: "",
      spo2: "",
      respiratory_rate: "",
      blood_glucose: "",
      weight: "",
    };
    try {
      if (sum.discharge_vitals) {
        const parsed = typeof sum.discharge_vitals === "string" ? JSON.parse(sum.discharge_vitals) : sum.discharge_vitals;
        if (typeof parsed === "object" && parsed !== null) {
          vitals = { ...vitals, ...parsed };
        }
      }
    } catch (e) {}

    setFormData({
      summary_id: sum.summary_id,
      patient_id: sum.patient_id,
      admission_id: sum.admission_id,
      bed_id: sum.bed_id || null,
      consultant_doctor_id: sum.consultant_doctor_id || sum.doctor_id || "",
      discharge_type: sum.discharge_type || "Normal",
      discharge_date: sum.discharge_date
        ? new Date(sum.discharge_date).toLocaleDateString("en-CA")
        : new Date().toLocaleDateString("en-CA"),
      discharge_time: sum.discharge_time ? sum.discharge_time.slice(0, 5) : "12:00",
      condition_at_discharge: sum.condition_at_discharge || "Stable",
      final_diagnosis_text: typeof sum.final_diagnosis_text === "object" ? JSON.stringify(sum.final_diagnosis_text) : (sum.final_diagnosis_text || ""),
      secondary_diagnosis: sum.secondary_diagnosis || "",
      icd_code: sum.icd_code || "",
      chief_complaints: sum.chief_complaints || "",
      history_of_present_illness: sum.history_of_present_illness || "",
      past_medical_surgical_history: sum.past_medical_surgical_history || "",
      allergies: sum.allergies || "No Known Drug Allergies (NKDA)",
      discharge_vitals: vitals,
      physical_examination: sum.physical_examination || "",
      treatment_summary: sum.treatment_summary || "",
      procedures_done: typeof sum.procedures_done === "object" ? JSON.stringify(sum.procedures_done) : (sum.procedures_done || ""),
      lab_investigations_summary: sum.lab_investigations_summary || "",
      wound_care_instructions: sum.wound_care_instructions || "",
      diet_advice: sum.diet_advice || "",
      follow_up_instructions: sum.follow_up_instructions || "",
      follow_up_date: sum.follow_up_date ? new Date(sum.follow_up_date).toLocaleDateString("en-CA") : "",
      follow_up_required: sum.follow_up_required !== false,
      emergency_warning_signs: sum.emergency_warning_signs || sum.advice_on_discharge || "",
      referral_facility: sum.referral_facility || "",
      cause_of_death: sum.cause_of_death || "",
      death_time: sum.death_time ? new Date(sum.death_time).toISOString().slice(0, 16) : "",
      length_of_stay_days: sum.length_of_stay_days || 0,
      length_of_stay_hours: sum.length_of_stay_hours || 0,
      medications_prescribed: meds,
    });
    setIsFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Add/Remove Medication row
  const handleAddMedRow = () => {
    setFormData((prev) => ({
      ...prev,
      medications_prescribed: [
        ...prev.medications_prescribed,
        { medicine_name: "", dosage: "", route: "Oral", frequency: "1-0-1", duration: "5 days", instructions: "After meals" },
      ],
    }));
  };

  const handleRemoveMedRow = (index) => {
    setFormData((prev) => ({
      ...prev,
      medications_prescribed: prev.medications_prescribed.filter((_, i) => i !== index),
    }));
  };

  const handleMedChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.medications_prescribed];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, medications_prescribed: updated };
    });
  };

  // Discharge Vitals Change
  const handleVitalChange = (field, val) => {
    setFormData((prev) => ({
      ...prev,
      discharge_vitals: {
        ...prev.discharge_vitals,
        [field]: val,
      },
    }));
  };

  // Submit Discharge Summary
  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    if (!formData.admission_id || !formData.patient_id) {
      toast({
        title: "Inpatient Selection Required",
        description: "Please select an admitted patient to generate the discharge summary",
        status: "warning",
        duration: 4000,
        isClosable: true,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (!formData.final_diagnosis_text || !formData.final_diagnosis_text.trim()) {
      toast({
        title: "Primary Diagnosis Required",
        description: "Please enter the Final Primary Diagnosis before saving",
        status: "warning",
        duration: 4000,
        isClosable: true,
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

      const res = await axios.post(`${BaseUrl}/ipd/discharge-summary`, payload);
      if (res.data?.success) {
        toast({
          title: isEditing ? "Summary Updated" : "Discharge Summary Saved",
          description: `Discharge record for admission ADM-${formData.admission_id} saved successfully`,
          status: "success",
          duration: 4000,
          isClosable: true,
        });
        setIsFormOpen(false);
        fetchData();
      } else {
        throw new Error(res.data?.message || "Failed to save discharge summary");
      }
    } catch (error) {
      console.error("Error saving discharge summary:", error);
      toast({
        title: "Error saving summary",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Print / View Card Modal
  const handleOpenPrint = (sum) => {
    setSelectedSummary(sum);
    onPrintOpen();
  };

  // Execute browser print
  const handlePrint = () => {
    window.print();
  };

  // Badge colors
  const getTypeBadge = (type) => {
    switch (type?.toLowerCase()) {
      case "normal":
        return <Badge colorScheme="green" px={2} py={0.5} borderRadius="md">Normal Discharge</Badge>;
      case "lama":
        return <Badge colorScheme="red" px={2} py={0.5} borderRadius="md">LAMA (Against Advice)</Badge>;
      case "dama":
        return <Badge colorScheme="purple" px={2} py={0.5} borderRadius="md">DAMA</Badge>;
      case "transfer":
        return <Badge colorScheme="orange" px={2} py={0.5} borderRadius="md">Transfer / Referral</Badge>;
      case "death":
        return <Badge colorScheme="gray" px={2} py={0.5} borderRadius="md">Deceased (Death Summary)</Badge>;
      default:
        return <Badge colorScheme="blue" px={2} py={0.5} borderRadius="md">{type || "Normal"}</Badge>;
    }
  };

  const getConditionBadge = (cond) => {
    switch (cond?.toLowerCase()) {
      case "stable":
      case "improved":
      case "relieved":
        return <Badge colorScheme="green" px={2} py={0.5} borderRadius="md">{cond}</Badge>;
      case "critical":
        return <Badge colorScheme="red" px={2} py={0.5} borderRadius="md">{cond}</Badge>;
      case "unchanged":
        return <Badge colorScheme="yellow" px={2} py={0.5} borderRadius="md">{cond}</Badge>;
      default:
        return <Badge colorScheme="teal" px={2} py={0.5} borderRadius="md">{cond || "Stable"}</Badge>;
    }
  };

  // Stats
  const totalSummaries = summaries.length;
  const normalCount = summaries.filter((s) => s.discharge_type?.toLowerCase() === "normal").length;
  const lamaCount = summaries.filter((s) => s.discharge_type?.toLowerCase() === "lama" || s.discharge_type?.toLowerCase() === "dama").length;
  const transferCount = summaries.filter((s) => s.discharge_type?.toLowerCase() === "transfer").length;
  const deathCount = summaries.filter((s) => s.discharge_type?.toLowerCase() === "death").length;

  // Selected patient for real-time header banner
  const selectedPatientObj = admittedPatients.find((p) => p.admission_id === formData.admission_id);

  /* =========================================================================
     FULL-PAGE DISCHARGE SUMMARY CREATION & EDITING WORKSPACE
     ========================================================================= */
  if (isFormOpen) {
    const los = calculateLengthOfStay(
      selectedPatientObj?.admission_time,
      formData.discharge_date,
      formData.discharge_time
    );

    return (
      <Box bg="#f4f6f9" minH="100vh" pb="120px">
        {/* ── Sticky Top Command Bar ── */}
        <Box
          position="sticky"
          top="0"
          zIndex="100"
          bg="white"
          borderBottom="1px solid #E5E5E5"
          boxShadow="0 2px 4px rgba(0,0,0,0.04)"
          px={{ base: 4, md: 8 }}
          py={3}
        >
          <Flex justify="space-between" align="center" maxW="1400px" mx="auto">
            <HStack spacing={3}>
              <Button
                leftIcon={<ArrowLeft size={16} />}
                variant="ghost"
                size="sm"
                color="#475569"
                _hover={{ bg: "#f1f5f9" }}
                onClick={() => setIsFormOpen(false)}
              >
                Back to Summaries
              </Button>
              <Divider orientation="vertical" h="20px" borderColor="#cbd5e1" />
              <Box>
                <HStack spacing={2}>
                  <Heading fontSize="17px" fontWeight="700" color="#161616">
                    {isEditing ? `Edit Discharge Summary (ADM-${formData.admission_id})` : "Draft Inpatient Discharge Summary"}
                  </Heading>
                  <Badge colorScheme={isEditing ? "purple" : "teal"} fontSize="12px" px={2} py={0.5} borderRadius="full">
                    {isEditing ? "Editing Mode" : "New Record"}
                  </Badge>
                </HStack>
                <Text fontSize="12px" color="#6B6B75">
                  Inpatient Clinical Summary & Home Medication Card
                </Text>
              </Box>
            </HStack>

            <HStack spacing={3}>
              <Button
                variant="outline"
                size="sm"
                h="36px"
                px={4}
                borderColor="#cbd5e1"
                color="#475569"
                onClick={() => setIsFormOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                leftIcon={<Save size={16} />}
                size="sm"
                h="36px"
                px={5}
                colorScheme="blue"
                bg="#111111"
                _hover={{ bg: "#262629" }}
                _active={{ bg: "#111111" }}
                isLoading={submitting}
                loadingText="Saving Summary…"
                onClick={handleSubmit}
                boxShadow="0 2px 6px rgba(26,115,232,0.3)"
              >
                Save Discharge Summary
              </Button>
            </HStack>
          </Flex>
        </Box>

        {/* ── Main Form Container ── */}
        <Box maxW="1400px" mx="auto" px={{ base: 4, md: 8 }} pt={6}>
          {/* Patient Header Banner (If Selected) */}
          {selectedPatientObj ? (
            <Box
              bg="white"
              border="1px solid #E5E5E5"
              borderLeft="1px solid #111111"
              borderRadius="10px"
              p={4}
              mb={6}
              boxShadow="0 1px 3px rgba(0,0,0,0.05)"
            >
              <Flex justify="space-between" align="center" flexWrap="wrap" gap={3}>
                <HStack spacing={4}>
                  <Box
                    w="44px"
                    h="44px"
                    borderRadius="10px"
                    bg="#F0EEFE"
                    color="#111111"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                  >
                    <User size={24} />
                  </Box>
                  <Box>
                    <HStack spacing={2}>
                      <Heading fontSize="16px" fontWeight="700" color="#161616">
                        {selectedPatientObj.patient_name || `${selectedPatientObj.first_name} ${selectedPatientObj.last_name}`}
                      </Heading>
                      <Badge colorScheme="blue" fontSize="12px">UMR: {selectedPatientObj.umr_no || "N/A"}</Badge>
                      <Badge colorScheme="teal" fontSize="12px">ADM: {selectedPatientObj.admission_number || `ADM-${selectedPatientObj.admission_id}`}</Badge>
                    </HStack>
                    <HStack spacing={3} fontSize="12px" color="#6B6B75" mt="2px">
                      <Text>{selectedPatientObj.age ? `${selectedPatientObj.age} Years` : ""} • {selectedPatientObj.gender || "Gender N/A"}</Text>
                      <Text>•</Text>
                      <Text fontWeight="600" color="#334155">Bed: {selectedPatientObj.bed_number ? `${selectedPatientObj.bed_number} (${selectedPatientObj.ward_name || "General"})` : "Unassigned"}</Text>
                      <Text>•</Text>
                      <Text>Admitted: {selectedPatientObj.admission_time ? new Date(selectedPatientObj.admission_time).toLocaleString() : "N/A"}</Text>
                    </HStack>
                  </Box>
                </HStack>

                <HStack spacing={4}>
                  <Box textAlign="right">
                    <Text fontSize="12px" fontWeight="600" color="#6B6B75">Length of Inpatient Stay</Text>
                    <Badge colorScheme="purple" fontSize="13px" px={3} py={1} borderRadius="md" fontWeight="700">
                      {los.text} ({los.days} Days, {los.hours} Hours)
                    </Badge>
                  </Box>
                </HStack>
              </Flex>
            </Box>
          ) : (
            <Box
              bg="#fffbeb"
              border="1px solid #fef3c7"
              borderLeft="1px solid #f59e0b"
              borderRadius="10px"
              p={4}
              mb={6}
            >
              <HStack spacing={3}>
                <AlertTriangle size={20} color="#92400E" />
                <Box>
                  <Text fontWeight="600" fontSize="13px" color="#92400e">
                    Select an Inpatient Admission Below
                  </Text>
                  <Text fontSize="12px" color="#b45309">
                    Choose a patient from the dropdown below to auto-populate demographic details, bed location, and admission history.
                  </Text>
                </Box>
              </HStack>
            </Box>
          )}

          <form onSubmit={handleSubmit}>
            <VStack spacing={6} align="stretch">
              {/* ── SECTION 1: Administrative & Discharge Details ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <Building size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    1. Admission & Discharge Particulars
                  </Heading>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Select Inpatient Admission
                    </FormLabel>
                    <Select
                      size="sm"
                      placeholder="-- Choose Admitted Patient --"
                      value={formData.admission_id}
                      onChange={handlePatientSelect}
                      isDisabled={isEditing}
                      bg="white"
                    >
                      {admittedPatients.map((p) => (
                        <option key={p.admission_id} value={p.admission_id}>
                          {p.patient_name || `${p.first_name} ${p.last_name}`} (
                          {p.admission_number || `ADM-${p.admission_id}`}) - Bed:{" "}
                          {p.bed_number || "Unassigned"} ({p.ward_name || "General"})
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Discharge Type
                    </FormLabel>
                    <Select
                      size="sm"
                      value={formData.discharge_type}
                      onChange={(e) => setFormData((prev) => ({ ...prev, discharge_type: e.target.value }))}
                      bg="white"
                    >
                      <option value="Normal">Normal Routine Discharge</option>
                      <option value="LAMA">LAMA (Left Against Medical Advice)</option>
                      <option value="DAMA">DAMA (Discharge Against Medical Advice)</option>
                      <option value="Transfer">Transfer / Referral to Higher Center</option>
                      <option value="Death">Deceased (Death Summary)</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Condition at Discharge
                    </FormLabel>
                    <Select
                      size="sm"
                      value={formData.condition_at_discharge}
                      onChange={(e) => setFormData((prev) => ({ ...prev, condition_at_discharge: e.target.value }))}
                      bg="white"
                    >
                      <option value="Stable">Stable & Ambulatory</option>
                      <option value="Improved">Clinically Improved</option>
                      <option value="Relieved">Symptomatically Relieved</option>
                      <option value="Unchanged">Status Unchanged</option>
                      <option value="Critical">Critical / Hemodynamically Fragile</option>
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} mb={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Discharge Date
                    </FormLabel>
                    <Input
                      type="date"
                      size="sm"
                      value={formData.discharge_date}
                      onChange={(e) => handleDateTimeChange(e.target.value, formData.discharge_time)}
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Discharge Time
                    </FormLabel>
                    <Input
                      type="time"
                      size="sm"
                      value={formData.discharge_time}
                      onChange={(e) => handleDateTimeChange(formData.discharge_date, e.target.value)}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Attending Consultant Doctor
                    </FormLabel>
                    <Select
                      size="sm"
                      placeholder="-- Select Consultant --"
                      value={formData.consultant_doctor_id}
                      onChange={(e) => setFormData((prev) => ({ ...prev, consultant_doctor_id: e.target.value }))}
                      bg="white"
                    >
                      {doctorsList.map((doc) => (
                        <option key={doc.employee_id} value={doc.employee_id}>
                          Dr. {doc.first_name} {doc.last_name} {doc.specialization ? `(${doc.specialization})` : ""}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Length of Stay (Auto-Calculated)
                    </FormLabel>
                    <HStack>
                      <Input
                        size="sm"
                        isReadOnly
                        bg="#F1F1F1"
                        value={`${formData.length_of_stay_days || 0} Days, ${formData.length_of_stay_hours || 0} Hours`}
                      />
                    </HStack>
                  </FormControl>
                </SimpleGrid>

                {/* Conditional fields for Transfer / Referral */}
                {formData.discharge_type === "Transfer" && (
                  <Box bg="#fff7ed" border="1px solid #ffedd5" p={3} borderRadius="md" mb={4}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <FormControl isRequired>
                        <FormLabel fontSize="12px" fontWeight="600" color="#9a3412">
                          Referral Facility / Receiving Hospital Name
                        </FormLabel>
                        <Input
                          size="sm"
                          placeholder="e.g. Apollo Hospital / AIIMS Specialty Center"
                          value={formData.referral_facility}
                          onChange={(e) => setFormData((prev) => ({ ...prev, referral_facility: e.target.value }))}
                          bg="white"
                        />
                      </FormControl>
                      <FormControl>
                        <FormLabel fontSize="12px" fontWeight="600" color="#9a3412">
                          Reason for Referral / Transfer
                        </FormLabel>
                        <Input
                          size="sm"
                          placeholder="e.g. Higher center ICU management, advanced coronary intervention"
                          value={formData.follow_up_instructions}
                          onChange={(e) => setFormData((prev) => ({ ...prev, follow_up_instructions: e.target.value }))}
                          bg="white"
                        />
                      </FormControl>
                    </SimpleGrid>
                  </Box>
                )}

                {/* Conditional fields for Death Summary */}
                {formData.discharge_type === "Death" && (
                  <Box bg="#fef2f2" border="1px solid #fee2e2" p={3} borderRadius="md" mb={4}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <FormControl isRequired>
                        <FormLabel fontSize="12px" fontWeight="600" color="#991b1b">
                          Immediate & Underlying Cause of Death
                        </FormLabel>
                        <Input
                          size="sm"
                          placeholder="e.g. Refractory Septic Shock secondary to Severe Pneumonia"
                          value={formData.cause_of_death}
                          onChange={(e) => setFormData((prev) => ({ ...prev, cause_of_death: e.target.value }))}
                          bg="white"
                        />
                      </FormControl>
                      <FormControl isRequired>
                        <FormLabel fontSize="12px" fontWeight="600" color="#991b1b">
                          Exact Time of Death (Certified)
                        </FormLabel>
                        <Input
                          type="datetime-local"
                          size="sm"
                          value={formData.death_time}
                          onChange={(e) => setFormData((prev) => ({ ...prev, death_time: e.target.value }))}
                          bg="white"
                        />
                      </FormControl>
                    </SimpleGrid>
                  </Box>
                )}
              </Box>

              {/* ── SECTION 2: Clinical Presentation & History ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <ClipboardList size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    2. Clinical Presentation & Past History
                  </Heading>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Chief Complaints (Presenting Symptoms on Admission)
                    </FormLabel>
                    <VoiceType key={`chief_complaints-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, chief_complaints: [prev.chief_complaints, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="e.g. High grade fever with chills x 4 days, productive cough x 3 days, acute breathlessness on exertion..."
                      value={formData.chief_complaints}
                      onChange={(e) => setFormData((prev) => ({ ...prev, chief_complaints: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      History of Present Illness (HPI)
                    </FormLabel>
                    <VoiceType key={`history_of_present_illness-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, history_of_present_illness: [prev.history_of_present_illness, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="Detailed chronological progression of symptoms from onset until emergency / OPD admission..."
                      value={formData.history_of_present_illness}
                      onChange={(e) => setFormData((prev) => ({ ...prev, history_of_present_illness: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Past Medical & Surgical History
                    </FormLabel>
                    <VoiceType key={`past_medical_surgical_history-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, past_medical_surgical_history: [prev.past_medical_surgical_history, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="e.g. Type 2 Diabetes Mellitus x 8 yrs on OHA, Essential HTN x 5 yrs, Prior Appendectomy in 2018..."
                      value={formData.past_medical_surgical_history}
                      onChange={(e) => setFormData((prev) => ({ ...prev, past_medical_surgical_history: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Known Drug Allergies & Adverse Reactions
                    </FormLabel>
                    <VoiceType key={`allergies-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, allergies: [prev.allergies, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="e.g. Penicillin (anaphylaxis), Sulfa drugs, or 'No Known Drug Allergies (NKDA)'"
                      value={formData.allergies}
                      onChange={(e) => setFormData((prev) => ({ ...prev, allergies: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>
              </Box>

              {/* ── SECTION 3: Diagnoses & Hospital Stay Course ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <Stethoscope size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    3. Diagnoses, Hospital Stay Course & Interventions
                  </Heading>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
                  <FormControl isRequired gridColumn={{ base: "span 1", md: "span 2" }}>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Final Primary Diagnosis (Confirmed at Discharge)
                    </FormLabel>
                    <Input
                      size="sm"
                      fontWeight="600"
                      placeholder="e.g. Community Acquired Pneumonia with Mild Sepsis (Resolved)"
                      value={formData.final_diagnosis_text}
                      onChange={(e) => setFormData((prev) => ({ ...prev, final_diagnosis_text: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      ICD-10 Diagnostic Code
                    </FormLabel>
                    <Input
                      size="sm"
                      placeholder="e.g. J18.9, I10, E11.9"
                      value={formData.icd_code}
                      onChange={(e) => setFormData((prev) => ({ ...prev, icd_code: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>

                <FormControl mb={4}>
                  <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                    Secondary Diagnoses / Co-morbidities
                  </FormLabel>
                  <Input
                    size="sm"
                    placeholder="e.g. Type 2 Diabetes Mellitus, Stage 1 Essential Hypertension, Dyslipidemia"
                    value={formData.secondary_diagnosis}
                    onChange={(e) => setFormData((prev) => ({ ...prev, secondary_diagnosis: e.target.value }))}
                  />
                </FormControl>

                <FormControl isRequired mb={4}>
                  <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                    Clinical Hospital Course & Treatment Summary
                  </FormLabel>
                  <VoiceType key={`treatment_summary-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, treatment_summary: [prev.treatment_summary, t].filter(Boolean).join(" ") }))} />
                  <Textarea
                    size="sm"
                    rows={4}
                    placeholder="Comprehensive summary of inpatient management: condition on arrival, IV fluid resuscitations, antibiotics/pharmacotherapy administered, response to treatment, day-by-day clinical progress, and final stabilization before discharge..."
                    value={formData.treatment_summary}
                    onChange={(e) => setFormData((prev) => ({ ...prev, treatment_summary: e.target.value }))}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                    Surgical / Invasive Procedures Performed (If Any)
                  </FormLabel>
                  <VoiceType key={`procedures_done-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, procedures_done: [prev.procedures_done, t].filter(Boolean).join(" ") }))} />
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="e.g. Laparoscopic Appendectomy on 18/11/2026 under GA by Dr. Sharma. Intra-op findings: phlegmonous appendix. No post-op complications."
                    value={formData.procedures_done}
                    onChange={(e) => setFormData((prev) => ({ ...prev, procedures_done: e.target.value }))}
                  />
                </FormControl>
              </Box>

              {/* ── SECTION 4: Diagnostic Findings & Investigations ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <Activity size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    4. Diagnostic Investigations & Findings
                  </Heading>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Key Laboratory Investigation Findings
                    </FormLabel>
                    <VoiceType key={`lab_investigations_summary-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, lab_investigations_summary: [prev.lab_investigations_summary, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={3}
                      placeholder="e.g. Hb: 13.2 g/dL, TLC: 9,200/cumm, Platelets: 2.1 Lakhs, Creatinine: 0.9 mg/dL, Electrolytes: Na 138, K 4.2. Blood cultures: Sterile."
                      value={formData.lab_investigations_summary}
                      onChange={(e) => setFormData((prev) => ({ ...prev, lab_investigations_summary: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Additional Discharge Advice
                    </FormLabel>
                    <VoiceType key={`advice_on_discharge-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, advice_on_discharge: [prev.advice_on_discharge, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={3}
                      placeholder="Include any additional instructions for the patient after discharge."
                      value={formData.advice_on_discharge}
                      onChange={(e) => setFormData((prev) => ({ ...prev, advice_on_discharge: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>
              </Box>

              {/* ── SECTION 5: Discharge Vitals & Physical Examination ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <Thermometer size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    5. Discharge Vitals & Physical Status
                  </Heading>
                </Flex>

                <Text fontSize="12px" fontWeight="600" color="#475569" mb={2}>
                  Vital Signs Recorded at Discharge Clearance:
                </Text>
                <SimpleGrid columns={{ base: 2, sm: 3, md: 7 }} spacing={3} mb={4}>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Blood Pressure</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="120/80 mmHg"
                      value={formData.discharge_vitals.blood_pressure}
                      onChange={(e) => handleVitalChange("blood_pressure", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Pulse Rate</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="72 bpm"
                      value={formData.discharge_vitals.pulse_rate}
                      onChange={(e) => handleVitalChange("pulse_rate", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Temperature</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="98.4 °F"
                      value={formData.discharge_vitals.temperature}
                      onChange={(e) => handleVitalChange("temperature", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">SpO2 Oxygen</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="99%"
                      value={formData.discharge_vitals.spo2}
                      onChange={(e) => handleVitalChange("spo2", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Resp Rate</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="18 /min"
                      value={formData.discharge_vitals.respiratory_rate}
                      onChange={(e) => handleVitalChange("respiratory_rate", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Blood Glucose</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="110 mg/dL"
                      value={formData.discharge_vitals.blood_glucose}
                      onChange={(e) => handleVitalChange("blood_glucose", e.target.value)}
                    />
                  </Box>
                  <Box bg="#F1F1F1" p={2.5} borderRadius="8px" border="1px solid #E5E5E5">
                    <Text fontSize="12px" fontWeight="700" color="#6B6B75">Body Weight</Text>
                    <Input
                      size="xs"
                      mt={1}
                      placeholder="68 kg"
                      value={formData.discharge_vitals.weight}
                      onChange={(e) => handleVitalChange("weight", e.target.value)}
                    />
                  </Box>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                    Physical & Systemic Examination at Discharge
                  </FormLabel>
                  <VoiceType key={`physical_examination-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, physical_examination: [prev.physical_examination, t].filter(Boolean).join(" ") }))} />
                  <Textarea
                    size="sm"
                    rows={2}
                    placeholder="General appearance, pallor/icterus, chest bilateral clear, CVS S1/S2 heard, abdomen soft non-tender, operative wound condition, drain status..."
                    value={formData.physical_examination}
                    onChange={(e) => setFormData((prev) => ({ ...prev, physical_examination: e.target.value }))}
                  />
                </FormControl>
              </Box>

              {/* ── SECTION 6: Discharge Prescription & Home Medications ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex justify="space-between" align="center" mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <HStack spacing={2}>
                    <Pill size={18} color="#111111" />
                    <Heading fontSize="14px" fontWeight="700" color="#161616">
                      6. Discharge Prescription (Medicines to Continue at Home)
                    </Heading>
                  </HStack>
                  <Button
                    size="xs"
                    h="28px"
                    px={3}
                    colorScheme="blue"
                    leftIcon={<Plus size={14} />}
                    onClick={handleAddMedRow}
                  >
                    Add Medication
                  </Button>
                </Flex>

                <TableContainer border="1px solid #E5E5E5" borderRadius="8px">
                  <Table size="sm" variant="simple">
                    <Thead bg="#F1F1F1">
                      <Tr>
                        <Th fontSize="12px" color="#6B6B75" w="30px">#</Th>
                        <Th fontSize="12px" color="#6B6B75">Medicine Name & Strength</Th>
                        <Th fontSize="12px" color="#6B6B75" w="110px">Dosage / Form</Th>
                        <Th fontSize="12px" color="#6B6B75" w="110px">Route</Th>
                        <Th fontSize="12px" color="#6B6B75" w="120px">Frequency</Th>
                        <Th fontSize="12px" color="#6B6B75" w="110px">Duration</Th>
                        <Th fontSize="12px" color="#6B6B75">Instructions / Advice</Th>
                        <Th fontSize="12px" color="#6B6B75" w="45px" textAlign="center">Del</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {formData.medications_prescribed.map((med, idx) => (
                        <Tr key={idx}>
                          <Td fontSize="12px" color="#6B6B75" fontWeight="600">{idx + 1}</Td>
                          <Td>
                            <Input
                              size="xs"
                              placeholder="e.g. Tab Augmentin 625mg"
                              value={med.medicine_name}
                              onChange={(e) => handleMedChange(idx, "medicine_name", e.target.value)}
                            />
                          </Td>
                          <Td>
                            <Input
                              size="xs"
                              placeholder="1 Tablet / 5ml"
                              value={med.dosage}
                              onChange={(e) => handleMedChange(idx, "dosage", e.target.value)}
                            />
                          </Td>
                          <Td>
                            <Select
                              size="xs"
                              value={med.route || "Oral"}
                              onChange={(e) => handleMedChange(idx, "route", e.target.value)}
                            >
                              <option value="Oral">Oral</option>
                              <option value="IV">IV</option>
                              <option value="IM">IM</option>
                              <option value="SC">Subcutaneous</option>
                              <option value="Inhalation">Inhalation</option>
                              <option value="Sublingual">Sublingual</option>
                              <option value="Topical">Topical</option>
                              <option value="Eye Drops">Eye Drops</option>
                              <option value="Ear Drops">Ear Drops</option>
                            </Select>
                          </Td>
                          <Td>
                            <Select
                              size="xs"
                              value={med.frequency || "1-0-1"}
                              onChange={(e) => handleMedChange(idx, "frequency", e.target.value)}
                            >
                              <option value="1-0-1">1-0-1 (Twice Daily)</option>
                              <option value="1-1-1">1-1-1 (Thrice Daily)</option>
                              <option value="1-0-0">1-0-0 (Morning Only)</option>
                              <option value="0-0-1">0-0-1 (Night Only)</option>
                              <option value="1-0-0-1">1-0-0-1 (BID)</option>
                              <option value="SOS">SOS (When needed)</option>
                              <option value="Once Weekly">Once Weekly</option>
                              <option value="Stat">Stat (Immediately)</option>
                            </Select>
                          </Td>
                          <Td>
                            <Input
                              size="xs"
                              placeholder="e.g. 5 days"
                              value={med.duration}
                              onChange={(e) => handleMedChange(idx, "duration", e.target.value)}
                            />
                          </Td>
                          <Td>
                            <Input
                              size="xs"
                              placeholder="e.g. After meals / with water"
                              value={med.instructions}
                              onChange={(e) => handleMedChange(idx, "instructions", e.target.value)}
                            />
                          </Td>
                          <Td textAlign="center">
                            {formData.medications_prescribed.length > 1 && (
                              <IconButton
                                icon={<Trash2 size={13} />}
                                size="xs"
                                colorScheme="red"
                                variant="ghost"
                                onClick={() => handleRemoveMedRow(idx)}
                              />
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>

              {/* ── SECTION 7: Care Instructions, Follow-up & Red Flags ── */}
              <Box bg="white" border="1px solid #E5E5E5" borderRadius="10px" p={5} boxShadow="0 1px 3px rgba(0,0,0,0.03)">
                <Flex align="center" gap={2} mb={4} pb={2} borderBottom="1px solid #f1f5f9">
                  <Heart size={18} color="#111111" />
                  <Heading fontSize="14px" fontWeight="700" color="#161616">
                    7. Post-Discharge Care, Follow-up & Red Flag Warnings
                  </Heading>
                </Flex>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Diet & Nutrition Instructions
                    </FormLabel>
                    <VoiceType key={`diet_advice-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, diet_advice: [prev.diet_advice, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="e.g. Diabetic diet: low carb, high fiber. Avoid refined sugars. Drink 2-3 liters of fluids daily."
                      value={formData.diet_advice}
                      onChange={(e) => setFormData((prev) => ({ ...prev, diet_advice: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Wound Care / Suture Care Instructions
                    </FormLabel>
                    <VoiceType key={`wound_care_instructions-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, wound_care_instructions: [prev.wound_care_instructions, t].filter(Boolean).join(" ") }))} />
                    <Textarea
                      size="sm"
                      rows={2}
                      placeholder="e.g. Keep dressing clean and dry. Suture removal scheduled on post-op day 8. Sponge bath only until suture removal."
                      value={formData.wound_care_instructions}
                      onChange={(e) => setFormData((prev) => ({ ...prev, wound_care_instructions: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={4}>
                  <FormControl>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Follow-up Date
                    </FormLabel>
                    <Input
                      type="date"
                      size="sm"
                      value={formData.follow_up_date}
                      onChange={(e) => setFormData((prev) => ({ ...prev, follow_up_date: e.target.value }))}
                    />
                  </FormControl>

                  <FormControl gridColumn={{ base: "span 1", md: "span 2" }}>
                    <FormLabel fontSize="12px" fontWeight="600" color="#475569">
                      Follow-up Appointment Details & Doctor
                    </FormLabel>
                    <Input
                      size="sm"
                      placeholder="e.g. Review in OPD Room 12 with Dr. Sharma at 10:30 AM with fresh CBC & Renal profile"
                      value={formData.follow_up_instructions}
                      onChange={(e) => setFormData((prev) => ({ ...prev, follow_up_instructions: e.target.value }))}
                    />
                  </FormControl>
                </SimpleGrid>

                <FormControl bg="#fff1f2" p={3.5} borderRadius="8px" border="1px solid #fecdd3">
                  <FormLabel fontSize="12px" fontWeight="700" color="#be123c" display="flex" alignItems="center" gap={1.5}>
                    <ShieldAlert size={16} /> EMERGENCY WARNING SIGNS (When to seek immediate emergency medical care)
                  </FormLabel>
                  <VoiceType key={`emergency_warning_signs-${formData.admission_id}`} onText={(t) => setFormData((prev) => ({ ...prev, emergency_warning_signs: [prev.emergency_warning_signs, t].filter(Boolean).join(" ") }))} />
                  <Textarea
                    size="sm"
                    rows={2}
                    bg="white"
                    color="#881337"
                    fontWeight="500"
                    placeholder="Specify danger signs e.g. Fever > 101°F, acute shortness of breath, severe chest pain, bleeding from incision, confusion or dizziness..."
                    value={formData.emergency_warning_signs}
                    onChange={(e) => setFormData((prev) => ({ ...prev, emergency_warning_signs: e.target.value }))}
                  />
                </FormControl>
              </Box>
            </VStack>
          </form>
        </Box>

        {/* ── Sticky Bottom Action Bar (GUARANTEES SUBMIT BUTTON IS PERMANENTLY VISIBLE) ── */}
        <Box
          position="fixed"
          bottom="0"
          left="0"
          right="0"
          bg="white"
          borderTop="1px solid #cbd5e1"
          boxShadow="0 -4px 12px rgba(0,0,0,0.08)"
          py={3}
          px={{ base: 4, md: 8 }}
          zIndex="999"
        >
          <Flex justify="space-between" align="center" maxW="1400px" mx="auto">
            <HStack spacing={2} display={{ base: "none", md: "flex" }}>
              <CheckCircle size={16} color="#16a34a" />
              <Text fontSize="12px" color="#6B6B75">
                NABH / JCI compliant discharge record. All entered clinical data will be permanently archived into patient EHR.
              </Text>
            </HStack>

            <HStack spacing={3} w={{ base: "100%", md: "auto" }} justify="flex-end">
              <Button
                variant="outline"
                size="md"
                h="40px"
                px={5}
                borderColor="#cbd5e1"
                color="#475569"
                onClick={() => setIsFormOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="button"
                leftIcon={<Save size={18} />}
                size="md"
                h="40px"
                px={7}
                colorScheme="blue"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                _active={{ bg: "#111111" }}
                isLoading={submitting}
                loadingText="Saving Summary…"
                onClick={handleSubmit}
                boxShadow="0 2px 8px rgba(26,115,232,0.4)"
                fontWeight="600"
              >
                Save Discharge Summary
              </Button>
            </HStack>
          </Flex>
        </Box>
      </Box>
    );
  }

  /* =========================================================================
     DASHBOARD & SUMMARIES LIST VIEW
     ========================================================================= */
  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#F1F1F1" minH="calc(100vh - 70px)">
      {/* ── Page Header ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="16px"
        borderBottom="1px solid #EFEFEF"
        direction={{ base: "column", md: "row" }}
        gap={4}
      >
        <Box>
          <Flex align="center" gap="10px" mb="4px">
            <Heading fontSize="18px" fontWeight="600" color="#161616" lineHeight="1.2">
              Discharge Summaries
            </Heading>
            <Flex
              bg="#F0EEFE"
              borderRadius="6px"
              px="8px"
              py="2px"
              align="center"
              h="20px"
            >
              <Text fontSize="12px" fontWeight="600" color="#111111">
                {totalSummaries} Records
              </Text>
            </Flex>
          </Flex>
          <Text fontSize="12px" color="#6B6B75">
            Hospital inpatient clinical discharge records, treatment course, prescription cards, and follow-up advice
          </Text>
        </Box>
        <HStack spacing={3}>
          <Button
            leftIcon={<RotateCcw size={14} />}
            size="sm"
            h="34px"
            px="12px"
            borderRadius="6px"
            fontSize="12px"
            variant="outline"
            borderColor="#EFEFEF"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1" }}
            onClick={fetchData}
            isLoading={loading}
          >
            Refresh
          </Button>
          <Button
            leftIcon={<Sliders size={14} />}
            size="sm"
            h="34px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            variant="outline"
            borderColor="#cbd5e1"
            bg="white"
            color="#161616"
            _hover={{ bg: "#F1F1F1", borderColor: "#111111", color: "#111111" }}
            onClick={() => navigate("/customization/discharge-summary")}
          >
            Customize Template
          </Button>
          <Button
            leftIcon={<Plus size={15} />}
            size="sm"
            h="34px"
            px="16px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="600"
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            _active={{ bg: "#111111" }}
            onClick={handleOpenNew}
            boxShadow="0 2px 4px rgba(26,115,232,0.25)"
          >
            Draft Discharge Summary
          </Button>
        </HStack>
      </Flex>

      {/* ── KPI Stat Cards ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, md: 5 }} spacing="12px" mb="16px">
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#6B6B75" fontSize="12px" fontWeight="600">
              Total Summaries
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#161616" mt="2px">
              {totalSummaries}
            </StatNumber>
            <StatHelpText mb={0} fontSize="12px" color="#6B6B75" mt="2px">
              Discharge cards created
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#6B6B75" fontSize="12px" fontWeight="600">
              Normal Discharge
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#16a34a" mt="2px">
              {normalCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="12px" color="#6B6B75" mt="2px">
              Routine clinical recovery
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#6B6B75" fontSize="12px" fontWeight="600">
              LAMA / DAMA
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#B91C1C" mt="2px">
              {lamaCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="12px" color="#6B6B75" mt="2px">
              Against medical advice
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#6B6B75" fontSize="12px" fontWeight="600">
              Transferred Out
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#C2410C" mt="2px">
              {transferCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="12px" color="#6B6B75" mt="2px">
              Referred to other facility
            </StatHelpText>
          </Stat>
        </Box>
        <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" p="14px">
          <Stat>
            <StatLabel color="#6B6B75" fontSize="12px" fontWeight="600">
              Deceased
            </StatLabel>
            <StatNumber fontSize="20px" fontWeight="700" color="#4b5563" mt="2px">
              {deathCount}
            </StatNumber>
            <StatHelpText mb={0} fontSize="12px" color="#6B6B75" mt="2px">
              Death summary filed
            </StatHelpText>
          </Stat>
        </Box>
      </SimpleGrid>

      {/* ── Search & Filter Controls ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="16px"
        direction={{ base: "column", sm: "row" }}
        gap={3}
      >
        <form onSubmit={handleSearch} style={{ width: "100%", maxWidth: "380px" }}>
          <HStack spacing={2}>
            <Input
              size="sm"
              placeholder="Search by patient name, UMR, or admission no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              bg="white"
              borderColor="#EFEFEF"
              borderRadius="6px"
              fontSize="12px"
            />
            <IconButton
              aria-label="Search"
              icon={<Search size={14} />}
              size="sm"
              type="submit"
              bg="#111111"
              color="white"
              _hover={{ bg: "#262629" }}
              borderRadius="6px"
            />
          </HStack>
        </form>

        <HStack spacing={3} w={{ base: "100%", sm: "auto" }} justify="flex-end">
          <Select
            size="sm"
            w="180px"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            bg="white"
            borderColor="#EFEFEF"
            borderRadius="6px"
            fontSize="12px"
          >
            <option value="all">All Discharge Types</option>
            <option value="Normal">Normal Discharge</option>
            <option value="LAMA">LAMA / DAMA</option>
            <option value="Transfer">Transfer / Referral</option>
            <option value="Death">Death Summary</option>
          </Select>
          <Button
            size="sm"
            h="32px"
            px="14px"
            borderRadius="6px"
            fontSize="12px"
            fontWeight="500"
            bg="#111111"
            color="white"
            _hover={{ bg: "#262629" }}
            onClick={handleSearch}
          >
            Filter
          </Button>
          {(searchQuery || typeFilter !== "all") && (
            <Button
              size="sm"
              h="32px"
              px="10px"
              borderRadius="6px"
              fontSize="12px"
              variant="outline"
              borderColor="#EFEFEF"
              color="#6B6B75"
              onClick={() => {
                setSearchQuery("");
                setTypeFilter("all");
              }}
            >
              Reset
            </Button>
          )}
        </HStack>
      </Flex>

      {/* ── Summaries Table ── */}
      <Box bg="white" border="1px solid #EFEFEF" borderRadius="8px" overflow="hidden">
        {loading ? (
          <Flex justify="center" align="center" h="300px">
            <VStack spacing={3}>
              <Spinner size="md" color="#111111" thickness="3px" />
              <Text fontSize="12px" color="#6B6B75">
                Loading discharge summaries…
              </Text>
            </VStack>
          </Flex>
        ) : summaries.length === 0 ? (
          <Flex justify="center" align="center" h="300px" p={6}>
            <VStack spacing={3}>
              <Text fontSize="14px" fontWeight="600" color="#161616">
                No Discharge Summaries Recorded
              </Text>
              <Text fontSize="12px" color="#6B6B75" maxW="420px" textAlign="center">
                There are no discharge summary sheets created yet. Draft a complete discharge card for an inpatient.
              </Text>
              <Button
                leftIcon={<Plus size={14} />}
                size="sm"
                h="34px"
                px="16px"
                borderRadius="6px"
                fontSize="12px"
                fontWeight="500"
                bg="#111111"
                color="white"
                _hover={{ bg: "#262629" }}
                onClick={handleOpenNew}
                mt={2}
              >
                Draft First Discharge Summary
              </Button>
            </VStack>
          </Flex>
        ) : (
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="#fafbfc">
                <Tr>
                  <Th py="10px" pl="16px" fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Discharge Date</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Patient Details</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Admission No</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Bed / Ward</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Attending Doctor</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Stay (LOS)</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Discharge Type</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Condition</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF">Primary Diagnosis</Th>
                  <Th fontSize="12px" fontWeight="600" color="#6B6B75" borderBottom="1px solid #EFEFEF" textAlign="center" w="100px">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {summaries.map((sum) => (
                  <Tr key={sum.summary_id} _hover={{ bg: "#F1F1F1" }} transition="background 0.1s" borderBottom="1px solid #f0f2f5">
                    <Td py="10px" pl="16px" fontSize="12px" whiteSpace="nowrap">
                      <Text fontWeight="600" color="#161616">
                        {new Date(sum.discharge_date || sum.created_at).toLocaleDateString()}
                      </Text>
                      <Text color="#6B6B75" fontSize="12px">{sum.discharge_time || "12:00"}</Text>
                    </Td>
                    <Td py="10px">
                      <Text fontWeight="600" fontSize="12.5px" color="#161616" lineHeight="1.3">
                        {sum.patient_first_name} {sum.patient_last_name}
                      </Text>
                      <HStack spacing={1} fontSize="12px" color="#6B6B75">
                        <Text>UMR: {sum.umr_no || "N/A"}</Text>
                        <Text>•</Text>
                        <Text>
                          {sum.age ? `${sum.age}y` : ""} {sum.gender || ""}
                        </Text>
                      </HStack>
                    </Td>
                    <Td py="10px" fontSize="12px">
                      <Text fontWeight="600" color="#111111">
                        {sum.admission_number || `ADM-${sum.admission_id}`}
                      </Text>
                      <Text color="#6B6B75" fontSize="12px">
                        {sum.admission_time
                          ? `Adm: ${new Date(sum.admission_time).toLocaleDateString()}`
                          : ""}
                      </Text>
                    </Td>
                    <Td py="10px" fontSize="12px">
                      <Text fontWeight="500" color="#161616">
                        {sum.bed_number ? `Bed ${sum.bed_number}` : "Unassigned"}
                      </Text>
                      <Text fontSize="12px" color="#6B6B75">
                        {sum.ward_name || ""}
                      </Text>
                    </Td>
                    <Td py="10px" fontSize="12px" color="#5f6b7a">
                      {sum.doctor_name || "Attending Physician"}
                    </Td>
                    <Td py="10px" fontSize="12px">
                      <Badge colorScheme="purple" fontSize="12px">
                        {sum.length_of_stay_days || 0}d {sum.length_of_stay_hours || 0}h
                      </Badge>
                    </Td>
                    <Td py="10px">{getTypeBadge(sum.discharge_type)}</Td>
                    <Td py="10px">{getConditionBadge(sum.condition_at_discharge)}</Td>
                    <Td py="10px" maxW="200px" isTruncated fontSize="12px" color="#5f6b7a" title={sum.final_diagnosis_text}>
                      {typeof sum.final_diagnosis_text === "object"
                        ? JSON.stringify(sum.final_diagnosis_text)
                        : sum.final_diagnosis_text || sum.secondary_diagnosis || "—"}
                    </Td>
                    <Td py="10px" textAlign="center">
                      <HStack spacing={1} justify="center">
                        <Tooltip label="View & Print Official Card">
                          <IconButton
                            icon={<Printer size={13} />}
                            size="xs"
                            h="28px"
                            w="28px"
                            borderRadius="5px"
                            variant="outline"
                            borderColor="#EFEFEF"
                            color="#5f6b7a"
                            _hover={{ bg: "#f0f4fa", color: "#111111", borderColor: "#111111" }}
                            onClick={() => handleOpenPrint(sum)}
                          />
                        </Tooltip>
                        <Tooltip label="Edit Discharge Summary">
                          <IconButton
                            icon={<Edit size={13} />}
                            size="xs"
                            h="28px"
                            w="28px"
                            borderRadius="5px"
                            variant="outline"
                            borderColor="#EFEFEF"
                            color="#5f6b7a"
                            _hover={{ bg: "#f0f4fa", color: "#111111", borderColor: "#111111" }}
                            onClick={() => handleOpenEdit(sum)}
                          />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* ── View & Print Customized Official Discharge Card Modal ── */}
      {selectedSummary && (
        <DocumentPrintModal
          isOpen={isPrintOpen}
          onClose={onPrintClose}
          documentType="discharge_summary"
          data={{
            ...selectedSummary,
            patient: {
              patient_name: `${selectedSummary.patient_first_name || ''} ${selectedSummary.patient_last_name || ''}`.trim(),
              umr_no: selectedSummary.umr_no,
              admission_number: selectedSummary.admission_number || `ADM-${selectedSummary.admission_id}`,
              age: selectedSummary.age,
              gender: selectedSummary.gender,
              blood_group: selectedSummary.blood_group || '',
              bed_number: selectedSummary.bed_number,
              ward_name: selectedSummary.ward_name,
              doctor_name: selectedSummary.doctor_name,
            },
          }}
          title={`Inpatient Discharge Summary & Prescription Card (ADM-${selectedSummary.admission_id})`}
        />
      )}
    </Box>
  );
};

export default IPDDischargeSummary;
