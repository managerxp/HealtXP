import React, { useState, useEffect, useMemo } from "react";
import {
  Box,
  Heading,
  Text,
  Flex,
  SimpleGrid,
  Button,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  InputGroup,
  InputLeftElement,
  Badge,
  HStack,
  VStack,
  Avatar,
  Icon,
  Spinner,
  Center,
  useToast,
  Divider,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaUserInjured,
  FaBed,
  FaBuilding,
  FaStethoscope,
  FaMoneyBillWave,
  FaCheckCircle,
  FaArrowLeft,
  FaPhone,
  FaTint,
  FaVenusMars,
  FaCalendarAlt,
} from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import SplitPayment, { splitIsValid, splitPayload } from "../components/hims/SplitPayment";
import { autoPrintDeposit } from "../utils/printing";

const BaseUrl = import.meta.env.VITE_API_URL;

const IPDAdmissionRegistration = () => {
  const { user } = useAuth();
  const hospitalId = user?.hospital_id || 1;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetBedId = searchParams.get("bed_id");
  const toast = useToast();

  // ── Step 1: Patient Search ──
  const [patientSearch, setPatientSearch] = useState("");
  const [patientSearching, setPatientSearching] = useState(false);
  const [searchedPatients, setSearchedPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);

  // ── Step 2: Doctors & Departments ──
  const [doctorsList, setDoctorsList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);
  const [loadingMasters, setLoadingMasters] = useState(false);

  // ── Step 3: Dependent Bed Hierarchy ──
  const [bedHierarchy, setBedHierarchy] = useState([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState("");
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [selectedWardCode, setSelectedWardCode] = useState("");
  const [selectedRoomCode, setSelectedRoomCode] = useState("");
  const [selectedBedId, setSelectedBedId] = useState("");

  // ── Step 4: Admission Form State ──
  const [depositSplit, setDepositSplit] = useState(null);
  const [formData, setFormData] = useState({
    admission_type: "Planned Admission",
    doctor_id: "",
    department_id: "",
    admission_reason: "",
    diagnosis: "",
    admission_time: new Date().toISOString().slice(0, 16),
    notes: "",
    initial_deposit: "",
    payment_mode: "Cash",
    payment_reference: "",
  });

  const [submitting, setSubmitting] = useState(false);

  // Load Doctors, Departments, and Beds Hierarchy on Mount
  useEffect(() => {
    fetchMasters();
  }, [hospitalId]);

  const fetchMasters = async () => {
    try {
      setLoadingMasters(true);
      // 1. Doctors / Employees
      const empRes = await axios.get(`${BaseUrl}/employees?hospital_id=${hospitalId}`);
      if (empRes.data?.data || empRes.data?.employees) {
        const list = empRes.data.data || empRes.data.employees || [];
        setDoctorsList(list.filter((e) => e.is_active !== false));
      }

      // 2. Departments
      const deptRes = await axios.get(`${BaseUrl}/departments?hospital_id=${hospitalId}`);
      if (deptRes.data?.departments || deptRes.data?.data) {
        setDepartmentsList(deptRes.data.departments || deptRes.data.data || []);
      }

      // 3. Bed Hierarchy
      const bedRes = await axios.get(`${BaseUrl}/beds-master/hierarchy?hospital_id=${hospitalId}`);
      if (Array.isArray(bedRes.data)) {
        setBedHierarchy(bedRes.data);
      }
    } catch (error) {
      console.error("Error fetching admission masters:", error);
    } finally {
      setLoadingMasters(false);
    }
  };

  // Pre-select bed if passed from Bed Chart or Bed Management via query parameter
  useEffect(() => {
    if (!targetBedId || !bedHierarchy || bedHierarchy.length === 0) return;

    for (const bld of bedHierarchy) {
      for (const flr of bld.floors || []) {
        for (const wrd of flr.wards || []) {
          for (const rm of wrd.rooms || []) {
            const match = (rm.beds || []).find((b) => String(b.bed_id) === String(targetBedId));
            if (match) {
              setSelectedBuildingId(String(bld.building_id));
              setSelectedFloorId(String(flr.floor_id));
              setSelectedWardCode(wrd.ward_code);
              setSelectedRoomCode(rm.room_code);
              setSelectedBedId(String(match.bed_id));
              return;
            }
          }
        }
      }
    }
  }, [bedHierarchy, targetBedId]);

  // Search Patient
  const handleSearchPatients = async (query) => {
    setPatientSearch(query);
    if (!query || query.trim().length < 2) {
      setSearchedPatients([]);
      return;
    }
    setPatientSearching(true);
    try {
      const res = await axios.get(`${BaseUrl}/patients?hospital_id=${hospitalId}`);
      const list = res.data?.patients || [];
      const q = query.toLowerCase().trim();
      const filtered = list.filter(
        (p) =>
          (p.first_name && p.first_name.toLowerCase().includes(q)) ||
          (p.last_name && p.last_name.toLowerCase().includes(q)) ||
          (p.umr_no && p.umr_no.toLowerCase().includes(q)) ||
          (p.phone_number && p.phone_number.includes(q)) ||
          String(p.patient_id).includes(q)
      );
      setSearchedPatients(filtered.slice(0, 8));
    } catch (error) {
      console.error("Error searching patients:", error);
    } finally {
      setPatientSearching(false);
    }
  };

  // Derived Dependent Floors
  const availableFloors = useMemo(() => {
    if (!selectedBuildingId) return [];
    const b = bedHierarchy.find((bld) => String(bld.building_id) === String(selectedBuildingId));
    return b?.floors || [];
  }, [bedHierarchy, selectedBuildingId]);

  // Derived Dependent Wards
  const availableWards = useMemo(() => {
    if (!selectedFloorId) return [];
    const f = availableFloors.find((fl) => String(fl.floor_id) === String(selectedFloorId));
    return f?.wards || [];
  }, [availableFloors, selectedFloorId]);

  // Derived Dependent Rooms
  const availableRooms = useMemo(() => {
    if (!selectedWardCode) return [];
    const w = availableWards.find((wrd) => String(wrd.ward_code) === String(selectedWardCode));
    return w?.rooms || [];
  }, [availableWards, selectedWardCode]);

  // Derived Available Beds (from Ward-level beds or Room-level beds)
  const availableBeds = useMemo(() => {
    let beds = [];
    if (selectedRoomCode) {
      const r = availableRooms.find((rm) => String(rm.room_code) === String(selectedRoomCode));
      beds = r?.beds || [];
    } else if (selectedWardCode) {
      const w = availableWards.find((wrd) => String(wrd.ward_code) === String(selectedWardCode));
      beds = w?.beds || [];
    }
    return beds.filter((b) => b.status === "Available");
  }, [availableRooms, availableWards, selectedRoomCode, selectedWardCode]);

  // Submit Admission Check-in
  const handleSubmitAdmission = async (e) => {
    e.preventDefault();
    if (!selectedPatient) {
      toast({
        title: "Patient Required",
        description: "Please search and select an existing patient first.",
        status: "warning",
      });
      return;
    }
    if (!selectedBedId) {
      toast({
        title: "Bed Assignment Required",
        description: "Please select an available bed from the hierarchy.",
        status: "warning",
      });
      return;
    }

    if (Number(formData.initial_deposit) > 0 && !splitIsValid(depositSplit, Number(formData.initial_deposit))) {
      toast({ title: "Split deposit does not match", description: `The methods must add up to ₹${Number(formData.initial_deposit).toFixed(2)}.`, status: "warning" });
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        hospital_id: hospitalId,
        patient_id: selectedPatient.patient_id,
        admission_type: formData.admission_type,
        doctor_id: formData.doctor_id || null,
        department_id: formData.department_id || null,
        admission_reason: formData.admission_reason,
        diagnosis: formData.diagnosis,
        bed_id: selectedBedId,
        admitted_by: user?.employee_id || user?.id || 1,
        notes: formData.notes,
        initial_deposit: formData.initial_deposit ? parseFloat(formData.initial_deposit) : 0,
        payment_mode: formData.payment_mode,
        ...(depositSplit && Number(formData.initial_deposit) > 0 ? { payments: splitPayload(depositSplit) } : {}),
        payment_reference: formData.payment_reference,
      };

      const res = await axios.post(`${BaseUrl}/ipd/admission`, payload);

      if (res.data?.success) {
        if (payload.initial_deposit > 0) autoPrintDeposit(res.data.data?.admission?.admission_id, payload.payments || [{ mode: payload.payment_mode }]).catch((e) => toast({ title: `Deposit receipt not printed: ${e.message}`, status: "warning", duration: 6000, isClosable: true }));
        toast({
          title: "Patient Admitted Successfully!",
          description: `Admission #${res.data.data?.admission?.admission_number} created with Bed allocated.`,
          status: "success",
          duration: 4000,
          isClosable: true,
        });
        navigate(`/ipd/patient/${res.data.data?.admission?.admission_id}`);
      }
    } catch (error) {
      console.error("Error submitting admission:", error);
      toast({
        title: "Admission Failed",
        description: error.response?.data?.message || error.message,
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box p={{ base: "14px", md: "20px" }} bg="#F1F1F1" minH="calc(100vh - 70px)">
      {/* ── TOP HEADER ── */}
      <Flex
        justify="space-between"
        align="center"
        mb="20px"
        pb="14px"
        borderBottom="1px solid #EFEFEF"
        flexWrap="wrap"
        gap="12px"
      >
        <Box>
          <HStack spacing="10px" mb="4px">
            <Button
              as={Link}
              to="/ipd/patients"
              size="xs"
              variant="ghost"
              leftIcon={<FaArrowLeft fontSize="13px" />}
              color="#5f6b7a"
            >
              Back
            </Button>
            <Heading fontSize="19px" fontWeight="700" color="#161616">
              Inpatient Admission & Bed Allocation
            </Heading>
          </HStack>
          <Text fontSize="14px" color="var(--hx-muted)">
            Search an existing patient, specify clinical admission reason, and assign an available bed
          </Text>
        </Box>
      </Flex>

      <form onSubmit={handleSubmitAdmission}>
        <SimpleGrid columns={{ base: 1, lg: 12 }} spacing="18px">
          {/* ── LEFT COLUMN: PATIENT SELECTION & ADMISSION DETAILS (7 COLS) ── */}
          <Box gridColumn={{ base: "span 1", lg: "span 7" }}>
            {/* CARD 1: PATIENT SEARCH */}
            <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs" mb="16px">
              <HStack spacing="8px" mb="12px">
                <Icon as={FaUserInjured} color="#111111" boxSize="15px" />
                <Text fontSize="13px" fontWeight="700" color="#161616">
                  Step 1: Patient Selection (Reuse Patient Master)
                </Text>
              </HStack>

              <Box position="relative">
                <InputGroup size="sm">
                  <InputLeftElement pointerEvents="none">
                    <FaSearch color="var(--hx-muted)" fontSize="13px" />
                  </InputLeftElement>
                  <Input
                    placeholder="Search by Patient Name, UMR #, Phone, or Patient ID..."
                    value={patientSearch}
                    onChange={(e) => handleSearchPatients(e.target.value)}
                    borderRadius="6px"
                    borderColor="#EFEFEF"
                    bg="#fcfdfe"
                    fontSize="13px"
                    _focus={{ borderColor: "#111111" }}
                  />
                </InputGroup>

                {/* Dropdown Results */}
                {searchedPatients.length > 0 && !selectedPatient && (
                  <Box
                    position="absolute"
                    top="36px"
                    left="0"
                    right="0"
                    zIndex="20"
                    bg="white"
                    border="1px solid #cbd5e1"
                    borderRadius="8px"
                    shadow="md"
                    maxH="220px"
                    overflowY="auto"
                  >
                    {searchedPatients.map((p) => (
                      <Flex
                        key={p.patient_id}
                        p="10px 12px"
                        justify="space-between"
                        align="center"
                        borderBottom="1px solid #f1f5f9"
                        cursor="pointer"
                        _hover={{ bg: "#F0EEFE" }}
                        onClick={() => {
                          setSelectedPatient(p);
                          setSearchedPatients([]);
                          setPatientSearch("");
                        }}
                      >
                        <HStack spacing="10px">
                          <Avatar size="xs" name={`${p.first_name} ${p.last_name}`} />
                          <Box>
                            <Text fontSize="14px" fontWeight="600" color="var(--hx-ink)">
                              {p.first_name} {p.last_name}
                            </Text>
                            <Text fontSize="13px" color="var(--hx-muted)">
                              UMR: {p.umr_no || "N/A"}, {p.gender || "Gender"}, Age: {p.age || "N/A"}
                            </Text>
                          </Box>
                        </HStack>
                        <Badge colorScheme="blue" fontSize="13px">Select</Badge>
                      </Flex>
                    ))}
                  </Box>
                )}
              </Box>

              {/* Selected Patient Banner */}
              {selectedPatient ? (
                <Box mt="14px" p="12px" borderRadius="8px" bg="#F0EEFE" border="1px solid #bfdbfe">
                  <Flex justify="space-between" align="center" mb="8px">
                    <HStack spacing="10px">
                      <Avatar size="sm" name={`${selectedPatient.first_name} ${selectedPatient.last_name}`} />
                      <Box>
                        <Text fontSize="14px" fontWeight="700" color="#1e40af">
                          {selectedPatient.first_name} {selectedPatient.last_name}
                        </Text>
                        <Text fontSize="13px" color="var(--hx-ink-2)">
                          UMR: {selectedPatient.umr_no || "N/A"}, ID: #{selectedPatient.patient_id}
                        </Text>
                      </Box>
                    </HStack>
                    <Button
                      size="xs"
                      colorScheme="red"
                      variant="ghost"
                      onClick={() => setSelectedPatient(null)}
                    >
                      Change
                    </Button>
                  </Flex>

                  <SimpleGrid columns={{ base: 2, sm: 4 }} spacing="8px" pt="6px" borderTop="1px dashed #bfdbfe">
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)">Gender / Age</Text>
                      <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                        {selectedPatient.gender || "—"} / {selectedPatient.age ? `${selectedPatient.age} yrs` : "—"}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)">Blood Group</Text>
                      <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                        {selectedPatient.blood_group || "—"}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)">Phone</Text>
                      <Text fontSize="13px" fontWeight="600" color="var(--hx-ink)">
                        {selectedPatient.phone_number || selectedPatient.attender_ph_no || "—"}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="13px" color="var(--hx-muted)">Allergies</Text>
                      <Text fontSize="13px" fontWeight="600" color={selectedPatient.allergies ? "var(--hx-danger)" : "var(--hx-muted)"}>
                        {selectedPatient.allergies || "None reported"}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Box>
              ) : (
                <Text fontSize="13px" color="var(--hx-muted)" mt="10px" fontStyle="italic">
                  * Search an existing patient to proceed with admission. No patient will be duplicated.
                </Text>
              )}
            </Box>

            {/* CARD 2: ADMISSION DETAILS */}
            <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs">
              <HStack spacing="8px" mb="12px">
                <Icon as={FaStethoscope} color="#111111" boxSize="15px" />
                <Text fontSize="13px" fontWeight="700" color="#161616">
                  Step 2: Admission & Clinical Metadata
                </Text>
              </HStack>

              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing="12px" mb="12px">
                <FormControl isRequired>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Admission Type</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    value={formData.admission_type}
                    onChange={(e) => setFormData({ ...formData, admission_type: e.target.value })}
                  >
                    <option value="Planned Admission">Planned Admission</option>
                    <option value="Emergency Admission">Emergency Admission</option>
                    <option value="Direct Admission">Direct Admission</option>
                    <option value="OPD to IPD Conversion">OPD to IPD Conversion</option>
                    <option value="Transfer from Another Hospital">Transfer from Another Hospital</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Admission Date & Time</FormLabel>
                  <Input
                    type="datetime-local"
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    value={formData.admission_time}
                    onChange={(e) => setFormData({ ...formData, admission_time: e.target.value })}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Admitting Consultant Doctor</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="Select Doctor"
                    value={formData.doctor_id}
                    onChange={(e) => setFormData({ ...formData, doctor_id: e.target.value })}
                  >
                    {doctorsList.map((doc) => (
                      <option key={doc.employee_id} value={doc.employee_id}>
                        Dr. {doc.first_name} {doc.last_name} {doc.specialization ? `(${doc.specialization})` : ""}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Hospital Department</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="Select Department"
                    value={formData.department_id}
                    onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                  >
                    {departmentsList.map((dept) => (
                      <option key={dept.dept_id} value={dept.dept_id}>
                        {dept.department}
                      </option>
                    ))}
                  </Select>
                </FormControl>
              </SimpleGrid>

              <FormControl mb="12px">
                <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Provisional Diagnosis</FormLabel>
                <Input
                  size="sm"
                  borderRadius="6px"
                  fontSize="13px"
                  placeholder="e.g. Acute appendicitis, Pneumonia, Febrile illness..."
                  value={formData.diagnosis}
                  onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                />
              </FormControl>

              <FormControl mb="12px">
                <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Admission Reason / Chief Complaints</FormLabel>
                <Textarea
                  size="sm"
                  rows={2}
                  borderRadius="6px"
                  fontSize="13px"
                  placeholder="Clinical history, reason for admission, presenting symptoms..."
                  value={formData.admission_reason}
                  onChange={(e) => setFormData({ ...formData, admission_reason: e.target.value })}
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">Administrative Notes</FormLabel>
                <Input
                  size="sm"
                  borderRadius="6px"
                  fontSize="13px"
                  placeholder="Special instructions, attender notes, insurance notes..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </FormControl>
            </Box>
          </Box>

          {/* ── RIGHT COLUMN: LOCATION & BED HIERARCHY + DEPOSIT (5 COLS) ── */}
          <Box gridColumn={{ base: "span 1", lg: "span 5" }}>
            {/* CARD 3: DEPENDENT BED SELECTION */}
            <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs" mb="16px">
              <HStack spacing="8px" mb="12px">
                <Icon as={FaBed} color="#111111" boxSize="15px" />
                <Text fontSize="13px" fontWeight="700" color="#161616">
                  Step 3: Location Hierarchy & Bed Assignment
                </Text>
              </HStack>

              <VStack spacing="10px" align="stretch">
                {/* 1. Building */}
                <FormControl isRequired>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">1. Building</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="Select Building"
                    value={selectedBuildingId}
                    onChange={(e) => {
                      setSelectedBuildingId(e.target.value);
                      setSelectedFloorId("");
                      setSelectedWardCode("");
                      setSelectedRoomCode("");
                      setSelectedBedId("");
                    }}
                  >
                    {bedHierarchy.map((b) => (
                      <option key={b.building_id} value={b.building_id}>
                        {b.building_name} ({b.building_code || "BLD"})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* 2. Floor */}
                <FormControl isRequired isDisabled={!selectedBuildingId}>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">2. Floor</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="Select Floor"
                    value={selectedFloorId}
                    onChange={(e) => {
                      setSelectedFloorId(e.target.value);
                      setSelectedWardCode("");
                      setSelectedRoomCode("");
                      setSelectedBedId("");
                    }}
                  >
                    {availableFloors.map((fl) => (
                      <option key={fl.floor_id} value={fl.floor_id}>
                        {fl.floor_name}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* 3. Ward */}
                <FormControl isRequired isDisabled={!selectedFloorId}>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">3. Ward</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="Select Ward"
                    value={selectedWardCode}
                    onChange={(e) => {
                      setSelectedWardCode(e.target.value);
                      setSelectedRoomCode("");
                      setSelectedBedId("");
                    }}
                  >
                    {availableWards.map((wrd) => (
                      <option key={wrd.ward_code} value={wrd.ward_code}>
                        {wrd.ward_name} ({wrd.ward_code})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* 4. Room (Optional) */}
                <FormControl isDisabled={!selectedWardCode}>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">4. Room (Optional)</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="All Rooms in Ward"
                    value={selectedRoomCode}
                    onChange={(e) => {
                      setSelectedRoomCode(e.target.value);
                      setSelectedBedId("");
                    }}
                  >
                    {availableRooms.map((rm) => (
                      <option key={rm.room_code} value={rm.room_code}>
                        {rm.room_name}, {rm.room_type || "Standard"}
                      </option>
                    ))}
                  </Select>
                </FormControl>

                {/* 5. Available Bed Selection */}
                <FormControl isRequired isDisabled={!selectedWardCode}>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="4px">
                    5. Select Available Bed ({availableBeds.length} Available)
                  </FormLabel>
                  {availableBeds.length > 0 ? (
                    <SimpleGrid columns={2} spacing="8px" maxH="160px" overflowY="auto">
                      {availableBeds.map((b) => {
                        const isSelected = String(selectedBedId) === String(b.bed_id);
                        return (
                          <Box
                            key={b.bed_id}
                            p="8px 10px"
                            borderRadius="6px"
                            border="1px solid"
                            borderColor={isSelected ? "#111111" : "#E5E5E5"}
                            bg={isSelected ? "#F0EEFE" : "white"}
                            cursor="pointer"
                            transition="all 0.15s ease"
                            onClick={() => setSelectedBedId(String(b.bed_id))}
                            _hover={{ borderColor: "#111111", shadow: "xs" }}
                          >
                            <Flex justify="space-between" align="center">
                              <Text fontSize="13px" fontWeight="700" color={isSelected ? "var(--hx-ink)" : "var(--hx-ink)"}>
                                Bed {b.bed_number}
                              </Text>
                              <Badge colorScheme={isSelected ? "blue" : "green"} fontSize="13px">
                                {isSelected ? "Selected" : "Available"}
                              </Badge>
                            </Flex>
                            <Text fontSize="13px" color="var(--hx-muted)" mt="2px">
                              Type: {b.bed_type || "General"}
                            </Text>
                          </Box>
                        );
                      })}
                    </SimpleGrid>
                  ) : (
                    <Box p="10px" borderRadius="6px" bg="#F1F1F1" border="1px dashed #cbd5e1" textAlign="center">
                      <Text fontSize="13px" color="var(--hx-muted)">
                        {selectedWardCode ? "No available beds found in this selection." : "Select Ward to view available beds."}
                      </Text>
                    </Box>
                  )}
                </FormControl>
              </VStack>
            </Box>

            {/* CARD 4: INITIAL ADMISSION DEPOSIT (EXISTING BILLING INTEGRATION) */}
            <Box bg="white" p="16px" borderRadius="8px" border="1px solid var(--hx-line-soft)" shadow="xs" mb="16px">
              <HStack spacing="8px" mb="12px">
                <Icon as={FaMoneyBillWave} color="#15803d" boxSize="15px" />
                <Text fontSize="13px" fontWeight="700" color="#161616">
                  Step 4: Initial Deposit (Existing Billing Integration)
                </Text>
              </HStack>

              <SimpleGrid columns={2} spacing="10px" mb="10px">
                <FormControl>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Deposit Amount (₹)</FormLabel>
                  <Input
                    type="number"
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="0.00"
                    value={formData.initial_deposit}
                    onChange={(e) => setFormData({ ...formData, initial_deposit: e.target.value })}
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Payment Mode</FormLabel>
                  <Select
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    value={formData.payment_mode}
                    onChange={(e) => setFormData({ ...formData, payment_mode: e.target.value })}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Credit/Debit Card</option>
                    <option value="UPI">UPI / QR</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Insurance">Insurance / TPA</option>
                  </Select>
                </FormControl>
              </SimpleGrid>
              {Number(formData.initial_deposit) > 0 && (
                <Box mb="10px">
                  <SplitPayment total={Number(formData.initial_deposit)} mode={formData.payment_mode} value={depositSplit} onChange={setDepositSplit} />
                </Box>
              )}

              {formData.initial_deposit > 0 && (
                <FormControl mb="10px">
                  <FormLabel fontSize="13px" color="var(--hx-ink-2)" mb="2px">Transaction Reference / UTR</FormLabel>
                  <Input
                    size="sm"
                    borderRadius="6px"
                    fontSize="13px"
                    placeholder="e.g. Card Auth Code / UPI Ref #..."
                    value={formData.payment_reference}
                    onChange={(e) => setFormData({ ...formData, payment_reference: e.target.value })}
                  />
                </FormControl>
              )}
              <Text fontSize="13px" color="var(--hx-muted)">
                * Deposits are stored in existing HIMS <code>advance_payments</code> and credited against the patient's interim and final hospital bill.
              </Text>
            </Box>

            {/* CONFIRM ADMISSION BUTTON */}
            <Button
              type="submit"
              w="100%"
              h="42px"
              bg="#111111"
              color="white"
              fontSize="14px"
              fontWeight="600"
              isLoading={submitting}
              loadingText="Admitting Patient..."
              leftIcon={<FaCheckCircle fontSize="13px" />}
              _hover={{ bg: "#262629" }}
            >
              Confirm Patient Admission
            </Button>
          </Box>
        </SimpleGrid>
      </form>
    </Box>
  );
};

export default IPDAdmissionRegistration;
